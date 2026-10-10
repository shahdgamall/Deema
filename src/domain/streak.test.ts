import { describe, expect, it } from "vitest";
import { calculateStreak, verdictForDate } from "./streak";
import type { Habit, HabitCompletion } from "./types";

function habit(over: Partial<Habit> & { id: string }): Habit {
  return {
    name: "H",
    activeDays: [],
    startDate: "2026-01-01",
    requiredForStreak: true,
    status: "active",
    createdAt: 0,
    updatedAt: 0,
    ...over,
  };
}

function done(habitId: string, localDate: string): HabitCompletion {
  return { id: `${habitId}-${localDate}`, habitId, localDate, status: "completed", completedAt: 1, updatedAt: 1 };
}

describe("streak", () => {
  it("counts a day only when all required habits are done", () => {
    const habits = [habit({ id: "a" }), habit({ id: "b" })];
    const completions = [done("a", "2026-10-08")]; // b missed
    expect(verdictForDate(habits, completions, "2026-10-08", "2026-10-09")).toBe("failed");
    expect(verdictForDate(habits, [...completions, done("b", "2026-10-08")], "2026-10-08", "2026-10-09")).toBe("success");
  });

  it("ignores optional habits", () => {
    const habits = [habit({ id: "a" }), habit({ id: "b", requiredForStreak: false })];
    const completions = [done("a", "2026-10-08")];
    expect(verdictForDate(habits, completions, "2026-10-08", "2026-10-09")).toBe("success");
  });

  it("keeps yesterday's streak while today is pending", () => {
    const habits = [habit({ id: "a" })];
    const completions = [done("a", "2026-10-08"), done("a", "2026-10-07")];
    const r = calculateStreak(habits, completions, "2026-10-09");
    expect(r.current).toBe(2);
    expect(r.todayVerdict).toBe("pending");
  });

  it("counts today when complete", () => {
    const habits = [habit({ id: "a" })];
    const completions = [done("a", "2026-10-07"), done("a", "2026-10-08"), done("a", "2026-10-09")];
    const r = calculateStreak(habits, completions, "2026-10-09");
    expect(r.current).toBe(3);
  });

  it("breaks after a failed eligible day and tracks best", () => {
    const habits = [habit({ id: "a" })];
    const completions = [done("a", "2026-10-05"), done("a", "2026-10-06"), done("a", "2026-10-08")];
    // 10-07 missed -> current run is just 10-08
    const r = calculateStreak(habits, completions, "2026-10-08");
    expect(r.current).toBe(1);
    expect(r.best).toBe(2);
  });

  it("skips ineligible days (weekday schedule) without breaking", () => {
    const habits = [habit({ id: "a", activeDays: [1] })]; // Mondays only
    // 2026-10-05 is a Monday
    const completions = [done("a", "2026-09-28"), done("a", "2026-10-05")];
    const r = calculateStreak(habits, completions, "2026-10-05");
    expect(r.current).toBe(2);
    expect(verdictForDate(habits, completions, "2026-10-06", "2026-10-07")).toBe("ineligible");
  });

  it("reports setup state when no required habits exist", () => {
    const habits = [habit({ id: "a", requiredForStreak: false })];
    const r = calculateStreak(habits, [], "2026-10-09");
    expect(r.hasRequiredHabits).toBe(false);
    expect(r.current).toBe(0);
  });

  it("does not penalize days before a habit's start", () => {
    const habits = [habit({ id: "a", startDate: "2026-10-09" })];
    const r = calculateStreak(habits, [done("a", "2026-10-09")], "2026-10-09");
    expect(r.current).toBe(1);
    expect(r.best).toBe(1);
  });
});
