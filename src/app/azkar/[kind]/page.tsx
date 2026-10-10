"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, RotateCcw } from "lucide-react";
import { todayKey } from "@/domain/dates";
import { parseAzkarPayload, type AzkarEntry } from "@/domain/azkar";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DeemaLoader } from "@/components/ui/deema-loader";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const ENDPOINT = "https://www.hisnmuslim.com/api/ar/27.json";

function progressKey(habitId: string, date: string): string {
  return `deema-azkar-${habitId}-${date}`;
}

function loadProgress(habitId: string, date: string): Record<number, number> {
  try {
    const raw = window.localStorage.getItem(progressKey(habitId, date));
    if (!raw) return {};
    const data = JSON.parse(raw) as Record<string, number>;
    return Object.fromEntries(
      Object.entries(data).filter(([, v]) => typeof v === "number" && v >= 0),
    ) as Record<number, number>;
  } catch {
    return {};
  }
}

type Phase = "loading" | "error" | "ready";

export default function AzkarPage() {
  const params = useParams<{ kind: string }>();
  const kind = params.kind === "evening" ? "evening" : "morning";
  const { habits, completions, toggleHabitDate } = useApp();
  const { t, num } = useT();
  const today = todayKey();

  const habit = habits.find((h) => h.azkarKind === kind && h.status === "active")
    ?? habits.find((h) => h.azkarKind === kind);

  const [phase, setPhase] = useState<Phase>("loading");
  const [entries, setEntries] = useState<AzkarEntry[]>([]);
  const [left, setLeft] = useState<Record<number, number>>({});

  useEffect(() => {
    let cancelled = false;
    // Fetch-reset pattern: entering loading state when the fetch (re)starts.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhase("loading");
    fetch(ENDPOINT)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((json) => {
        if (cancelled) return;
        const list = parseAzkarPayload(json);
        if (list.length === 0) throw new Error("empty");
        setEntries(list);
        if (habit) {
          const stored = loadProgress(habit.id, today);
          const init: Record<number, number> = {};
          for (const e of list) {
            const s = stored[e.id];
            init[e.id] = typeof s === "number" ? Math.min(s, e.repeat) : e.repeat;
          }
          setLeft(init);
        } else {
          setLeft(Object.fromEntries(list.map((e) => [e.id, e.repeat])));
        }
        setPhase("ready");
      })
      .catch(() => {
        if (!cancelled) setPhase("error");
      });
    return () => {
      cancelled = true;
    };
  }, [habit, today]);

  const persist = useCallback(
    (next: Record<number, number>) => {
      setLeft(next);
      if (habit) {
        try {
          window.localStorage.setItem(progressKey(habit.id, today), JSON.stringify(next));
        } catch {
          // storage full/blocked — progress still works for this visit
        }
      }
    },
    [habit, today],
  );

  const doneCount = useMemo(
    () => entries.filter((e) => (left[e.id] ?? e.repeat) <= 0).length,
    [entries, left],
  );
  const allDone = entries.length > 0 && doneCount === entries.length;
  const habitDoneToday = habit != null && completions.some(
    (c) => c.habitId === habit.id && c.localDate === today && c.status === "completed",
  );

  // Completing every counter completes the day's habit (once).
  useEffect(() => {
    if (allDone && habit && !habitDoneToday) toggleHabitDate(habit.id, today);
  }, [allDone, habit, habitDoneToday, today, toggleHabitDate]);

  const tap = (id: number) => {
    const cur = left[id] ?? entries.find((e) => e.id === id)?.repeat ?? 1;
    if (cur <= 0) return;
    persist({ ...left, [id]: cur - 1 });
  };

  const resetAll = () => {
    persist(Object.fromEntries(entries.map((e) => [e.id, e.repeat])));
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Link href="/habits" aria-label={t.common.back} className="rounded-lg p-2 hover:bg-secondary">
          <ArrowLeft size={20} className="rtl:rotate-180" />
        </Link>
        <h2 className="font-display text-2xl font-black">
          {kind === "morning" ? t.azkar.morningTitle : t.azkar.eveningTitle}
        </h2>
        {phase === "ready" && entries.length > 0 && (
          <span className="ms-auto text-xs font-bold tabular-nums text-muted-foreground">
            {num(doneCount)} {t.overview.of} {num(entries.length)} {t.azkar.progress}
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
          title={t.azkar.loadError}
          message={t.azkar.sourceNote}
          action={
            <Button size="sm" variant="accent" onClick={() => window.location.reload()}>
              {t.azkar.retry}
            </Button>
          }
        />
      )}

      {phase === "ready" && (
        <>
          {allDone && (
            <Card className="border-primary">
              <CardContent className="pt-4 text-center">
                <p className="font-display text-lg font-bold">{t.azkar.allDoneTitle}</p>
                <p className="text-xs text-muted-foreground">{t.azkar.allDoneMsg}</p>
              </CardContent>
            </Card>
          )}
          <Progress value={entries.length === 0 ? 0 : doneCount / entries.length} />
          <p className="text-xs text-muted-foreground">{t.azkar.tapHint}</p>
          <div className="flex justify-end">
            <Button size="sm" variant="outline" onClick={resetAll}>
              <RotateCcw size={14} /> {t.azkar.resetAll}
            </Button>
          </div>
          <div className="flex flex-col gap-3">
            {entries.map((e, i) => {
              const remaining = left[e.id] ?? e.repeat;
              const done = remaining <= 0;
              return (
                <button
                  key={e.id}
                  onClick={() => tap(e.id)}
                  aria-label={`${t.azkar.remaining} ${num(remaining)} ${t.azkar.times}`}
                  className={cn(
                    "rounded-2xl border bg-card p-4 text-start transition-all hover:shadow-md active:scale-[0.99]",
                    done && "opacity-55",
                  )}
                >
                  <span className="mb-2 flex items-center gap-2">
                    <Badge tone={done ? "success" : "accent"}>
                      {done ? t.azkar.done : `${t.azkar.remaining} ${num(remaining)}`}
                    </Badge>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {num(i + 1)} · ×{num(e.repeat)}
                    </span>
                    {done && <CheckCircle2 size={16} className="text-primary" aria-hidden />}
                  </span>
                  <span dir="auto" lang="ar" className="block text-[17px] font-medium leading-loose">
                    {e.text}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="pb-4 text-center text-[11px] text-muted-foreground">{t.azkar.sourceNote}</p>
        </>
      )}
    </div>
  );
}
