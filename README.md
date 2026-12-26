# StreakOS

**Daily progress, made visible.**

[![CI](https://github.com/Revantdave21/streak-os/actions/workflows/ci.yml/badge.svg)](https://github.com/Revantdave21/streak-os/actions/workflows/ci.yml)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript 7](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Vitest 5](https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white)
![Tailwind CSS 3](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![MIT License](https://img.shields.io/badge/license-MIT-2F6B4F)

**Live demo:** [revantdave21.github.io/streak-os](https://revantdave21.github.io/streak-os/) &middot; **Repository:** [github.com/Revantdave21/streak-os](https://github.com/Revantdave21/streak-os) &middot; **CV pitch:** [docs/CV.md](docs/CV.md) &middot; **Architecture:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) &middot; **Code review:** [docs/REVIEW.md](docs/REVIEW.md) &middot; **Browser QA:** [docs/QA.md](docs/QA.md)

StreakOS is a local-first daily-progress tracker for students. Log one honest entry a day — DSA practice, learning, project work or reading — and it builds the rest for you: a GitHub-style 26-week heatmap, live and best streaks, a weekly review of where your focus actually went, a CV-ready bullet generated from your real log, and a monthly report-card PNG you can share.

No account, no backend, no analytics, no runtime network calls. Your log lives in this browser under `streakos:v1`, and a validated JSON backup is always one click away.

![StreakOS Today dashboard with the 26-week activity heatmap, streak hero, CV bullet and log form](docs/screenshots/desktop.png)

## Why StreakOS

Placement and exam season reward one thing above almost everything else: **proof of consistency**. A todo clone proves you can follow a tutorial. A visible streak, a heatmap with real gaps and a weekly review that admits when a week went quiet prove you show up — and that you can read your own data honestly.

StreakOS v2 keeps the clean paper/ink/lime aesthetic of v1 and finishes the roadmap features that make sense fully client-side:

- **Three focused views** — **Today** (streaks, heatmap, CV bullet, log form), **Review** (weekly summary, pattern tags, takeaways, report card) and **Entries** (full history, filters, backup, reset). The active view is remembered under `streakos:ui`.
- **An accessible 26-week activity heatmap** — Monday-first columns, month labels, Mon/Wed/Fri weekday rows, a Less → More legend and a keyboard-navigable grid (arrow keys move by day/week, Home jumps to today). Selecting a day opens its entries and total minutes.
- **A real weekly review** — browse previous weeks (the current week is the maximum), see day-by-day bars, active days, focus time, mood average, best day, category split, top DSA patterns, takeaways and week-over-week deltas.
- **DSA pattern tracking** — tag DSA entries with one of 16 patterns (Arrays & Hashing, Sliding Window, Graphs / BFS-DFS, Dynamic Programming, SQL, …), then filter or summarise by pattern.
- **A shareable monthly report card** — pick a month and download a 1200×630 PNG drawn on a canvas with no external assets: brand, month, active days, focus logged, consistency, current streak, highlights and a Monday-first mini heatmap.
- **Resilient local persistence** — legacy `streakos:v1` arrays, objects and v2 backups all load; corrupt reads degrade to clearly labelled demo data with a dismissible notice instead of a blank screen; storage write failures keep the session usable with an explicit warning.
- **Validated JSON backup** — export a pretty-printed v2 envelope and import it back only after strict validation (types, ranges, calendar dates, duplicate IDs, future dates, size and entry caps). Import replaces the log behind a focus-trapped confirmation dialog.

## Screenshots

| Weekly review | Mobile |
| --- | --- |
| ![Review view showing week navigation, summary cards, day bars, category split and report card controls](docs/screenshots/review.png) | ![StreakOS on a narrow phone viewport](docs/screenshots/mobile.png) |

![Monthly report card PNG — 1200×630 — with StreakOS wordmark, month stats and mini calendar heatmap](docs/screenshots/report-card.png)

All four screenshots above are captured from the running app; the same browser QA run also captured `docs/screenshots/entries.png` (the Entries view). The full browser QA report — 170/170 checks across functional flows, an 11-viewport matrix (1920 → 320 px), accessibility and contrast audit, and screenshot capture, plus methodology and limitations — is in [docs/QA.md](docs/QA.md).

## Features in detail

### Today

- **Streak hero** — current streak with a plain-language supporting line. The streak stays alive until the end of the day: if today isn't logged yet, it still counts back from yesterday, so an evening session isn't punished.
- **Four stat cards** — active days, all-time focus logged, last-30-day consistency, and longest streak.
- **Activity heatmap** — 26 Monday-first weeks ending today (future slots in the current week stay empty), built from the same five heat levels used everywhere else.
- **Last 7 days strip** — seven proportional bars, oldest → today.
- **CV bullet card** — one sentence generated from your real numbers (streak, best streak, active days, hours, DSA volume and top patterns) with a **Copy bullet** button.
- **Recent entries** — the last five entries, newest first, with a shortcut to the full history.
- **Log form** — category picker (DSA / Learning / Project / Reading), required title, optional DSA pattern, minutes slider (5–240, default 45), mood picker (Rough → Great), optional takeaway notes and a **Day** picker defaulting to today with no future dates. Back-filling a missed day is allowed; logging while demo data is showing clears the 30 demo entries first and says so in the toast.

### Review

- **Week navigator** — previous/next week with **Next week** disabled on the current week and a "This week" chip when applicable.
- **Summary cards** — active days (`x of elapsed days`), focus time with delta against the prior week, mood average, and best day.
- **Day bars** — Monday → Sunday with minutes, active state, today ring and faded future days.
- **Category split** — all four categories with colored bars, time and share percentage.
- **Top patterns** — the five most-logged DSA patterns this week, or a hint to start tagging DSA entries.
- **Takeaways recap** — non-empty notes from the week, newest first, with date, title and category.
- **Monthly report card** — a month picker (never beyond the current month) with a live summary line and a **Download report card** button that renders `streakos-report-YYYY-MM.png` (1200×630). Empty or future months still render safely (zero active days, focus and consistency, plus the live streak if one exists).

### Entries

- **Full history grouped by day** — newest day first, with per-day totals; each entry shows category, optional pattern, title, notes, minutes and mood.
- **Filters** — category (All / DSA / Learning / Project / Reading) and pattern (only patterns present in the log), applied together, with a one-click **Clear filters** empty state.
- **Delete with undo** — every entry has a focus-visible delete button; deleting shows a 7-second toast with **Undo** that restores the entry to its original position.
- **Backup export & import** — **Export backup** downloads `streakos-backup-YYYY-MM-DD.json`; **Import backup** validates the chosen file, asks for confirmation before replacing your log, and reports the first invalid field in plain language if the file is rejected.
- **Reset all data** — a danger-styled action behind an alert dialog, shown only when entries exist.

### Accessibility and motion

- Skip link to `#main`, labelled primary navigation with `aria-current="page"`, and semantic headings and landmarks.
- Heatmap cells are real buttons with descriptive accessible names (e.g. `"Thursday, 24 December 2026 — 45 min logged in 1 entry"` or `"… — no activity"`), a single roving tab stop, arrow-key movement, Home to jump to today and `aria-pressed` for the selected day.
- Log form uses radio groups for category and mood, real labels, `aria-invalid` / `aria-describedby` and a `role="alert"` message when the title is missing.
- Confirmation dialogs use `role="alertdialog"`, `aria-modal="true"`, labelled and described content, Escape and backdrop cancel, a Tab/Shift+Tab focus trap and focus restoration on close.
- Toasts are `role="status"` live regions; demo and storage notices render inline above the view, and a storage load issue can be dismissed.
- Visible focus styles throughout, and a `prefers-reduced-motion` rule that disables animations and smooth scrolling.
- **Contrast, touch targets and narrow screens** — small muted labels on paper use AA-contrast `text-zinc-600` (7.2:1 measured; `text-zinc-400` stays on the dark hero at 6.45:1), week navigation and delete icon controls are 44 px and 36 px square, and heatmap cells grow to 24×24 px on phones (below 640 px). On phones the heatmap scrolls horizontally inside its own card (and at 1024 px it hides 40 px), so the page itself has zero horizontal overflow from 1920 px down to 320 px.
- No `window.confirm`, `alert` or `prompt` anywhere in the app.

### Local-first and your data

- Everything is stored in `localStorage`: the log under `streakos:v1` as `{ entries, demo }`, and the active view under `streakos:ui` as `{ view }`.
- Fonts (Inter Variable and Instrument Serif) are bundled through Fontsource; icons are Lucide React. Nothing is fetched at runtime.
- Clearing site data or switching browsers loses the log unless you exported a backup. That is the trade-off for having no server.

## How the numbers work

The rules live in pure TypeScript modules under [`src/lib/`](src/lib) and are documented in depth in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

| Concept | Rule |
| --- | --- |
| Day key | Local calendar date as `YYYY-MM-DD`; date math is done on year/month/day parts, never UTC timestamps. |
| Current streak | Consecutive active days ending today if today is logged, otherwise ending yesterday. |
| Longest streak | Longest run of consecutive active days up to today; future-dated entries are ignored everywhere. |
| Heat level | 0 = no activity, 1 = 1–30 min, 2 = 31–75 min, 3 = 76–140 min, 4 = 141+ min. |
| Consistency (Today card) | Share of the last 30 days (including today) with at least one entry. |
| Week | Monday → Sunday containing any given date; week-over-week deltas compare each selected week with the full Monday–Sunday week before it. |
| Month consistency | `round(active days in month / non-future days in month × 100)`; future months give 0. |
| Report card | Synchronous 1200×630 canvas drawing, encoded to PNG via `canvas.toBlob`; no images or web fonts. |
| Backup limits | Up to 5,000 entries, 2,000,000 characters; minutes 5–600; mood 1–5; title ≤ 160 chars; notes ≤ 1,000 chars; no future dates on import. |

## Quick start

**Prerequisites:** Node.js 22 or newer and npm.

```bash
git clone https://github.com/Revantdave21/streak-os.git
cd streak-os
npm install
npm run dev
```

Open the local URL printed by Vite. Other scripts:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the Vitest suite once (`vitest run`). |
| `npm run test:watch` | Runs Vitest in watch mode. |
| `npm run typecheck` | Type-checks the project with `tsc -b`. |
| `npm run build` | Type-checks and builds the production bundle into `dist/`. |
| `npm run preview` | Serves the production build locally. |

### Try the sample data

A first visit with no saved log seeds **30 deterministic demo entries** (ids `demo-0` … `demo-29`, dated relative to today) with realistic gaps and a live 15-day run ending yesterday, so the heatmap, review and report card are populated immediately. Look for the demo banner:

- Click **Clear demo & start Day 1** to discard the sample entries, or simply log a real entry — demo data clears automatically and the toast says so.
- Open **Review** and step back a week or two, then try **Download report card**.
- Open **Entries**, export a backup, delete an entry and use **Undo**, then import the backup back.
- Navigate the heatmap with the keyboard: Tab into the grid, use arrow keys to move between days and weeks, and press Home to jump back to today.

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 19 function components and hooks, TypeScript 7 (strict) |
| Build | Vite 8 with `base: './'` so assets resolve on GitHub Pages project sites |
| Styling | Tailwind CSS 3 with project tokens (`paper`, `ink`, `lime`, `moss`, soft/lift shadows) plus hand-written CSS for range inputs, focus rings and reduced motion |
| Icons and type | Lucide React; Inter Variable and Instrument Serif bundled via Fontsource |
| Tests | Vitest 5 on jsdom with React Testing Library, jest-dom and user-event |
| CI/CD | GitHub Actions — CI on pushes and pull requests to `main`; Pages deploy from `main` |

### Project structure

```text
streak-os/
├── src/
│   ├── App.tsx                 # State, persistence, view switching, logging, import/export, toasts
│   ├── main.tsx                # Entry point and bundled font imports
│   ├── styles.css              # Tailwind layers, tokens, focus and reduced-motion rules
│   ├── components/             # Header, notices, toast, confirm dialog and view components
│   ├── lib/
│   │   ├── streak.ts           # Dates, stats, heatmap grid, week/month summaries, CV bullet, demo data
│   │   ├── streak.test.ts      # Domain unit tests
│   │   ├── storage.ts          # Persistence, validation, backup serialize/parse, view storage
│   │   ├── storage.test.ts     # Storage and validation tests
│   │   ├── report.ts           # 1200×630 canvas report card and PNG export
│   │   └── report.test.ts      # Report card tests against a recording 2D context
│   └── test/
│       ├── setup.ts            # Vitest setup: jest-dom, cleanup, localStorage and hash reset
│       └── app.test.tsx        # Full-app Testing Library integration tests
├── public/                     # Favicon and Open Graph card
├── docs/
│   ├── ARCHITECTURE.md         # Modules, data flow, state, failure modes, accessibility, testing
│   ├── CV.md                   # Portfolio and CV pitch
│   ├── V2-SPEC.md              # v2 product and engineering contract
│   ├── REVIEW.md               # Independent code review
│   ├── QA.md                   # Browser QA report: flows, viewports, accessibility
│   └── screenshots/            # Browser QA captures: desktop, review, entries, mobile, report-card
├── .github/workflows/          # CI and GitHub Pages deploy
├── index.html                  # Metadata, Open Graph/Twitter tags, favicon
├── LICENSE
└── package.json
```

Domain logic, validation, storage and the report card are plain TypeScript modules with no React dependency, so dates and edge cases can be tested directly. React components consume those modules and own only UI state.

## Testing and CI

Verified on the current tree with Node 26.13 and npm 11.20:

- `npm test` (`vitest run`): **4 test files, 177 tests passed** — 85 domain tests in `src/lib/streak.test.ts`, 50 persistence/validation tests in `src/lib/storage.test.ts`, 13 report-card tests in `src/lib/report.test.ts` and 29 full-app integration tests in `src/test/app.test.tsx`. Runtime is typically 10–35 s on this host and longer when the machine is loaded. The jsdom run prints a harmless `HTMLCanvasElement's getContext()` not-implemented warning because canvas isn't installed in jsdom; `renderReportPng` rejection is covered as a test.
- The integration suite drives the real `App` through Testing Library: demo seed and persistence; logging, back-dating and inline title validation; view navigation and week movement; entries filtering and empty state; corrupt and throwing-storage recovery notices; `streakos:ui` view persistence; report-card PNG download (`streakos-report-<YYYY-MM>.png`) and the canvas-unavailable error toast; delete with Undo (demo and real entries), clearing demo data and the focus-trapped reset confirmation dialog; backup export (`streakos-backup-<YYYY-MM-DD>.json`), valid import confirmation/cancel and invalid or future-dated import rejection; heatmap keyboard navigation and selected-day logging; CV bullet copy, clipboard-unavailable fallback and refresh after logging; and midnight rollover of Today, the form default day and the heatmap.
- `npm run typecheck` (`tsc -b`): clean.
- `npm run build` (`tsc -b && vite build`): clean; Vite 8.4.6 bundles 2,257 modules to `dist/assets/index-*.js` (about 325 kB, 98 kB gzip) and `dist/assets/index-*.css` (about 53 kB, 18 kB gzip), plus self-hosted font files.
- **Browser QA** (headless Chrome 159 driven over CDP; full report in [docs/QA.md](docs/QA.md)): **170/170 checks green** on the final build — 109 functional-flow checks, 22 accessibility and contrast checks, 37 viewport checks across 11 viewports (1920 → 320 px) and 2 screenshot-capture checks, with zero console errors, zero uncaught page errors and zero external requests. Three defects caught during QA (narrow-screen overflow, sub-24 px heatmap touch targets and two low-contrast muted labels) were fixed in source and re-verified.
- `src/test/setup.ts` registers jest-dom, runs Testing Library cleanup after each test and clears `localStorage` and the URL hash.

The GitHub Actions workflow in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs `npm ci`, `npm run typecheck`, `npm test` and `npm run build` on every push and pull request to `main`. A separate workflow publishes `dist/` to GitHub Pages from `main`.

## Known limitations and scope

- **Single browser, single profile.** There is no account, sync or server. Moving devices means exporting and importing a backup; clearing browser storage deletes the log.
- **No installable service worker / offline shell.** "Local-first" means your data and all runtime logic stay in the browser after the static page loads; the first load still needs the site (or `npm run preview`).
- **Report card export needs canvas encoding.** `renderReportPng` rejects with a friendly error in environments without canvas PNG encoding (the UI shows the failure toast); the drawing function itself is pure and tested with a recording context.
- **Light theme only.** The paper/ink/lime palette is intentionally fixed; there is no dark mode.
- **Demo data is generated, not saved history.** It exists to show the design on first run and is replaced the moment you log a real entry.
- **Not a medical or habit-therapy tool.** It tracks minutes and consistency; it does not schedule reminders or send notifications.

## Roadmap

- [x] Three views — Today, Review and Entries — with the active view persisted
- [x] Accessible 26-week Monday-first heatmap with keyboard navigation and selected-day detail
- [x] Weekly review: week browsing, day bars, category split, mood average, takeaways and week-over-week deltas
- [x] DSA pattern tags (16 patterns) with pattern counts, filtering and weekly highlights
- [x] Monthly report-card PNG export (1200×630 canvas)
- [x] Validated JSON backup export and import, undo-able delete, reset with confirmation
- [x] Resilient storage with legacy data compatibility and explicit failure notices
- [x] Bundled fonts, favicon, Open Graph card and full accessibility pass
- [ ] Optional cloud sync or GitHub-contributions import
- [ ] Installable PWA with an offline app shell
- [ ] CSV export for spreadsheets
- [ ] Dark theme

## Credits

Built by **Revant Dave** as a daily-progress and front-end engineering project.

- [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Vite](https://vite.dev/), [Vitest](https://vitest.dev/) and [Tailwind CSS](https://tailwindcss.com/)
- [Lucide](https://lucide.dev/) icons
- [Inter](https://fonts.google.com/specimen/Inter) and [Instrument Serif](https://fonts.google.com/specimen/Instrument+Serif), self-hosted via [Fontsource](https://fontsource.org/)

## License

MIT &copy; 2026 Revant Dave. See [LICENSE](LICENSE).
