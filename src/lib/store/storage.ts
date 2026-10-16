import { defaultAppState, type AppState } from "@/domain/types";
import type { ZikrState } from "@/domain/zikr";

const STORAGE_KEY = "dailyos.v1"; // kept across the DailyOS→Deema rebrand so existing data survives

/** Parse + validate raw storage payload. Never throws; falls back to defaults. */
export function parseAppState(raw: string | null): AppState {
  const fresh = defaultAppState();
  if (!raw) return fresh;
  try {
    const data = JSON.parse(raw) as Partial<AppState>;
    if (typeof data !== "object" || data === null) return fresh;
    const zikr = data.zikr as Partial<ZikrState> | undefined;
    return {
      version: 1,
      seedVersion: typeof data.seedVersion === "number" ? data.seedVersion : 0,
      habits: Array.isArray(data.habits) ? data.habits : [],
      completions: Array.isArray(data.completions) ? data.completions : [],
      tasks: Array.isArray(data.tasks) ? data.tasks : [],
      notes: Array.isArray(data.notes) ? data.notes : [],
      timers: Array.isArray(data.timers) ? data.timers : [],
      sessions: Array.isArray(data.sessions) ? data.sessions : [],
      learningProjects: Array.isArray(data.learningProjects) ? data.learningProjects : [],
      learningResources: Array.isArray(data.learningResources) ? data.learningResources : [],
      learningUnits: Array.isArray(data.learningUnits) ? data.learningUnits : [],
      learningTasks: Array.isArray(data.learningTasks) ? data.learningTasks : [],
      zikr: {
        selected: typeof zikr?.selected === "string" && zikr.selected.length > 0
          ? zikr.selected
          : fresh.zikr.selected,
        counts: zikr?.counts != null && typeof zikr.counts === "object"
          ? Object.fromEntries(
            Object.entries(zikr.counts).filter(
              ([k, v]) => typeof k === "string" && typeof v === "number" && v >= 0,
            ),
          )
          : {},
      },
      preferences: {
        ...fresh.preferences,
        ...(typeof data.preferences === "object" && data.preferences !== null
          ? data.preferences
          : {}),
      },
    };
  } catch {
    return fresh;
  }
}

export function serializeAppState(state: AppState): string {
  return JSON.stringify(state);
}

export function loadAppState(): AppState {
  if (typeof window === "undefined") return defaultAppState();
  try {
    return parseAppState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return defaultAppState();
  }
}

/** Returns false when storage is unavailable or full (callers show an error). */
export function saveAppState(state: AppState): boolean {
  if (typeof window === "undefined") return true;
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeAppState(state));
    return true;
  } catch {
    return false;
  }
}

export function clearAppState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function exportAppState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

/** Import validated JSON; returns null when invalid. */
export function importAppState(json: string): AppState | null {
  try {
    const data = JSON.parse(json) as Partial<AppState>;
    if (typeof data !== "object" || data === null) return null;
    if (!Array.isArray(data.tasks) && !Array.isArray(data.habits)) return null;
    return parseAppState(json);
  } catch {
    return null;
  }
}
