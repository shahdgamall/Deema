"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Pause, Play, Plus, RotateCcw, SkipForward, Trash2, Maximize2 } from "lucide-react";
import { formatCountdown, progressOf, remainingSecOf } from "@/domain/timers";
import type { FocusTimer, TimerMode } from "@/domain/types";
import { useApp, useNow } from "@/lib/store/app-store";
import { useT } from "@/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/input";

const MODE_KEYS = ["focusMode", "shortBreak", "longBreak"] as const;
const MODE_VALUES: TimerMode[] = ["focus", "short_break", "long_break"];

export default function FocusPage() {
  const { timers, tasks, createTimer, preferences } = useApp();
  const { t } = useT();
  const [mode, setMode] = useState<TimerMode>("focus");
  const [taskId, setTaskId] = useState("");

  const sorted = useMemo(
    () => [...timers].sort((a, b) => b.createdAt - a.createdAt),
    [timers],
  );

  const add = () => {
    createTimer({ mode, taskId: taskId || undefined });
    setTaskId("");
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-2 pt-4">
          <div>
            <Label>{t.focus.modeLabel}</Label>
            <div className="flex gap-1" role="group" aria-label={t.focus.modeLabel}>
              {MODE_VALUES.map((v, i) => (
                <button
                  key={v}
                  onClick={() => setMode(v)}
                  aria-pressed={mode === v}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ${mode === v ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
                >
                  {t.focus[MODE_KEYS[i]!]}
                </button>
              ))}
            </div>
          </div>
          <div className="min-w-40 flex-1">
            <Label htmlFor="timer-task">{t.focus.linkedTask}</Label>
            <select
              id="timer-task"
              value={taskId}
              onChange={(e) => setTaskId(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-transparent px-2 text-sm"
            >
              <option value="">{t.focus.noTask}</option>
              {tasks.filter((x) => x.status !== "completed").map((x) => (
                <option key={x.id} value={x.id}>{x.title}</option>
              ))}
            </select>
          </div>
          <Button variant="accent" onClick={add}>
            <Plus size={16} /> {t.focus.newTimer}
          </Button>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        {t.focus.defaultsNote}: {Math.round(preferences.focusDurationSec / 60)} {t.focus.focusM} · {Math.round(preferences.shortBreakSec / 60)} {t.focus.shortM} · {Math.round(preferences.longBreakSec / 60)} {t.focus.longM}. {t.focus.changeInSettings}
      </p>

      {sorted.length === 0 ? (
        <EmptyState
          icon={Play}
          title={t.focus.noTimers}
          message={t.focus.noTimersMsg}
          action={<Button size="sm" variant="accent" onClick={() => createTimer({ mode: "focus" })}><Plus size={14} /> {t.focus.startFocus25}</Button>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {sorted.map((x) => (
            <TimerCard key={x.id} timer={x} />
          ))}
        </div>
      )}
    </div>
  );
}

function TimerCard({ timer }: { timer: FocusTimer }) {
  const { tasks, startTimer, pauseTimer, resumeTimer, resetTimer, skipTimer, removeTimer } = useApp();
  const { t } = useT();
  const hasRunning = timer.status === "running";
  const now = useNow(1000, hasRunning);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const remaining = remainingSecOf(timer, now);
  const progress = progressOf(timer, now);
  const task = tasks.find((x) => x.id === timer.taskId);
  const modeLabel = timer.mode === "focus" ? t.focus.focusMode : timer.mode === "short_break" ? t.focus.shortBreak : t.focus.longBreak;
  const statusLabel =
    timer.status === "running" ? t.focus.running
    : timer.status === "paused" ? t.focus.paused
    : timer.status === "completed" ? t.focus.doneNext
    : t.focus.idle;
  const announce = timer.status === "completed" ? `${modeLabel} ${t.focus.finishedAnnounce}` : "";

  const R = 52;
  const C = 2 * Math.PI * R;

  return (
    <Card>
      <CardContent className="flex gap-4 pt-4">
        <div className="relative h-32 w-32 shrink-0" role="timer" aria-label={`${modeLabel}, ${formatCountdown(remaining)}`}>
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90 rtl:rotate-90">
            <circle cx="60" cy="60" r={R} fill="none" strokeWidth="10" style={{ stroke: "var(--muted)" }} />
            <circle
              cx="60"
              cy="60"
              r={R}
              fill="none"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - progress)}
              style={{ stroke: timer.mode === "focus" ? "var(--primary)" : "var(--accent)" }}
            />
          </svg>
          <div className="absolute inset-0 flex rotate-0 flex-col items-center justify-center">
            <span className="text-2xl font-black tabular-nums">{formatCountdown(remaining)}</span>
            <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{modeLabel}</span>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <Badge tone={timer.status === "running" ? "accent" : timer.status === "completed" ? "success" : "muted"}>{statusLabel}</Badge>
            {task && <span dir="auto" className="truncate text-xs text-muted-foreground">{task.title}</span>}
          </div>
          <span className="sr-only" role="status">{announce}</span>

          <div className="mt-auto flex flex-wrap gap-1.5">
            {timer.status === "idle" || timer.status === "completed" ? (
              <Button size="sm" variant="accent" onClick={() => startTimer(timer.id)}>
                <Play size={14} className="rtl:-scale-x-100" /> {t.focus.start}
              </Button>
            ) : timer.status === "running" ? (
              <Button size="sm" variant="secondary" onClick={() => pauseTimer(timer.id)}>
                <Pause size={14} /> {t.focus.pause}
              </Button>
            ) : (
              <Button size="sm" variant="accent" onClick={() => resumeTimer(timer.id)}>
                <Play size={14} className="rtl:-scale-x-100" /> {t.focus.resume}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => resetTimer(timer.id)} aria-label={t.focus.resetTimer}>
              <RotateCcw size={14} />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => skipTimer(timer.id)} aria-label={t.focus.skipPhase}>
              <SkipForward size={14} className="rtl:-scale-x-100" />
            </Button>
            <Link
              href={`/focus/session/${timer.id}`}
              aria-label={t.focus.openFull}
              className="inline-flex h-8 items-center rounded-md px-2 text-sm hover:bg-secondary"
            >
              <Maximize2 size={14} />
            </Link>
            <Button size="sm" variant="ghost" onClick={() => setConfirmRemove(true)} aria-label={t.focus.removeTimer}>
              <Trash2 size={14} />
            </Button>
          </div>
        </div>
      </CardContent>
      <ConfirmDialog
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title={t.focus.removeTitle}
        message={t.focus.removeMsg}
        confirmLabel={t.focus.removeTimer}
        onConfirm={() => removeTimer(timer.id)}
      />
    </Card>
  );
}
