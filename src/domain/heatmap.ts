import { parseLocalDateKey, toLocalDateKey } from "./dates";
import { verdictForDate, type DayVerdict } from "./streak";
import type { Habit, HabitCompletion } from "./types";

export interface HeatCell {
  date: string;
  verdict: DayVerdict;
  done: number;
  total: number;
  level: 0 | 1 | 2 | 3 | 4;
}

/** Intensity level: 0 none/ineligible · 1 scheduled-none-done · 2 partial · 3 high partial · 4 all done. */
export function levelFor(done: number, total: number, verdict: DayVerdict): HeatCell["level"] {
  if (total === 0 || verdict === "ineligible") return 0;
  if (done === 0) return 1;
  if (done === total) return 4;
  return done / total >= 0.5 ? 3 : 2;
}

/** All cells for a calendar year, oldest → newest. */
export function heatmapYear(
  year: number,
  habits: Habit[],
  completions: HabitCompletion[],
  today: string = toLocalDateKey(new Date()),
): HeatCell[] {
  const cells: HeatCell[] = [];
  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31);
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const key = toLocalDateKey(d);
    const required = habits.filter((h) => h.requiredForStreak);
    const scheduled = required.filter((h) => {
      if (h.status !== "active" && key >= toLocalDateKey(new Date())) return false;
      if (key < h.startDate) return false;
      if (h.endDate && key > h.endDate) return false;
      if (h.activeDays.length === 0) return true;
      return h.activeDays.includes(d.getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6);
    });
    const done = scheduled.filter((h) =>
      completions.some(
        (c) => c.habitId === h.id && c.localDate === key && c.status === "completed",
      ),
    ).length;
    const verdict = verdictForDate(habits, completions, key, today);
    cells.push({ date: key, verdict, done, total: scheduled.length, level: levelFor(done, scheduled.length, verdict) });
  }
  return cells;
}

/** Group cells into week columns (Sunday-first) for GitHub-style rendering. */
export function weeksOf(cells: HeatCell[]): HeatCell[][] {
  const weeks: HeatCell[][] = [];
  let current: HeatCell[] = [];
  for (const cell of cells) {
    const dow = parseLocalDateKey(cell.date).getDay();
    if (dow === 0 && current.length > 0) {
      weeks.push(current);
      current = [];
    }
    current.push(cell);
  }
  if (current.length > 0) weeks.push(current);
  return weeks;
}
