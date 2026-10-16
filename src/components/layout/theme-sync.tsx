"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";
import { useApp } from "@/lib/store/app-store";

/**
 * Single source of truth: the stored preference drives next-themes.
 * Settings and the header toggle both write preferences; this applies
 * the value on mount and on change (including cross-tab updates), so the
 * applied theme can never disagree with what Settings shows.
 */
export function ThemeSync() {
  const { preferences } = useApp();
  const { setTheme } = useTheme();
  const theme = preferences.theme ?? "system";

  useEffect(() => {
    setTheme(theme);
  }, [theme, setTheme]);

  return null;
}
