import { addDaysToKey } from "../dates";
import { isStudyDay } from "./projects";
import {
  cursorPageOf,
  cursorSecOf,
  factorFor,
  paceMinPerPage,
  pagesOf,
  sliceRangeLabel,
  studyMinForUnit,
  unitIsComplete,
  videoWindow,
} from "./progress";
import type { LearningProject, LearningResource, LearningUnit } from "../types";

export interface ProposedDayTask {
  date: string;
  resourceId: string;
  unitIds: string[];
  plannedMin: number;
  plannedRange?: string;
  /** Content span across the task's slices (video seconds). */
  startSec?: number;
  endSec?: number;
  /** Content span across the task's slices (book pages, inclusive). */
  startPage?: number;
  endPage?: number;
}

export interface PlanSlice {
  unit: LearningUnit;
  /** Content position where this day's slice starts/ends (sec or pages). */
  from: number;
  to: number;
}

/** Compose one readable range per unit: `Lesson 5 · 12:30–38:00`. */
function slicesRangeLabel(slices: PlanSlice[]): string | undefined {
  if (slices.length === 0) return undefined;
  return slices.map((s) => sliceRangeLabel(s.unit, s.from, s.to)).join(", ");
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
    // Front-load heavy units so slips surface early (time-aware weight).
    const byRes = new Map(resources.map((r) => [r.id, r]));
    return [...byResource].sort(
      (a, b) => studyMinForUnit(b, byRes.get(b.resourceId)) - studyMinForUnit(a, byRes.get(a.resourceId)),
    );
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
 * Work is tracked in native content units, so long items split with exact
 * resume points: videos by timestamp (`Lesson 5 · 12:30–38:00`), books by
 * page (`Ch. 3 · 35–48`). Days are filled to the full budget while work
 * remains. A day holds one task per resource (mixed strategy) or a single
 * task (focus_one/alternate/deadline).
 */
export function generateSchedule(input: ScheduleInput): ProposedDayTask[] {
  const { project, resources, units, fromDate, bookedMinPerDate = {}, maxDays = 365 } = input;
  if (project.dailyBudgetMin <= 0) return [];
  const byRes = new Map(resources.map((r) => [r.id, r]));
  const ordered = orderUnits(project, resources, units);
  if (ordered.length === 0) return [];

  interface Work {
    unit: LearningUnit;
    mode: "time" | "video" | "pages";
    leftMin: number;
    leftSec: number;
    cursorSec: number;
    leftPages: number;
    cursorPage: number;
    factor: number;
    pace: number;
  }

  /** Study minutes still needed to finish a work item. */
  const needOf = (w: Work): number =>
    w.mode === "video" ? (w.leftSec / 60) * w.factor : w.mode === "pages" ? w.leftPages * w.pace : w.leftMin;

  const queue: Work[] = ordered.flatMap((unit) => {
    const resource = byRes.get(unit.resourceId);
    const { start, end } = videoWindow(unit);
    const pages = pagesOf(unit);
    const isVideo = unit.kind === "video" && end > start;
    const isPages = !isVideo && pages > 0 && unit.kind !== "video";
    // Resume where a previous partial session stopped, never from zero.
    const cursorSec = cursorSecOf(unit);
    const cursorPage = cursorPageOf(unit);
    const w: Work = {
      unit,
      mode: isVideo ? "video" : isPages ? "pages" : "time",
      leftMin: studyMinForUnit(unit, resource),
      leftSec: Math.max(0, end - cursorSec),
      cursorSec,
      leftPages: Math.max(0, (unit.endPage ?? cursorPage) - cursorPage),
      cursorPage,
      factor: factorFor(resource),
      pace: paceMinPerPage(unit, resource),
    };
    // Skip fully-consumed items (e.g. cursor already at the end).
    return needOf(w) > 0 ? [w] : [];
  });

  const out: ProposedDayTask[] = [];
  let cur = fromDate;
  // Day buckets: date -> resourceId -> allocations.
  const buckets = new Map<string, Map<string, { unitIds: string[]; min: number; slices: PlanSlice[] }>>();

  /** Consume `take` study minutes of the head item, recording its slice. */
  const consume = (w: Work, take: number, slices: PlanSlice[]): void => {
    if (w.mode === "video") {
      const sec = (take / w.factor) * 60;
      const got = Math.min(sec, w.leftSec);
      slices.push({ unit: w.unit, from: w.cursorSec, to: w.cursorSec + got });
      w.cursorSec += got;
      w.leftSec -= got;
    } else if (w.mode === "pages") {
      const pg = take / w.pace;
      const got = Math.min(pg, w.leftPages);
      slices.push({ unit: w.unit, from: w.cursorPage, to: w.cursorPage + got });
      w.cursorPage += got;
      w.leftPages -= got;
    }
    w.leftMin -= take;
  };

  const doneOf = (w: Work): boolean =>
    w.mode === "video" ? w.leftSec <= 0.5 : w.mode === "pages" ? w.leftPages <= 0.001 : w.leftMin <= 0;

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
      const need = needOf(head);
      if (need <= 0) {
        queue.shift();
        continue;
      }
      const take = Math.min(need, budget);
      let slot = day.get(head.unit.resourceId);
      if (!slot) {
        slot = { unitIds: [], min: 0, slices: [] };
        day.set(head.unit.resourceId, slot);
      }
      if (!slot.unitIds.includes(head.unit.id)) slot.unitIds.push(head.unit.id);
      consume(head, take, slot.slices);
      slot.min += take;
      budget -= take;
      if (doneOf(head)) queue.shift();
      // Avoid zero-progress loops from rounding.
      if (take <= 0) break;
    }
    cur = addDaysToKey(cur, 1);
    if (buckets.size >= maxDays) break;
  }

  for (const [date, byResId] of buckets) {
    for (const [resourceId, slot] of byResId) {
      const plannedMin = Math.max(1, Math.round(slot.min));
      if (plannedMin <= 0 || slot.unitIds.length === 0) continue;
      // Overall content span: video seconds and/or inclusive book pages.
      const videoSlices = slot.slices.filter((s) => s.unit.kind === "video");
      const pageSlices = slot.slices.filter((s) => s.unit.kind !== "video" && s.unit.startPage != null);
      const span: Pick<ProposedDayTask, "startSec" | "endSec" | "startPage" | "endPage"> = {};
      if (videoSlices.length > 0) {
        span.startSec = Math.floor(Math.min(...videoSlices.map((s) => s.from)));
        span.endSec = Math.ceil(Math.max(...videoSlices.map((s) => s.to)));
      }
      if (pageSlices.length > 0) {
        const from = Math.min(...pageSlices.map((s) => s.from));
        const to = Math.max(...pageSlices.map((s) => s.to));
        span.startPage = Math.floor(from) + 1;
        span.endPage = Math.ceil(to);
      }
      out.push({
        date,
        resourceId,
        unitIds: slot.unitIds,
        plannedMin,
        plannedRange: slicesRangeLabel(slot.slices),
        ...span,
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
