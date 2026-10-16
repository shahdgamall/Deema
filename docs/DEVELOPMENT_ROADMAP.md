# DailyOS — Development Roadmap

Last updated: 2026-10-10. Reflects the actual implementation in this repo.

## Shipped ✅

All seven spec phases are implemented and verified
(`npm test` 26/26 · `npm run lint` clean · `tsc` clean · `next build` green):

- [x] **Phase 1 — Foundation.** Next.js 16 App Router + TS strict + Tailwind
      v4 + shadcn-style primitives + next-themes. Responsive shell (desktop
      sidebar / mobile bottom nav), header with quote strip + theme toggle,
      localStorage repository (`dailyos.v1`) behind `AppProvider`.
      Theme tokens from ColorHunt `790d16 · e5d3af · f5efe1 · aec4d4`
      (light: cream/red/blue; dark: black + #2A1A0E).
- [x] **Phase 2 — Tasks & notes.** CRUD with Zod validation, detail drawer,
      timestamped notes (add/edit/delete), search, status/priority filters,
      due/priority/newest sort, overdue/today/upcoming grouping, list + board
      views, task-linked focus sessions. Delete cascades to notes only.
- [x] **Phase 3 — Habits & streaks.** Weekday schedules, start/end dates,
      required-for-streak flag, archive vs delete semantics, deterministic
      streak engine (today-or-yesterday anchor, ineligible days skipped),
      yearly heatmap with year navigation, legend, tooltips.
- [x] **Phase 4 — Pomodoro.** Independent timers, timestamp-derived
      countdowns surviving refresh/suspend, pause/resume/reset/skip/remove,
      auto phase advance, completed vs partial (≥ 60 s) sessions, task
      linking, completion announcements for screen readers.
- [x] **Phase 5 — Analytics.** Week / last-week / month / last-month / custom
      ranges, previous-period deltas, unique-clock-time totals alongside
      recorded timer totals, focus/habit/task charts (Recharts), empty states.
- [x] **Phase 6 — Quotes.** 8 sourced entries; rotation serves verified ones
      only, stable per 3-hour window, manual next, Arabic RTL + attribution.
- [x] **Phase 8 — Arabic/English + Thmanyah type.** AR/EN dictionaries with
      type-checked parity, persisted locale + digit-shape preferences
      (Arabic-Indic stats, Latin countdowns/clocks/charts), RTL layout with
      logical properties, localized validation messages, Thmanyah Sans body
      + Serif Display headings with a real type scale.
- [x] **Phase 9 — Azkar + fullscreen polish.** Seeded morning/evening habits
      with a Hisn-Muslim reader (repeat counters persisted per day,
      auto-completes the habit), chromeless fit-to-viewport focus sessions
      over a photo backdrop (daily / surprise-me / user-uploaded), compact
      collapse-mark branding on mobile, board-default tasks, icon-only actions.
- [x] **Phase 7 — Polish & validation.** Light/dark/system themes, responsive
      layouts, empty/error states, confirm dialogs, keyboard-accessible
      controls, 26 domain unit tests.
- [x] **Phase 10 — Learning Hub.** Project-first study management on the
      existing task/Pomodoro/analytics systems: projects (study days,
      budgets, targets, 4 strategies), resources (YouTube keyless-feed
      import, pdf.js chapter extraction + IndexedDB file storage, manual),
      generated daily tasks linked to real tasks, timer learning context +
      post-session summary, scoped notes + unified project notes,
      overload-free rescheduling, study analytics with gated insights,
      event-driven encouragement. See `docs/LEARNING_HUB.md`.
- [x] **Phase 11 — Themes.** Playful appearance option in the
      dashboard-mock palette (black rail, purple/yellow/blue); dark rebuilt
      blackish (`#0f0c0a`/`#1a1411`, never pure black) with the same red
      primary, cream text, stronger borders, red-crowned heatmap.

## Next improvements (prioritized)

1. **Timer completion sound** — wire `soundEnabled` preference to a subtle
   WebAudio chime (setting exists, playback not yet implemented).
2. **Browser notifications on timer end** — permission flow exists; add the
   `new Notification(...)` dispatch in the completion engine.
3. **Habit reminders** — `reminderTime` was specced but deferred; needs a
   scheduling + permission UX pass.
4. **Drag-and-drop board** — board view is click-to-open only.
5. **Richer analytics** — best-focus-weekday, rolling averages, CSV export.
6. **Persistence upgrade path** — swap `storage.ts` for Dexie/IndexedDB when
   data outgrows localStorage; add cross-device sync (Supabase) only if
   multi-device becomes a requirement.
7. **E2E coverage** — Playwright smoke tests for timer restore across reload
   and streak midnight boundaries (unit-covered, not browser-covered).

## Non-goals (stay lean)

Auth, subscriptions, social, AI recommendations, Markdown notes, team/multi-
user features. Single-user reliability comes first.
