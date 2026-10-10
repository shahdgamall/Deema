import { addDays, format, parseISO, startOfDay } from "date-fns";
import { ar as arLocale } from "date-fns/locale";
import type { Weekday } from "./types";

/** Local calendar date key YYYY-MM-DD for the given instant. */
export function toLocalDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseLocalDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function weekdayOf(key: string): Weekday {
  return parseLocalDateKey(key).getDay() as Weekday;
}

/** Add n days to a local date key. */
export function addDaysToKey(key: string, n: number): string {
  return toLocalDateKey(addDays(parseLocalDateKey(key), n));
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const d = parseLocalDateKey(key);
  return !Number.isNaN(d.getTime());
}

/** Inclusive list of date keys between start and end (caps at 800 days). */
export function dateKeysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  let cur = start;
  for (let i = 0; i < 800 && cur <= end; i++) {
    out.push(cur);
    cur = addDaysToKey(cur, 1);
  }
  return out;
}

export function todayKey(now = new Date()): string {
  return toLocalDateKey(now);
}

export function formatDisplayDate(key: string, locale?: "ar" | "en"): string {
  try {
    return format(parseISO(`${key}T12:00:00`), "EEE, MMM d", {
      locale: locale === "ar" ? arLocale : undefined,
    });
  } catch {
    return key;
  }
}

export function startOfToday(): number {
  return startOfDay(new Date()).getTime();
}
