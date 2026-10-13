/** Client-side throttling for encouragement pop-ups (outside AppState JSON). */

const KEY = "deema-encourage-last";

type LastMap = Record<string, number>;

function readAll(): LastMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as Record<string, unknown>;
    const out: LastMap = {};
    for (const [k, v] of Object.entries(data)) {
      if (typeof v === "number") out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export function lastShownAt(tone: string): number | null {
  const v = readAll()[tone];
  return typeof v === "number" ? v : null;
}

export function markShown(tone: string, now: number = Date.now()): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [tone]: now }));
  } catch {
    // ignore — encouragement is best-effort
  }
}

export function lastStudyDay(sessions: { startedAt: number }[]): number | null {
  if (sessions.length === 0) return null;
  return Math.max(...sessions.map((s) => s.startedAt));
}
