import { toLocalDateKey } from "../dates";
import type { FocusSession, LearningTask, Task } from "../types";

export interface LearningDayPoint {
  date: string;
  focusSec: number;
  sessions: number;
}

export interface LearningTotals {
  focusSec: number;
  sessions: number;
  activeDays: number;
  avgSecPerSession: number;
  avgSecPerActiveDay: number;
  byDay: LearningDayPoint[];
}

function sessionProject(s: FocusSession): string | undefined {
  return s.projectId;
}

/** Totals for one project (or all learning sessions when projectId is undefined). */
export function learningTotals(sessions: FocusSession[], projectId?: string): LearningTotals {
  const mine = sessions.filter((s) => (projectId ? sessionProject(s) === projectId : s.projectId != null));
  const focusSec = mine.reduce((a, s) => a + s.elapsedSec, 0);
  const byMap = new Map<string, { focusSec: number; sessions: number }>();
  for (const s of mine) {
    const date = toLocalDateKey(new Date(s.startedAt));
    const cur = byMap.get(date) ?? { focusSec: 0, sessions: 0 };
    cur.focusSec += s.elapsedSec;
    cur.sessions += 1;
    byMap.set(date, cur);
  }
  const byDay = [...byMap.entries()]
    .map(([date, v]) => ({ date, ...v }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  return {
    focusSec,
    sessions: mine.length,
    activeDays: byDay.length,
    avgSecPerSession: mine.length === 0 ? 0 : Math.round(focusSec / mine.length),
    avgSecPerActiveDay: byDay.length === 0 ? 0 : Math.round(focusSec / byDay.length),
    byDay,
  };
}

export interface PlannedVsActual {
  plannedMin: number;
  /** Actual focused minutes from linked sessions (never double-counted). */
  actualMin: number;
  completedTasks: number;
  totalTasks: number;
  completionRate: number | null;
}

/** Planned vs actual for a set of learning tasks. Actual comes from sessions only. */
export function plannedVsActual(
  learningTasks: LearningTask[],
  tasks: Task[],
  sessions: FocusSession[],
): PlannedVsActual {
  const plannedMin = learningTasks.reduce((a, t) => a + t.plannedMin, 0);
  const byTask = new Map(tasks.map((t) => [t.id, t]));
  const completedTasks = learningTasks.filter((lt) => byTask.get(lt.taskId)?.status === "completed").length;
  // Attribute each session once: prefer learningTaskId, fall back to taskId.
  const seen = new Set<string>();
  let actualSec = 0;
  const ltByTask = new Map(learningTasks.map((lt) => [lt.taskId, lt]));
  const ltIds = new Set(learningTasks.map((lt) => lt.id));
  for (const s of sessions) {
    if (seen.has(s.id)) continue;
    const linked =
      (s.learningTaskId && ltIds.has(s.learningTaskId)) ||
      (s.taskId && ltByTask.has(s.taskId));
    if (!linked) continue;
    seen.add(s.id);
    actualSec += s.elapsedSec;
  }
  return {
    plannedMin,
    actualMin: Math.floor(actualSec / 60),
    completedTasks,
    totalTasks: learningTasks.length,
    completionRate: learningTasks.length === 0 ? null : completedTasks / learningTasks.length,
  };
}

export interface StudyInsight {
  code: "top_weekday" | "avg_session" | "consistency" | "top_project" | "inactive";
  /** Machine-readable value; UI formats it with translations. */
  value: string;
}

/**
 * Insights gated on sufficient data — never fabricate patterns from thin
 * history. Thresholds: weekday needs >= 8 sessions, averages need >= 3
 * active days, inactivity needs >= 14 days of silence.
 */
export function studyInsights(
  sessions: FocusSession[],
  projectNames: Record<string, string> = {},
  now: number = Date.now(),
): StudyInsight[] {
  const out: StudyInsight[] = [];
  const mine = sessions.filter((s) => s.projectId != null);
  if (mine.length >= 8) {
    const counts = new Array<number>(7).fill(0);
    for (const s of mine) counts[new Date(s.startedAt).getDay()]++;
    let top = 0;
    for (let i = 1; i < 7; i++) if (counts[i] > counts[top]) top = i;
    if (counts[top] >= 3) out.push({ code: "top_weekday", value: String(top) });
  }
  const days = new Set(mine.map((s) => toLocalDateKey(new Date(s.startedAt))));
  if (days.size >= 3) {
    const avg = Math.round(mine.reduce((a, s) => a + s.elapsedSec, 0) / mine.length / 60);
    out.push({ code: "avg_session", value: String(avg) });
    out.push({ code: "consistency", value: String(days.size) });
  }
  if (mine.length >= 5 && Object.keys(projectNames).length > 1) {
    const per = new Map<string, number>();
    for (const s of mine) {
      if (!s.projectId) continue;
      per.set(s.projectId, (per.get(s.projectId) ?? 0) + s.elapsedSec);
    }
    let best: string | null = null;
    for (const [k, v] of per) {
      if (best == null || (per.get(best) ?? 0) < v) best = k;
    }
    if (best) out.push({ code: "top_project", value: projectNames[best] ?? best });
  }
  const DAY = 24 * 3600 * 1000;
  const lastByProject = new Map<string, number>();
  for (const s of mine) {
    if (!s.projectId) continue;
    lastByProject.set(s.projectId, Math.max(lastByProject.get(s.projectId) ?? 0, s.startedAt));
  }
  for (const [pid, last] of lastByProject) {
    if (now - last > 14 * DAY) out.push({ code: "inactive", value: projectNames[pid] ?? pid });
  }
  return out;
}
