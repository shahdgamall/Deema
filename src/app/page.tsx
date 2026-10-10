"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, CheckCircle2, Circle, Flame, Play, Timer } from "lucide-react";
import { todayKey } from "@/domain/dates";
import { dailyCompletionRate, habitsForDate } from "@/domain/habits";
import { calculateStreak } from "@/domain/streak";
import { formatDuration } from "@/domain/timers";
import { quoteForMoment } from "@/domain/quotes";
import { useApp } from "@/lib/store/app-store";
import { useQuickAdd } from "@/components/tasks/quick-add";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return "Good night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function OverviewPage() {
  const { habits, completions, tasks, timers, sessions, toggleHabitDate, toggleTaskComplete, createTimer, startTimer } =
    useApp();
  const { openAdd } = useQuickAdd();
  const today = todayKey();

  const habitRows = useMemo(() => habitsForDate(habits, completions, today), [habits, completions, today]);
  const rate = useMemo(() => dailyCompletionRate(habits, completions, today), [habits, completions, today]);
  const streak = useMemo(() => calculateStreak(habits, completions, today), [habits, completions, today]);
  const quote = useMemo(() => quoteForMoment(), []);

  const dayStart = useMemo(() => new Date(`${today}T00:00:00`).getTime(), [today]);
  const todaysSessions = sessions.filter((s) => s.startedAt >= dayStart);
  const focusSecToday = todaysSessions.reduce((a, s) => a + s.elapsedSec, 0);
  const running = timers.filter((t) => t.status === "running");

  const overdue = tasks.filter((t) => t.status !== "completed" && t.dueDate && t.dueDate < today);
  const dueToday = tasks.filter((t) => t.status !== "completed" && (!t.dueDate || t.dueDate === today));
  const upcoming = tasks.filter((t) => t.status !== "completed" && t.dueDate && t.dueDate > today).slice(0, 4);
  const doneToday = tasks.filter((t) => t.status === "completed").slice(0, 4);

  const focusOnTask = (taskId: string) => {
    const existing = timers.find((t) => t.taskId === taskId && (t.status === "idle" || t.status === "paused"));
    if (existing) {
      startTimer(existing.id);
    } else {
      const timer = createTimer({ taskId, mode: "focus" });
      startTimer(timer.id);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Welcome */}
      <section className="rounded-xl border bg-card p-4">
        <p className="text-xs text-muted-foreground">{greeting()}, here is your day.</p>
        <h2 className="mt-0.5 text-xl font-bold tracking-tight">
          {rate.total === 0 ? "Plan one small win today" : `${rate.done} of ${rate.total} habits done`}
        </h2>
        <p lang="ar" dir="rtl" className="mt-2 text-right text-sm">{quote.arabicText}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          “{quote.englishTranslation}” — {quote.scholar} <span className="opacity-70">({quote.source})</span>
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Today's habits */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Today&apos;s habits</CardTitle>
              <Link href="/habits" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                All habits <ArrowRight size={12} />
              </Link>
            </div>
            {rate.total > 0 && (
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {rate.done} of {rate.total} habits completed — {Math.round((rate.rate ?? 0) * 100)}%
              </p>
            )}
            {rate.total > 0 && <Progress value={rate.rate ?? 0} />}
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {habitRows.length === 0 && (
              <p className="text-xs text-muted-foreground">
                No habits scheduled today. <Link href="/habits" className="font-medium text-primary hover:underline">Create one</Link>.
              </p>
            )}
            {habitRows.map(({ habit, state }) => (
              <button
                key={habit.id}
                onClick={() => toggleHabitDate(habit.id, today)}
                aria-pressed={state === "completed"}
                className="flex items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-secondary"
              >
                {state === "completed" ? (
                  <CheckCircle2 size={20} className="shrink-0 text-primary" aria-hidden />
                ) : (
                  <Circle size={20} className="shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span className="min-w-0 flex-1">
                  <span className={state === "completed" ? "font-medium line-through opacity-70" : "font-medium"}>
                    {habit.icon ? `${habit.icon} ` : ""}{habit.name}
                  </span>
                  {habit.category && <span className="ml-2 text-[11px] text-muted-foreground">{habit.category}</span>}
                </span>
                {!habit.requiredForStreak && <Badge tone="muted">optional</Badge>}
              </button>
            ))}
          </CardContent>
        </Card>

        {/* Today's tasks */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Today&apos;s tasks</CardTitle>
              <Link href="/tasks" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                All tasks <ArrowRight size={12} />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {overdue.length > 0 && (
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-destructive">Overdue</p>
                {overdue.slice(0, 3).map((t) => (
                  <TaskRow key={t.id} taskId={t.id} title={t.title} priority={t.priority} completed={false}
                    onToggle={() => toggleTaskComplete(t.id)} onFocus={() => focusOnTask(t.id)} />
                ))}
              </div>
            )}
            {dueToday.length === 0 && overdue.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Nothing due today. <button onClick={openAdd} className="font-medium text-primary hover:underline">Add a task</button>.
              </p>
            ) : (
              dueToday.slice(0, 5).map((t) => (
                <TaskRow key={t.id} taskId={t.id} title={t.title} priority={t.priority} completed={false}
                  onToggle={() => toggleTaskComplete(t.id)} onFocus={() => focusOnTask(t.id)} />
              ))
            )}
            {upcoming.length > 0 && (
              <p className="text-[11px] text-muted-foreground">{upcoming.length} upcoming · {doneToday.length} completed</p>
            )}
          </CardContent>
        </Card>

        {/* Focus summary */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Focus today</CardTitle>
              <Link href="/focus" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                Open focus <ArrowRight size={12} />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tabular-nums">{formatDuration(focusSecToday)}</span>
              <span className="text-xs text-muted-foreground">{todaysSessions.length} session{todaysSessions.length === 1 ? "" : "s"}</span>
            </div>
            {running.length > 0 ? (
              <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
                <Timer size={14} className="text-accent" /> {running.length} timer{running.length === 1 ? "" : "s"} running
              </p>
            ) : (
              <Link
                href="/focus"
                className="inline-flex h-8 w-fit items-center gap-2 rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:opacity-90"
              >
                <Play size={14} /> Start focusing
              </Link>
            )}
          </CardContent>
        </Card>

        {/* Streak summary */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Streak</CardTitle>
              <Link href="/habits" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                Heatmap <ArrowRight size={12} />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {!streak.hasRequiredHabits ? (
              <p className="text-xs text-muted-foreground">
                Mark a habit as “required for streak” to start your streak. <Link href="/habits" className="font-medium text-primary hover:underline">Set it up</Link>.
              </p>
            ) : (
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Flame size={28} className="text-accent" aria-hidden />
                  <div>
                    <p className="text-2xl font-bold leading-none">{streak.current}</p>
                    <p className="text-[11px] text-muted-foreground">day streak</p>
                  </div>
                </div>
                <div>
                  <p className="text-2xl font-bold leading-none">{streak.best}</p>
                  <p className="text-[11px] text-muted-foreground">best</p>
                </div>
                <Badge tone={streak.todayVerdict === "success" ? "success" : "muted"}>
                  {streak.todayVerdict === "success" ? "Today complete" : streak.todayVerdict === "pending" ? "Today in progress" : streak.todayVerdict}
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function TaskRow({
  title,
  priority,
  onToggle,
  onFocus,
}: {
  taskId: string;
  title: string;
  priority: string;
  completed: boolean;
  onToggle: () => void;
  onFocus: () => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
      <button onClick={onToggle} aria-label={`Complete ${title}`} className="shrink-0">
        <Circle size={18} className="text-muted-foreground" />
      </button>
      <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
      <Badge tone={priority === "high" ? "warn" : priority === "medium" ? "default" : "muted"}>{priority}</Badge>
      <button onClick={onFocus} aria-label={`Focus on ${title}`} className="shrink-0 rounded-md p-1 hover:bg-secondary">
        <Play size={15} className="text-primary" />
      </button>
    </div>
  );
}
