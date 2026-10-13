import type { LearningResource, LearningUnit } from "../types";

export function unitIsComplete(unit: LearningUnit): boolean {
  return unit.completedAt != null;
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

function pagesOf(unit: LearningUnit): number {
  if (unit.startPage != null && unit.endPage != null && unit.endPage >= unit.startPage) {
    return unit.endPage - unit.startPage + 1;
  }
  return 0;
}

/**
 * Progress per resource. Page/video/unit measures are NEVER blended into a
 * single percentage — callers display each resource in its own measure.
 */
export function resourceProgress(resource: LearningResource, units: LearningUnit[]): ResourceProgress {
  const mine = units.filter((u) => u.resourceId === resource.id);
  const remainingMin = mine.filter((u) => !unitIsComplete(u)).reduce((a, u) => a + u.estMin, 0);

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

/** Remaining estimated study minutes across incomplete units. */
export function projectRemainingMin(units: LearningUnit[]): number {
  return units.filter((u) => !unitIsComplete(u)).reduce((a, u) => a + u.estMin, 0);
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
