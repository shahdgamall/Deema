import { todayKey } from "./dates";
import type { AppState, Habit } from "./types";

export const AZKAR_SEED_VERSION = 1;

/** Raw Hisn-Muslim entry (api/ar/27.json covers morning + evening wordings). */
export interface AzkarEntry {
  id: number;
  text: string;
  repeat: number;
}

export function parseAzkarPayload(json: unknown): AzkarEntry[] {
  if (typeof json !== "object" || json === null) return [];
  const values = Object.values(json as Record<string, unknown>);
  const list = values.find(Array.isArray);
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (e): e is { ID: number; ARABIC_TEXT: string; REPEAT: number } =>
        typeof e === "object" &&
        e !== null &&
        typeof (e as { ID?: unknown }).ID === "number" &&
        typeof (e as { ARABIC_TEXT?: unknown }).ARABIC_TEXT === "string",
    )
    .map((e) => ({
      id: e.ID,
      text: (e.ARABIC_TEXT as string).trim(),
      repeat: typeof e.REPEAT === "number" && e.REPEAT > 0 ? Math.floor(e.REPEAT) : 1,
    }))
    .filter((e) => e.text.length > 0);
}

function azkarHabit(
  id: string,
  name: string,
  kind: "morning" | "evening",
  today: string,
  now: number,
): Habit {
  return {
    id,
    name,
    description: undefined,
    icon: "🌅",
    category: "أذكار",
    activeDays: [],
    startDate: today,
    requiredForStreak: true,
    azkarKind: kind,
    status: "active",
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Seeds the two default azkar habits exactly once (idempotent: fixed ids,
 * guarded by seedVersion). Existing user data is never touched.
 */
export function ensureAzkarSeeded(state: AppState, today: string = todayKey()): AppState {
  if (state.seedVersion >= AZKAR_SEED_VERSION) return state;
  const now = Date.now();
  const seeded: Habit[] = [...state.habits];
  if (!seeded.some((h) => h.id === "seed-azkar-morning")) {
    seeded.push(azkarHabit("seed-azkar-morning", "أذكار الصباح", "morning", today, now));
  }
  if (!seeded.some((h) => h.id === "seed-azkar-evening")) {
    seeded.push({ ...azkarHabit("seed-azkar-evening", "أذكار المساء", "evening", today, now), icon: "🌙" });
  }
  return { ...state, habits: seeded, seedVersion: AZKAR_SEED_VERSION };
}
