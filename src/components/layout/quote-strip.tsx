"use client";

import { useMemo, useState } from "react";
import { Quote as QuoteIcon, RefreshCw } from "lucide-react";
import { ROTATION_WINDOW_MS, nextQuote, quoteForMoment, QUOTES } from "@/domain/quotes";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";

/** Deterministic quote for an explicit moment — stable within each 3-hour window. */
export function useRotatingQuote(now: number) {
  const [overrideId, setOverrideId] = useState<string | null>(null);
  const scheduled = useMemo(() => quoteForMoment(now), [now]);
  // Override clears when the 3h window rolls over.
  const windowIndex = Math.floor(now / ROTATION_WINDOW_MS);
  const quote = useMemo(() => {
    if (!overrideId) return scheduled;
    return QUOTES.find((q) => q.id === overrideId) ?? scheduled;
  }, [overrideId, scheduled]);
  return { quote, windowIndex, next: () => setOverrideId(nextQuote(quote.id).id) };
}

export function QuoteStrip() {
  const [now] = useState(() => Date.now());
  const { t } = useT();
  const { quote, next } = useRotatingQuote(now);
  return (
    <div className="flex items-start gap-2 rounded-xl bg-secondary px-3 py-2 text-xs">
      <QuoteIcon size={14} className="mt-0.5 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1">
        <p lang="ar" dir="rtl" className="truncate text-right font-medium" title={quote.arabicText}>
          {quote.arabicText}
        </p>
        <p dir="auto" className="truncate text-muted-foreground">
          “{quote.englishTranslation}” — {quote.scholar}
        </p>
      </div>
      <Button variant="ghost" size="icon" onClick={next} aria-label={t.quote.next} className="h-7 w-7 shrink-0">
        <RefreshCw size={14} />
      </Button>
    </div>
  );
}
