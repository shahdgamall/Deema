"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Pause,
  Play,
  Quote as QuoteIcon,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Square,
  X,
} from "lucide-react";
import { todayKey } from "@/domain/dates";
import { formatCountdown, progressOf, remainingSecOf } from "@/domain/timers";
import { useApp, useNow } from "@/lib/store/app-store";
import { loadCustomBackdrop } from "@/lib/session-bg";
import { SessionSummary } from "@/components/learn/session-summary";
import { useT } from "@/i18n";
import { useRotatingQuote } from "@/components/layout/quote-strip";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

/** Calm nature backdrops — photo of the day, deterministic per local date. */
const PHOTOS = [
  "karographix-photography-pS19E52oNZY-unsplash.jpg",
  "ivan-diaz-8e8t4hCUKpM-unsplash.jpg",
  "florian-schindler-lSXDmHJrHN0-unsplash.jpg",
  "florian-schindler-dNPkHjd3pZk-unsplash.jpg",
  "filip-kvasnak-SNYKqrENUoQ-unsplash.jpg",
  "dmytro-koplyk-dvTXGb58ru0-unsplash.jpg",
  "andrei-z-IyMzYdVWyLw-unsplash.jpg",
  "marek-piwnicki-AQsVED63pZA-unsplash.jpg",
  "leo-d-1o5hFRQ77l0-unsplash.jpg",
  "kiarash-mansouri-wjra3vpSICE-unsplash.jpg",
  "paul-taton-Sh-U9sg--5g-unsplash.jpg",
  "marek-piwnicki-d-p06WttJJE-unsplash.jpg",
  "scott-lord-Y4npkbyYiiQ-unsplash.jpg",
];

function photoForDay(dateKey: string): string {
  let h = 0;
  for (const c of dateKey) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PHOTOS[h % PHOTOS.length]!;
}

/**
 * Chromeless fullscreen pomodoro fitted to the viewport (no page scroll):
 * full-bleed photo, viewport-scaled ring, icon-only centered controls,
 * large quote, one compact task row. Space toggles, Esc exits.
 */
export default function FocusSessionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    timers, tasks, sessions, learningTasks, learningProjects, learningResources,
    toggleTaskComplete, assignTimerTask, attachLearningToTimer,
    startTimer, pauseTimer, resumeTimer, resetTimer, skipTimer, stopTimer,
    preferences,
  } = useApp();
  const { t, num } = useT();

  const timer = timers.find((x) => x.id === params.id);
  const now = useNow(1000, timer?.status === "running");
  const [quoteNow] = useState(() => Date.now());
  const { quote, next } = useRotatingQuote(quoteNow);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [photo, setPhoto] = useState<string>(() => `/backgrounds/${photoForDay(todayKey())}`);
  const bgMode = preferences.sessionBg ?? "daily";
  // Per-visit backdrop: randomize or load the custom upload client-side
  // after mount (prerender stays deterministic — no hydration mismatch).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (bgMode === "random") {
      setPhoto(`/backgrounds/${PHOTOS[Math.floor(Math.random() * PHOTOS.length)]!}`);
    } else if (bgMode === "custom") {
      const custom = loadCustomBackdrop();
      setPhoto(custom ?? `/backgrounds/${photoForDay(todayKey())}`);
    } else {
      setPhoto(`/backgrounds/${photoForDay(todayKey())}`);
    }
  }, [bgMode]);
  /* eslint-enable react-hooks/set-state-in-effect */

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
  const learnCtx = timer.learningTaskId
    ? learningTasks.find((x) => x.id === timer.learningTaskId)
    : timer.taskId
      ? learningTasks.find((x) => x.taskId === timer.taskId)
      : undefined;
  const learnProject = (timer.projectId ?? learnCtx?.projectId)
    ? learningProjects.find((p) => p.id === (timer.projectId ?? learnCtx?.projectId))
    : undefined;
  const learnResource = (timer.resourceId ?? learnCtx?.resourceId)
    ? learningResources.find((r) => r.id === (timer.resourceId ?? learnCtx?.resourceId))
    : undefined;
  const lastSession = [...sessions].reverse().find((s) => s.timerId === timer.id);
  const projectSessionCount = timer.projectId || learnCtx?.projectId
    ? sessions.filter((s) => s.projectId === (timer.projectId ?? learnCtx?.projectId)).length
    : sessions.length;
  const remaining = remainingSecOf(timer, now);
  const progress = progressOf(timer, now);
  const modeLabel =
    timer.mode === "focus" ? t.focus.focusMode : timer.mode === "short_break" ? t.focus.shortBreak : t.focus.longBreak;
  const endsAt =
    timer.status === "running" && timer.endsAt != null
      ? new Date(timer.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : null;
  const running = timer.status === "running";

  const R = 120;
  const C = 2 * Math.PI * R;

  const pick = (taskId: string | undefined) => {
    assignTimerTask(timer.id, taskId);
    const lt = taskId ? learningTasks.find((x) => x.taskId === taskId) : undefined;
    attachLearningToTimer(timer.id, {
      learningTaskId: lt?.id,
      projectId: lt?.projectId,
      resourceId: lt?.resourceId,
    });
    setPickerOpen(false);
  };

  return (
    <div className="relative grid h-dvh grid-rows-[auto_auto_minmax(0,1fr)_auto_auto_auto] items-center justify-items-center overflow-hidden px-4 pb-3 pt-2 text-white">
      {/* full-bleed backdrop (absolute: stays above the wrapper background) */}
      <div className="absolute inset-0" aria-hidden>
        <Image
          src={photo}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
          unoptimized={photo.startsWith("data:")}
        />
        <div className="absolute inset-0 bg-black/55" />
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(to bottom, rgba(0,0,0,.3), transparent 28%, transparent 62%, rgba(0,0,0,.6))" }}
        />
      </div>

      {/* top bar */}
      <div className="relative flex w-full max-w-3xl items-center gap-2">
        <Link href="/focus" aria-label={t.common.back} className="rounded-lg p-1.5 text-white/90 hover:bg-white/10">
          <ArrowLeft size={19} className="rtl:rotate-180" />
        </Link>
        <Badge tone={running ? "accent" : "muted"}>{modeLabel}</Badge>
        {timer.cycleCount > 0 && (
          <span className="text-xs font-bold tabular-nums text-white/70">×{num(timer.cycleCount + 1)}</span>
        )}
        <button onClick={() => router.push("/focus")} aria-label={t.common.close} className="ms-auto rounded-lg p-1.5 text-white/90 hover:bg-white/10">
          <X size={19} />
        </button>
      </div>

      {(learnProject || learnResource || learnCtx?.plannedRange) && (
        <div className="relative flex w-full max-w-3xl flex-wrap items-center gap-1.5" aria-label={t.learn.title}>
          {learnProject && (
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur" dir="auto">
              {learnProject.title}
            </span>
          )}
          {learnResource && (
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/85 backdrop-blur" dir="auto">
              {learnResource.title}
            </span>
          )}
          {learnCtx?.plannedRange && (
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] tabular-nums text-white/85 backdrop-blur" dir="auto">
              {learnCtx.plannedRange}
            </span>
          )}
        </div>
      )}

<div className="flex flex-col gap-9 ">
      {/* stage — exactly the leftover space, flat white ring, no glow */}
   <div className="flex flex-col gap-4">
      <div className="relative flex min-h-0 w-full items-center justify-center">
      <div
        className="relative"
        style={{ height: "100%", aspectRatio: "1 / 1", maxWidth: "86vw", maxHeight: "52dvh" }}
        role="timer"
        aria-label={`${modeLabel}, ${formatCountdown(remaining)}`}
      >
        <svg viewBox="0 0 280 280" className="h-full w-full -rotate-90">
          <circle cx="140" cy="140" r={R} fill="none" strokeWidth="13" stroke="#ffffff" opacity={0.22} />
          <circle
            cx="140"
            cy="140"
            r={R}
            fill="none"
            strokeWidth="13"
            strokeLinecap="round"
            stroke="#ffffff"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - progress)}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ textShadow: "0 2px 24px rgba(0,0,0,.5)" }}>
          <span className="font-display font-black tabular-nums text-white" style={{ fontSize: "min(15vw, 8dvh, 80px)", lineHeight: 1 }}>
            {formatCountdown(remaining)}
          </span>
          <span className="mt-1 text-[11px] font-bold uppercase tracking-[0.2em] text-white/80">
            {modeLabel}
          </span>
          <span className="mt-0.5 text-[11px] tabular-nums text-white/70" aria-live="polite">
            {num(Math.round(progress * 100))}%{endsAt ? ` · ${endsAt}` : ""}
          </span>
        </div>
        </div>
      </div>

      {/* icon-only controls: reset · PRIMARY · next, tight under the ring */}
      <div className="relative flex items-center justify-center gap-5">
        <button onClick={() => resetTimer(timer.id)} aria-label={t.focus.resetTimer} title={t.focus.resetTimer} className="rounded-full p-2.5 text-white/85 hover:bg-white/10">
          <RotateCcw size={18} />
        </button>
        {running ? (
          <button
            onClick={() => pauseTimer(timer.id)}
            aria-label={t.focus.pause}
            title={t.focus.pause}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-black shadow-2xl transition-transform hover:scale-105"
          >
            <Pause size={24} />
          </button>
        ) : (
          <button
            onClick={() => (timer.status === "paused" ? resumeTimer(timer.id) : startTimer(timer.id))}
            aria-label={timer.status === "paused" ? t.focus.resume : t.focus.start}
            title={timer.status === "paused" ? t.focus.resume : t.focus.start}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-black shadow-2xl transition-transform hover:scale-105"
          >
            <Play size={24} />
          </button>
        )}
        <button onClick={() => skipTimer(timer.id)} aria-label={t.focus.skipPhase} title={t.focus.skipPhase} className="rounded-full p-2.5 text-white/85 hover:bg-white/10">
          <SkipForward size={18} className="rtl:-scale-x-100" />
        </button>
        {(timer.status === "running" || timer.status === "paused") && (
          <button onClick={() => stopTimer(timer.id)} aria-label={t.focus.stopTimer} title={t.focus.stopTimer} className="rounded-full p-2.5 text-white/85 hover:bg-white/10">
            <Square size={18} />
          </button>
        )}
      </div>
    </div>
      {/* encouragement */}
      <figure className="relative min-h-0 w-full max-w-2xl overflow-hidden p-1 text-center" style={{ textShadow: "0 2px 18px rgba(0,0,0,.55)" }}>
        <QuoteIcon size={18} className="mx-auto text-white/85" aria-hidden />
        <blockquote lang="ar" dir="rtl" className="font-display mt-1 font-bold leading-snug text-white" style={{ fontSize: "min(7vw, 4.2dvh, 34px)" }}>
          {quote.arabicText}
        </blockquote>
        <figcaption className="mt-1 text-xs text-white/75">
          <span dir="auto" className="whitespace-nowrap">“{quote.englishTranslation}” — {quote.scholar}</span>
          <button onClick={next} aria-label={t.quote.next} title={t.quote.next} className="ms-1.5 inline-flex items-center rounded-md p-1 align-middle text-white/85 hover:bg-white/10">
            <RefreshCw size={13} />
          </button>
        </figcaption>
      </figure>
</div>

      {/* compact task row */}
      <div className="relative mt-auto w-full max-w-2xl pt-1 border-2 border-solid rounded-md border-gray-300 px-3 ">
        <div className="relative">
          <div className="flex items-center gap-2 py-1.5">
            {task ? (
              <>
                <div className=" flex flex-row justify-between  min-w-0 flex-1 ps-1 ">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-white/65">{t.focus.sessionTask}</p>
                  <p dir="auto" className="truncate text-sm font-bold text-white">{task.title}</p>
                </div>
                <button
                  onClick={() => toggleTaskComplete(task.id)}
                  aria-label={task.status === "completed" ? t.tasks.reopenTitle : t.tasks.completeTitle}
                  title={task.status === "completed" ? t.tasks.reopenTitle : t.tasks.completeTitle}
                  className="shrink-0 rounded-full bg-white/15 p-2 text-white backdrop-blur hover:bg-white/25"
                >
                  {task.status === "completed" ? <Check size={15} /> : <CheckCircle2 size={15} />}
                </button>
                {(timer.status === "running" || timer.status === "paused") && task.status !== "completed" && (
                  <button
                    onClick={() => stopTimer(timer.id, { completeTask: true })}
                    aria-label={t.focus.finishTaskStop}
                    title={t.focus.finishTaskStop}
                    className="shrink-0 rounded-full bg-white/15 p-2 text-white backdrop-blur hover:bg-white/25"
                  >
                    <CheckCheck size={15} />
                  </button>
                )}
                <button
                  onClick={() => setPickerOpen((o) => !o)}
                  aria-expanded={pickerOpen}
                  aria-label={t.focus.chooseTask}
                  title={t.focus.chooseTask}
                  className="shrink-0 rounded-full p-2 text-white/85 hover:bg-white/10"
                >
                  <ChevronDown size={17} className={cn("transition-transform", pickerOpen && "rotate-180")} />
                </button>
              </>
            ) : (
              <button
                onClick={() => setPickerOpen((o) => !o)}
                aria-expanded={pickerOpen}
                className="flex w-full items-center gap-2 rounded-xl px-2 py-1 text-start text-sm text-white/80 hover:bg-white/10"
              >
                <span className="flex-1">{t.focus.noTaskAssigned}</span>
                <ChevronDown size={17} className={cn("shrink-0 transition-transform", pickerOpen && "rotate-180")} />
              </button>
            )}
          </div>
          {pickerOpen && (
            <ul className="absolute inset-x-0 bottom-full z-30 mb-1 max-h-44 overflow-y-auto rounded-xl border border-white/15 bg-black/70 p-1.5 text-white shadow-2xl backdrop-blur" role="listbox" aria-label={t.focus.chooseTask}>
              <li>
                <button
                  role="option"
                  aria-selected={!timer.taskId}
                  onClick={() => pick(undefined)}
                  className="w-full rounded-lg px-3 py-2 text-start text-sm text-white/70 hover:bg-white/10"
                >
                  {t.focus.noTask}
                </button>
              </li>
              {openTasks.length === 0 && (
                <li className="px-3 py-2 text-xs text-white/60">{t.tasks.noTasksYet}</li>
              )}
              {openTasks.map((x) => (
                <li key={x.id}>
                  <button
                    role="option"
                    aria-selected={x.id === timer.taskId}
                    onClick={() => pick(x.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm text-white hover:bg-white/10",
                      x.id === timer.taskId && "bg-white/10 font-bold",
                    )}
                  >
                    <span dir="auto" className="min-w-0 flex-1 truncate">{x.title}</span>
                    {x.id === timer.taskId && <Check size={15} className="shrink-0" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {timer.status === "completed" && lastSession && (
        <div className="relative w-full max-w-2xl">
          <SessionSummary key={lastSession.id} session={lastSession} sessionCount={Math.max(1, projectSessionCount)} />
        </div>
      )}

    </div>
  );
}
