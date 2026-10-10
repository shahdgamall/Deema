import { addDaysToKey, todayKey } from "./dates";
import { isHabitScheduledOn } from "./habits";
import type { Habit, HabitCompletion } from "./types";

export type DayVerdict =
  | "success" // all scheduled required habits completed
  | "failed" // eligible day ended without full completion
  | "pending" // today, still in progress
  | "ineligible"; // no required habits scheduled

/**
 * Verdict for a single local date.
 * - Days before any required habit's start (or with none scheduled) are ineligible
 *   and never break a streak.
 * - Today (or future) without full completion is pending, never failed.
 */
export function verdictForDate(
  habits: Habit[],
  completions: HabitCompletion[],
  localDate: string,
  today: string = todayKey(),
): DayVerdict {
  const required = habits.filter(
    (h) => h.requiredForStreak && isHabitScheduledOn(h, localDate),
  );
  if (required.length === 0) return "ineligible";
  const allDone = required.every((h) =>
    completions.some(
      (c) => c.habitId === h.id && c.localDate === localDate && c.status === "completed",
    ),
  );
  if (allDone) return "success";
  if (localDate >= today) return "pending";
  return "failed";
}

export interface StreakResult {
  current: number;
  best: number;
  todayVerdict: DayVerdict;
  hasRequiredHabits: boolean;
}

/**
 * Deterministic streak from historical records (no mutable counter).
 * Current = consecutive successes ending today, or yesterday if today is
 * still pending. Ineligible days are skipped, not counted and not breaking.
 */
export function calculateStreak(
  habits: Habit[],
  completions: HabitCompletion[],
  today: string = todayKey(),
): StreakResult {
  const hasRequiredHabits = habits.some((h) => h.requiredForStreak);
  if (!hasRequiredHabits) {
    return { current: 0, best: 0, todayVerdict: "ineligible", hasRequiredHabits: false };
  }

  const todayVerdict = verdictForDate(habits, completions, today, today);

  // Current streak: walk back from today (or yesterday if today is pending).
  let current = 0;
  let cursor = todayVerdict === "pending" ? addDaysToKey(today, -1) : today;
  for (let i = 0; i < 3660; i++) {
    const anyActive = habits.some(
      (h) => h.requiredForStreak && cursor >= h.startDate,
    );
    if (!anyActive) break;
    const v = verdictForDate(habits, completions, cursor, today);
    if (v === "success") current++;
    else if (v === "ineligible") {
      // skip — look further back without counting or breaking
    } else break;
    cursor = addDaysToKey(cursor, -1);
  }

  return {
    current,
    best: bestStreak(habits, completions, today),
    todayVerdict,
    hasRequiredHabits: true,
  };
}

/** Longest run of consecutive successful eligible days (ineligible skipped). */
export function bestStreak(
  habits: Habit[],
  completions: HabitCompletion[],
  today: string = todayKey(),
): number {
  const required = habits.filter((h) => h.requiredForStreak);
  if (required.length === 0) return 0;
  const earliest = required.reduce(
    (min, h) => (h.startDate < min ? h.startDate : min),
    today,
  );
  let best = 0;
  let run = 0;
  let cursor = earliest;
  for (let i = 0; i < 3660 && cursor <= today; i++) {
    const v = verdictForDate(habits, completions, cursor, today);
    if (v === "success") {
      run++;
      best = Math.max(best, run);
    } else if (v === "ineligible" || (v === "pending" && cursor === today)) {
      // pending today: run stays alive but doesn't extend
    } else {
      run = 0;
    }
    cursor = addDaysToKey(cursor, 1);
  }
  return best;
}
