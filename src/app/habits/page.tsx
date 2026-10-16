"use client";

import { useState } from "react";
import Link from "next/link";
import { Archive, BookOpen, Flame, Pencil, Plus, Repeat2, Trash2 } from "lucide-react";
import { todayKey } from "@/domain/dates";
import { habitsForDate } from "@/domain/habits";
import { calculateStreak } from "@/domain/streak";
import { readerHref } from "@/domain/readers";
import { useApp } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { HabitDialog } from "@/components/habits/habit-dialog";
import { Heatmap } from "@/components/habits/heatmap";
import type { Habit } from "@/domain/types";

export default function HabitsPage() {
  const { habits, completions, toggleHabitDate, archiveHabit, deleteHabit, updateHabit } = useApp();
  const { t, num } = useT();
  const today = todayKey();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [deleting, setDeleting] = useState<Habit | null>(null);

  const rows = habitsForDate(habits, completions, today);
  const done = rows.filter((r) => r.state === "completed").length;
  const streak = calculateStreak(habits, completions, today);
  const active = habits.filter((h) => h.status === "active");
  const archived = habits.filter((h) => h.status === "archived");

  const verdictLabel =
    streak.todayVerdict === "success"
      ? t.overview.todayComplete
      : streak.todayVerdict === "pending"
        ? t.overview.todayInProgress
        : streak.todayVerdict === "failed"
          ? t.habits.todayMissed
          : t.habits.noHabitsTodayLbl;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-4 pt-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <Flame size={24} className="text-primary" aria-hidden />
          </span>
          {!streak.hasRequiredHabits ? (
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-bold">{t.habits.noStreakTitle}</p>
              <p className="text-xs text-muted-foreground">{t.habits.noStreakMsg}</p>
            </div>
          ) : (
            <div className="flex flex-1 flex-wrap items-center gap-5">
              <div>
                <p className="text-3xl font-black leading-none tabular-nums">{num(streak.current)}</p>
                <p className="text-[11px] text-muted-foreground">{t.habits.currentStreak}</p>
              </div>
              <div>
                <p className="text-3xl font-black leading-none tabular-nums">{num(streak.best)}</p>
                <p className="text-[11px] text-muted-foreground">{t.habits.bestStreak}</p>
              </div>
              <Badge tone={streak.todayVerdict === "success" ? "success" : "muted"}>{verdictLabel}</Badge>
            </div>
          )}
          <Button variant="accent" onClick={() => { setEditing(null); setDialogOpen(true); }}>
            <Plus size={16} /> {t.common.newHabit}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.habits.todayDoneOf} — {num(done)} {t.overview.of} {num(rows.length)} {t.habits.done}</CardTitle>
          {rows.length > 0 && <Progress value={rows.length ? done / rows.length : 0} />}
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {rows.length === 0 && (
            <p className="text-xs text-muted-foreground">{t.habits.nothingScheduled}</p>
          )}
          {rows.map(({ habit, state }) => (
            <label key={habit.id} className="flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm hover:bg-secondary">
              <input
                type="checkbox"
                checked={state === "completed"}
                onChange={() => toggleHabitDate(habit.id, today)}
                className="h-5 w-5 accent-primary"
                aria-label={`${t.habits.markDone} ${habit.name} ${state === "completed" ? t.habits.markNotDone : t.habits.asDone}`}
              />
              <span className="min-w-0 flex-1">
                <span dir="auto" className={`font-semibold ${state === "completed" ? "line-through opacity-60" : ""}`}>
                  {habit.icon ? `${habit.icon} ` : ""}{habit.name}
                </span>
                {habit.description && <span dir="auto" className="block truncate text-xs font-normal text-muted-foreground">{habit.description}</span>}
              </span>
              {(habit.azkarKind || habit.readerKind) && readerHref(habit) && (
                <Link
                  href={readerHref(habit)!}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`${habit.azkarKind ? t.azkar.read : habit.readerKind === "zikr" ? t.zikr.title : t.kahf.title} ${habit.name}`}
                  title={`${habit.azkarKind ? t.azkar.read : habit.readerKind === "zikr" ? t.zikr.title : t.kahf.title} ${habit.name}`}
                  className="shrink-0 rounded-md p-1.5 text-primary hover:bg-secondary"
                >
                  <BookOpen size={17} />
                </Link>
              )}
              {!habit.requiredForStreak && <Badge tone="muted">{t.common.optional}</Badge>}
            </label>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.habits.consistency}</CardTitle>
        </CardHeader>
        <CardContent>
          {active.filter((h) => h.requiredForStreak).length === 0 ? (
            <p className="text-xs text-muted-foreground">{t.habits.heatmapEmpty}</p>
          ) : (
            <Heatmap habits={habits} completions={completions} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.habits.allHabits} ({num(active.length)})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {active.length === 0 && (
            <EmptyState
              icon={Repeat2}
              title={t.habits.noHabitsYet}
              message={t.habits.noHabitsMsg}
              action={<Button size="sm" variant="accent" onClick={() => { setEditing(null); setDialogOpen(true); }}><Plus size={14} /> {t.common.newHabit}</Button>}
            />
          )}
          {active.map((h) => (
            <div key={h.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span dir="auto" className="font-semibold">{h.icon ? `${h.icon} ` : ""}{h.name}</span>
                <span className="block text-[11px] font-normal text-muted-foreground">
                  {h.activeDays.length === 0 ? t.habits.everyDay : `${num(h.activeDays.length)} ${t.habits.daysPerWeek}`} · {t.habits.from} {h.startDate}
                  {h.endDate ? ` ${t.habits.to} ${h.endDate}` : ""} · {h.requiredForStreak ? t.common.required : t.common.optional}
                </span>
              </span>
              <Button variant="ghost" size="icon" onClick={() => { setEditing(h); setDialogOpen(true); }} aria-label={`${t.common.edit} ${h.name}`}>
                <Pencil size={15} />
              </Button>
              {(h.azkarKind || h.readerKind) && readerHref(h) && (
                <Link
                  href={readerHref(h)!}
                  aria-label={`${h.azkarKind ? t.azkar.read : h.readerKind === "zikr" ? t.zikr.title : t.kahf.title} ${h.name}`}
                  title={`${h.azkarKind ? t.azkar.read : h.readerKind === "zikr" ? t.zikr.title : t.kahf.title} ${h.name}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md text-primary hover:bg-secondary"
                >
                  <BookOpen size={16} />
                </Link>
              )}
              <Button variant="ghost" size="icon" onClick={() => archiveHabit(h.id)} aria-label={`${t.habits.archiveAction} ${h.name}`}>
                <Archive size={15} />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setDeleting(h)} aria-label={`${t.common.delete} ${h.name}`}>
                <Trash2 size={15} />
              </Button>
            </div>
          ))}
          {archived.length > 0 && (
            <details className="mt-1 text-sm">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground">{t.habits.archivedTitle} ({num(archived.length)}) — {t.habits.archivedMsg}</summary>
              <div className="mt-2 flex flex-col gap-2">
                {archived.map((h) => (
                  <div key={h.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 opacity-60">
                    <span dir="auto" className="flex-1 font-semibold">{h.name}</span>
                    <Button variant="ghost" size="sm" onClick={() => updateHabit(h.id, { status: "active" })}>{t.common.restore}</Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleting(h)} aria-label={`${t.common.delete} ${h.name}`}>
                      <Trash2 size={15} />
                    </Button>
                  </div>
                ))}
              </div>
            </details>
          )}
        </CardContent>
      </Card>

      {dialogOpen && <HabitDialog open onClose={() => setDialogOpen(false)} editing={editing} />}
      <ConfirmDialog
        open={deleting != null}
        onClose={() => setDeleting(null)}
        title={t.habits.deleteTitle}
        message={deleting ? `“${deleting.name}” ${t.habits.deleteMsg}` : ""}
        onConfirm={() => deleting && deleteHabit(deleting.id)}
      />
    </div>
  );
}
