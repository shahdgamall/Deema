# DailyOS — Habits, Tasks & Focus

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
