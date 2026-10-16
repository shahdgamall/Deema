import { todayKey } from "./dates";
import type { AppState, Habit } from "./types";

export const KAHF_SEED_VERSION = 2;
export const KAHF_HABIT_ID = "seed-kahf";
export const KAHF_FRIDAY: Habit["activeDays"] = [5];

/** One verse of Surah Al-Kahf (api.alquran.cloud v1/surah/18/quran-uthmani). */
export interface KahfVerse {
  number: number;
  text: string;
}

export function parseKahfPayload(json: unknown): KahfVerse[] {
  if (typeof json !== "object" || json === null) return [];
  const data = (json as { data?: unknown }).data;
  if (typeof data !== "object" || data === null) return [];
  const ayahs = (data as { ayahs?: unknown }).ayahs;
  if (!Array.isArray(ayahs)) return [];
  return ayahs
    .filter(
      (a): a is { text: string; numberInSurah: number } =>
        typeof a === "object" &&
        a !== null &&
        typeof (a as { text?: unknown }).text === "string" &&
        typeof (a as { numberInSurah?: unknown }).numberInSurah === "number",
    )
    .map((a) => ({ number: a.numberInSurah, text: a.text.trim() }))
    .filter((a) => a.text.length > 0)
    .sort((a, b) => a.number - b.number);
}

/** localStorage key for the cached surah text (shared across days). */
export function kahfCacheKey(): string {
  return "deema-kahf-surah";
}

/** localStorage key for reading progress (fresh every Friday). */
export function kahfProgressKey(fridayDate: string): string {
  return `deema-kahf-${fridayDate}`;
}

function kahfHabit(today: string, now: number): Habit {
  return {
    id: KAHF_HABIT_ID,
    name: "سورة الكهف",
    description: undefined,
    icon: "📖",
    category: "قرآن",
    activeDays: [...KAHF_FRIDAY],
    startDate: today,
    requiredForStreak: true,
    readerKind: "kahf",
    status: "active",
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Seeds the Friday Al-Kahf habit exactly once (idempotent: fixed id,
 * guarded by seedVersion). Existing user data is never touched.
 */
export function ensureKahfSeeded(state: AppState, today: string = todayKey()): AppState {
  if (state.seedVersion >= KAHF_SEED_VERSION) return state;
  const seeded: Habit[] = state.habits.some((h) => h.id === KAHF_HABIT_ID)
    ? [...state.habits]
    : [...state.habits, kahfHabit(today, Date.now())];
  return { ...state, habits: seeded, seedVersion: KAHF_SEED_VERSION };
}
