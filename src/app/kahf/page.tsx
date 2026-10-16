"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { todayKey } from "@/domain/dates";
import { KAHF_HABIT_ID, kahfCacheKey, kahfProgressKey, parseKahfPayload, type KahfVerse } from "@/domain/kahf";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DeemaLoader } from "@/components/ui/deema-loader";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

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

function loadProgress(friday: string): number {
  try {
    const raw = window.localStorage.getItem(kahfProgressKey(friday));
    const n = raw == null ? 0 : Number(JSON.parse(raw));
    return Number.isFinite(n) && n > 0 ? Math.min(110, Math.floor(n)) : 0;
  } catch {
    return 0;
  }
}

type Phase = "loading" | "error" | "ready";

export default function KahfPage() {
  const { habits, completions, toggleHabitDate } = useApp();
  const { t, num } = useT();
  const today = todayKey();

  const habit = habits.find((h) => (h.readerKind === "kahf" || h.id === KAHF_HABIT_ID) && h.status === "active")
    ?? habits.find((h) => h.readerKind === "kahf" || h.id === KAHF_HABIT_ID);

  const [phase, setPhase] = useState<Phase>("loading");
  const [verses, setVerses] = useState<KahfVerse[]>([]);
  const [stale, setStale] = useState(false);
  const [lastRead, setLastRead] = useState(0);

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
        setLastRead(loadProgress(today));
        setPhase("ready");
      })
      .catch(() => {
        if (cancelled) return;
        const cached = loadCached();
        if (cached.length > 0) {
          setVerses(cached);
          setStale(true);
          setLastRead(loadProgress(today));
          setPhase("ready");
        } else {
          setPhase("error");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [today]);

  const persist = (n: number) => {
    setLastRead(n);
    try {
      window.localStorage.setItem(kahfProgressKey(today), JSON.stringify(n));
    } catch {
      // storage full/blocked — progress still works for this visit
    }
  };

  const total = verses.length > 0 ? verses[verses.length - 1]!.number : 110;
  const allDone = verses.length > 0 && lastRead >= total;
  const habitDoneToday = habit != null && completions.some(
    (c) => c.habitId === habit.id && c.localDate === today && c.status === "completed",
  );

  // Finishing the surah completes the day's habit (once).
  useEffect(() => {
    if (allDone && habit && !habitDoneToday) toggleHabitDate(habit.id, today);
  }, [allDone, habit, habitDoneToday, today, toggleHabitDate]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Link href="/habits" aria-label={t.common.back} className="rounded-lg p-2 hover:bg-secondary">
          <ArrowLeft size={20} className="rtl:rotate-180" />
        </Link>
        <h2 className="font-display text-2xl font-black">{t.kahf.title}</h2>
        {phase === "ready" && (
          <span className="ms-auto text-xs font-bold tabular-nums text-muted-foreground">
            {num(lastRead)} {t.kahf.of} {num(total)} {t.kahf.ayah}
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
          {allDone && (
            <Card className="border-primary">
              <CardContent className="pt-4 text-center">
                <p className="font-display text-lg font-bold">{t.kahf.allDoneTitle}</p>
                <p className="text-xs text-muted-foreground">{t.kahf.allDoneMsg}</p>
              </CardContent>
            </Card>
          )}
          <Progress value={total === 0 ? 0 : lastRead / total} />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">{t.kahf.tapHint}</p>
            <Button size="sm" variant="outline" onClick={() => persist(0)}>
              <RotateCcw size={14} /> {t.kahf.resetProgress}
            </Button>
          </div>
          <Card>
            <CardContent className="pt-4">
              <p dir="rtl" lang="ar" className="text-justify text-[19px] font-normal leading-[2.6]">
                {verses.map((v) => {
                  const read = v.number <= lastRead;
                  return (
                    <button
                      key={v.number}
                      onClick={() => persist(v.number)}
                      aria-pressed={read}
                      aria-label={`${t.kahf.ayah} ${num(v.number)}`}
                      className={cn(
                        "rounded px-0.5 transition-colors hover:bg-secondary",
                        read ? "text-primary" : "text-foreground",
                      )}
                    >
                      <span dir="auto">{v.text}</span>{" "}
                      <span className="whitespace-nowrap font-bold text-primary" aria-hidden>
                        ۝{num(v.number)}
                      </span>{" "}
                    </button>
                  );
                })}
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
