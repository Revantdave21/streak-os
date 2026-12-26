# StreakOS v2 — working specification

> Internal build contract for the v2 upgrade. Every worker follows this file; the Lead keeps it in sync. It may be folded into `docs/ARCHITECTURE.md` before release.

## Product

StreakOS is a local-first daily-progress tracker for students (DSA, learning, projects, reading). v2 keeps the clean paper/ink/lime aesthetic and `streakos:v1` data compatibility, and adds the roadmap features that are achievable fully client-side:

1. **Three views** in a header nav: **Today**, **Review**, **Entries**. The active view persists in `localStorage` under `streakos:ui` (`{ "view": "today" | "review" | "entries" }`).
2. **Today** — current streak hero with best streak, 4 stat cards, accessible 26-week heatmap (Monday-first columns) with month labels, weekday labels, legend, click/keyboard selected-day detail, last-7-days bar strip, CV bullet card with copy, and the log form (with optional back-dating and DSA pattern tag).
3. **Review** — weekly review with previous/next week browsing (current week is the maximum), day-by-day bars, active days, total focus, mood average, category split, top DSA patterns, takeaways recap, week-over-week deltas, and a monthly report card section (month picker + "Download report card" PNG, 1200×630).
4. **Entries** — full history grouped by day, category filter, pattern filter, totals, per-entry delete with **Undo** toast, JSON backup export/import (validated, replace after confirm), reset all data (confirm dialog), and clear-demo.
5. **Demo data** — clearly labelled; logging the first real entry while demo is active **replaces** the demo entries (demo data never silently becomes real). "Clear demo & start Day 1" empties the log with no confirm.
6. **Hardened storage** — legacy `streakos:v1` objects load; malformed data is reported in a dismissible notice instead of silently swallowed; storage failures surface a notice; backups are validated (legacy array, legacy object, or v2 envelope).
7. **Midnight rollover** — the app derives `today` from a state value refreshed on a 30 s interval, on window focus and on visibility change, so leaving the tab open across midnight updates the UI.
8. **Accessibility & responsiveness** — skip link, landmark roles, keyboard-operable radiogroups, focus-visible rings, focus-trapped confirm dialog (Escape/backdrop cancels), reduced-motion support, no hover-only controls, labels on every control, no external runtime requests (fonts bundled).

Out of scope: backend/accounts/sync, GitHub-contribution API sync, service worker/PWA, dark mode.

## Data model (`src/lib/streak.ts`)

All existing exports stay valid unless noted. Additions:

```ts
export const PATTERNS = [
  "Arrays & Hashing", "Two Pointers", "Sliding Window", "Stack",
  "Binary Search", "Linked List", "Trees", "Graphs / BFS-DFS",
  "Heap / Priority Queue", "Backtracking", "Dynamic Programming",
  "Greedy", "Intervals", "Bit Manipulation", "SQL", "Other",
] as const;
export type Pattern = (typeof PATTERNS)[number];

export interface DayEntry {
  id: string;
  date: string;        // YYYY-MM-DD local
  category: Category;  // "DSA" | "Learning" | "Project" | "Reading"
  title: string;
  minutes: number;
  notes: string;
  mood: 1 | 2 | 3 | 4 | 5;
  pattern?: Pattern;   // optional, DSA only
}
```

Dates: `isValidDateKey(key)`, `startOfWeek(key)` (Monday), `weekDates(weekStart)` (7 dates Mon→Sun), `monthKey(key)` ("YYYY-MM"), `monthLabel(month)` ("December 2026"), `monthDates(month)` (all dates), `shiftMonth(month, delta)`, `daysBetween(from, to)` (to − from in calendar days, DST-safe; export it). `addDays` keeps local-calendar arithmetic. `prettyDate(key)` keeps existing format for the app locale; add `prettyDateLong(key)` (e.g. weekday, day month year) for the selected-day panel.

Stats (all ignore entries dated after `today`):
- `activeDays(entries, today?)`, `totalMinutes(entries, today?)`
- `currentStreak(entries, today?)` — unchanged semantics.
- `longestStreak(entries, today?)` — longest run of consecutive active days up to today; 0 with no entries. Future dates ignored.
- `bestDay(entries, today?)` — `{ date, minutes } | null` for the highest-day total up to today (ties → earliest date).
- `consistency(entries, days = 30, today?)`, `heatmap(entries, weeks = 26, today?)`, `lastNDays(entries, n = 7, today?)` unchanged.
- `heatmapWeeks(entries, weeks = 26, today?)` → `HeatWeek[]` where `HeatWeek = { start: string; days: Array<HeatCell | null> }`, exactly 7 slots Monday→Sunday; final week is the week containing `today`; slots after `today` are `null`; first week starts `weeks - 1` weeks before the current week's Monday. `HeatCell` keeps the existing fields.
- `patternCounts(entries, today?)` → `Array<{ pattern: Pattern; count: number }>` for DSA entries up to today with a valid pattern, sorted count desc then `PATTERNS` order; entries without pattern are ignored.
- `categoryMinutes(entries, today?)` → `Record<Category, number>`.
- `formatHours(minutes)` keeps existing behaviour; add `formatMinutesLong(minutes)` → `"1h 15m"`, `"45m"`, `"0m"`.
- `cvBullet(entries, today?)`:
  - no active days → `"Log your first day and a CV-ready bullet will appear here."`
  - otherwise `Maintained a ${streak}-day daily learning streak (best ${longest} days; ${days} active days; ${hours}h logged)` + if DSA entries exist: `; solved and logged ${dsa} DSA problems across ${n} ${n === 1 ? "pattern" : "patterns"} (${top 2 patterns joined by " and " if present})` + `.` Hours = one decimal (up to 1 decimal, trimming trailing `.0`? Use `Math.round(minutes/6)/10`, display `h.toFixed(1)` unless integer then `String(h)`? Keep deterministic: `hours = Math.round((minutes / 60) * 10) / 10`, print `${hours}` so 25.6 or 3 or 3.5). Tests pin the exact string.
- `weekSummary(entries, weekStart, today?)` → `WeekSummary` (below). `weekStart` is normalised with `startOfWeek`. Days after `today` have `isFuture: true`, `minutes: 0`, `active: false` and do not count. `previous` summarises the previous Monday–Sunday week (always present, zeros when empty); `deltaMinutes = totalMinutes - previous.totalMinutes`, `deltaActiveDays = activeDays - previous.activeDays`. `takeaways` = entries in the week with non-empty trimmed notes, newest date first, then input order; each `{ date, title, category, text }`. `topCategory` = category with most minutes in week (ties → CATEGORIES order), `null` if no minutes. `headline`: empty week → `"Nothing logged this week yet — one 25-minute session is enough to start."`; otherwise `"${activeDays} of ${elapsedDays} days logged · ${formatMinutesLong(totalMinutes)} focused"` where `elapsedDays` = number of non-future days in the week (7 for past weeks).
  ```ts
  export interface WeekSummary {
    weekStart: string; weekEnd: string; isCurrentWeek: boolean;
    days: Array<{ date: string; minutes: number; entries: number; active: boolean; isFuture: boolean; isToday: boolean; level: HeatLevel }>;
    activeDays: number; totalMinutes: number; entriesCount: number; avgMood: number | null;
    categoryMinutes: Record<Category, number>; topCategory: Category | null;
    patterns: Array<{ pattern: Pattern; count: number }>;
    takeaways: Array<{ date: string; title: string; category: Category; text: string }>;
    bestDay: { date: string; minutes: number } | null;
    previous: { activeDays: number; totalMinutes: number; avgMood: number | null };
    deltaMinutes: number; deltaActiveDays: number; headline: string;
  }
  ```
  `avgMood` = mean mood over the week's entries rounded to 1 decimal, `null` if no entries.
- `monthSummary(entries, month: string, today?)` → `MonthSummary`:
  ```ts
  export interface MonthSummary {
    month: string; label: string; daysInMonth: number; elapsedDays: number;
    activeDays: number; totalMinutes: number; hours: number; consistency: number;
    currentStreak: number; moodAverage: number | null;
    categoryMinutes: Record<Category, number>; topCategory: Category | null;
    topPatterns: Array<{ pattern: Pattern; count: number }>;
    days: Array<{ date: string; day: number; minutes: number; level: HeatLevel; isFuture: boolean }>;
  }
  ```
  `days` lists every calendar day of the month; days after `today` have `isFuture: true, minutes: 0, level: 0`. `elapsedDays` = non-future days (0 for a future month). `consistency` = `elapsedDays ? Math.round(activeDays / elapsedDays * 100) : 0` (activeDays counts only non-future active days in the month). `hours` = one-decimal rounded total hours. `topPatterns` = month pattern counts with `patternCounts` ordering. `currentStreak` as of `today` (not month-limited).
- `demoEntries(today?)`: keep 30 deterministic entries (ids `demo-0..demo-29`, dates `today - back`), add realistic `pattern` values on the DSA entries so Review shows pattern tags. Keep the missing-day gaps and the 15-day run ending yesterday.

## Storage (`src/lib/storage.ts`)

```ts
export const STORAGE_KEY = "streakos:v1";
export const UI_KEY = "streakos:ui";
export const BACKUP_VERSION = 2;
export type View = "today" | "review" | "entries";
export interface LoadResult { entries: DayEntry[]; demo: boolean; issue: string | null; available: boolean; }
export function loadState(storage: Storage | null = safeStorage(), today = todayKey()): LoadResult;
export function saveState(entries: DayEntry[], demo: boolean, storage: Storage | null = safeStorage()): boolean;
export function createId(prefix = "e"): string;
export function parseEntry(value: unknown, opts?: { today?: string; allowFuture?: boolean }): { ok: true; entry: DayEntry } | { ok: false; error: string };
export function validateEntries(value: unknown, opts?: { today?: string; allowFuture?: boolean }): { ok: true; entries: DayEntry[] } | { ok: false; error: string };
export function serializeBackup(entries: DayEntry[], now = new Date()): string;
export function parseBackup(raw: string, opts?: { today?: string }): { ok: true; entries: DayEntry[]; source: "backup" | "legacy" } | { ok: false; error: string };
export function loadView(storage?: Storage | null): View;   // default "today", invalid → "today"
export function saveView(view: View, storage?: Storage | null): boolean;
```

Rules:
- `streakos:v1` stores `{"entries": DayEntry[], "demo": boolean}`. Legacy raw entry arrays and legacy `{entries, demo}` objects load. Unknown extra fields are stripped.
- Validation: `id` non-empty string (trimmed, ≤ 120 chars), unique within the set; `date` real `YYYY-MM-DD`; `category` one of CATEGORIES; `title` trimmed string 1–160 chars; `minutes` integer 5–600; `notes` string ≤ 1000 chars (trim); `mood` integer 1–5; `pattern` optional, only for DSA, must be one of PATTERNS (a pattern on a non-DSA entry is dropped for local sanitizing; import validation rejects invalid values). Future dates rejected when `allowFuture` is false (default); import uses default (no future). Local `loadState` uses `allowFuture: true` so clock shifts never delete saved data (stats ignore future entries).
- `loadState`: missing key → demo entries, `demo: true`, `issue: null`, `available: true`. Unreadable storage → demo entries + issue + `available: false`. Malformed JSON → demo entries + `demo: true` + issue. Valid parse: collect valid entries, drop invalid ones and report one friendly `issue` like `"Skipped 2 invalid saved entries."`; if the root is unrecognised → demo fallback + issue. Never throws. `today` param is used only for seeded demo dates.
- `saveState`: returns false instead of throwing when storage is unavailable/quota; returns true on success.
- `parseBackup(raw)`: accepts (a) v2 envelope `{app:"StreakOS", version:2, exportedAt?, entries}` → source `"backup"`; (b) legacy raw `DayEntry[]` or legacy `{entries, demo}` → source `"legacy"`; rejects other versions, non-arrays, empty/blank content, > 2,000,000 chars, > 5,000 entries, invalid entries, duplicate ids, future dates. Errors are single friendly sentences including the first failing path (`entries[1].minutes must be an integer from 5 to 600.`). Unknown envelope fields ignored.
- `serializeBackup`: pretty JSON (`2` spaces) `{ app: "StreakOS", version: 2, exportedAt: ISO, entries }`.
- `loadView`/`saveView`: `streakos:ui` object `{ view }`; unknown/invalid → `"today"`; never throws.

## Monthly report card (`src/lib/report.ts`)

```ts
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
export function drawReportCard(ctx: CanvasRenderingContext2D, summary: MonthSummary): void; // synchronous, draws at 1200×630, no external assets
export async function renderReportPng(summary: MonthSummary): Promise<Blob>;                // creates canvas, draws, resolves PNG blob; rejects with Error on failure
```
Design: paper background `#F7F7F3`, ink `#131512`, lime accent `#BFF747`, moss/leaf heat cells. Must include brand wordmark "StreakOS", month label, active days / total hours / consistency / current streak / top category or patterns, a Monday-first mini calendar heatmap of the month, and a small footer ("Daily progress, made visible · local-first"). Use only standard canvas APIs (rounded rect helper implemented manually for compatibility). Tests use a recording fake 2D context to assert required strings, no `NaN` in geometry, correct dimensions background, and that save/restore are balanced. `renderReportPng` is exercised in the browser QA (real PNG download).

## Visual system

- Keep palette (paper `#F7F7F3`, ink `#131512`, lime `#BFF747` / `#9BE815`, moss darkened to `#3F6A44` for readable text), shadows `soft`/`lift`, serif display font Instrument Serif and Inter for UI.
- Fonts bundled via `@fontsource-variable/inter` and `@fontsource/instrument-serif` (already installed). No Google Fonts `<link>`, no runtime network requests.
- `index.html`: proper title `StreakOS — Daily progress, made visible`, description, theme-color, canonical + Open Graph/Twitter metadata for `https://revantdave21.github.io/streak-os/` with `og-card.png` (1200×630) and `favicon.svg`; no external styles/scripts.
- Tailwind config font families use `"Inter Variable", Inter, system-ui, sans-serif` and `"Instrument Serif", Georgia, serif`; add moss `#3F6A44`, ink/paper/lime, soft/lift shadows.
- `src/main.tsx` imports the bundled font CSS (`@fontsource-variable/inter`, `@fontsource/instrument-serif` + italic) before `./styles.css`.
- Public assets: `public/favicon.svg` (simple lime-on-ink flame/streak or stacked-square mark), `public/og-card.svg` source + `public/og-card.png` (1200×630 PNG rendered from the SVG/HTML).

## Views and interaction contract (UIDev owns `src/App.tsx`, `src/components/*`, `src/styles.css`)

Use `lucide-react` icons (installed) and Tailwind utilities plus custom CSS where needed. Keep `src/App.tsx` as the composition root owning entries/demo/today/view/toast/confirm state; put presentational pieces in `src/components/`.

### Shell
- Skip link "Skip to content" → `#main`.
- Header: brand mark + "StreakOS" wordmark; `<nav aria-label="Primary">` with buttons **Today**, **Review**, **Entries** (active has `aria-current="page"`, lime/ink active style); right side shows today's pretty date (e.g. "Sat, 26 Dec").
- `<main id="main">` renders the active view. Footer: local-first note ("Your log lives in this browser only. Export a backup to move it.") and built-by link.

### Global notices
- Demo banner (when `demo`): text "You're viewing sample data — 30 demo entries show how StreakOS works." + button **Clear demo & start Day 1**. Logging a real entry clears demo automatically (toast mentions demo cleared).
- Storage issue notice from `loadState().issue` (dismissible, button "Dismiss") and save-failure notice when `saveState` returns false ("Storage is unavailable — changes stay in this tab only. Export a backup before closing."). Non-modal, above the view.
- Toast: bottom-center, `role="status"`, auto-dismiss (4.5 s; 7 s when it has an Undo action). Message + optional action button (**Undo**). New toast replaces the old and resets timer.

### Today view
- Hero: time-aware greeting? Keep simple: "You're on a **15-day streak**" + supporting line using best streak / "Log today to keep it alive" vs "Today is logged — streak secured." + demo-aware. (Use exact current streak from entries up to today.)
- Stat cards (4): **Active days** (`activeDays`), **Focus logged** (`formatHours(totalMinutes)` + small "all time" hint), **Last 30 days** (`consistency(entries, 30, today)%` + "days logged"), **Longest streak** (`longestStreak` days).
- Heatmap card "Activity — last 26 weeks": month labels, weekday labels (Mon/Wed/Fri), 26 Monday-first columns built from `heatmapWeeks`, legend ("Less" → "More" with the 5 levels and ranges). Cells are `<button type="button">` with accessible labels (date + minutes + entry count or "no activity"), roving tabindex (one tab stop; Left/Right = ±7 days, Up/Down = ±1 day, Home = today), `aria-pressed` for selected. Selected-day panel shows `prettyDateLong(date)`, total minutes and the day's entries (category pill, pattern tag, title, minutes) or "Nothing logged on this day." Default selection = today; if today changes at midnight, selection follows only if it was today.
- "Last 7 days" bar strip: 7 bars (oldest → today) proportional to max minutes with value labels; accessible list labels.
- CV bullet card: heading "CV bullet", the `cvBullet(entries, today)` text in a blockquote, helper "Generated from your real log, not a template.", button **Copy bullet** (copies to clipboard; success toast "CV bullet copied"; failure toast "Couldn't copy — select the text instead.").
- Recent entries preview (last 5, newest first) with "View all entries" button switching to Entries.

### Log form (on Today)
- Card heading "Log today" (or "Log an entry" if Day ≠ today). Fields:
  - Category: `role="radiogroup" aria-label="Category"`, four buttons `role="radio"` with `aria-checked`, labels DSA / Learning / Project / Reading.
  - Title: `<label for="entry-title">What did you do?</label>` text input, dynamic placeholder per category, required; inline error `role="alert"`: "Add a short title before logging." + `aria-invalid` + `aria-describedby`; max 160.
  - Pattern: only when category is DSA; `<label for="entry-pattern">Pattern</label>` select with "No pattern" + PATTERNS.
  - Minutes: `<label for="entry-minutes">Minutes</label>` range 5–240 step 5 (default 45) with live output "45 min"; plus quick preset buttons 25 / 45 / 60 / 90? (nice, optional).
  - Mood: `role="radiogroup" aria-label="Mood"` five buttons `role="radio"`: Rough, Low, Okay, Good, Great (values 1–5, default Good/4).
  - Notes: `<label for="entry-notes">Takeaway (optional)</label>` textarea placeholder "One line you'd want to remember in a week", max 1000.
  - Day: `<label for="entry-date">Day</label>` date input default `today`, `max={today}`, no future dates (if invalid/future, clamp to today or show error). Lets users back-fill a missed day.
  - Submit button **Log entry**. On submit: validate; if demo is active, replace demo entries with just the new entry and `demo: false`; else prepend new entry (id via `createId`). Reset title/notes/pattern? (keep category/minutes/mood; title/notes cleared, day reset to today). Toast: `Logged ${minutes}m of ${category}${day !== today ? " for " + prettyDate(day) : ""} — ${streak}-day streak.` (use new streak after save) or if demo cleared append " Demo data cleared.". Focus title input after save.
  - Saving while storage fails still updates in-memory state and shows the persistent storage warning.

### Review view
- Heading "Weekly review" + subline.
- Week navigator: buttons with accessible names **Previous week** / **Next week** (chevrons; Next disabled when viewing current week), week range label `prettyDate(weekStart) – prettyDate(weekEnd)`, "This week" chip when current.
- Summary cards: active days (`x of elapsedDays`), focus (`formatMinutesLong` + delta vs previous week with +/− and "vs last week"), mood average (or "—"), best day (date + minutes or "—"). Delta coloring: positive moss, negative zinc.
- Day bars: 7 columns Mon→Sun with minutes, active state, today ring, future faded; value labels.
- Category split: 4 rows with colored bar and minutes/hours + share %; empty state text when no minutes.
- Top patterns: list of `summary.patterns.slice(0, 5)` with counts; empty state "Tag DSA entries with a pattern to see your focus areas."
- Takeaways: list of notes grouped/labelled with date, title, category; empty state "Add a takeaway when logging to build your weekly recap."
- Monthly report card section: `<label for="report-month">Report month</label>` `<input type="month" max={monthKey(today)} value>`, summary line (active days, total focus, consistency), button **Download report card** → awaits `renderReportPng(monthSummary(...))`, triggers PNG download `streakos-report-${month}.png`; success toast "Report card downloaded."; failure toast "Couldn't create the report card in this browser." Month defaults to current month and resets to current if invalid.

### Entries view
- Heading "All entries" + count line ("N entries · Xh logged").
- Toolbar: category filter radiogroup aria-label "Filter by category" (All, DSA, Learning, Project, Reading); pattern select `<label for="filter-pattern">Filter by pattern</label>` with "All patterns" + patterns present in the log (sorted PATTERNS order); buttons **Export backup** (downloads `streakos-backup-${today}.json` via `serializeBackup`), **Import backup** (visually hidden `<input type="file" aria-label="Import backup" accept=".json,application/json">` triggered by a label/button; on file read → `parseBackup`; invalid → inline `role="alert"`: `That file doesn't look like a StreakOS backup. ${error}`; valid → ConfirmDialog "Replace your log with this backup?" showing count, confirm button **Replace log** → replace entries, demo=false, toast "Imported N entries."), and **Reset all data** (danger, only shown when entries exist; opens ConfirmDialog "Delete all entries?" description "This removes all N entries from this browser. Export a backup first if you might want them back.", confirm **Delete everything** → entries=[], demo=false, toast "All entries deleted.").
- List grouped by date (newest first): day header with `prettyDate` + day total; entries show category pill, pattern pill (if present), title, notes (if present), minutes, mood label, and an always-visible delete button (`aria-label="Delete entry: <title>"`, visible on keyboard focus/touch — not hover-only). Delete → removes entry, toast "Entry deleted." with **Undo** (7 s) restoring it at its original position/value (and demo flag unchanged).
- Filters combine (category AND pattern). Empty-filter state: "No entries match these filters." + button "Clear filters". Truly empty log: friendly "Nothing here yet — log your first entry." + button "Go to Today" (and if demo was just cleared this is the state).
- Empty demo cleared state shouldn't show reset button (no entries).

### ConfirmDialog (`src/components/ui.tsx` or own file)
- `role="alertdialog"`, `aria-modal="true"`, labelled by title, described by body; overlay click and Escape cancel; focus moves into dialog on open (Cancel button), Tab/Shift+Tab trapped, focus returns to the trigger on close; body scroll lock optional. Buttons: Cancel (secondary, default) + confirm (danger or lime). Tests query `getByRole("alertdialog")`.

### App state / behaviors
- Boot: `const [{entries, demo, issue, available}, ...]` from `loadState()`; `view` from `loadView()`; `today` state updated every 30 s, on `focus`, and on `visibilitychange`.
- Persist on entries/demo change via `saveState`; if it returns false, show storage warning (persistent, not a toast). Note: demo fallback entries also get saved (same as v1) — fine.
- No `window.confirm`/`alert`/`prompt` anywhere; use ConfirmDialog / inline alerts / toasts.
- No direct `localStorage` calls outside `storage.ts` (except storage module itself).
- Runtime network: none (no fetch, no external links loaded as resources; footer link to GitHub is fine as a normal anchor).

## Tests & tooling
- Vitest 5 + jsdom + Testing Library already configured (`npm test`). Keep `src/test/setup.ts` (cleanup + localStorage.clear + hash reset). Add `window.confirm` spy only if needed (should not be used).
- Each lib module owns its `*.test.ts`; integration tests in `src/test/app.test.tsx`.
- `npm run typecheck` (`tsc -b`), `npm run build`, `npm test` must all pass before any worker finishes.
- Do not edit files outside your ownership list. If you need a contract change, message the Lead (via task notes) or leave a note; do not silently diverge.

## Ownership
| Area | Owner | Files |
| --- | --- | --- |
| Domain logic | LogicDev | `src/lib/streak.ts`, `src/lib/streak.test.ts` |
| Storage/validation | StorageDev | `src/lib/storage.ts`, `src/lib/storage.test.ts` |
| Report card | ReportDev | `src/lib/report.ts`, `src/lib/report.test.ts` |
| Metadata/fonts/assets | VisualDev | `index.html`, `src/main.tsx`, `tailwind.config.js`, `public/*` |
| UI | UIDev 2 | `src/App.tsx`, `src/components/*`, `src/styles.css` |
| Docs | DocsDev | `README.md`, `docs/ARCHITECTURE.md`, `docs/CV.md` |
| Integration tests | TestDev | `src/test/app.test.tsx`, `src/test/setup.ts` |
| Browser QA | QADev | `docs/QA.md`, `docs/screenshots/*` |
| Review | ReviewDev | `docs/REVIEW.md` |
| Release | Lead | workflows, package.json/lock, git, Pages |

Shared read-only context: `package.json` (deps installed), `vite.config.ts`, `tsconfig.json`, `src/test/setup.ts`, this file.
