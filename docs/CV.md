# StreakOS — CV and interview pitch

**Project:** StreakOS — a local-first daily-progress tracker for students
**Role:** Solo designer and developer
**Stack:** React 19, TypeScript 7, Vite 8, Tailwind CSS 3, Vitest 5, Testing Library, GitHub Actions
**Code:** [github.com/Revantdave21/streak-os](https://github.com/Revantdave21/streak-os) &middot;
**Demo (GitHub Pages):** [revantdave21.github.io/streak-os](https://revantdave21.github.io/streak-os/)

## One-liner (24 words)

Front-end engineer who builds accessible, local-first web apps with React and TypeScript, turning daily study habits into a polished, tested, solo-built streak tracker for students.

## Resume bullets

- **Built StreakOS v2**, a local-first daily-progress tracker in React 19 and TypeScript 7, shipping three views (Today, Review, Entries) with a 26-week Monday-first heatmap, weekly review, DSA pattern tags, a generated CV bullet and a 1200×630 canvas report-card PNG export — with no backend, account or runtime network calls.
- **Designed timezone-safe date and streak logic** as pure TypeScript modules using local `YYYY-MM-DD` day keys and part-based date arithmetic, covering current and longest streaks, Monday-first weeks, month summaries, consistency and heat levels, covered by an 85-test Vitest domain suite.
- **Treated local storage as best-effort:** versioned `localStorage` persistence compatible with legacy `streakos:v1` arrays and objects, graceful fallback to labelled demo data on corrupt reads, visible save-failure warnings, undo-able deletes, and strict JSON backup import that validates types, ranges, calendar dates, duplicate IDs, future dates and size caps with one plain-language error per failure.
- **Engineered an accessible, responsive interface** with a skip link, labelled navigation and persisted active view, a keyboard-navigable heatmap grid (arrow keys by day and week, Home to today, roving tabindex), `aria-pressed` day selection, alert-dialog confirmations with focus trap and restore, `role="status"` toasts, labelled form radio groups, visible focus states and reduced-motion support. A scripted headless-Chrome QA pass (170 checks: flows, accessibility/contrast, 11 viewports from 1920 to 320 px) surfaced three real defects — phone-width overflow, 17 px heatmap touch targets and two 2.39:1 muted labels — all fixed and re-verified to 7.2:1 contrast, 24 px cells and zero horizontal page overflow.
- **Owned delivery end to end:** bundled fonts (Inter Variable, Instrument Serif), favicon and Open Graph card, Tailwind design tokens, a pure canvas report-card renderer tested against a recording 2D context, GitHub Actions CI (`typecheck`, `test`, `build`) and a GitHub Pages deploy workflow.

## Skills demonstrated

| Area | Evidence in StreakOS |
| --- | --- |
| Front-end architecture | React 19 function components and hooks; component files under `src/components/` separated from pure domain modules; `App.tsx` owns state, persistence and view switching. |
| TypeScript | Strict TS 7 (`strict`, `noUnusedLocals`, `noUnusedParameters`); discriminated result unions for validation (`{ ok: true } \| { ok: false, error }`); literal unions for categories, patterns, heat levels and views. |
| Algorithms and date logic | Local-date arithmetic that survives DST and leap days, current-streak "alive until midnight" rule, longest streak, Monday-first heatmap grid, week and month summaries, pattern counts, consistency percentages. |
| State and persistence | Versioned `localStorage`, UI view persistence, legacy format migration, corrupt-store recovery, save-failure detection, backup export/import, undo-able delete, reset behind confirm. |
| Graphics and export | Zero-dependency 1200×630 canvas report card drawn with standard 2D APIs (manual rounded-rect helper), input clamping so empty, future or degenerate months never draw `NaN`, PNG export via `toBlob` with a friendly failure path. |
| Testing | 177 Vitest tests across four suites in jsdom: 85 domain tests, 50 storage/validation tests, 13 canvas report-card tests (PNG encoding/rejection included) and 29 React Testing Library integration tests driving the real `App` through demo seeding, logging/validation, weekly review navigation, entries filtering, storage-failure recovery, view persistence, backup/reset flows, report-card PNG download, heatmap keyboard navigation, CV bullet copy and midnight rollover. `npm run typecheck` and `npm run build` pass. |
| Accessibility | Skip link, semantic landmarks, labelled primary navigation, keyboard grid navigation, focus-trapped alert dialogs with Escape and backdrop close, live region toasts, reduced motion; measured AA contrast on muted labels and 24 px heatmap cells on phone widths. |
| Browser QA | Headless Chrome driven over CDP: 170/170 checks green on the final build (109 functional flows, 22 accessibility/contrast, 37 viewport checks across 11 widths, 2 screenshot captures) with no console errors, uncaught errors or external requests; reproducible report in `docs/QA.md`. |
| Product and UX | Three focused views, plain-language stats and error copy, demo data on first run with one-click clear, friendly empty states, responsive layouts for phone widths. |
| Tooling and delivery | Vite 8 with relative base, npm scripts, GitHub Actions CI on Node 22 and a GitHub Pages deployment workflow. |

## Interview talking points

### 1. Making a streak and a heatmap trustworthy

A streak tracker is only useful if the user believes the number. Two rules do most of the
work. First, dates are stored as local calendar days (`YYYY-MM-DD`) and all arithmetic goes
through year/month/day parts, never `toISOString()`, so a session logged at 11 pm stays on the
right day and DST transitions cannot skip or duplicate a cell. Second, the current streak
counts back from today when today has an entry, and otherwise from yesterday — missing today
does not break the streak until the day actually ends. Every statistics function takes `today`
as an explicit argument (defaulting to the local clock), so tests can pin a date and future
entries are always filtered through one shared cut-off.

The heatmap shows a fixed 26-week window ending today, built from the same `minutesByDay`
aggregation as the stat cards. Columns are Monday-first weeks because a study week starts on
Monday; the summary builders for weekly review and monthly report cards reuse the same
aggregation, so the number in the Today card, the Review bar and the exported PNG cannot
disagree. The deliberate limit: the heatmap buckets minutes (1–30, 31–75, 76–140, 141+) rather
than computing a GitHub-style percentile scale, which keeps thresholds predictable.

### 2. Validating untrusted backups without blocking legitimate data

Browser storage is best-effort, so the app never assumes it works. Reads are wrapped, legacy
shapes (raw arrays and `{ entries, demo }` objects from v1) are accepted, invalid or duplicate
entries are dropped with a count surfaced in a dismissible notice, and if storage is missing or
throws the app falls back to deterministic demo data with an explicit banner rather than an
empty screen. If a write fails, in-memory state still updates and a persistent warning tells
the user to export a backup before closing the tab.

Backup import is the stricter path because it replaces the whole log. `parseBackup` checks the
raw string length, JSON syntax, envelope version (`version: 2`, app `"StreakOS"`) or legacy
shape, the 5,000-entry cap, and then every entry: id pattern, real calendar date (leap days
allowed), no future date, category in the four allowed values, title ≤ 160 chars, integer
minutes 5–600, notes ≤ 1,000 chars, integer mood 1–5, and pattern only on DSA entries using one
of the 16 known values. The first failing path is reported as one plain sentence, for example
`entries[1].minutes must be an integer from 5 to 600.`, so a user knows exactly what to fix.

### 3. Accessibility and graphics as product constraints

The heatmap is a CSS grid of real `<button>` cells rather than a wall of divs: each cell has a
descriptive accessible name, the grid uses a roving tabindex so it is one tab stop, Left/Right
move by week and Up/Down by day, Home jumps to today, and the selected cell carries
`aria-pressed` while its day's entries render below. Destructive actions never call
`window.confirm`; they use an alert dialog that moves focus in, traps Tab/Shift+Tab, closes on
Escape or backdrop click and returns focus to the trigger.

The monthly report card is drawn synchronously with standard canvas 2D calls and no images or
web fonts, with a small manual rounded-rect helper for compatibility. Every number that enters
the drawing is clamped and finite-checked first, so a zero-entry month, a future month or a
malformed summary cannot produce `NaN` geometry. The drawing function is tested against a
recording fake context that asserts required text, dimensions and geometry; only the final
`toBlob` encode is environment-dependent, so the UI reports a toast if PNG encoding is not
available.

### 4. What I would do next

The honest limits are deliberate: there is no account, sync or service worker, so the first load
needs the served page and moving devices means exporting and importing JSON. Next steps would
be an installable offline shell, CSV export, optional encrypted sync and a dark palette — each
still without a backend holding study data by default.

## LinkedIn blurb

I built **StreakOS v2**, a local-first daily-progress tracker for students: log one honest entry
a day for DSA, learning, projects or reading and watch a 26-week heatmap, streaks, a weekly
review, a CV-ready bullet and a shareable monthly report-card PNG build themselves. It uses
React 19, TypeScript, Vite, Tailwind and Vitest, with 177 automated tests (including 29 React Testing
Library integration tests against the full app), validated JSON
backups, keyboard-accessible heatmap navigation and no backend or analytics. It was a great
exercise in keeping date and streak logic pure, treating `localStorage` as best-effort, and
turning canvas drawing into something testable.

Code: [github.com/Revantdave21/streak-os](https://github.com/Revantdave21/streak-os) &middot; Demo:
[revantdave21.github.io/streak-os](https://revantdave21.github.io/streak-os/)
