"use client";

import "@fontsource/amiri-quran";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { todayKey } from "@/domain/dates";
import { KAHF_HABIT_ID, kahfCacheKey, parseKahfPayload, type KahfVerse } from "@/domain/kahf";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DeemaLoader } from "@/components/ui/deema-loader";

const ENDPOINT = "https://api.alquran.cloud/v1/surah/18/quran-uthmani";

function loadCached(): KahfVerse[] {
  try {
    const raw = window.localStorage.getItem(kahfCacheKey());
    if (!raw) return [];
    const data = JSON.parse(raw) as KahfVerse[];
    return Array.isArray(data) ? data.filter((v) => typeof v?.number === "number" && typeof v?.text === "string") : [];
  } catch {
    return [];
  }
}

type Phase = "loading" | "error" | "ready";

/**
 * Pure mushaf reader: the fixed Friday habit opens the full surah text.
 * No counters, no progress tracking — read, and mark the habit done
 * explicitly when finished.
 */
export default function KahfPage() {
  const { habits, completions, toggleHabitDate } = useApp();
  const { t, num } = useT();
  const today = todayKey();

  const habit = habits.find((h) => (h.readerKind === "kahf" || h.id === KAHF_HABIT_ID) && h.status === "active")
    ?? habits.find((h) => h.readerKind === "kahf" || h.id === KAHF_HABIT_ID);

  const [phase, setPhase] = useState<Phase>("loading");
  const [verses, setVerses] = useState<KahfVerse[]>([]);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhase("loading");
    fetch(ENDPOINT)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((json) => {
        if (cancelled) return;
        const list = parseKahfPayload(json);
        if (list.length === 0) throw new Error("empty");
        try {
          window.localStorage.setItem(kahfCacheKey(), JSON.stringify(list));
        } catch {
          // storage full/blocked — reading still works for this visit
        }
        setVerses(list);
        setStale(false);
        setPhase("ready");
      })
      .catch(() => {
        if (cancelled) return;
        const cached = loadCached();
        if (cached.length > 0) {
          setVerses(cached);
          setStale(true);
          setPhase("ready");
        } else {
          setPhase("error");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const habitDoneToday = habit != null && completions.some(
    (c) => c.habitId === habit.id && c.localDate === today && c.status === "completed",
  );

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Link href="/habits" aria-label={t.common.back} className="rounded-lg p-2 hover:bg-secondary">
          <ArrowLeft size={20} className="rtl:rotate-180" />
        </Link>
        <h2 className="font-display text-2xl font-black">{t.kahf.title}</h2>
        {phase === "ready" && (
          <span className="ms-auto text-xs font-bold tabular-nums text-muted-foreground">
            {num(verses.length)} {t.kahf.verses}
          </span>
        )}
      </div>

      {phase === "loading" && (
        <div className="flex justify-center py-16">
          <DeemaLoader />
        </div>
      )}

      {phase === "error" && (
        <EmptyState
          title={t.kahf.loadError}
          message={t.kahf.sourceNote}
          action={
            <Button size="sm" variant="accent" onClick={() => window.location.reload()}>
              {t.kahf.retry}
            </Button>
          }
        />
      )}

      {phase === "ready" && (
        <>
          {habitDoneToday ? (
            <Card className="border-primary">
              <CardContent className="pt-4 text-center">
                <p className="font-display text-lg font-bold">{t.kahf.allDoneTitle}</p>
                <p className="text-xs text-muted-foreground">{t.kahf.allDoneMsg}</p>
              </CardContent>
            </Card>
          ) : (
            habit && (
              <div className="flex justify-end">
                <Button
                  variant="accent"
                  onClick={() => toggleHabitDate(habit.id, today)}
                >
                  <Check size={16} /> {t.kahf.finishReading}
                </Button>
              </div>
            )
          )}
          <Card>
            <CardContent className="pt-6">
              <p dir="rtl" lang="ar" className="font-mushaf text-justify text-[21px] leading-[2.8]">
                {verses.map((v) => (
                  <span key={v.number} dir="auto">
                    {v.text}{" "}
                    <span className="whitespace-nowrap" style={{ unicodeBidi: "isolate" }} aria-hidden>
                      ﴿{num(v.number)}﴾
                    </span>{" "}
                  </span>
                ))}
              </p>
            </CardContent>
          </Card>
          <p className="pb-4 text-center text-[11px] text-muted-foreground">
            {stale ? t.kahf.offlineNote : t.kahf.sourceNote}
          </p>
        </>
      )}
    </div>
  );
}
