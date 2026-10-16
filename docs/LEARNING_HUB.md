# Deema Learning Hub

Project-first study management built on the existing task, Pomodoro, and
analytics systems — not a second app.

## The loop

`LearningProject → LearningResource → LearningUnit → generated LearningTask
(linked Task) → existing Pomodoro (+ learning context) → one FocusSession
record → post-session summary (actual range + note) → recordLearningProgress
→ updated schedule → analytics.`

## Data model (`src/domain/types.ts`, `src/domain/schemas.ts`)

- `LearningProject` — title, category, status
  (`not_started/active/paused/completed/archived`), `studyDays: Weekday[]`
  (empty = daily), `dailyBudgetMin`, `targetDate?`, `strategy`
  (`focus_one/alternate/mixed/deadline`).
- `LearningResource` — `youtube_playlist/youtube_video/pdf/manual`, `url?`,
  `fileId?` (IndexedDB key, never localStorage), totals, `studyEstimateMin`
  (includes notes/pauses — kept separate from raw playback length),
  resume positions (`positionPage/positionSec`).
- `LearningUnit` — chapter/video/pages/section with ordering, page/sec
  ranges, `estMin`, `completedAt?`.
- `LearningTask` — **linking model**: `taskId` points at the real `Task`
  (title/due/status live there), plus `unitIds`, `plannedMin`,
  `plannedRange?/actualRange?`, `scheduledDate`.
- `FocusSession` — optional `learningTaskId/projectId/resourceId/unitId`,
  `rangeBefore?/rangeAfter?`, `note?`. Written once by the timer engine
  (same `timerId:startedAt` dedupe); multiple sessions per task accumulate
  without double-counting.
- `TaskNote` — optional `projectId/resourceId/unitId/page/atSec` scope;
  notes created from a learning task auto-carry project/resource scope and
  surface in the project's unified notes view.

Persistence: four arrays on `AppState`, structural defaults in
`parseAppState` (existing data untouched), included in settings
export/import. Deleting a project/resource removes generated tasks + notes
but **keeps sessions** for analytics.

## Scheduling (`src/domain/learning/scheduler.ts`)

- `generateSchedule` packs incomplete units into study days within the daily
  budget; oversized units span days; `focus_one/alternate/deadline` emit one
  task/day, `mixed` up to two resources/day; already-committed minutes
  (`bookedMinPerDate`) are respected; units covered by unfinished tasks are
  not re-planned. Work is tracked in native content: long videos split by
  timestamp (`Lesson 5 · 12:30–38:00`), books by page pace
  (`Ch. 3 · 35–48`), so every day fills the chosen budget with an exact
  resume point.
- `checkPlanFeasibility` explains unrealistic deadlines (deficit minutes +
  `extend_deadline/increase_budget/reduce_scope` suggestions + extra days).
- `proposeReschedule` moves missed tasks forward only, never overloading a
  day, never touching completed work.

## Integrations

- **YouTube** (`src/app/api/youtube/route.ts`): keyless import in two
  stages — fast public feed first, then the full playlist page (real
  ordering **and real durations**) when the feed comes back empty. Single
  videos resolve titles via oEmbed; bulk paste resolves titles via POST.
  Where no length is known the per-video estimate applies. Errors map to
  manual-entry fallbacks; metadata is never fabricated.
- **PDF** (`src/lib/pdf-import.ts`, `src/lib/learning-files.ts`): pdf.js
  extracts title/page count/chapter outline locally; files stored in
  IndexedDB (`deema-learning`); scanned/outlineless PDFs fall back to manual
  ranges with an honest note. Re-attaching is required on a new device.
- **Timer**: learning context rides on `FocusTimer` (`learningTaskId`,
  `projectId`, `resourceId`) into the single session record; the fullscreen
  view shows project/resource/range chips and a per-session summary
  (actual range, reflection, optional task completion, focus-again).
- **Encouragement** (`src/domain/learning/encouragement.ts`): event-driven,
  rotating subtle messages, celebrations for milestones (1/5/25/50/100),
  supportive welcome-back after ≥ 3 missed days, cooldowns (4h subtle / 24h
  celebrate), off-switch in Settings. Never guilt-inducing, never during
  focus.
- **Analytics** (`src/domain/learning/analytics.ts`): per-project totals,
  planned-vs-actual (actual from sessions only, each counted once), insights
  gated on sufficient history (weekday ≥ 8 sessions, averages ≥ 3 active
  days, inactivity ≥ 14 days). Page measures (books) and video counts
  (playlists) are never blended into one percentage.

## Tests

`src/domain/learning/learning.test.ts` — 18 cases covering study-day
math, feasibility, page/video progress separation, schedule packing +
splitting, overload-free rescheduling, single-attribution analytics,
insight gating, encouragement tones/cooldowns, YouTube URL/RSS parsing.
