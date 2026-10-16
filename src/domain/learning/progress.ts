import { formatClock } from "./youtube";
import type { LearningResource, LearningUnit } from "../types";

export function unitIsComplete(unit: LearningUnit): boolean {
  return unit.completedAt != null;
}

/** Study-time multiplier over raw video length (pauses, notes). */
export function factorFor(resource?: LearningResource): number {
  const f = resource?.studyFactor ?? 1.5;
  return Math.min(3, Math.max(1, f));
}

/** Page count of a unit with a page range, else 0. */
export function pagesOf(unit: LearningUnit): number {
  if (unit.startPage != null && unit.endPage != null && unit.endPage >= unit.startPage) {
    return unit.endPage - unit.startPage + 1;
  }
  return 0;
}

/** Minutes needed for one page of a book-like unit. */
export function paceMinPerPage(unit: LearningUnit, resource?: LearningResource): number {
  if (resource?.minPerPage != null) return Math.min(30, Math.max(0.25, resource.minPerPage));
  const pages = pagesOf(unit);
  if (pages > 0 && unit.estMin > 0) return unit.estMin / pages;
  if (resource?.totalPages && resource.studyEstimateMin > 0) {
    return resource.studyEstimateMin / resource.totalPages;
  }
  return 2;
}

/**
 * Time-aware study minutes for one unit: real video length × factor,
 * or page count × pace. Falls back to the manual estimate.
 */
export function studyMinForUnit(unit: LearningUnit, resource?: LearningResource): number {
  if (unit.kind === "video" && unit.durationSec != null && unit.durationSec > 0) {
    return Math.max(1, Math.ceil((unit.durationSec / 60) * factorFor(resource)));
  }
  const pages = pagesOf(unit);
  if (pages > 0 && (unit.kind === "pages" || unit.kind === "chapter" || unit.kind === "section")) {
    return Math.max(1, Math.ceil(pages * paceMinPerPage(unit, resource)));
  }
  return unit.estMin;
}

/** Absolute content window of a video unit in seconds. */
export function videoWindow(unit: LearningUnit): { start: number; end: number } {
  const start = unit.startSec ?? 0;
  const end = unit.endSec ?? unit.durationSec ?? start;
  return { start: Math.max(0, start), end: Math.max(start, end) };
}

/** Resume cursor inside a video window (clamped). Defaults to the start. */
export function cursorSecOf(unit: LearningUnit): number {
  const { start, end } = videoWindow(unit);
  const c = unit.progressSec ?? start;
  return Math.min(end, Math.max(start, c));
}

/** Resume cursor: last fully-read page (defaults to just before the start). */
export function cursorPageOf(unit: LearningUnit): number {
  const start = (unit.startPage ?? 1) - 1;
  const end = unit.endPage ?? start;
  const c = unit.progressPage ?? start;
  return Math.min(end, Math.max(start, c));
}

/**
 * Record "stopped at" on a unit: sets the resume cursor (and clears it
 * when the stop point reaches the end). Pure — the store applies it.
 */
export function withStoppedPosition(
  unit: LearningUnit,
  stopped: { sec?: number; page?: number },
): LearningUnit {
  if (stopped.sec != null && unit.kind === "video") {
    const { end } = videoWindow(unit);
    const at = Math.max(0, stopped.sec);
    return { ...unit, progressSec: at >= end ? undefined : at };
  }
  if (stopped.page != null && unit.kind !== "video") {
    const end = unit.endPage ?? Number.POSITIVE_INFINITY;
    const at = Math.max(1, Math.floor(stopped.page));
    return { ...unit, progressPage: at >= end ? undefined : at };
  }
  return unit;
}

export function sliceRangeLabel(unit: LearningUnit, from: number, to: number): string {
  // Slash separators only: dots/colons inside numbers must never read as separators.
  if (unit.kind === "video") {
    return `${unit.title} / ${formatClock(from)} / ${formatClock(to)}`;
  }
  // Pages are inclusive: the last slice ends exactly on endPage, never past it.
  const end = unit.endPage ?? Math.round(to);
  const toLabel = to >= end - 1e-9 ? end : Math.floor(to);
  return `${unit.title} / ${Math.floor(from) + 1} / ${toLabel}`;
}

export type ResourceProgressKind = "pages" | "videos" | "units";

export interface ResourceProgress {
  resourceId: string;
  kind: ResourceProgressKind;
  done: number;
  total: number;
  /** 0..1, null when the total is unknown. */
  rate: number | null;
  remainingMin: number;
}

/**
 * Progress per resource. Page/video/unit measures are NEVER blended into a
 * single percentage — callers display each resource in its own measure.
 */
export function resourceProgress(resource: LearningResource, units: LearningUnit[]): ResourceProgress {
  const mine = units.filter((u) => u.resourceId === resource.id);
  const remainingMin = mine.filter((u) => !unitIsComplete(u)).reduce((a, u) => a + studyMinForUnit(u, resource), 0);

  if (resource.type === "pdf" || resource.type === "manual") {
    const withPages = mine.filter((u) => pagesOf(u) > 0);
    if (withPages.length > 0) {
      const done = withPages.filter(unitIsComplete).reduce((a, u) => a + pagesOf(u), 0);
      const total = withPages.reduce((a, u) => a + pagesOf(u), 0);
      const knownTotal = resource.totalPages ?? total;
      return { resourceId: resource.id, kind: "pages", done, total: knownTotal, rate: knownTotal > 0 ? Math.min(1, done / knownTotal) : null, remainingMin };
    }
    const done = mine.filter(unitIsComplete).length;
    return { resourceId: resource.id, kind: "units", done, total: mine.length, rate: mine.length > 0 ? done / mine.length : null, remainingMin };
  }

  // YouTube resources: videos completed vs total.
  const videos = mine.filter((u) => u.kind === "video");
  if (videos.length > 0 || resource.totalVideos != null) {
    const done = videos.filter(unitIsComplete).length;
    const total = resource.totalVideos ?? videos.length;
    return { resourceId: resource.id, kind: "videos", done, total, rate: total > 0 ? Math.min(1, done / total) : null, remainingMin };
  }
  const done = mine.filter(unitIsComplete).length;
  return { resourceId: resource.id, kind: "units", done, total: mine.length, rate: mine.length > 0 ? done / mine.length : null, remainingMin };
}

/** Remaining estimated study minutes across incomplete units (time-aware). */
export function projectRemainingMin(units: LearningUnit[], resources: LearningResource[] = []): number {
  const byRes = new Map(resources.map((r) => [r.id, r]));
  return units.filter((u) => !unitIsComplete(u)).reduce((a, u) => a + studyMinForUnit(u, byRes.get(u.resourceId)), 0);
}

export interface ProjectProgressSummary {
  remainingMin: number;
  completedUnits: number;
  totalUnits: number;
  unitRate: number | null;
  resources: ResourceProgress[];
}

export function projectProgressSummary(
  resources: LearningResource[],
  units: LearningUnit[],
): ProjectProgressSummary {
  const completedUnits = units.filter(unitIsComplete).length;
  return {
    remainingMin: projectRemainingMin(units),
    completedUnits,
    totalUnits: units.length,
    unitRate: units.length > 0 ? completedUnits / units.length : null,
    resources: resources.map((r) => resourceProgress(r, units)),
  };
}

/**
 * Suggest a corrected per-unit estimate when actual study speed diverges.
 * Returns null when the evidence is too thin (< 3 samples) or close enough.
 */
export function suggestEstimateCorrection(estMin: number, actualSamplesMin: number[]): number | null {
  if (actualSamplesMin.length < 3 || estMin <= 0) return null;
  const avg = actualSamplesMin.reduce((a, b) => a + b, 0) / actualSamplesMin.length;
  const drift = Math.abs(avg - estMin) / estMin;
  if (drift < 0.3) return null;
  return Math.max(1, Math.round((estMin + avg) / 2));
}
