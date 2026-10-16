import { todayKey } from "./dates";
import type { AppState, Habit } from "./types";

export const KAHF_SEED_VERSION = 2;
export const KAHF_HABIT_ID = "seed-kahf";
export const KAHF_FRIDAY: Habit["activeDays"] = [5];

/** One verse of Surah Al-Kahf (api.alquran.cloud v1/surah/18/quran-uthmani). */
export interface KahfVerse {
  number: number;
  text: string;
  /** Printed mushaf page (293–304 for this surah), when provided. */
  page: number | null;
  /** Global ayah number (2141–2250 for this surah) — keys verse audio. */
  global: number | null;
}

export interface KahfSurah {
  /** Bismillah lifted out of verse 1 for the opening heading. */
  bismillah: string | null;
  verses: KahfVerse[];
}

export function parseKahfPayload(json: unknown): KahfSurah {
  const empty: KahfSurah = { bismillah: null, verses: [] };
  if (typeof json !== "object" || json === null) return empty;
  const data = (json as { data?: unknown }).data;
  if (typeof data !== "object" || data === null) return empty;
  const ayahs = (data as { ayahs?: unknown }).ayahs;
  if (!Array.isArray(ayahs)) return empty;
  const verses = ayahs
    .filter(
      (a): a is { text: string; numberInSurah: number; number?: unknown; page?: unknown } =>
        typeof a === "object" &&
        a !== null &&
        typeof (a as { text?: unknown }).text === "string" &&
        typeof (a as { numberInSurah?: unknown }).numberInSurah === "number",
    )
    .map((a) => ({
      number: a.numberInSurah,
      text: (a.text as string).trim(),
      page: typeof a.page === "number" ? a.page : null,
      global: typeof a.number === "number" ? a.number : null,
    }))
    .filter((a) => a.text.length > 0)
    .sort((a, b) => a.number - b.number);
  if (verses.length === 0) return empty;
  // The edition bakes the Bismillah into verse 1 — lift it out so it can
  // stand alone as the opening heading, exactly as printed.
  let bismillah: string | null = null;
  const first = verses[0]!;
  if (first.number === 1) {
    // Diacritic-insensitive: combining order varies by source.
    const bare = (s: string) => s.replace(/[ً-ٰٟ]/g, "");
    const parts = first.text.split(/\s+/);
    const rest = parts.slice(4).join(" ");
    if (bare(parts[0] ?? "").startsWith("بسم") && rest.length > 0) {
      bismillah = parts.slice(0, 4).join(" ");
      first.text = rest;
    }
  }
  return { bismillah, verses };
}

/** Group verses into mushaf pages (falls back to one page when unpaged). */
export function groupVersesByPage(verses: KahfVerse[]): { page: number | null; verses: KahfVerse[] }[] {
  const groups: { page: number | null; verses: KahfVerse[] }[] = [];
  for (const v of verses) {
    const last = groups[groups.length - 1];
    if (last && last.page === v.page) last.verses.push(v);
    else groups.push({ page: v.page, verses: [v] });
  }
  return groups;
}

/** localStorage key for the cached surah text (shared across days). */
export function kahfCacheKey(): string {
  return "deema-kahf-surah";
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
