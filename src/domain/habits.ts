import { weekdayOf } from "./dates";
import type { Habit, HabitCompletion } from "./types";

/** Is the habit scheduled on the given local date key? */
export function isHabitScheduledOn(habit: Habit, localDate: string): boolean {
  if (habit.status !== "active") {
    // Archived habits stop future occurrences but keep history; for streak
    // purposes they only count while active. Archived date is not tracked,
    // so archived habits schedule nothing going forward — callers pass only
    // active habits for current calculations while history lookups use the
    // schedule as it was (activeDays/start/end stored on the habit).
    return false;
  }
  if (localDate < habit.startDate) return false;
  if (habit.endDate && localDate > habit.endDate) return false;
  if (habit.activeDays.length === 0) return true; // every day
  return habit.activeDays.includes(weekdayOf(localDate));
}

export type DayHabitState = "scheduled" | "completed" | "missed" | "unscheduled";

export function habitStateOn(
  habit: Habit,
  localDate: string,
  completions: HabitCompletion[],
): DayHabitState {
  if (!isHabitScheduledOn(habit, localDate)) return "unscheduled";
  const rec = completions.find(
    (c) => c.habitId === habit.id && c.localDate === localDate,
  );
  if (rec?.status === "completed") return "completed";
  return "scheduled"; // scheduled but not yet completed (missed only after the day ends)
}

/** Habits scheduled for a date, each annotated with completion state. */
export function habitsForDate(
  habits: Habit[],
  completions: HabitCompletion[],
  localDate: string,
): { habit: Habit; state: DayHabitState }[] {
  return habits
    .filter((h) => isHabitScheduledOn(h, localDate))
    .map((habit) => ({ habit, state: habitStateOn(habit, localDate, completions) }));
}

/** Completion rate over scheduled habits (0..1). Null when nothing scheduled. */
export function dailyCompletionRate(
  habits: Habit[],
  completions: HabitCompletion[],
  localDate: string,
): { done: number; total: number; rate: number | null } {
  const list = habitsForDate(habits, completions, localDate);
  const total = list.length;
  if (total === 0) return { done: 0, total: 0, rate: null };
  const done = list.filter((l) => l.state === "completed").length;
  return { done, total, rate: done / total };
}
