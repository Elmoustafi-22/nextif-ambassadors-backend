import cron from "node-cron";
import { processTaskReminders } from "./taskReminders";

let scheduled: ReturnType<typeof cron.schedule> | undefined;
let running = false;

export function startTaskReminderCron() {
  if (process.env.TASK_REMINDERS_CRON_ENABLED === "false") {
    console.log("[TaskReminderCron] Disabled by configuration.");
    return;
  }
  if (scheduled) return;

  const run = async () => {
    if (running) {
      console.warn("[TaskReminderCron] Previous check is still running; skipping this check.");
      return;
    }
    running = true;
    try {
      const { created } = await processTaskReminders();
      console.log(`[TaskReminderCron] Check complete. ${created} new notification(s).`);
    } catch (error) {
      console.error("[TaskReminderCron] Check failed:", error instanceof Error ? error.message : "Unknown error");
    } finally {
      running = false;
    }
  };

  scheduled = cron.schedule("*/5 * * * *", run, { timezone: "UTC", noOverlap: true });
  console.log("[TaskReminderCron] Initialized. Checking every 5 minutes (UTC).");
  void run();
}

export async function stopTaskReminderCron() {
  if (scheduled) {
    await scheduled.stop();
    scheduled = undefined;
  }
}
