import { describe, expect, it } from "vitest";
import { aggregateRange, totalsOf, uniqueSeconds } from "./analytics";
import type { FocusSession } from "./types";

function sess(id: string, start: string, elapsedSec: number, status: "completed" | "partial" = "completed"): FocusSession {
  const startedAt = new Date(`${start}`).getTime();
  return { id, timerId: "t", mode: "focus", startedAt, endedAt: startedAt + elapsedSec * 1000, elapsedSec, status };
}

describe("analytics", () => {
  it("deduplicates overlapping sessions for unique clock time", () => {
    const base = new Date("2026-10-09T10:00:00").getTime();
    expect(
      uniqueSeconds([
        { start: base, end: base + 1500_000 },
        { start: base + 600_000, end: base + 2100_000 },
      ]),
    ).toBe(2100);
  });

  it("sums non-overlapping sessions fully", () => {
    const base = new Date("2026-10-09T10:00:00").getTime();
    expect(
      uniqueSeconds([
        { start: base, end: base + 600_000 },
        { start: base + 900_000, end: base + 1500_000 },
      ]),
    ).toBe(1200);
  });

  it("aggregates a range and counts tasks by completion day", () => {
    const sessions = [sess("s1", "2026-10-09T10:00:00", 1500), sess("s2", "2026-10-08T10:00:00", 600, "partial")];
    const tasks = [
      { id: "t1", title: "A", status: "completed", priority: "high", tags: [], createdAt: 0, updatedAt: 0, completedAt: new Date("2026-10-09T12:00:00").getTime() },
      { id: "t2", title: "B", status: "todo", priority: "low", tags: [], createdAt: 0, updatedAt: 0 },
    ] as never;
    const days = aggregateRange("2026-10-08", "2026-10-09", sessions, tasks, [], []);
    expect(days).toHaveLength(2);
    expect(days[1]!.tasksCompleted).toBe(1);
    expect(days[1]!.sessions).toBe(1);
    expect(days[0]!.sessions).toBe(1);
    const totals = totalsOf(days);
    expect(totals.tasksCompleted).toBe(1);
    expect(totals.focusSec).toBe(2100);
  });

  it("handles empty datasets gracefully", () => {
    const days = aggregateRange("2026-10-08", "2026-10-09", [], [], [], []);
    const totals = totalsOf(days);
    expect(totals.focusSec).toBe(0);
    expect(totals.avgHabitRate).toBeNull();
    expect(totals.avgDailyFocusSec).toBe(0);
  });
});
