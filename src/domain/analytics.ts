import { dateKeysBetween } from "./dates";
import type { FocusSession, Habit, HabitCompletion, Task } from "./types";
import { isHabitScheduledOn } from "./habits";

export interface DayAggregate {
  date: string;
  focusSec: number;
  uniqueFocusSec: number;
  sessions: number;
  completedSessions: number;
  tasksCompleted: number;
  habitsDone: number;
  habitsTotal: number;
  habitRate: number | null;
}

/** Merge overlapping intervals and return total covered seconds. */
export function uniqueSeconds(intervals: { start: number; end: number }[]): number {
  const valid = intervals
    .filter((i) => i.end > i.start)
    .sort((a, b) => a.start - b.start);
  let total = 0;
  let cur: { start: number; end: number } | null = null;
  for (const iv of valid) {
    if (!cur) {
      cur = { ...iv };
    } else if (iv.start <= cur.end) {
      cur.end = Math.max(cur.end, iv.end);
    } else {
      total += cur.end - cur.start;
      cur = { ...iv };
    }
  }
  if (cur) total += cur.end - cur.start;
  return Math.floor(total / 1000);
}

export function aggregateRange(
  start: string,
  end: string,
  sessions: FocusSession[],
  tasks: Task[],
  habits: Habit[],
  completions: HabitCompletion[],
): DayAggregate[] {
  const days = dateKeysBetween(start, end);
  return days.map((date) => {
    const dayStart = new Date(`${date}T00:00:00`).getTime();
    const dayEnd = new Date(`${date}T23:59:59.999`).getTime();
    const daySessions = sessions.filter(
      (s) => s.startedAt >= dayStart && s.startedAt <= dayEnd,
    );
    const focusSec = daySessions.reduce((a, s) => a + s.elapsedSec, 0);
    const uniqueFocusSec = uniqueSeconds(
      daySessions.map((s) => ({ start: s.startedAt, end: s.endedAt })),
    );
    const tasksCompleted = tasks.filter((t) => {
      if (!t.completedAt) return false;
      const d = new Date(t.completedAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      return key === date;
    }).length;
    const scheduled = habits.filter((h) => isHabitScheduledOn(h, date));
    const done = scheduled.filter((h) =>
      completions.some(
        (c) => c.habitId === h.id && c.localDate === date && c.status === "completed",
      ),
    ).length;
    return {
      date,
      focusSec,
      uniqueFocusSec,
      sessions: daySessions.length,
      completedSessions: daySessions.filter((s) => s.status === "completed").length,
      tasksCompleted,
      habitsDone: done,
      habitsTotal: scheduled.length,
      habitRate: scheduled.length === 0 ? null : done / scheduled.length,
    };
  });
}

export interface RangeTotals {
  focusSec: number;
  uniqueFocusSec: number;
  sessions: number;
  completedSessions: number;
  tasksCompleted: number;
  avgDailyFocusSec: number;
  avgHabitRate: number | null;
  activeDays: number;
}

export function totalsOf(days: DayAggregate[]): RangeTotals {
  const focusSec = days.reduce((a, d) => a + d.focusSec, 0);
  const uniqueFocusSec = days.reduce((a, d) => a + d.uniqueFocusSec, 0);
  const sessions = days.reduce((a, d) => a + d.sessions, 0);
  const completedSessions = days.reduce((a, d) => a + d.completedSessions, 0);
  const tasksCompleted = days.reduce((a, d) => a + d.tasksCompleted, 0);
  const rated = days.filter((d) => d.habitRate != null);
  return {
    focusSec,
    uniqueFocusSec,
    sessions,
    completedSessions,
    tasksCompleted,
    avgDailyFocusSec: days.length === 0 ? 0 : Math.round(focusSec / days.length),
    avgHabitRate:
      rated.length === 0
        ? null
        : rated.reduce((a, d) => a + (d.habitRate ?? 0), 0) / rated.length,
    activeDays: days.filter((d) => d.sessions > 0 || d.tasksCompleted > 0 || d.habitsDone > 0).length,
  };
}
