# Deema — Habits, Tasks & Focus

<img src="public/deema-collapse-light.svg" alt="Deema logo" width="108" /> 

A calm, local-first personal productivity web app: daily habits with streaks,
a task manager with notes, independent Pomodoro timers, and analytics computed
from your real data. No account, no server — everything stays in your browser.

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
  overlapping timers de-duplicated into unique clock time.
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
  app/            # Routes: /, /tasks, /habits, /focus, /analytics, /settings
  components/     # ui/ primitives · layout/ shell+nav · tasks/ · habits/
  domain/         # Pure business logic (no React): habits, streak, heatmap,
                  # timers, analytics, quotes, dates, schemas, types
  lib/
    store/        # app-store.tsx (AppProvider + actions) · storage.ts
    utils.ts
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
    Reader["azkar reader: counters → 0"] --> Add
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

See `docs/DEVELOPMENT_ROADMAP.md` for implementation status and next steps.
