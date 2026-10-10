"use client";

import { useEffect } from "react";
import { useApp } from "@/lib/store/app-store";
import { isRTL } from "@/i18n";

/** Binds <html lang/dir> to the stored locale (client-side, post-hydration). */
export function LocaleSync() {
  const { preferences } = useApp();
  const locale = preferences.locale ?? "ar";

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRTL(locale) ? "rtl" : "ltr";
  }, [locale]);

  return null;
}
