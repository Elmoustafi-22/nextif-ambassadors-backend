import { reminderId, reminderWindow } from "../taskReminders";

const now = new Date("2026-01-01T12:00:00.000Z");
const after = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

describe("task reminder windows", () => {
  it("selects the nearest eligible window at the boundaries", () => {
    expect(reminderWindow(after(1441), now)).toBeNull();
    expect(reminderWindow(after(1440), now)).toBe("24h");
    expect(reminderWindow(after(61), now)).toBe("24h");
    expect(reminderWindow(after(60), now)).toBe("1h");
    expect(reminderWindow(after(0), now)).toBeNull();
    expect(reminderWindow(new Date("invalid"), now)).toBeNull();
  });

  it("keeps retries stable and separates recipients, deadlines and windows", () => {
    const id = reminderId("task", "user", after(120), "24h");
    expect(id).toMatch(/^[a-f0-9]{24}$/);
    expect(reminderId("task", "user", after(120), "24h")).toBe(id);
    expect(reminderId("task", "other", after(120), "24h")).not.toBe(id);
    expect(reminderId("task", "user", after(121), "24h")).not.toBe(id);
    expect(reminderId("task", "user", after(120), "1h")).not.toBe(id);
  });
});
