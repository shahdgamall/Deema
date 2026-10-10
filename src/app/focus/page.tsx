"use client";

import { useMemo, useState } from "react";
import { Pause, Play, Plus, RotateCcw, SkipForward, Trash2 } from "lucide-react";
import { formatCountdown, progressOf, remainingSecOf } from "@/domain/timers";
import type { FocusTimer, TimerMode } from "@/domain/types";
import { useApp, useNow } from "@/lib/store/app-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/input";

const MODES: { v: TimerMode; label: string }[] = [
  { v: "focus", label: "Focus" },
  { v: "short_break", label: "Short break" },
  { v: "long_break", label: "Long break" },
];

export default function FocusPage() {
  const { timers, tasks, createTimer, preferences } = useApp();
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
      {/* New timer */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-2 pt-4">
          <div>
            <Label>Mode</Label>
            <div className="flex gap-1" role="group" aria-label="Timer mode">
              {MODES.map((m) => (
                <button
                  key={m.v}
                  onClick={() => setMode(m.v)}
                  aria-pressed={mode === m.v}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${mode === m.v ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="min-w-40 flex-1">
            <Label htmlFor="timer-task">Linked task (optional)</Label>
            <select
              id="timer-task"
              value={taskId}
              onChange={(e) => setTaskId(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-transparent px-2 text-sm"
            >
              <option value="">No task</option>
              {tasks.filter((t) => t.status !== "completed").map((t) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
          </div>
          <Button variant="accent" onClick={add}>
            <Plus size={16} /> New timer
          </Button>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Defaults: {Math.round(preferences.focusDurationSec / 60)}m focus · {Math.round(preferences.shortBreakSec / 60)}m short break · {Math.round(preferences.longBreakSec / 60)}m long break. Change them in Settings.
      </p>

      {sorted.length === 0 ? (
        <EmptyState
          icon={Play}
          title="No timers yet"
          message="Create a focus timer above. Each timer runs independently and survives refreshes — remaining time is derived from timestamps."
          action={<Button size="sm" variant="accent" onClick={() => createTimer({ mode: "focus" })}><Plus size={14} /> Start a 25-minute focus</Button>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {sorted.map((t) => (
            <TimerCard key={t.id} timer={t} />
          ))}
        </div>
      )}
    </div>
  );
}

function TimerCard({ timer }: { timer: FocusTimer }) {
  const { tasks, startTimer, pauseTimer, resumeTimer, resetTimer, skipTimer, removeTimer } = useApp();
  const hasRunning = timer.status === "running";
  const now = useNow(1000, hasRunning);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const remaining = remainingSecOf(timer, now);
  const progress = progressOf(timer, now);
  const task = tasks.find((t) => t.id === timer.taskId);
  // Screen-reader announcement, derived during render (no effect needed).
  const announce =
    timer.status === "completed"
      ? `${labelOf(timer.mode)} finished and the next phase is ready.`
      : "";

  const R = 52;
  const C = 2 * Math.PI * R;

  return (
    <Card>
      <CardContent className="flex gap-4 pt-4">
        {/* Progress ring */}
        <div className="relative h-32 w-32 shrink-0" role="timer" aria-label={`${labelOf(timer.mode)} timer, ${formatCountdown(remaining)} remaining`}>
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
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
              style={{ stroke: timer.mode === "focus" ? "var(--accent)" : "var(--primary)" }}
            />
          </svg>
          <div className="absolute inset-0 flex rotate-0 flex-col items-center justify-center">
            <span className="text-2xl font-bold tabular-nums">{formatCountdown(remaining)}</span>
            <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{labelOf(timer.mode)}</span>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <Badge tone={timer.status === "running" ? "accent" : timer.status === "completed" ? "success" : "muted"}>
              {timer.status === "running" ? "Running" : timer.status === "paused" ? "Paused" : timer.status === "completed" ? "Done — next ready" : "Idle"}
            </Badge>
            {task && <span className="truncate text-xs text-muted-foreground">{task.title}</span>}
          </div>
          <span className="sr-only" role="status">{announce}</span>

          <div className="mt-auto flex flex-wrap gap-1.5">
            {timer.status === "idle" || timer.status === "completed" ? (
              <Button size="sm" variant="accent" onClick={() => startTimer(timer.id)}>
                <Play size={14} /> Start
              </Button>
            ) : timer.status === "running" ? (
              <Button size="sm" variant="secondary" onClick={() => pauseTimer(timer.id)}>
                <Pause size={14} /> Pause
              </Button>
            ) : (
              <Button size="sm" variant="accent" onClick={() => resumeTimer(timer.id)}>
                <Play size={14} /> Resume
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => resetTimer(timer.id)} aria-label="Reset timer">
              <RotateCcw size={14} />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => skipTimer(timer.id)} aria-label="Skip to next phase">
              <SkipForward size={14} />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmRemove(true)} aria-label="Remove timer">
              <Trash2 size={14} />
            </Button>
          </div>
        </div>
      </CardContent>
      <ConfirmDialog
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title="Remove timer?"
        message="If this focus timer has 60+ seconds of real work recorded, a partial session is kept for analytics."
        confirmLabel="Remove"
        onConfirm={() => removeTimer(timer.id)}
      />
    </Card>
  );
}

function labelOf(mode: TimerMode): string {
  return mode === "focus" ? "Focus" : mode === "short_break" ? "Short break" : "Long break";
}
