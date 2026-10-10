import type { DigitShape } from "@/domain/types";

const ARABIC_INDIC = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

/**
 * Render digits per preference. Only digit characters convert — date keys,
 * clock times, countdowns and chart axes intentionally stay Latin.
 */
export function formatDigits(value: string | number, digits: DigitShape): string {
  const s = String(value);
  if (digits === "latn") return s;
  return s.replace(/[0-9]/g, (d) => ARABIC_INDIC[Number(d)] ?? d);
}
