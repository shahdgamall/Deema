"use client";

import { ar } from "./ar";
import { en, type Dict } from "./en";
import type { Locale } from "@/domain/types";
import { useApp } from "@/lib/store/app-store";

export const dictionaries: Record<Locale, Dict> = { ar, en };

export function isRTL(locale: Locale): boolean {
  return locale === "ar";
}

/** Current dictionary from stored preferences. */
export function useT(): { t: Dict; locale: Locale; rtl: boolean } {
  const { preferences } = useApp();
  const locale = preferences.locale ?? "ar";
  return { t: dictionaries[locale], locale, rtl: isRTL(locale) };
}

export type { Dict };
