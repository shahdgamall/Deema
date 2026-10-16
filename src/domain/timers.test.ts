import { describe, expect, it } from "vitest";
import { clampDurationSec, elapsedActiveSecOf, isTimerDue, remainingSecOf, shouldKeepPartial } from "./timers";
import type { FocusTimer } from "./types";

function timer(over: Partial<FocusTimer>): FocusTimer {
  return {
    id: "t1",
    mode: "focus",
    configuredDurationSec: 1500,
    remainingSec: 1500,
    status: "idle",
    elapsedActiveSec: 0,
    cycleCount: 0,
    createdAt: 0,
    updatedAt: 0,
    ...over,
  };
}

describe("timers", () => {
  it("derives remaining time from endsAt while running", () => {
    const now = 1_000_000;
    const t = timer({ status: "running", startedAt: now - 60_000, endsAt: now + 1_440_000, lastResumedAt: now - 60_000 });
    expect(remainingSecOf(t, now)).toBe(1440);
  });

  it("clamps to zero after the end time passed (inactive tab)", () => {
    const now = 2_000_000;
    const t = timer({ status: "running", endsAt: now - 30_000, lastResumedAt: now - 1_530_000, elapsedActiveSec: 0 });
    expect(remainingSecOf(t, now)).toBe(0);
    expect(isTimerDue(t, now)).toBe(true);
  });

  it("freezes remaining time while paused and excludes paused time from elapsed", () => {
    const t = timer({ status: "paused", remainingSec: 900, elapsedActiveSec: 600 });
    expect(remainingSecOf(t, 9_999_999)).toBe(900);
    expect(elapsedActiveSecOf(t, 9_999_999)).toBe(600);
  });

  it("accumulates elapsed across pause/resume stretches", () => {
    const now = 5_000_000;
    const t = timer({ status: "running", elapsedActiveSec: 600, lastResumedAt: now - 120_000 });
    expect(elapsedActiveSecOf(t, now)).toBe(720);
  });

  it("independent timers do not share state", () => {
    const now = 1_000_000;
    const a = timer({ id: "a", status: "running", endsAt: now + 100_000 });
    const b = timer({ id: "b", status: "paused", remainingSec: 42 });
    expect(remainingSecOf(a, now)).toBe(100);
    expect(remainingSecOf(b, now)).toBe(42);
  });

  it("clamps custom durations to the supported range", () => {
    expect(clampDurationSec(1500)).toBe(1500);
    expect(clampDurationSec(10)).toBe(60);
    expect(clampDurationSec(99 * 3600)).toBe(4 * 3600);
    expect(clampDurationSec(Number.NaN)).toBe(25 * 60);
  });

  it("keeps a partial session only after 60s of real focus work", () => {
    const now = 1_000_000;
    expect(shouldKeepPartial(timer({ status: "running", startedAt: now - 300_000, elapsedActiveSec: 300 }), now)).toBe(true);
    expect(shouldKeepPartial(timer({ status: "paused", startedAt: now - 300_000, elapsedActiveSec: 30 }), now)).toBe(false);
    expect(shouldKeepPartial(timer({ status: "running", elapsedActiveSec: 300 }), now)).toBe(false);
    expect(shouldKeepPartial(timer({ mode: "short_break", status: "running", startedAt: now - 300_000, elapsedActiveSec: 300 }), now)).toBe(false);
  });
});
