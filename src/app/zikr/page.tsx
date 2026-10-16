"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { todayKey } from "@/domain/dates";
import {
  DEFAULT_ZIKR,
  SALAWAT_TARGET,
  SALAWAT_TEXT,
  ZIKR_SALAWAT_ID,
  countOf,
} from "@/domain/zikr";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

/**
 * Tasbih counter ported from the Subh extension: one selected zikr at a
 * time, every zikr keeps its own saved counter. Reaching the 1000-salawat
 * Friday pledge completes its habit automatically, like the azkar reader.
 */
export default function ZikrPage() {
  const {
    habits,
    completions,
    toggleHabitDate,
    zikr,
    tapZikr,
    resetZikrCount,
    selectZikr,
  } = useApp();
  const { t, num } = useT();
  const today = todayKey();

  const selected = DEFAULT_ZIKR.includes(zikr.selected) ? zikr.selected : DEFAULT_ZIKR[0]!;
  const count = countOf(zikr, selected);
  const isPledge = selected === SALAWAT_TEXT;
  const pledgeDone = isPledge && count >= SALAWAT_TARGET;

  const habit = habits.find((h) => h.id === ZIKR_SALAWAT_ID && h.status === "active")
    ?? habits.find((h) => h.id === ZIKR_SALAWAT_ID);
  const habitDoneToday = habit != null && completions.some(
    (c) => c.habitId === habit.id && c.localDate === today && c.status === "completed",
  );

  // Completing the pledge completes the Friday habit (once).
  useEffect(() => {
    if (pledgeDone && habit && !habitDoneToday) toggleHabitDate(habit.id, today);
  }, [pledgeDone, habit, habitDoneToday, today, toggleHabitDate]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Link href="/habits" aria-label={t.common.back} className="rounded-lg p-2 hover:bg-secondary">
          <ArrowLeft size={20} className="rtl:rotate-180" />
        </Link>
        <h2 className="font-display text-2xl font-black">{t.zikr.title}</h2>
      </div>

      {pledgeDone && (
        <Card className="border-primary">
          <CardContent className="pt-4 text-center">
            <p className="font-display text-lg font-bold">{t.zikr.pledgeDoneTitle}</p>
            <p className="text-xs text-muted-foreground">{t.zikr.pledgeDoneMsg}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="flex flex-col items-center gap-4 pt-6">
          <p dir="auto" lang="ar" className="text-center text-2xl font-bold leading-[2]">
            {selected}
          </p>
          <p className="font-display text-7xl font-black tabular-nums" aria-live="polite">
            {num(count)}
          </p>
          {isPledge && (
            <div className="w-full max-w-xs">
              <Progress value={Math.min(1, count / SALAWAT_TARGET)} />
              <p className="mt-1 text-center text-[11px] tabular-nums text-muted-foreground">
                {num(count)} / {num(SALAWAT_TARGET)}
              </p>
            </div>
          )}
          <div className="flex items-center gap-3">
            <button
              onClick={() => tapZikr(selected)}
              aria-label={t.zikr.tap}
              className="flex h-36 w-36 items-center justify-center rounded-full bg-primary text-2xl font-black text-primary-foreground shadow-xl transition-transform hover:opacity-90 active:scale-95"
            >
              {t.zikr.tap}
            </button>
          </div>
          <Button size="sm" variant="outline" onClick={() => resetZikrCount(selected)}>
            <RotateCcw size={14} /> {t.zikr.reset}
          </Button>
        </CardContent>
      </Card>

      <p className="text-sm font-bold">{t.zikr.choose}</p>
      <div className="flex flex-col gap-2">
        {DEFAULT_ZIKR.map((z) => {
          const c = countOf(zikr, z);
          const active = z === selected;
          return (
            <button
              key={z}
              onClick={() => selectZikr(z)}
              aria-pressed={active}
              className={cn(
                "flex items-center gap-3 rounded-2xl border bg-card p-3 text-start transition-all hover:shadow-md active:scale-[0.99]",
                active ? "border-primary" : "opacity-80",
              )}
            >
              <span dir="auto" lang="ar" className="min-w-0 flex-1 text-[15px] leading-[1.9]">
                {z}
              </span>
              <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs font-black tabular-nums text-secondary-foreground">
                {num(c)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
