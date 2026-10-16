import { todayKey } from "./dates";
import type { AppState, Habit } from "./types";

export const ZIKR_SEED_VERSION = 3;
export const ZIKR_SALAWAT_ID = "seed-salawat-1000";
export const ZIKR_FRIDAY: Habit["activeDays"] = [5];

/** Friday pledge: one thousand salawat. */
export const SALAWAT_TEXT = "اللهم صل على محمد وعلى آل محمد";
export const SALAWAT_TARGET = 1000;

/** Default list, mirroring the Subh extension menu plus the Friday pledge. */
export const DEFAULT_ZIKR: string[] = [
  "سبحان الله وبحمده",
  "الحمد لله",
  "لا إله إلا الله",
  "الله اكبر",
  "لا حول ولا قوة إلا بالله",
  "أستغفر الله",
  "لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير",
  "اللهم صل وسلم وبارك على سيدنا محمد",
  SALAWAT_TEXT,
];

export interface ZikrState {
  selected: string;
  /** Per-zikr saved counters, keyed by the zikr text. */
  counts: Record<string, number>;
}

export function defaultZikrState(): ZikrState {
  return { selected: DEFAULT_ZIKR[0]!, counts: {} };
}

export function countOf(state: ZikrState, text: string): number {
  return state.counts[text] ?? 0;
}

/** One tap on the counter button. */
export function tapZikr(state: ZikrState, text: string): ZikrState {
  return { ...state, counts: { ...state.counts, [text]: countOf(state, text) + 1 } };
}

/** Reset a single zikr's counter (other counters are untouched). */
export function resetZikr(state: ZikrState, text: string): ZikrState {
  if ((state.counts[text] ?? 0) === 0) return state;
  return { ...state, counts: { ...state.counts, [text]: 0 } };
}

export function selectZikr(state: ZikrState, text: string): ZikrState {
  if (state.selected === text) return state;
  return { ...state, selected: text };
}

function salawatHabit(today: string, now: number): Habit {
  return {
    id: ZIKR_SALAWAT_ID,
    name: "الصلاة على النبي ﷺ",
    description: `ورد الجمعة: ${SALAWAT_TARGET} مرة`,
    icon: "🤲",
    category: "أذكار",
    activeDays: [...ZIKR_FRIDAY],
    startDate: today,
    requiredForStreak: true,
    readerKind: "zikr",
    status: "active",
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Seeds the Friday 1000-salawat habit exactly once (idempotent: fixed id,
 * guarded by seedVersion). Existing user data is never touched.
 */
export function ensureZikrSeeded(state: AppState, today: string = todayKey()): AppState {
  if (state.seedVersion >= ZIKR_SEED_VERSION) return state;
  const seeded: Habit[] = state.habits.some((h) => h.id === ZIKR_SALAWAT_ID)
    ? [...state.habits]
    : [...state.habits, salawatHabit(today, Date.now())];
  return { ...state, habits: seeded, seedVersion: ZIKR_SEED_VERSION };
}
