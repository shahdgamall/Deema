<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# DailyOS — agent notes

Next.js 16 + React 19 + Tailwind v4 + `next-themes`. Local-first app: all
state lives in browser `localStorage` (`dailyos.v1`), no backend.

## Commands

- `npm test` — vitest (`vitest.config.ts`, node env, `src/**/*.test.ts`)
- `npm run lint` — eslint, zero warnings expected
- `npx tsc --noEmit` — strict typecheck
- `npm run build` — must pass; runs its own typecheck + prerender
- Start prod server with `npx next start -p <port>` — do NOT use
  `npm run start -- -p <port>` (npm swallows `-p`, Next treats the port as a
  directory). Shell is PowerShell: no `grep`/`head` (use `Select-Object`).

## Architecture

- `src/domain/` — pure business logic, NO React imports. All rules live
  here: `habits.ts` (scheduling), `streak.ts` (required-habit streak),
  `heatmap.ts`, `timers.ts` (timestamp-derived countdowns), `analytics.ts`,
  `quotes.ts`, `dates.ts` (local `YYYY-MM-DD` keys), `schemas.ts` (Zod).
  Never duplicate these rules in components.
- `src/lib/store/app-store.tsx` — `AppProvider` + `useApp()` CRUD actions.
  `src/lib/store/storage.ts` — versioned persistence + cross-tab sync.
  To change backends, swap the storage adapter, not the UI.
- `src/app/` — one route per page (`/`, `/tasks`, `/habits`, `/focus`,
  `/analytics`, `/settings`). `layout.tsx` wraps everything in `<Suspense>`
  (see prerender gotcha below).

## Gotchas (all bitten before — don't regress)

1. **No clock reads during render.** `new Date()` / `Date.now()` in a client
   component's render path fails `next build`
   (`blocking-prerender-current-time-client`). Reads belong in event
   handlers, intervals, or state initializers that only run client-side.
   The root `<Suspense>` boundary in `layout.tsx` keeps the shell streaming
   at request time — do not remove it.
2. **`export const dynamic = "force-dynamic"` does NOT work** with
   `cacheComponents` (build error). Use Suspense boundaries instead.
3. **Strict hooks lint is enforced as errors:** no `setState` in effects
   (dialog form resets use conditional mount + `useState` initial values,
   not reset effects), no ref writes during render (sync refs in effects),
   derive values (e.g. screen-reader announcements) during render.
   `ThemeToggle`'s mount guard is the one intentional exception (commented).
4. **Timers:** remaining time derives from `endsAt` timestamps, never from a
   decrementing counter. The completion engine in `AppProvider` dedupes via
   `timerId:startedAt` keys — keep that invariant.
5. **Streak:** computed from history, no counters. Only habits with
   `requiredForStreak` scheduled that day count; ineligible days are skipped,
   never penalized. Cover new cases in `src/domain/streak.test.ts`.
6. Deleting a task deletes its notes but KEEPS its focus sessions
   (analytics retention). Deleting a habit deletes its completions.
7. `npm install` may need `--legacy-peer-deps`; the `EBADENGINE` node-version
   warning (have 22.12, wants ^22.13) is harmless.
8. **README flowcharts are load-bearing docs.** The Mermaid diagrams under
   "How it works" mirror `src/domain/` + the store engine. Any commit that
   changes scheduling, streak, timer, session, analytics, or persistence
   logic must update the matching diagram in the same commit.
