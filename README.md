# Deema — Habits, Tasks, Focus & Learning

<img src="public/deema-collapse-light.svg" alt="Deema logo" width="108" /> 

A calm, local-first personal productivity web app: daily habits with streaks,
a task manager with notes, independent Pomodoro timers, a Learning Hub for
study projects, and analytics computed from your real data. No account, no
server — everything stays in your browser.

## Features

- **Overview** — daily command center: greeting, rotating scholar quote,
  today's habits, today's tasks, focus summary, streak card.
- **Tasks** — full CRUD with priorities, due dates, categories, search,
  status/priority filters, sorting, list + board views, per-task notes, and
  linked focus sessions.
- **Habits** — weekday recurrence schedules, required-vs-optional streak
  flag, archive (keeps history) / delete (confirmed), GitHub-style yearly
  contribution heatmap.
- **Focus** — multiple independent Pomodoro timers with timestamp-based
  countdowns (survive refresh/suspend), pause/resume/skip, auto phase
  advance, completed + partial session records.
- **Analytics** — week/month/custom ranges with previous-period comparison;
  overlapping timers de-duplicated into unique clock time; learning-study
  summary card linking into the Hub.
- **Learning Hub** — project-first study management: projects with study
  days, daily budgets, target dates and 4 scheduling strategies; resources
  (YouTube playlists via a keyless feed proxy, PDFs with chapter extraction,
  manual notes); generated daily tasks linked to real Deema tasks; the same
  Pomodoro timer with learning context and a post-session summary; scoped
  notes; rescheduling that never overloads a day; study analytics with
  honest empty states.
- **Settings** — light/dark/system theme, timer durations, streak rules,
  JSON export/import, guarded full reset.

## Getting started

Requirements: Node.js 20.19+ / 22.13+ recommended (`npm install` may need
`--legacy-peer-deps` on older Node).

```bash
npm install
npm run dev      # http://localhost:3000
```

## Scripts

| Command          | What it does                              |
| ---------------- | ----------------------------------------- |
| `npm run dev`    | Development server                        |
| `npm run build`  | Production build (typecheck + prerender)  |
| `npm run start`  | Serve the production build                |
| `npm run lint`   | ESLint — must be zero warnings            |
| `npm test`       | Vitest suite (`src/**/*.test.ts`)         |
| `npx tsc --noEmit` | Strict TypeScript check                 |

## Project structure

```text
src/
  app/            # Routes: /, /tasks, /habits, /learn, /focus, /analytics, /settings
                  # + /kahf (mushaf reader + reciter audio) + /azkar/[kind]
                  # + /zikr (tasbih counter) + /learn/[id] + /api/youtube (keyless playlist proxy)
  components/     # ui/ primitives · layout/ shell+nav · tasks/ · habits/ · learn/
  domain/         # Pure business logic (no React): habits, streak, heatmap,
                  # timers, analytics, quotes, dates, schemas, types, kahf,
                  # kahf-audio, zikr, readers,
                  # learning/ (projects, progress, scheduler, analytics,
                  # encouragement, youtube)
  lib/
    store/        # app-store.tsx (AppProvider + actions) · storage.ts
    utils.ts      # + pdf-import.ts · learning-files.ts (IndexedDB) ·
                  # encouragement-state.ts · session-bg.ts
```

Business rules live in `src/domain/` and are covered by unit tests. UI
components consume them via the `useApp()` store — never reimplement rules
in components.

## How it works

> Convention: when domain logic changes, update these diagrams in the same
> commit (see `AGENTS.md`). They render natively on GitHub.

### Data flow

```mermaid
flowchart LR
    UI["Pages & components"] -->|"actions: add/toggle/update"| Store["AppProvider store"]
    Store -->|"setState"| State[("React state")]
    State -->|"persist effect"| LS[("localStorage · dailyos.v1")]
    LS -->|"hydrate on mount"| State
    LS -->|"storage event"| State
    State -->|"selectors"| UI
```

### Habit completion → streak → heatmap

```mermaid
flowchart TD
    Toggle["User toggles habit for local date"] --> Rec{"Completion record\nexists?"}
    Rec -->|"yes"| Del["Delete record (undo)"]
    Rec -->|"no"| Add["Create record\nhabitId + localDate"]
    Del --> Verdict
    Add --> Verdict["verdictForDate per day"]
    Reader["azkar reader: counters → 0\nzikr reader: 1000 pledge reached"] --> Add
    Verdict -->|"all required scheduled habits done"| S["success"]
    Verdict -->|"eligible day ended incomplete"| F["failed"]
    Verdict -->|"today still open"| P["pending"]
    Verdict -->|"nothing required scheduled"| I["ineligible — skipped"]
    S --> Streak["calculateStreak: walk back from today\n(or yesterday if pending)"]
    F --> Streak
    P --> Streak
    I --> Streak
    Streak --> Out["current + best → streak cards"]
    Streak --> Heat["heatmapYear → level 0–4 cells"]
```

### Focus timer lifecycle

```mermaid
flowchart TD
    Create["createTimer → idle"] --> Start["start: endsAt = now + remaining"]
    Start --> Run["running: remaining = endsAt − now"]
    Run --> Pause["pause: freeze remaining\naccrue elapsedActiveSec"]
    Pause --> Resume["resume: endsAt = now + remaining"]
    Resume --> Run
    Run -->|"endsAt reached (1s engine)"| Done{"dedupe key seen?"}
    Done -->|"no"| Sess["save session record"]
    Done -->|"yes"| Next
    Sess --> Next["advance mode: focus → break → focus\nlong break every N cycles"]
    Run -->|"skip / remove"| Partial{"focus + elapsed ≥ 60s?"}
    Partial -->|"yes"| PSess["save partial session"]
    Partial -->|"no"| Discard["discard"]
```

### Analytics pipeline

```mermaid
flowchart LR
    S[("sessions")] --> Agg["aggregateRange per local day"]
    T[("tasks · completedAt")] --> Agg
    H[("habits + completions")] --> Agg
    Agg --> Tot["totalsOf: unique clock time\nvia interval merge"]
    Tot --> KPI["KPIs + deltas vs previous period"]
    Tot --> Charts["focus / habit / task charts"]
    S --> Learn["learningTotals per project\n+ plannedVsActual"]
    Learn --> LCharts["study charts + insights\n(gated on enough data)"]
```

### Learning Hub flow

```mermaid
flowchart TD
    P["LearningProject:\nstudy days · budget · strategy · target"] --> Res["LearningResources:\npdf · youtube · manual"]
    Res --> Units["LearningUnits:\nchapters · videos · page ranges"]
    Units --> Sched["generateSchedule:\npack remaining units into study days"]
    Sched --> Feas{"fits before target?"}
    Feas -->|"no"| Why["explain deficit +\nsuggest extend / budget / scope"]
    Feas -->|"yes"| LT["LearningTask → real Task\ndueDate = scheduledDate"]
    LT --> Today["Today plan · Tasks board\n(with project badge)"]
    Today --> Timer["existing Pomodoro\n+ learning context"]
    Timer -->|"engine writes one record"| Sess["FocusSession\n+ project/resource/range"]
    Sess --> Sum["session summary:\nactual range + note"]
    Sum --> Prog["recordLearningProgress:\nunits done · positions · ETA"]
    Prog --> Sched
    Miss["missed day"] --> Re["proposeReschedule:\nforward only · never overload"]
    Re --> LT
    Sess --> AN["learning analytics"]
```

## Data & persistence

Stored locally under the `dailyos.v1` localStorage key (versioned JSON,
validated on load, cross-tab synced). Key rules:

- Habit completions are unique per `(habitId, localDate)`; all dates use the
  device's local calendar.
- The streak is computed from history, not a counter: a day counts only when
  every *required* habit scheduled that day is done.
- Deleting a task removes its notes but keeps its focus sessions for
  analytics. Deleting a habit removes its completion history.
- Focus timers derive remaining time from `endsAt` timestamps; pausing never
  counts as focus time; early stops ≥ 60 s are kept as `partial` sessions.
- Learning tasks *link* to real tasks (`taskId`) — one task record, one
  status; timer completion alone never completes a learning task.
- Deleting a learning project/resource removes its generated tasks and notes
  but keeps recorded study sessions for analytics (same rule as tasks).
- YouTube import uses the keyless public feed (recent videos, no durations):
  durations are user estimates, never fabricated; private/unavailable
  playlists fall back to manual entry with a clear error.
- PDF chapter extraction runs locally via pdf.js; scanned PDFs without an
  outline fall back to manual page ranges. Uploaded files live in IndexedDB
  on the device (localStorage JSON only holds metadata + progress).

See `docs/DEVELOPMENT_ROADMAP.md` for implementation status and next steps.
