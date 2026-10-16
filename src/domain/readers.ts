import type { Habit } from "./types";

/** Deep link for habits that open a dedicated reader page (null = none). */
export function readerHref(h: Pick<Habit, "azkarKind" | "readerKind">): string | null {
  if (h.azkarKind) return `/azkar/${h.azkarKind}`;
  if (h.readerKind === "kahf") return "/kahf";
  if (h.readerKind === "zikr") return "/zikr";
  return null;
}
