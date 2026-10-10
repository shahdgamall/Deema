"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Pause,
  Play,
  Quote as QuoteIcon,
  RefreshCw,
  RotateCcw,
  SkipForward,
  X,
} from "lucide-react";
import { formatCountdown, progressOf, remainingSecOf } from "@/domain/timers";
import { useApp, useNow } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { useRotatingQuote } from "@/components/layout/quote-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

/**
 * Chromeless fullscreen pomodoro (the shell steps aside for this route):
 * glowing countdown stage, large encouraging quote, and a single compact
 * task row — a down-anchor opening the picker, or the picker itself when
 * nothing is assigned yet. Space toggles pause, Esc goes back.
 */
export default function FocusSessionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    timers, tasks, toggleTaskComplete, assignTimerTask,
    startTimer, pauseTimer, resumeTimer, resetTimer, skipTimer,
  } = useApp();
  const { t, num } = useT();

  const timer = timers.find((x) => x.id === params.id);
  const now = useNow(1000, timer?.status === "running");
  const [quoteNow] = useState(() => Date.now());
  const { quote, next } = useRotatingQuote(quoteNow);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.push("/focus");
      if (e.code === "Space" && timer) {
        e.preventDefault();
        if (timer.status === "running") pauseTimer(timer.id);
        else if (timer.status === "paused") resumeTimer(timer.id);
        else startTimer(timer.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, timer, pauseTimer, resumeTimer, startTimer]);

  if (!timer) {
    return (
      <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3">
        <EmptyState title={t.focus.noTimers} message={t.focus.noTimersMsg} />
        <Link href="/focus" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          <ArrowLeft size={15} className="rtl:rotate-180" /> {t.common.back}
        </Link>
      </div>
    );
  }

  const task = tasks.find((x) => x.id === timer.taskId);
  const openTasks = tasks.filter((x) => x.status !== "completed");
  const remaining = remainingSecOf(timer, now);
  const progress = progressOf(timer, now);
  const modeLabel =
    timer.mode === "focus" ? t.focus.focusMode : timer.mode === "short_break" ? t.focus.shortBreak : t.focus.longBreak;
  const endsAt =
    timer.status === "running" && timer.endsAt != null
      ? new Date(timer.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : null;

  const R = 120;
  const C = 2 * Math.PI * R;

  const pick = (taskId: string | undefined) => {
    assignTimerTask(timer.id, taskId);
    setPickerOpen(false);
  };

  return (
    <div
      className="relative flex min-h-[calc(100dvh-32px)] flex-col items-center overflow-hidden rounded-3xl border px-4 pb-5 pt-3 sm:min-h-[calc(100dvh-64px)]"
      style={{
        background:
          "radial-gradient(62% 40% at 50% 0%, color-mix(in srgb, var(--primary) 18%, transparent), transparent), var(--card)",
      }}
    >
      {/* top bar */}
      <div className="flex w-full max-w-3xl items-center gap-2">
        <Link href="/focus" aria-label={t.common.back} className="rounded-lg p-2 hover:bg-secondary">
          <ArrowLeft size={20} className="rtl:rotate-180" />
        </Link>
        <Badge tone={timer.status === "running" ? "accent" : timer.status === "completed" ? "success" : "muted"}>
          {modeLabel}
        </Badge>
        {timer.cycleCount > 0 && (
          <span className="text-xs font-bold tabular-nums text-muted-foreground">×{num(timer.cycleCount + 1)}</span>
        )}
        <button onClick={() => router.push("/focus")} aria-label={t.common.close} className="ms-auto rounded-lg p-2 hover:bg-secondary">
          <X size={20} />
        </button>
      </div>

      {/* stage */}
      <div
        className="relative mt-3 h-64 w-64 shrink-0 sm:h-[360px] sm:w-[360px]"
        role="timer"
        aria-label={`${modeLabel}, ${formatCountdown(remaining)}`}
        style={{ filter: "drop-shadow(0 14px 36px color-mix(in srgb, var(--primary) 30%, transparent))" }}
      >
        <svg viewBox="0 0 280 280" className="h-full w-full -rotate-90">
          <circle cx="140" cy="140" r={R} fill="none" strokeWidth="13" style={{ stroke: "var(--muted)" }} />
          <circle
            cx="140"
            cy="140"
            r={R}
            fill="none"
            strokeWidth="13"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - progress)}
            style={{ stroke: timer.mode === "focus" ? "var(--primary)" : "var(--accent)" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-7xl font-black tabular-nums sm:text-[96px] sm:leading-none">
            {formatCountdown(remaining)}
          </span>
          <span className="mt-2 text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            {modeLabel}
          </span>
          <span className="mt-1 text-[11px] tabular-nums text-muted-foreground" aria-live="polite">
            {num(Math.round(progress * 100))}%{endsAt ? ` · ${endsAt}` : ""}
          </span>
        </div>
      </div>

      {/* controls */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        {timer.status === "running" ? (
          <Button size="lg" variant="secondary" onClick={() => pauseTimer(timer.id)} className="min-w-32">
            <Pause size={18} /> {t.focus.pause}
          </Button>
        ) : (
          <Button
            size="lg"
            variant="accent"
            onClick={() => (timer.status === "paused" ? resumeTimer(timer.id) : startTimer(timer.id))}
            className="min-w-32"
          >
            <Play size={18} className="rtl:-scale-x-100" /> {timer.status === "paused" ? t.focus.resume : t.focus.start}
          </Button>
        )}
        <Button size="lg" variant="ghost" onClick={() => resetTimer(timer.id)} aria-label={t.focus.resetTimer}>
          <RotateCcw size={18} />
        </Button>
        <Button size="lg" variant="ghost" onClick={() => skipTimer(timer.id)} aria-label={t.focus.skipPhase}>
          <SkipForward size={18} className="rtl:-scale-x-100" />
        </Button>
      </div>

      {/* encouragement */}
      <figure className="mt-5 w-full max-w-2xl rounded-2xl border bg-background/60 p-5 text-center backdrop-blur">
        <QuoteIcon size={20} className="mx-auto text-primary" aria-hidden />
        <blockquote lang="ar" dir="rtl" className="font-display mt-2 text-2xl font-bold leading-relaxed sm:text-4xl">
          {quote.arabicText}
        </blockquote>
        <figcaption className="mt-2 text-sm text-muted-foreground">
          <span dir="auto" className="whitespace-nowrap">“{quote.englishTranslation}” — {quote.scholar}</span>
          <button onClick={next} aria-label={t.quote.next} className="ms-2 inline-flex items-center rounded-md p-1.5 align-middle hover:bg-secondary">
            <RefreshCw size={14} />
          </button>
        </figcaption>
      </figure>

      {/* compact task row */}
      <div className="sticky bottom-0 mt-auto w-full max-w-2xl pt-4">
        <div className="relative rounded-2xl border bg-card shadow-xl">
          <div className="flex items-center gap-2 p-2.5">
            {task ? (
              <>
                <div className="min-w-0 flex-1 ps-1">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{t.focus.sessionTask}</p>
                  <p dir="auto" className="truncate text-sm font-bold">{task.title}</p>
                </div>
                <Button
                  size="sm"
                  variant={task.status === "completed" ? "secondary" : "accent"}
                  onClick={() => toggleTaskComplete(task.id)}
                  className="shrink-0"
                >
                  <CheckCircle2 size={15} />
                  {task.status === "completed" ? t.tasks.completed : t.tasks.completeTitle}
                </Button>
                <button
                  onClick={() => setPickerOpen((o) => !o)}
                  aria-expanded={pickerOpen}
                  aria-label={t.focus.chooseTask}
                  className="shrink-0 rounded-lg border border-input p-2 hover:bg-secondary"
                >
                  <ChevronDown size={16} className={cn("transition-transform", pickerOpen && "rotate-180")} />
                </button>
              </>
            ) : (
              <button
                onClick={() => setPickerOpen((o) => !o)}
                aria-expanded={pickerOpen}
                className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-start text-sm hover:bg-secondary"
              >
                <span className="flex-1 text-muted-foreground">{t.focus.noTaskAssigned}</span>
                <ChevronDown size={16} className={cn("shrink-0 text-muted-foreground transition-transform", pickerOpen && "rotate-180")} />
              </button>
            )}
          </div>
          {pickerOpen && (
            <ul className="max-h-48 overflow-y-auto border-t p-1.5" role="listbox" aria-label={t.focus.chooseTask}>
              <li>
                <button
                  role="option"
                  aria-selected={!timer.taskId}
                  onClick={() => pick(undefined)}
                  className="w-full rounded-lg px-3 py-2 text-start text-sm text-muted-foreground hover:bg-secondary"
                >
                  {t.focus.noTask}
                </button>
              </li>
              {openTasks.length === 0 && (
                <li className="px-3 py-2 text-xs text-muted-foreground">{t.tasks.noTasksYet}</li>
              )}
              {openTasks.map((x) => (
                <li key={x.id}>
                  <button
                    role="option"
                    aria-selected={x.id === timer.taskId}
                    onClick={() => pick(x.id)}
                    className={cn(
                      "w-full rounded-lg px-3 py-2 text-start text-sm hover:bg-secondary",
                      x.id === timer.taskId ? "bg-secondary font-bold" : "font-medium",
                    )}
                  >
                    <span dir="auto">{x.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
