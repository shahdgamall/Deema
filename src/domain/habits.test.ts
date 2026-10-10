import { describe, expect, it } from "vitest";
import { dailyCompletionRate, habitsForDate, isHabitScheduledOn } from "./habits";
import type { Habit } from "./types";

const base: Habit = {
  id: "h1",
  name: "Read",
  activeDays: [],
  startDate: "2026-01-01",
  requiredForStreak: true,
  status: "active",
  createdAt: 0,
  updatedAt: 0,
};

describe("habits", () => {
  it("schedules every day when activeDays is empty", () => {
    expect(isHabitScheduledOn(base, "2026-10-10")).toBe(true);
  });

  it("respects weekday schedules", () => {
    const h = { ...base, activeDays: [1] as never }; // Monday; 2026-10-05 is Monday
    expect(isHabitScheduledOn(h, "2026-10-05")).toBe(true);
    expect(isHabitScheduledOn(h, "2026-10-06")).toBe(false);
  });

  it("respects start/end dates", () => {
    const h = { ...base, startDate: "2026-10-09", endDate: "2026-10-09" };
    expect(isHabitScheduledOn(h, "2026-10-08")).toBe(false);
    expect(isHabitScheduledOn(h, "2026-10-09")).toBe(true);
    expect(isHabitScheduledOn(h, "2026-10-10")).toBe(false);
  });

  it("archived habits schedule nothing", () => {
    expect(isHabitScheduledOn({ ...base, status: "archived" }, "2026-10-10")).toBe(false);
  });

  it("computes daily completion rate over scheduled habits only", () => {
    const habits = [base, { ...base, id: "h2", activeDays: [0] as never }];
    const completions = [{ id: "c1", habitId: "h1", localDate: "2026-10-07", status: "completed", updatedAt: 0 } as never];
    // 2026-10-07 is a Wednesday: only h1 scheduled
    expect(habitsForDate(habits, completions, "2026-10-07")).toHaveLength(1);
    expect(dailyCompletionRate(habits, completions, "2026-10-07")).toEqual({ done: 1, total: 1, rate: 1 });
    expect(dailyCompletionRate([], [], "2026-10-07").rate).toBeNull();
  });
});
