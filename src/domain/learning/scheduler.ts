import { addDaysToKey } from "../dates";
import { isStudyDay } from "./projects";
import { unitIsComplete } from "./progress";
import type { LearningProject, LearningResource, LearningUnit } from "../types";

export interface ProposedDayTask {
  date: string;
  resourceId: string;
  unitIds: string[];
  plannedMin: number;
  plannedRange?: string;
}

function rangeLabel(units: LearningUnit[]): string | undefined {
  const pages = units.flatMap((u) => {
    if (u.startPage != null && u.endPage != null) return [`${u.startPage}–${u.endPage}`];
    if (u.startPage != null) return [`${u.startPage}`];
    return [];
  });
  if (pages.length > 0) return `Pages ${pages.join(", ")}`;
  if (units.length === 1) return units[0].title;
  if (units.length > 1) return `${units[0].title} +${units.length - 1}`;
  return undefined;
}

function orderUnits(
  project: LearningProject,
  resources: LearningResource[],
  units: LearningUnit[],
): LearningUnit[] {
  const open = units.filter((u) => !unitIsComplete(u));
  const resOrder = new Map(resources.map((r, i) => [r.id, i]));
  const byResource = [...open].sort((a, b) => {
    const ra = resOrder.get(a.resourceId) ?? 0;
    const rb = resOrder.get(b.resourceId) ?? 0;
    if (ra !== rb) return ra - rb;
    return a.order - b.order;
  });
  if (project.strategy === "deadline") {
    // Front-load heavy units so slips surface early.
    return [...byResource].sort((a, b) => b.estMin - a.estMin);
  }
  if (project.strategy === "alternate") {
    // Round-robin across resources.
    const groups = new Map<string, LearningUnit[]>();
    for (const u of byResource) {
      const g = groups.get(u.resourceId) ?? [];
      g.push(u);
      groups.set(u.resourceId, g);
    }
    const lists = [...groups.values()];
    const out: LearningUnit[] = [];
    let i = 0;
    let pushed = true;
    while (pushed) {
      pushed = false;
      for (const l of lists) {
        if (i < l.length) {
          out.push(l[i]);
          pushed = true;
        }
      }
      i++;
    }
    return out;
  }
  return byResource;
}

export interface ScheduleInput {
  project: LearningProject;
  resources: LearningResource[];
  units: LearningUnit[];
  fromDate: string;
  /** Minutes already committed per date (existing unfinished tasks). */
  bookedMinPerDate?: Record<string, number>;
  maxDays?: number;
}

/**
 * Pack incomplete units into study days respecting the daily budget.
 * Units may span days (flexible execution); a day holds one task per
 * resource (mixed strategy) or a single task (focus_one/alternate/deadline).
 */
export function generateSchedule(input: ScheduleInput): ProposedDayTask[] {
  const { project, resources, units, fromDate, bookedMinPerDate = {}, maxDays = 365 } = input;
  if (project.dailyBudgetMin <= 0) return [];
  const queue = orderUnits(project, resources, units).map((u) => ({ unit: u, left: u.estMin }));
  if (queue.length === 0) return [];

  const out: ProposedDayTask[] = [];
  let cur = fromDate;
  // Day buckets: date -> resourceId -> allocations.
  const buckets = new Map<string, Map<string, { unitIds: string[]; min: number; units: LearningUnit[] }>>();

  let guard = 0;
  while (queue.length > 0 && guard < maxDays + 2) {
    guard++;
    if (!isStudyDay(project, cur)) {
      cur = addDaysToKey(cur, 1);
      continue;
    }
    let budget = project.dailyBudgetMin - (bookedMinPerDate[cur] ?? 0);
    if (budget <= 0) {
      cur = addDaysToKey(cur, 1);
      continue;
    }
    let day = buckets.get(cur);
    if (!day) {
      day = new Map();
      buckets.set(cur, day);
    }
    const singleResourceDay = project.strategy !== "mixed";
    let dayResource: string | null = null;
    while (budget > 0 && queue.length > 0) {
      const head = queue[0];
      if (singleResourceDay) {
        if (dayResource == null) dayResource = head.unit.resourceId;
        if (head.unit.resourceId !== dayResource) break;
      } else if (day.size >= 2 && !day.has(head.unit.resourceId)) {
        break;
      }
      const take = Math.min(head.left, budget);
      let slot = day.get(head.unit.resourceId);
      if (!slot) {
        slot = { unitIds: [], min: 0, units: [] };
        day.set(head.unit.resourceId, slot);
      }
      if (!slot.unitIds.includes(head.unit.id)) {
        slot.unitIds.push(head.unit.id);
        slot.units.push(head.unit);
      }
      slot.min += take;
      head.left -= take;
      budget -= take;
      if (head.left <= 0) queue.shift();
      // Avoid zero-progress loops from rounding.
      if (take <= 0) break;
    }
    cur = addDaysToKey(cur, 1);
    if (buckets.size >= maxDays) break;
  }

  for (const [date, byRes] of buckets) {
    for (const [resourceId, slot] of byRes) {
      if (slot.min <= 0 || slot.unitIds.length === 0) continue;
      out.push({
        date,
        resourceId,
        unitIds: slot.unitIds,
        plannedMin: slot.min,
        plannedRange: rangeLabel(slot.units),
      });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export interface RescheduleMove {
  learningTaskId: string;
  from: string;
  to: string;
}

/**
 * Move unfinished tasks (scheduled before `todayKey` and not completed) onto
 * future study days without touching completed work and without overloading
 * any single day beyond the daily budget.
 */
export function proposeReschedule(
  project: LearningProject,
  unfinished: { learningTaskId: string; scheduledDate: string; plannedMin: number }[],
  fromDate: string,
  bookedMinPerDate: Record<string, number> = {},
): RescheduleMove[] {
  const moves: RescheduleMove[] = [];
  const load = new Map<string, number>();
  let cur = fromDate;
  const sorted = [...unfinished].sort((a, b) => (a.scheduledDate < b.scheduledDate ? -1 : 1));
  for (const t of sorted) {
    let guard = 0;
    while (guard < 400) {
      guard++;
      if (!isStudyDay(project, cur)) {
        cur = addDaysToKey(cur, 1);
        continue;
      }
      const used = (bookedMinPerDate[cur] ?? 0) + (load.get(cur) ?? 0);
      if (used + t.plannedMin <= project.dailyBudgetMin) {
        load.set(cur, (load.get(cur) ?? 0) + t.plannedMin);
        if (cur !== t.scheduledDate) moves.push({ learningTaskId: t.learningTaskId, from: t.scheduledDate, to: cur });
        break;
      }
      cur = addDaysToKey(cur, 1);
    }
  }
  return moves;
}
