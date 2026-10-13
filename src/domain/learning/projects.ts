import { addDaysToKey, dateKeysBetween, todayKey, weekdayOf } from "../dates";
import type { LearningProject } from "../types";

/** A day counts when the project has no restricted days or the weekday is listed. */
export function isStudyDay(project: LearningProject, dateKey: string): boolean {
  if (project.studyDays.length === 0) return true;
  return project.studyDays.includes(weekdayOf(dateKey));
}

/** Count of study days in [start, end] inclusive (caps via dateKeysBetween). */
export function studyDaysBetween(project: LearningProject, start: string, end: string): number {
  return dateKeysBetween(start, end).filter((d) => isStudyDay(project, d)).length;
}

/**
 * Estimated completion date from remaining minutes and the daily budget.
 * Walks forward at most 800 days; returns null when paused/archived or
 * when the budget can never cover the remainder.
 */
export function estimateCompletionDate(
  project: LearningProject,
  remainingMin: number,
  fromKey: string = todayKey(),
): string | null {
  if (remainingMin <= 0) return fromKey;
  if (project.status === "paused" || project.status === "archived") return null;
  if (project.dailyBudgetMin <= 0) return null;
  let left = remainingMin;
  let cur = fromKey;
  for (let i = 0; i < 800; i++) {
    if (isStudyDay(project, cur)) {
      left -= project.dailyBudgetMin;
      if (left <= 0) return cur;
    }
    cur = addDaysToKey(cur, 1);
  }
  return null;
}

export type FeasibilitySuggestion = "extend_deadline" | "increase_budget" | "reduce_scope";

export interface Feasibility {
  feasible: boolean;
  requiredMin: number;
  availableMin: number;
  deficitMin: number;
  /** Extra study days needed at the current budget to fit the remainder. */
  extraDaysNeeded: number;
  suggestions: FeasibilitySuggestion[];
}

/** Explain whether the remaining work fits before the target date. */
export function checkPlanFeasibility(
  totalMin: number,
  project: LearningProject,
  fromKey: string = todayKey(),
): Feasibility {
  if (!project.targetDate) {
    return { feasible: true, requiredMin: totalMin, availableMin: totalMin, deficitMin: 0, extraDaysNeeded: 0, suggestions: [] };
  }
  const days = project.targetDate < fromKey ? 0 : studyDaysBetween(project, fromKey, project.targetDate);
  const availableMin = days * project.dailyBudgetMin;
  const deficitMin = Math.max(0, totalMin - availableMin);
  const extraDaysNeeded =
    deficitMin <= 0 || project.dailyBudgetMin <= 0
      ? 0
      : Math.ceil(deficitMin / project.dailyBudgetMin);
  return {
    feasible: deficitMin <= 0,
    requiredMin: totalMin,
    availableMin,
    deficitMin,
    extraDaysNeeded,
    suggestions: deficitMin <= 0 ? [] : ["extend_deadline", "increase_budget", "reduce_scope"],
  };
}

/** Next N study dates starting at fromKey (inclusive). */
export function nextStudyDates(project: LearningProject, fromKey: string, count: number): string[] {
  const out: string[] = [];
  let cur = fromKey;
  for (let i = 0; i < 800 && out.length < count; i++) {
    if (isStudyDay(project, cur)) out.push(cur);
    cur = addDaysToKey(cur, 1);
  }
  return out;
}
