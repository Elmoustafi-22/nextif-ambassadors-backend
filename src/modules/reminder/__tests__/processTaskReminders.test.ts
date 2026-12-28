import Task from "../../task/task.model";
import TaskSubmission from "../../task/submission.model";
import Ambassador from "../../ambassador/ambassador.model";
import Notification from "../../notification/notification.model";
import { processTaskReminders } from "../taskReminders";

jest.mock("../../task/task.model", () => ({ find: jest.fn() }));
jest.mock("../../task/submission.model", () => ({ find: jest.fn() }));
jest.mock("../../ambassador/ambassador.model", () => ({ find: jest.fn() }));
jest.mock("../../notification/notification.model", () => ({ bulkWrite: jest.fn() }));

const taskId = "111111111111111111111111";
const userIds = ["222222222222222222222222", "333333333333333333333333", "444444444444444444444444"];
const now = new Date("2026-01-01T12:00:00Z");
const due = new Date("2026-01-01T12:30:00Z");

describe("processing task reminders", () => {
  beforeEach(() => jest.resetAllMocks());

  it("notifies only active recipients with unfinished work, using redo deadlines", async () => {
    const task = { _id: taskId, title: "Report", assignedTo: userIds, dueDate: new Date("2025-12-31T12:00:00Z") };
    (Task.find as jest.Mock).mockImplementation((query: object) => ({
      lean: async () => "_id" in query ? [task] : [],
    }));
    (TaskSubmission.find as jest.Mock).mockImplementation((query: object) => ({
      lean: async () => "status" in query
        ? [{ taskId, ambassadorId: userIds[0], status: "REDO", individualDueDate: due }]
        : [{ taskId, ambassadorId: userIds[0], status: "REDO", individualDueDate: due },
          { taskId, ambassadorId: userIds[1], status: "SUBMITTED" }],
    }));
    (Ambassador.find as jest.Mock).mockReturnValue({ select: () => ({ lean: async () => userIds.map(_id => ({ _id })) }) });
    (Notification.bulkWrite as jest.Mock).mockResolvedValue({ upsertedCount: 1 });
    await expect(processTaskReminders(now)).resolves.toEqual({ created: 1 });
    const operations = (Notification.bulkWrite as jest.Mock).mock.calls[0][0];
    expect(operations).toHaveLength(1);
    expect(operations[0].updateOne.update.$setOnInsert.title).toContain("within 1 hour");
    expect(String(operations[0].updateOne.update.$setOnInsert.recipientId)).toBe(userIds[0]);
    expect(operations[0].updateOne.update.$setOnInsert.body).toContain(due.toISOString());
  });

  it("does not write when no deadlines are eligible", async () => {
    (Task.find as jest.Mock).mockReturnValue({ lean: async () => [] });
    (TaskSubmission.find as jest.Mock).mockReturnValue({ lean: async () => [] });
    await expect(processTaskReminders(now)).resolves.toEqual({ created: 0 });
    expect(Notification.bulkWrite).not.toHaveBeenCalled();
  });
});
