"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Pause,
  Play,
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

/**
 * Fullscreen pomodoro view: giant countdown, task docked at the bottom,
 * and a large encouraging quote. Space toggles pause, Esc goes back.
 */
export default function FocusSessionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { timers, tasks, toggleTaskComplete, startTimer, pauseTimer, resumeTimer, resetTimer, skipTimer } =
    useApp();
  const { t, num } = useT();

  const timer = timers.find((x) => x.id === params.id);
  const now = useNow(1000, timer?.status === "running");
  const [quoteNow] = useRotatingQuoteNow();
  const { quote, next } = useRotatingQuote(quoteNow);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.push("/focus");
      if (e.code === "Space" && timer) {
        e.preventDefault();
        if (timer.status === "running") pauseTimer(timer.id);
        else if (timer.status === "paused" || timer.status === "idle" || timer.status === "completed") {
          if (timer.status === "paused") resumeTimer(timer.id);
          else startTimer(timer.id);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, timer, pauseTimer, resumeTimer, startTimer]);

  if (!timer) {
    return (
      <div className="flex flex-col gap-3">
        <EmptyState title={t.focus.noTimers} message={t.focus.noTimersMsg} />
        <Link href="/focus" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          <ArrowLeft size={15} className="rtl:rotate-180" /> {t.common.back}
        </Link>
      </div>
    );
  }

  const task = tasks.find((x) => x.id === timer.taskId);
  const remaining = remainingSecOf(timer, now);
  const progress = progressOf(timer, now);
  const modeLabel =
    timer.mode === "focus" ? t.focus.focusMode : timer.mode === "short_break" ? t.focus.shortBreak : t.focus.longBreak;

  const R = 120;
  const C = 2 * Math.PI * R;

  return (
    <div className="relative -m-4 flex min-h-[calc(100dvh-120px)] flex-col items-center overflow-hidden rounded-2xl border bg-gradient-to-b from-primary/10 via-card to-card px-4 pb-6 pt-4 md:-m-4">
      {/* top bar */}
      <div className="flex w-full max-w-3xl items-center gap-2">
        <Link href="/focus" aria-label={t.common.back} className="rounded-md p-2 hover:bg-secondary">
          <ArrowLeft size={20} className="rtl:rotate-180" />
        </Link>
        <Badge tone={timer.status === "running" ? "accent" : "muted"}>{modeLabel}</Badge>
        {timer.cycleCount > 0 && (
          <span className="text-[11px] text-muted-foreground">×{num(timer.cycleCount + 1)}</span>
        )}
        <button onClick={() => router.push("/focus")} aria-label={t.common.close} className="ms-auto rounded-md p-2 hover:bg-secondary">
          <X size={20} />
        </button>
      </div>

      {/* giant timer */}
      <div className="relative mt-2 h-72 w-72 shrink-0 sm:h-80 sm:w-80" role="timer" aria-label={`${modeLabel}, ${formatCountdown(remaining)}`}>
        <svg viewBox="0 0 280 280" className="h-full w-full -rotate-90 rtl:rotate-90">
          <circle cx="140" cy="140" r={R} fill="none" strokeWidth="14" style={{ stroke: "var(--muted)" }} />
          <circle
            cx="140"
            cy="140"
            r={R}
            fill="none"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - progress)}
            style={{ stroke: timer.mode === "focus" ? "var(--primary)" : "var(--accent)" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-7xl font-black tabular-nums sm:text-8xl">{formatCountdown(remaining)}</span>
          <span className="mt-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">{modeLabel}</span>
        </div>
      </div>

      {/* controls */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {timer.status === "running" ? (
          <Button size="lg" variant="secondary" onClick={() => pauseTimer(timer.id)}>
            <Pause size={18} /> {t.focus.pause}
          </Button>
        ) : (
          <Button
            size="lg"
            variant="accent"
            onClick={() => (timer.status === "paused" ? resumeTimer(timer.id) : startTimer(timer.id))}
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

      {/* big encouraging quote */}
      <figure className="mt-6 w-full max-w-2xl text-center">
        <blockquote lang="ar" dir="rtl" className="font-display text-2xl font-bold leading-relaxed sm:text-3xl">
          {quote.arabicText}
        </blockquote>
        <figcaption className="mt-2 text-sm text-muted-foreground">
          “{quote.englishTranslation}” — {quote.scholar}
          <button onClick={next} aria-label={t.quote.next} className="ms-2 inline-flex items-center rounded-md p-1 align-middle hover:bg-secondary">
            <RefreshCw size={14} />
          </button>
        </figcaption>
      </figure>

      {/* task docked at the bottom */}
      {task ? (
        <div className="sticky bottom-0 mt-auto w-full max-w-2xl pt-6">
          <div className="flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-lg">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t.focus.sessionTask}</p>
              <p dir="auto" className="truncate text-base font-bold">{task.title}</p>
            </div>
            <Button
              size="sm"
              variant={task.status === "completed" ? "secondary" : "accent"}
              onClick={() => toggleTaskComplete(task.id)}
            >
              <CheckCircle2 size={15} />
              {task.status === "completed" ? t.tasks.completed : t.tasks.completeTitle}
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-auto pt-6 text-xs text-muted-foreground">{t.focus.noTask}</p>
      )}
    </div>
  );
}

function useRotatingQuoteNow(): [number] {
  const [now] = useState(() => Date.now());
  return [now];
}
