import { describe, expect, it } from "vitest";
import { checkPlanFeasibility, estimateCompletionDate, isStudyDay, nextStudyDates } from "./projects";
import { projectProgressSummary, resourceProgress, suggestEstimateCorrection } from "./progress";
import { generateSchedule, proposeReschedule } from "./scheduler";
import { learningTotals, plannedVsActual, studyInsights } from "./analytics";
import { cooldownElapsed, pickEncouragement } from "./encouragement";
import { parsePlaylistRss, parseYouTubeUrl } from "./youtube";
import type { LearningProject, LearningResource, LearningUnit } from "../types";

function project(over: Partial<LearningProject> = {}): LearningProject {
  return {
    id: "p1",
    title: "Creed",
    status: "active",
    studyDays: [0, 1, 2, 3, 4, 5, 6],
    dailyBudgetMin: 60,
    strategy: "focus_one",
    createdAt: 0,
    updatedAt: 0,
    ...over,
  };
}

function unit(over: Partial<LearningUnit> = {}): LearningUnit {
  return {
    id: `u_${Math.random().toString(36).slice(2, 7)}`,
    projectId: "p1",
    resourceId: "r1",
    title: "Unit",
    kind: "chapter",
    order: 0,
    estMin: 30,
    createdAt: 0,
    updatedAt: 0,
    ...over,
  };
}

describe("learning projects", () => {
  it("restricts study days to the chosen weekdays", () => {
    const p = project({ studyDays: [1] }); // Mondays; 2026-10-12 is a Monday
    expect(isStudyDay(p, "2026-10-12")).toBe(true);
    expect(isStudyDay(p, "2026-10-13")).toBe(false);
  });

  it("estimates completion from the daily budget", () => {
    const p = project({ dailyBudgetMin: 60 });
    expect(estimateCompletionDate(p, 60, "2026-10-12")).toBe("2026-10-12");
    expect(estimateCompletionDate(p, 120, "2026-10-12")).toBe("2026-10-13");
  });

  it("returns null when paused", () => {
    expect(estimateCompletionDate(project({ status: "paused" }), 60, "2026-10-12")).toBeNull();
  });

  it("flags unrealistic deadlines with suggestions", () => {
    const p = project({ dailyBudgetMin: 30, targetDate: "2026-10-12" });
    const f = checkPlanFeasibility(120, p, "2026-10-12");
    expect(f.feasible).toBe(false);
    expect(f.deficitMin).toBe(90);
    expect(f.suggestions).toContain("extend_deadline");
  });

  it("lists upcoming study dates skipping off days", () => {
    const p = project({ studyDays: [1] });
    expect(nextStudyDates(p, "2026-10-12", 2)).toEqual(["2026-10-12", "2026-10-19"]);
  });
});

describe("learning progress", () => {
  it("keeps page and video measures separate", () => {
    const book: LearningResource = { id: "r1", projectId: "p1", type: "pdf", title: "Book", studyEstimateMin: 60, status: "in_progress", createdAt: 0, updatedAt: 0, totalPages: 100 };
    const units = [
      unit({ id: "a", resourceId: "r1", startPage: 1, endPage: 20, completedAt: 1 }),
      unit({ id: "b", resourceId: "r1", startPage: 21, endPage: 40 }),
    ];
    const pr = resourceProgress(book, units);
    expect(pr.kind).toBe("pages");
    expect(pr.done).toBe(20);
    expect(pr.rate).toBeCloseTo(0.2);
  });

  it("summarises remaining minutes without blending measures", () => {
    const s = projectProgressSummary([], [unit({ estMin: 30 }), unit({ estMin: 20, completedAt: 5 })]);
    expect(s.remainingMin).toBe(30);
    expect(s.unitRate).toBeCloseTo(0.5);
  });

  it("suggests corrections only with enough divergent evidence", () => {
    expect(suggestEstimateCorrection(30, [31, 29])).toBeNull();
    expect(suggestEstimateCorrection(30, [60, 62, 58])).not.toBeNull();
  });
});

describe("scheduler", () => {
  const res: LearningResource = { id: "r1", projectId: "p1", type: "pdf", title: "Book", studyEstimateMin: 90, status: "in_progress", createdAt: 0, updatedAt: 0 };

  it("packs units into daily budgets", () => {
    const p = project({ dailyBudgetMin: 60 });
    const units = [unit({ id: "a", order: 0, estMin: 30 }), unit({ id: "b", order: 1, estMin: 30 }), unit({ id: "c", order: 2, estMin: 30 })];
    const plan = generateSchedule({ project: p, resources: [res], units, fromDate: "2026-10-12" });
    expect(plan.length).toBe(2);
    expect(plan[0].plannedMin).toBe(60);
    expect(plan[1].plannedMin).toBe(30);
  });

  it("splits oversized units across days", () => {
    const p = project({ dailyBudgetMin: 30 });
    const plan = generateSchedule({ project: p, resources: [res], units: [unit({ id: "a", estMin: 60 })], fromDate: "2026-10-12" });
    expect(plan.length).toBe(2);
    expect(plan.reduce((a, t) => a + t.plannedMin, 0)).toBe(60);
  });

  it("reschedules missed days without overloading one day", () => {
    const p = project({ dailyBudgetMin: 60 });
    const moves = proposeReschedule(
      p,
      [
        { learningTaskId: "x", scheduledDate: "2026-10-10", plannedMin: 40 },
        { learningTaskId: "y", scheduledDate: "2026-10-11", plannedMin: 40 },
      ],
      "2026-10-12",
    );
    expect(moves.length).toBe(2);
    expect(moves[0].to).not.toBe(moves[1].to);
  });
});

describe("learning analytics", () => {
  it("attributes each session once and counts active days", () => {
    const t = new Date("2026-10-12T10:00:00").getTime();
    const sessions = [
      { id: "s1", timerId: "tm", taskId: "t1", mode: "focus" as const, startedAt: t, endedAt: t + 1500 * 1000, elapsedSec: 1500, status: "completed" as const, projectId: "p1", learningTaskId: "lt1" },
      { id: "s2", timerId: "tm", taskId: "t1", mode: "focus" as const, startedAt: t + 3600 * 1000, endedAt: t + 3600 * 1000 + 900 * 1000, elapsedSec: 900, status: "completed" as const, projectId: "p1", learningTaskId: "lt1" },
    ];
    const totals = learningTotals(sessions, "p1");
    expect(totals.focusSec).toBe(2400);
    expect(totals.activeDays).toBe(1);
    const pva = plannedVsActual(
      [{ id: "lt1", taskId: "t1", projectId: "p1", resourceId: "r1", unitIds: [], plannedMin: 50, scheduledDate: "2026-10-12", createdAt: 0, updatedAt: 0 }],
      [{ id: "t1", title: "Read", status: "completed", priority: "medium", tags: [], createdAt: 0, updatedAt: 0, completedAt: t }],
      sessions,
    );
    expect(pva.actualMin).toBe(40);
    expect(pva.completionRate).toBe(1);
  });

  it("withholds insights until enough history exists", () => {
    expect(studyInsights([])).toEqual([]);
    const t = new Date("2026-10-12T10:00:00").getTime();
    const few = [{ id: "s1", timerId: "tm", mode: "focus" as const, startedAt: t, endedAt: t + 60000, elapsedSec: 60, status: "completed" as const, projectId: "p1" }];
    expect(studyInsights(few)).toEqual([]);
  });
});

describe("encouragement", () => {
  it("celebrates milestones and stays subtle otherwise", () => {
    expect(pickEncouragement("session_complete", { sessionCount: 5, taskCount: 0, daysSinceLastStudy: 0 })?.tone).toBe("celebrate");
    expect(pickEncouragement("session_complete", { sessionCount: 2, taskCount: 0, daysSinceLastStudy: 0 })?.tone).toBe("subtle");
  });

  it("welcomes back only after real gaps, never with guilt", () => {
    expect(pickEncouragement("return_after_miss", { sessionCount: 3, taskCount: 1, daysSinceLastStudy: 1 })).toBeNull();
    expect(pickEncouragement("return_after_miss", { sessionCount: 3, taskCount: 1, daysSinceLastStudy: 5 })?.key).toBe("welcome_back");
  });

  it("enforces cooldowns", () => {
    expect(cooldownElapsed(null, 1000, "subtle")).toBe(true);
    expect(cooldownElapsed(1000, 2000, "subtle")).toBe(false);
  });
});

describe("youtube helpers", () => {
  it("parses playlist and video URLs", () => {
    expect(parseYouTubeUrl("https://www.youtube.com/playlist?list=PLabc123XYZ4567890").playlistId).toBe("PLabc123XYZ4567890");
    expect(parseYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLabc123XYZ4567890")).toEqual({
      playlistId: "PLabc123XYZ4567890",
      videoId: "dQw4w9WgXcQ",
    });
    expect(parseYouTubeUrl("https://youtu.be/dQw4w9WgXcQ")?.videoId).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeUrl("not a url")).toEqual({});
  });

  it("parses RSS entries without fabricating data", () => {
    const xml = `<feed><title>My &amp; Playlist</title><entry><yt:videoId>abc12345678</yt:videoId><title>Lesson 1</title></entry><entry><title>No id here</title></entry></feed>`;
    const { title, videos } = parsePlaylistRss(xml);
    expect(title).toBe("My & Playlist");
    expect(videos).toEqual([{ videoId: "abc12345678", title: "Lesson 1", url: "https://www.youtube.com/watch?v=abc12345678" }]);
  });
});
