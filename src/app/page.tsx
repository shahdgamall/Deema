"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { ArrowRight, BookOpen, CheckCircle2, Circle, Flame, Play, Timer } from "lucide-react";
import { todayKey } from "@/domain/dates";
import { dailyCompletionRate, habitsForDate } from "@/domain/habits";
import { calculateStreak } from "@/domain/streak";
import { readerHref } from "@/domain/readers";
import { formatDuration } from "@/domain/timers";
import { quoteForMoment } from "@/domain/quotes";
import { useApp } from "@/lib/store/app-store";
import { useQuickAdd } from "@/components/tasks/quick-add";
import { useT } from "@/i18n";
import { Heatmap } from "@/components/habits/heatmap";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

function greetingKey(now = new Date()): "greetingMorning" | "greetingAfternoon" | "greetingEvening" | "greetingNight" {
  const h = now.getHours();
  if (h < 5) return "greetingNight";
  if (h < 12) return "greetingMorning";
  if (h < 18) return "greetingAfternoon";
  return "greetingEvening";
}

export default function OverviewPage() {
  const { habits, completions, tasks, timers, sessions, learningTasks, learningProjects, toggleHabitDate, toggleTaskComplete, createTimer, startTimer, attachLearningToTimer } =
    useApp();
  const { t, num } = useT();
  const router = useRouter();
  const { openAdd } = useQuickAdd();
  const today = todayKey();

  const habitRows = useMemo(() => habitsForDate(habits, completions, today), [habits, completions, today]);
  const rate = useMemo(() => dailyCompletionRate(habits, completions, today), [habits, completions, today]);
  const streak = useMemo(() => calculateStreak(habits, completions, today), [habits, completions, today]);
  const quote = useMemo(() => quoteForMoment(), []);

  const dayStart = useMemo(() => new Date(`${today}T00:00:00`).getTime(), [today]);
  const todaysSessions = sessions.filter((s) => s.startedAt >= dayStart);
  const focusSecToday = todaysSessions.reduce((a, s) => a + s.elapsedSec, 0);
  const running = timers.filter((tm) => tm.status === "running");

  const overdue = tasks.filter((x) => x.status !== "completed" && x.dueDate && x.dueDate < today);
  const dueToday = tasks.filter((x) => x.status !== "completed" && (!x.dueDate || x.dueDate === today));
  const upcoming = tasks.filter((x) => x.status !== "completed" && x.dueDate && x.dueDate > today).slice(0, 4);
  const doneToday = tasks.filter((x) => x.status === "completed").slice(0, 4);

  const focusOnTask = (taskId: string) => {
    // Reuse an idle/paused timer for the task (startTimer also resumes),
    // then open its fullscreen session already running.
    const lt = learningTasks.find((x) => x.taskId === taskId);
    const existing = timers.find((x) => x.taskId === taskId && (x.status === "idle" || x.status === "paused"));
    if (existing) {
      if (lt) attachLearningToTimer(existing.id, { learningTaskId: lt.id, projectId: lt.projectId, resourceId: lt.resourceId });
      startTimer(existing.id);
      router.push(`/focus/session/${existing.id}`);
    } else {
      const timer = createTimer({ taskId, mode: "focus", learningTaskId: lt?.id, projectId: lt?.projectId, resourceId: lt?.resourceId });
      startTimer(timer.id);
      router.push(`/focus/session/${timer.id}`);
    }
  };

  const todaysLearning = learningTasks.filter((lt) => lt.scheduledDate === today);
  const learningPlannedMin = todaysLearning.reduce((a, x) => a + x.plannedMin, 0);

  return (
    <div className="flex flex-col gap-4">
      {/* Welcome */}
      <section className="rounded-xl border bg-card p-4 sm:p-5">
        <p className="text-xs font-medium text-muted-foreground">{t.overview[greetingKey()]}, {t.overview.daySubtitle}</p>
        <h2 className="font-display mt-1 text-2xl font-black tracking-tight sm:text-3xl">
          {rate.total === 0 ? t.overview.planWin : `${num(rate.done)} ${t.overview.of} ${num(rate.total)} ${t.overview.habitsDone}`}
        </h2>
        <p lang="ar" dir="rtl" className="mt-3 border-s-2 border-primary ps-3 text-right text-[15px] font-medium leading-relaxed">{quote.arabicText}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          “{quote.englishTranslation}” — {quote.scholar} <span className="opacity-70">({quote.source})</span>
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Today's habits */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t.overview.todaysHabits}</CardTitle>
              <Link href="/habits" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                {t.overview.allHabits} <ArrowRight size={12} className="rtl:rotate-180" />
              </Link>
            </div>
            {rate.total > 0 && (
              <p className="text-sm font-semibold tabular-nums" aria-live="polite">
                {num(rate.done)} {t.overview.of} {num(rate.total)} {t.overview.habitsDone} — {num(Math.round((rate.rate ?? 0) * 100))}% {t.overview.completedPct}
              </p>
            )}
            {rate.total > 0 && <Progress value={rate.rate ?? 0} />}
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {habitRows.length === 0 && (
              <p className="text-xs text-muted-foreground">
                {t.overview.noHabitsToday} <Link href="/habits" className="font-medium text-primary hover:underline">{t.overview.createOne}</Link>.
              </p>
            )}
            {habitRows.map(({ habit, state }) => (
              <button
                key={habit.id}
                onClick={() => toggleHabitDate(habit.id, today)}
                aria-pressed={state === "completed"}
                className="flex items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-secondary rtl:text-right"
              >
                {state === "completed" ? (
                  <CheckCircle2 size={20} className="shrink-0 text-primary" aria-hidden />
                ) : (
                  <Circle size={20} className="shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span className="min-w-0 flex-1">
                  <span dir="auto" className={state === "completed" ? "font-medium line-through opacity-70" : "font-semibold"}>
                    {habit.icon ? `${habit.icon} ` : ""}{habit.name}
                  </span>
                  {habit.category && <span className="ms-2 text-[11px] font-normal text-muted-foreground">{habit.category}</span>}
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
              </button>
            ))}
          </CardContent>
        </Card>

        {/* Today's tasks */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t.overview.todaysTasks}</CardTitle>
              <Link href="/tasks" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                {t.overview.allTasks} <ArrowRight size={12} className="rtl:rotate-180" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {overdue.length > 0 && (
              <div>
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-destructive">{t.overview.overdue}</p>
                {overdue.slice(0, 3).map((x) => (
                  <TaskRow key={x.id} title={x.title} priority={x.priority}
                    onToggle={() => toggleTaskComplete(x.id)} onFocus={() => focusOnTask(x.id)} />
                ))}
              </div>
            )}
            {dueToday.length === 0 && overdue.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {t.overview.nothingDue} <button onClick={openAdd} className="font-medium text-primary hover:underline">{t.common.addTask}</button>.
              </p>
            ) : (
              dueToday.slice(0, 5).map((x) => (
                <TaskRow key={x.id} title={x.title} priority={x.priority}
                  onToggle={() => toggleTaskComplete(x.id)} onFocus={() => focusOnTask(x.id)} />
              ))
            )}
            {upcoming.length > 0 && (
              <p className="text-[11px] text-muted-foreground">{upcoming.length} {t.overview.upcomingNC} · {doneToday.length} {t.overview.completedN}</p>
            )}
          </CardContent>
        </Card>

        {/* Today's learning plan */}
        {todaysLearning.length > 0 && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{t.learn.todayPlan}</CardTitle>
                <Link href="/learn" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                  {t.learn.title} <ArrowRight size={12} className="rtl:rotate-180" />
                </Link>
              </div>
              <p className="text-xs tabular-nums text-muted-foreground">
                {num(learningPlannedMin)} {t.learn.totalPlanned} · {num(todaysLearning.filter((lt) => tasks.find((x) => x.id === lt.taskId)?.status !== "completed").length)} {t.learn.totalRemaining}
              </p>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {todaysLearning.slice(0, 4).map((lt) => {
                const task = tasks.find((x) => x.id === lt.taskId);
                const proj = learningProjects.find((p) => p.id === lt.projectId);
                if (!task || task.status === "completed") return null;
                return (
                  <div key={lt.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span dir="auto" className="block truncate font-semibold">{task.title}</span>
                      <span className="block truncate text-[11px] text-muted-foreground" dir="auto">
                        {proj?.title ?? ""}{lt.plannedRange ? ` · ${lt.plannedRange}` : ""} · {num(lt.plannedMin)} {t.learn.minAbbr}
                      </span>
                    </span>
                    <button onClick={() => focusOnTask(task.id)} aria-label={`${t.learn.startFocus}: ${task.title}`} className="shrink-0 rounded-md p-1 hover:bg-secondary">
                      <Play size={15} className="text-primary" />
                    </button>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* Focus summary */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t.overview.focusToday}</CardTitle>
              <Link href="/focus" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                {t.overview.openFocus} <ArrowRight size={12} className="rtl:rotate-180" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-black tabular-nums">{formatDuration(focusSecToday)}</span>
              <span className="text-xs text-muted-foreground">{num(todaysSessions.length)} {todaysSessions.length === 1 ? t.overview.session : t.overview.sessions}</span>
            </div>
            {running.length > 0 ? (
              <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
                <Timer size={14} className="text-primary" /> {num(running.length)} {running.length === 1 ? t.overview.timer : t.overview.timers} {t.overview.timersRunning}
              </p>
            ) : (
              <Link
                href="/focus"
                className="inline-flex h-8 w-fit items-center gap-2 rounded-md bg-accent px-3 text-xs font-bold text-accent-foreground hover:opacity-90"
              >
                <Play size={14} /> {t.overview.startFocusing}
              </Link>
            )}
          </CardContent>
        </Card>

        {/* Streak summary */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t.overview.streak}</CardTitle>
              <Link href="/habits" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                {t.overview.heatmap} <ArrowRight size={12} className="rtl:rotate-180" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {!streak.hasRequiredHabits ? (
              <p className="text-xs text-muted-foreground">
                {t.overview.noStreakSetup} <Link href="/habits" className="font-medium text-primary hover:underline">{t.overview.setItUp}</Link>.
              </p>
            ) : (
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Flame size={28} className="text-primary" aria-hidden />
                  <div>
                    <p className="text-3xl font-black leading-none tabular-nums">{num(streak.current)}</p>
                    <p className="text-[11px] text-muted-foreground">{t.overview.dayStreak}</p>
                  </div>
                </div>
                <div>
                  <p className="text-3xl font-black leading-none tabular-nums">{num(streak.best)}</p>
                  <p className="text-[11px] text-muted-foreground">{t.overview.best}</p>
                </div>
                <Badge tone={streak.todayVerdict === "success" ? "success" : "muted"}>
                  {streak.todayVerdict === "success"
                    ? t.overview.todayComplete
                    : streak.todayVerdict === "pending"
                      ? t.overview.todayInProgress
                      : streak.todayVerdict === "failed"
                        ? t.habits.todayMissed
                        : t.habits.noHabitsTodayLbl}
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Streak heatmap closes the home page */}
      {streak.hasRequiredHabits && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t.habits.consistency}</CardTitle>
              <Link href="/habits" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                {t.overview.allHabits} <ArrowRight size={12} className="rtl:rotate-180" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <Heatmap habits={habits} completions={completions} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function TaskRow({
  title,
  priority,
  onToggle,
  onFocus,
}: {
  title: string;
  priority: string;
  onToggle: () => void;
  onFocus: () => void;
}) {
  const { t } = useT();
  const priorityLabel = priority === "high" ? t.tasks.high : priority === "medium" ? t.tasks.medium : t.tasks.low;
  return (
    <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
      <button onClick={onToggle} aria-label={`${t.overview.completeAction} ${title}`} className="shrink-0">
        <Circle size={18} className="text-muted-foreground" />
      </button>
      <span className="min-w-0 flex-1 truncate font-semibold" dir="auto">{title}</span>
      <Badge tone={priority === "high" ? "warn" : priority === "medium" ? "default" : "muted"}>{priorityLabel}</Badge>
      <button onClick={onFocus} aria-label={`${t.overview.focusOn} ${title}`} className="shrink-0 rounded-md p-1 hover:bg-secondary">
        <Play size={15} className="text-primary" />
      </button>
    </div>
  );
}
