import { createHash } from "crypto";
import { Types } from "mongoose";
import Task from "../task/task.model";
import TaskSubmission from "../task/submission.model";
import Ambassador from "../ambassador/ambassador.model";
import Notification from "../notification/notification.model";

const HOUR = 60 * 60 * 1000;

export function reminderWindow(due: Date, now: Date): "1h" | "24h" | null {
  const remaining = due.getTime() - now.getTime();
  if (!Number.isFinite(remaining) || remaining <= 0 || remaining > 24 * HOUR) return null;
  return remaining <= HOUR ? "1h" : "24h";
}

// A stable MongoDB _id makes overlapping cron runs and retries idempotent.
export function reminderId(taskId: string, recipientId: string, due: Date, window: string): string {
  return createHash("sha256")
    .update(JSON.stringify(["task-reminder-v1", taskId, recipientId, due.toISOString(), window]))
    .digest("hex").slice(0, 24);
}

export async function processTaskReminders(now = new Date()) {
  const until = new Date(now.getTime() + 24 * HOUR);
  // Redo deadlines may differ from the original task deadline.
  const [tasks, redos] = await Promise.all([
    Task.find({ dueDate: { $gt: now, $lte: until } }).lean(),
    TaskSubmission.find({ status: "REDO", individualDueDate: { $gt: now, $lte: until } }).lean(),
  ]);
  const taskMap = new Map(tasks.map(task => [String(task._id), task]));
  const missingIds = [...new Set(redos.map(item => String(item.taskId)))].filter(id => !taskMap.has(id));
  if (missingIds.length) {
    for (const task of await Task.find({ _id: { $in: missingIds } }).lean()) taskMap.set(String(task._id), task);
  }
  if (!taskMap.size) return { created: 0 };

  const allTasks = [...taskMap.values()];
  const [submissions, active] = await Promise.all([
    TaskSubmission.find({ taskId: { $in: [...taskMap.keys()] } }).lean(),
    Ambassador.find({ accountStatus: "ACTIVE", _id: { $in: allTasks.flatMap(task => task.assignedTo) } }).select("_id").lean(),
  ]);
  const activeIds = new Set(active.map(user => String(user._id)));
  const submissionMap = new Map(submissions.map(item => [`${item.taskId}:${item.ambassadorId}`, item]));
  const operations = [];
  for (const task of allTasks) {
    for (const recipient of new Set(task.assignedTo.map(String))) {
      if (!activeIds.has(recipient)) continue;
      const submission = submissionMap.get(`${task._id}:${recipient}`);
      if (submission && !["NOT_STARTED", "REDO"].includes(submission.status)) continue;
      const due = submission?.status === "REDO" && submission.individualDueDate
        ? submission.individualDueDate : task.dueDate;
      const window = reminderWindow(due, now);
      if (!window) continue;
      const id = reminderId(String(task._id), recipient, due, window);
      operations.push({
        updateOne: {
          filter: { _id: new Types.ObjectId(id) },
          update: { $setOnInsert: {
            recipientId: new Types.ObjectId(recipient), recipientRole: "AMBASSADOR" as const, type: "MESSAGE" as const,
            title: `Task due ${window === "1h" ? "within 1 hour" : "within 24 hours"}: ${task.title}`,
            body: `Your ${submission?.status === "REDO" ? "redo" : "task"} is due ${due.toISOString()}. Open your tasks to review it.`,
            referenceId: task._id, read: false,
          } },
          upsert: true,
        },
      });
    }
  }
  if (!operations.length) return { created: 0 };
  let created = 0;
  for (let i = 0; i < operations.length; i += 500) {
    const result = await Notification.bulkWrite(operations.slice(i, i + 500));
    created += result.upsertedCount;
  }
  return { created };
}
