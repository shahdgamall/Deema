import { describe, expect, it } from "vitest";
import { checkPlanFeasibility, estimateCompletionDate, isStudyDay, nextStudyDates } from "./projects";
import { pagesOf, projectProgressSummary, resourceProgress, studyMinForUnit, suggestEstimateCorrection, withStoppedPosition } from "./progress";
import { generateSchedule, proposeReschedule } from "./scheduler";
import { learningTotals, plannedVsActual, studyInsights } from "./analytics";
import { cooldownElapsed, pickEncouragement } from "./encouragement";
import { extractContinuationToken, extractInitialData, extractInnerTube, extractPlaylistFromData, extractPlaylistFromHtml, extractPlaylistTotal, formatClock, parseBulkLines, parseContinuationItems, parseDurationInput, parseLengthText, parsePlaylistRss, parseYouTubeUrl, tidyVideoTitle, watchUrlAt } from "./youtube";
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

  it("derives study time from video length and page pace", () => {
    const vr: LearningResource = { id: "rv", projectId: "p1", type: "youtube_playlist", title: "V", studyEstimateMin: 10, status: "in_progress", createdAt: 0, updatedAt: 0, studyFactor: 2 };
    expect(studyMinForUnit(unit({ kind: "video", durationSec: 600, estMin: 5 }), vr)).toBe(20);
    const book: LearningResource = { id: "rb", projectId: "p1", type: "pdf", title: "B", studyEstimateMin: 200, status: "in_progress", createdAt: 0, updatedAt: 0, totalPages: 100, minPerPage: 2 };
    expect(studyMinForUnit(unit({ startPage: 1, endPage: 10, estMin: 5 }), book)).toBe(20);
    expect(pagesOf(unit({ startPage: 3, endPage: 5 }))).toBe(3);
    expect(pagesOf(unit({}))).toBe(0);
  });

  it("records stop positions as resume cursors, cleared at the end", () => {
    const v = unit({ kind: "video", startSec: 0, endSec: 3600, durationSec: 3600 });
    expect(withStoppedPosition(v, { sec: 1500 }).progressSec).toBe(1500);
    expect(withStoppedPosition(v, { sec: 3600 }).progressSec).toBeUndefined();
    expect(withStoppedPosition(v, { page: 5 }).progressSec).toBeUndefined();
    const c = unit({ startPage: 1, endPage: 100 });
    expect(withStoppedPosition(c, { page: 42 }).progressPage).toBe(42);
    expect(withStoppedPosition(c, { page: 100 }).progressPage).toBeUndefined();
    expect(withStoppedPosition(c, { sec: 50 }).progressPage).toBeUndefined();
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

  it("splits a long video by timestamp and fills each day", () => {
    const p = project({ dailyBudgetMin: 30 });
    const vr: LearningResource = { ...res, id: "rv", type: "youtube_playlist", studyFactor: 1.5 };
    // 90-min video × 1.5 = 135 study minutes → 5 days of 30 + a 15-min tail.
    const units = [unit({ id: "v", resourceId: "rv", kind: "video", order: 0, estMin: 25, startSec: 0, endSec: 5400, durationSec: 5400 })];
    const plan = generateSchedule({ project: p, resources: [vr], units, fromDate: "2026-10-12" });
    expect(plan.reduce((a, t) => a + t.plannedMin, 0)).toBe(135);
    expect(plan.slice(0, -1).every((t) => t.plannedMin === 30)).toBe(true);
    expect(plan[0].plannedRange).toContain("0:00 / 20:00");
    const last = plan[plan.length - 1].plannedRange ?? "";
    expect(last).toContain("1:20:00 / 1:30:00");
  });

  it("splits a book by pages from the pace and names the end page", () => {
    const p = project({ dailyBudgetMin: 60 });
    const br: LearningResource = { ...res, minPerPage: 2 };
    const units = [unit({ id: "c", kind: "chapter", order: 0, estMin: 25, startPage: 1, endPage: 100 })];
    const plan = generateSchedule({ project: p, resources: [br], units, fromDate: "2026-10-12" });
    // 100 pages × 2 min = 200 min → 60 + 60 + 60 + 20.
    expect(plan.map((t) => t.plannedMin)).toEqual([60, 60, 60, 20]);
    expect(plan[0].plannedRange).toContain("1 / 30");
    expect(plan[3].plannedRange).toContain("91 / 100");
  });

  it("resumes videos and books from stored cursors", () => {
    const p = project({ dailyBudgetMin: 60 });
    const vr: LearningResource = { id: "rv", projectId: "p1", type: "youtube_playlist", title: "V", studyEstimateMin: 10, status: "in_progress", createdAt: 0, updatedAt: 0, studyFactor: 1 };
    // 60-min video stopped at 20:00 → 40 min left → fits one day starting 20:00.
    const vunits = [unit({ id: "v", resourceId: "rv", kind: "video", order: 0, estMin: 60, startSec: 0, endSec: 3600, durationSec: 3600, progressSec: 1200 })];
    const vplan = generateSchedule({ project: p, resources: [vr], units: vunits, fromDate: "2026-10-12" });
    expect(vplan.length).toBe(1);
    expect(vplan[0].plannedMin).toBe(40);
    expect(vplan[0].plannedRange).toContain("20:00 / 1:00:00");
    expect(vplan[0].startSec).toBe(1200);
    expect(vplan[0].endSec).toBe(3600);
    // 100 pages stopped at 70 → 30 pages × 2 min = 60 min, one day.
    const br: LearningResource = { ...res, minPerPage: 2 };
    const bunits = [unit({ id: "c", kind: "chapter", order: 0, estMin: 200, startPage: 1, endPage: 100, progressPage: 70 })];
    const bplan = generateSchedule({ project: p, resources: [br], units: bunits, fromDate: "2026-10-12" });
    expect(bplan.length).toBe(1);
    expect(bplan[0].plannedMin).toBe(60);
    expect(bplan[0].plannedRange).toContain("71 / 100");
    expect(bplan[0].startPage).toBe(71);
    expect(bplan[0].endPage).toBe(100);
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

  it("parses and formats video lengths", () => {
    expect(parseLengthText("12:34")).toBe(754);
    expect(parseLengthText("1:02:03")).toBe(3723);
    expect(parseLengthText("nonsense")).toBeNull();
    expect(parseLengthText("5")).toBeNull();
    expect(formatClock(754)).toBe("12:34");
    expect(formatClock(3723)).toBe("1:02:03");
    expect(parseDurationInput("12:34")).toBe(754);
    expect(parseDurationInput("20")).toBe(1200);
    expect(parseDurationInput("0")).toBeNull();
  });

  it("extracts videos from page data with durations, deduped in order", () => {
    const data = {
      header: { playlistHeaderRenderer: { title: { simpleText: "Creed" } } },
      contents: {
        a: [{ playlistVideoRenderer: { videoId: "abc12345678", title: { runs: [{ text: "One" }] }, lengthText: { simpleText: "12:34" } } }],
        b: [
          { playlistVideoRenderer: { videoId: "abc12345678", title: { runs: [{ text: "One dup" }] }, lengthText: { simpleText: "12:34" } } },
          { videoRenderer: { videoId: "def12345678", title: { runs: [{ text: "Two" }, { text: "!" }] }, lengthSeconds: "65" } },
          { videoRenderer: { title: { runs: [{ text: "No id" }] } } },
        ],
      },
    };
    const { title, videos } = extractPlaylistFromData(data);
    expect(title).toBe("Creed");
    expect(videos).toEqual([
      { videoId: "abc12345678", title: "One", url: "https://www.youtube.com/watch?v=abc12345678", durationSec: 754 },
      { videoId: "def12345678", title: "Two!", url: "https://www.youtube.com/watch?v=def12345678", durationSec: 65 },
    ]);
  });

  it("pulls the balanced initial-data JSON out of page HTML", () => {
    const payload = { x: { y: ["};", { z: 1 }] } };
    const html = `<html><script>var ytInitialData = ${JSON.stringify(payload)};</script><script>var other = {"a":"};"}</script></html>`;
    expect(extractPlaylistFromHtml("<html></html>")).toBeNull();
    // no videos inside → null (never invent entries)
    expect(extractPlaylistFromHtml(html)).toBeNull();
    // brace scanner survives nested }; sequences inside strings
    expect(extractInitialData(html)).toEqual(payload);
    const withVideo = `<html><script>var ytInitialData = ${JSON.stringify({
      contents: [{ playlistVideoRenderer: { videoId: "abc12345678", title: { runs: [{ text: "T" }] }, lengthText: { simpleText: "3:05" } } }],
    })};</script></html>`;
    expect(extractPlaylistFromHtml(withVideo)?.videos).toEqual([
      { videoId: "abc12345678", title: "T", url: "https://www.youtube.com/watch?v=abc12345678", durationSec: 185 },
    ]);
  });

  it("builds timestamped watch links without touching other URLs", () => {
    expect(watchUrlAt("https://www.youtube.com/watch?v=abc12345678", 750)).toBe(
      "https://www.youtube.com/watch?v=abc12345678&t=750s",
    );
    expect(watchUrlAt("https://youtu.be/abc12345678", 61)).toContain("t=61s");
    expect(watchUrlAt("https://example.com/book.pdf", 60)).toBe("https://example.com/book.pdf");
    expect(watchUrlAt("not a url", 60)).toBe("not a url");
  });

  it("parses bulk paste lines and reports bad ones", () => {
    const { lines, bad } = parseBulkLines(
      "https://www.youtube.com/watch?v=abc12345678 | Intro | 12:34\nhttps://youtu.be/def12345678\njust some words\nhttps://www.youtube.com/watch?v=abc12345678 | Dup | 5",
    );
    expect(bad).toEqual(["just some words"]);
    expect(lines).toEqual([
      { videoId: "abc12345678", url: "https://www.youtube.com/watch?v=abc12345678", title: "Intro", durationSec: 754 },
      { videoId: "def12345678", url: "https://www.youtube.com/watch?v=def12345678" },
      { videoId: "abc12345678", url: "https://www.youtube.com/watch?v=abc12345678", title: "Dup", durationSec: 300 },
    ]);
  });

  it("reads totals, continuation tokens and inner-tube keys", () => {
    const data = {
      header: {
        playlistHeaderRenderer: {
          title: { simpleText: "Big" },
          stats: [{ runs: [{ text: "50" }, { text: " videos" }] }],
        },
      },
      contents: [
        {
          playlistVideoListRenderer: {
            contents: [{ playlistVideoRenderer: { videoId: "abc12345678", title: { runs: [{ text: "One" }] } } }],
            continuations: [{ nextContinuationData: { continuation: "TOKEN123" } }],
          },
        },
      ],
    };
    expect(extractPlaylistTotal(data)).toBe(50);
    expect(extractContinuationToken(data)).toBe("TOKEN123");
    expect(extractContinuationToken({})).toBeNull();
    expect(extractPlaylistTotal({})).toBeNull();
    expect(extractInnerTube('<script>"INNERTUBE_API_KEY":"KEY1","INNERTUBE_CLIENT_VERSION":"2.99"</script>')).toEqual({
      key: "KEY1",
      version: "2.99",
    });
    expect(extractInnerTube("<html></html>")).toBeNull();
  });

  it("parses continuation items and the next token", () => {
    const json = {
      onResponseReceivedActions: [
        {
          appendContinuationItemsAction: {
            continuationItems: [
              { playlistVideoRenderer: { videoId: "abc12345678", title: { runs: [{ text: "A" }] }, lengthText: { simpleText: "4:00" } } },
              { continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token: "NEXT" } } } },
            ],
          },
        },
      ],
    };
    const page = parseContinuationItems(json);
    expect(page.videos).toEqual([
      { videoId: "abc12345678", title: "A", url: "https://www.youtube.com/watch?v=abc12345678", durationSec: 240 },
    ]);
    expect(page.token).toBe("NEXT");
    expect(parseContinuationItems({})).toEqual({ videos: [], token: null });
  });

  it("tidies titles without inventing content", () => {
    expect(tidyVideoTitle("Lesson 5 | Some Channel")).toBe("Lesson 5");
    expect(tidyVideoTitle("Intro  #deen  #quran  ")).toBe("Intro");
    expect(tidyVideoTitle("A - B")).toBe("A - B");
    expect(tidyVideoTitle("  spaced   out  ")).toBe("spaced out");
    expect(tidyVideoTitle("x".repeat(100)).length).toBeLessThanOrEqual(80);
  });
});
