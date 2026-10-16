"use client";

import { Moon, Sparkles, Sun, Monitor } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useT } from "@/i18n";
import type { ThemePreference } from "@/domain/types";
import { useApp } from "@/lib/store/app-store";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { updatePreferences } = useApp();
  const { t } = useT();
  const [mounted, setMounted] = useState(false);
  // Standard next-themes guard: first paint must match the server.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  if (!mounted) return <Button variant="ghost" size="icon" aria-label="Toggle theme" disabled><Sun size={18} /></Button>;

  const cycle = () => {
    const next = (theme === "light" ? "playful" : theme === "playful" ? "dark" : theme === "dark" ? "system" : "light") as ThemePreference;
    // Write both stores so ThemeSync keeps them in agreement.
    setTheme(next);
    updatePreferences({ theme: next });
  };
  return (
    <Button variant="ghost" size="icon" onClick={cycle} aria-label={`${t.header.toggleTheme}: ${theme}. ${t.header.switchTo}`}>
      {theme === "dark" ? <Moon size={18} /> : theme === "light" ? <Sun size={18} /> : theme === "playful" ? <Sparkles size={18} /> : <Monitor size={18} />}
    </Button>
  );
}
