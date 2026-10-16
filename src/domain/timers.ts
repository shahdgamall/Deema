import type { FocusTimer, TimerMode } from "./types";

export const MODE_ORDER: TimerMode[] = ["focus", "short_break", "long_break"];

export function nextModeAfter(
  mode: TimerMode,
  cycleCount: number,
  longBreakInterval: number,
): TimerMode {
  if (mode === "focus") {
    const completedCycles = cycleCount + 1;
    return completedCycles % longBreakInterval === 0 ? "long_break" : "short_break";
  }
  return "focus";
}

/** Remaining seconds derived from timestamps — the only source of truth. */
export function remainingSecOf(timer: FocusTimer, now: number = Date.now()): number {
  if (timer.status === "running" && timer.endsAt != null) {
    return Math.max(0, Math.round((timer.endsAt - now) / 1000));
  }
  return Math.max(0, timer.remainingSec);
}

export function isTimerDue(timer: FocusTimer, now: number = Date.now()): boolean {
  return timer.status === "running" && timer.endsAt != null && timer.endsAt <= now;
}

/** Elapsed active seconds including the current running stretch (pauses excluded). */
export function elapsedActiveSecOf(timer: FocusTimer, now: number = Date.now()): number {
  let elapsed = timer.elapsedActiveSec;
  if (timer.status === "running" && timer.lastResumedAt != null) {
    elapsed += Math.max(0, Math.floor((now - timer.lastResumedAt) / 1000));
  }
  return elapsed;
}

/** Clamp a custom duration to the supported range (1 min – 4 h). */
export function clampDurationSec(sec: number): number {
  if (!Number.isFinite(sec)) return 25 * 60;
  return Math.min(4 * 3600, Math.max(60, Math.round(sec)));
}

/** Whether stopping now preserves a partial focus session (60s+ of real work). */
export function shouldKeepPartial(timer: FocusTimer, now: number = Date.now()): boolean {
  return timer.mode === "focus" && timer.startedAt != null && elapsedActiveSecOf(timer, now) >= 60;
}

export function progressOf(timer: FocusTimer, now: number = Date.now()): number {
  if (timer.configuredDurationSec <= 0) return 0;
  const remaining = remainingSecOf(timer, now);
  return Math.min(1, Math.max(0, 1 - remaining / timer.configuredDurationSec));
}

export function formatCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}
