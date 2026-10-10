"use client";

import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/** Compact AR/EN switch for the header. */
export function LocaleToggle({ className }: { className?: string }) {
  const { updatePreferences } = useApp();
  const { t, locale } = useT();
  return (
    <div className={cn("flex rounded-md border text-xs font-bold", className)} role="group" aria-label={t.settings.language}>
      {(["ar", "en"] as const).map((l) => (
        <button
          key={l}
          onClick={() => updatePreferences({ locale: l })}
          aria-pressed={locale === l}
          className={cn(
            "rounded px-2 py-1.5 transition-colors",
            locale === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {l === "ar" ? "ع" : "EN"}
        </button>
      ))}
    </div>
  );
}
