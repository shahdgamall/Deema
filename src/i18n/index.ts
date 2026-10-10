"use client";

import { ar } from "./ar";
import { en, type Dict } from "./en";
import type { Locale } from "@/domain/types";
import { useApp } from "@/lib/store/app-store";
import { formatDigits } from "./format";

export const dictionaries: Record<Locale, Dict> = { ar, en };

export function isRTL(locale: Locale): boolean {
  return locale === "ar";
}

/** Current dictionary + digit formatter from stored preferences. */
export function useT(): {
  t: Dict;
  locale: Locale;
  rtl: boolean;
  num: (value: string | number) => string;
} {
  const { preferences } = useApp();
  const locale = preferences.locale ?? "ar";
  const digits = preferences.digits ?? "arab";
  return {
    t: dictionaries[locale],
    locale,
    rtl: isRTL(locale),
    num: (value: string | number) => formatDigits(value, digits),
  };
}

export type { Dict };
