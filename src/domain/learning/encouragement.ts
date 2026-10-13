export type EncouragementEvent =
  | "session_start"
  | "session_complete"
  | "task_complete"
  | "return_after_miss"
  | "milestone";

export type EncouragementTone = "subtle" | "celebrate";

export interface Encouragement {
  /** i18n key suffix under learn.encourage.* */
  key: string;
  tone: EncouragementTone;
}

export interface EncouragementContext {
  sessionCount: number;
  taskCount: number;
  daysSinceLastStudy: number;
}

/**
 * Event-driven encouragement. Pure: callers handle throttling/display.
 * - Routine actions -> subtle, rotating keys (no repeats back-to-back).
 * - Milestones (1st/5th/25th/50th session) -> celebrate.
 * - Return after >= 3 missed days -> supportive, never guilt-inducing.
 */
export function pickEncouragement(
  event: EncouragementEvent,
  ctx: EncouragementContext,
  salt = 0,
): Encouragement | null {
  if (event === "session_start") {
    const pool = ["step", "begin", "small"];
    return { key: pool[(ctx.sessionCount + salt) % pool.length], tone: "subtle" };
  }
  if (event === "session_complete") {
    if ([1, 5, 25, 50, 100].includes(ctx.sessionCount)) {
      return { key: `milestone_${ctx.sessionCount}`, tone: "celebrate" };
    }
    const pool = ["done", "focus", "steady"];
    return { key: pool[(ctx.sessionCount + salt) % pool.length], tone: "subtle" };
  }
  if (event === "task_complete") {
    if (ctx.taskCount === 1) return { key: "first_task", tone: "celebrate" };
    return { key: "task_done", tone: "subtle" };
  }
  if (event === "return_after_miss") {
    if (ctx.daysSinceLastStudy < 3) return null;
    return { key: "welcome_back", tone: "subtle" };
  }
  if (event === "milestone") {
    return { key: "milestone_generic", tone: "celebrate" };
  }
  return null;
}

/** Minimum hours between two encouragement pop-ups of the same tone. */
export function encouragementCooldownHrs(tone: EncouragementTone): number {
  return tone === "celebrate" ? 24 : 4;
}

export function cooldownElapsed(lastShownAt: number | null, now: number, tone: EncouragementTone): boolean {
  if (lastShownAt == null) return true;
  return now - lastShownAt >= encouragementCooldownHrs(tone) * 3600 * 1000;
}
