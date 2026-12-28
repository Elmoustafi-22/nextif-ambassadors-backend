import cron from "node-cron";
import { processTaskReminders } from "../taskReminders";
import { startTaskReminderCron, stopTaskReminderCron } from "../taskReminderCron";

jest.mock("node-cron", () => ({ schedule: jest.fn() }));
jest.mock("../taskReminders", () => ({ processTaskReminders: jest.fn() }));

describe("task reminder cron", () => {
  const stop = jest.fn();
  const originalSetting = process.env.TASK_REMINDERS_CRON_ENABLED;
  beforeEach(() => {
    delete process.env.TASK_REMINDERS_CRON_ENABLED;
    jest.clearAllMocks();
    jest.spyOn(console, "log").mockImplementation(() => {});
    (cron.schedule as jest.Mock).mockReturnValue({ stop });
    (processTaskReminders as jest.Mock).mockResolvedValue({ created: 0 });
  });
  afterEach(async () => {
    await stopTaskReminderCron();
    jest.restoreAllMocks();
    if (originalSetting === undefined) delete process.env.TASK_REMINDERS_CRON_ENABLED;
    else process.env.TASK_REMINDERS_CRON_ENABLED = originalSetting;
  });
  it("checks on startup and schedules every five minutes once", () => {
    startTaskReminderCron();
    startTaskReminderCron();
    expect(cron.schedule).toHaveBeenCalledTimes(1);
    expect(cron.schedule).toHaveBeenCalledWith("*/5 * * * *", expect.any(Function), { timezone: "UTC", noOverlap: true });
    expect(processTaskReminders).toHaveBeenCalledTimes(1);
  });
  it("can be disabled for an external scheduler", () => {
    process.env.TASK_REMINDERS_CRON_ENABLED = "false";
    startTaskReminderCron();
    expect(cron.schedule).not.toHaveBeenCalled();
    expect(processTaskReminders).not.toHaveBeenCalled();
  });
});
