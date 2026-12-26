# StreakOS v2 — Architecture

StreakOS is a **local-first daily-progress tracker** for students and early-career developers who want proof of consistent work on DSA, learning, projects and reading. It is a single-page React 19 + TypeScript 7 application built with Vite 8, styled with Tailwind CSS 3 and deployed as a static bundle to GitHub Pages. There is no backend, account system, analytics or network call at runtime.

This document describes the architecture **as landed** in `src/`, not an aspiration. Where a behaviour is enforced by code, the owning module is named.

---

## 1. Design principles

| Principle | How it shows up in the code |
| --- | --- |
| **Local-first, no backend** | All user data lives in `localStorage` under `streakos:v1`; the UI preference lives under `streakos:ui`. Nothing is fetched or uploaded. |
| **Pure domain layer** | Every date, streak, heatmap and summary rule is a pure function in `src/lib/streak.ts` with explicit `today` parameters, so it is deterministic and testable without React. |
| **Best-effort persistence** | `localStorage` can be missing, full or disabled. Reads and writes are guarded and never throw to React; `App` degrades to in-memory state with an explanatory notice instead of crashing. |
| **Untrusted input stays untrusted** | Data read from storage or imported backup files is validated field by field before it can become application state. |
| **Accessible by construction** | Semantic landmarks, a skip link, roving radio groups, a focus-trapped confirmation dialog, labelled heatmap cells with keyboard navigation, live-region toasts and reduced-motion support are part of the components. |
| **Small surface, strong boundaries** | Three views (Today, Review, Entries) share one state owner (`App`) and one UI kit (`components/ui.tsx`). No routing library, no state library, no date library. |

### Non-goals (v2)

No cloud sync, accounts, reminders/notifications, PWA/offline service worker, CSV export, data charts beyond the heatmap and calendar, multi-user support, or dark theme toggle. The roadmap in `README.md` tracks these as future work.

---

## 2. Repository layout

```
streak-os/
├── .github/workflows/ci.yml        # typecheck → test → build on push/PR
├── .github/workflows/deploy.yml    # static deploy to GitHub Pages from main
├── docs/
│   ├── V2-SPEC.md                  # product/engineering contract for v2
│   ├── ARCHITECTURE.md             # this file
│   ├── CV.md                       # resume bullets, interview pitch, LinkedIn blurb
│   ├── REVIEW.md                   # independent code review of v2
│   ├── QA.md                       # browser QA report: 170 checks, defects, limits
│   └── screenshots/                # desktop, review, entries, mobile, report-card PNGs
├── public/
│   ├── favicon.svg
│   ├── og-card.svg / og-card.png   # 1200×630 social preview card
├── index.html                      # metadata, Open Graph, Twitter card, favicon
├── src/
│   ├── main.tsx                    # React root, bundled fonts, global CSS
│   ├── App.tsx                     # state owner and composition root
│   ├── styles.css                  # Tailwind layers, tokens, motion, focus rules
│   ├── lib/
│   │   ├── streak.ts               # domain: dates, entries, heatmap, summaries
│   │   ├── storage.ts              # persistence, validation, backups
│   │   ├── report.ts               # 1200×630 canvas report card + PNG export
│   │   ├── streak.test.ts          # unit tests for the domain layer
│   │   ├── storage.test.ts         # unit tests for persistence/validation
│   │   └── report.test.ts          # unit tests for report-card drawing/export
│   ├── components/
│   │   ├── Shell.tsx               # header, nav, skip link, notices slot
│   │   ├── Notices.tsx             # demo banner, storage issue, save failure
│   │   ├── TodayView.tsx           # hero, stats, heatmap, log form, CV bullet
│   │   ├── Heatmap.tsx             # 26-week activity grid, weekday labels + detail
│   │   ├── LogForm.tsx             # controlled entry form with validation
│   │   ├── ReviewView.tsx          # weekly review + monthly report card export
│   │   ├── EntriesView.tsx         # filters, tagged entry list, backup actions
│   │   ├── ui.tsx                  # shared cards, pills, toasts, dialog, helpers
│   │   └── ui-helpers.ts           # tiny className join helper
│   └── test/
│       ├── setup.ts                # jest-dom, cleanup, storage reset per test
│       └── app.test.tsx            # 29 full-app RTL integration tests
├── package.json                    # scripts and dependency pins
├── vite.config.ts                  # base: './', jsdom test config
├── tailwind.config.js              # custom palette, fonts, motion tokens
├── tsconfig.json                   # strict TS project settings
└── LICENSE                         # MIT © 2026 Revant Dave
```

The codebase has **three dependency directions only**:

```
components/*  ──▶  components/ui.tsx  ──▶  lib/streak.ts (+ lib/storage.ts types)
     │                    │
     └──▶  lib/storage.ts ┘
App.tsx  ──▶  lib/*, components/*
lib/report.ts ──▶  lib/streak.ts (type-only import of MonthSummary/HeatLevel)
```

`lib/` never imports from `components/` or `App.tsx`; the domain layer has no React dependency at all.

---

## 3. Domain model

### 3.1 `DayEntry`

Defined in `src/lib/streak.ts`:

```ts
export type Category = "DSA" | "Learning" | "Project" | "Reading";
export const CATEGORIES: Category[] = ["DSA", "Learning", "Project", "Reading"];

export interface DayEntry {
  id: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  category: Category;
  title: string;
  minutes: number;
  notes: string;
  mood: 1 | 2 | 3 | 4 | 5;
  /** Optional; only meaningful on DSA entries. */
  pattern?: Pattern;
}
```

`PATTERNS` is a closed, ordered list of 16 DSA patterns: `Arrays & Hashing`, `Two Pointers`, `Sliding Window`, `Stack`, `Binary Search`, `Linked List`, `Trees`, `Graphs / BFS-DFS`, `Heap / Priority Queue`, `Backtracking`, `Dynamic Programming`, `Greedy`, `Intervals`, `Bit Manipulation`, `SQL`, `Other`. A `pattern` is valid only when the entry's category is `DSA`; a pattern on any other category is rejected by strict parsing and dropped during local load.

### 3.2 Field constraints

| Field | Rule | Enforced by |
| --- | --- | --- |
| `id` | non-empty trimmed string, ≤ 120 chars | `storage.parseEntryValue` / `validateEntries` |
| `date` | real calendar day `YYYY-MM-DD`; not after `today` on write/import; future dates tolerated only when reading existing local state | `streak.isValidDateKey`, `storage.parseEntryValue` |
| `category` | one of `CATEGORIES` | `storage.parseEntryValue` |
| `title` | trimmed, 1–160 chars | `storage.parseEntryValue`, matched by `LogForm` |
| `minutes` | integer, 5–600 | `storage.parseEntryValue`; the form slider is 5–240 in steps of 5, default 45 |
| `notes` | string trimmed; ≤ 1000 chars; blank allowed | `storage.parseEntryValue` |
| `mood` | integer 1–5 | `storage.parseEntryValue` |
| `pattern` | optional; must be in `PATTERNS` and only on `DSA` | `storage.parseEntryValue` with `strictPattern` |

Unknown fields on parsed objects are stripped: only the canonical fields above are returned.

### 3.3 Date keys and calendar arithmetic

All dates are **local calendar day strings** (`YYYY-MM-DD`), never timestamps. This avoids time-zone drift for users in arbitrary zones.

- `toKey(date)` formats a local `Date` as `YYYY-MM-DD` with zero padding.
- `todayKey(now = new Date())` derives the local day key. Stats functions accept `today` explicitly so tests can pin the clock.
- `isValidDateKey(value)` accepts only strings that round-trip through `new Date(year, month-1, day)` (leap days valid; `2026-02-30` invalid).
- `addDays(key, delta)` adds calendar days using local `Date#setDate`, so month/year/leap boundaries are handled and DST never produces a fractional day.
- `daysBetween(from, to)` computes `to − from` in whole days using `Date.UTC` on the parsed components, avoiding DST-length days; returns `NaN` for invalid keys.
- `startOfWeek(key)` returns the **Monday** of the week (Sunday counts as day 6).
- `weekDates(weekStart)` returns seven dates Monday → Sunday.
- `monthKey(key)` slices `YYYY-MM`; `monthLabel("2026-12")` → `"December 2026"` (invalid input returned unchanged); `monthDates(month)` lists every calendar day of the month including leap years; `shiftMonth(month, delta)` moves whole months across year boundaries.
- `prettyDate` / `prettyDateLong` produce locale-formatted labels for lists and the selected-day panel.

### 3.4 Streak and aggregate rules

All aggregate functions first filter through `upTo(entries, today)`, which keeps only entries with a valid date key **on or before `today`**. Future-dated entries are therefore invisible to every statistic, streak, heatmap and summary.

| Function | Rule |
| --- | --- |
| `minutesByDay(entries)` | `Map<date, totalMinutes>` summed across multiple entries on the same day. |
| `currentStreak(entries, today)` | Starts at `today` if it has any minutes; otherwise starts at `yesterday` so the streak stays alive until the day is logged; counts consecutive active days backwards; returns 0 when neither day is active. |
| `longestStreak(entries, today)` | Longest run of consecutive active calendar days anywhere in the eligible history, using `daysBetween`. |
| `totalMinutes(entries, today)` | Sum of minutes up to `today`. |
| `activeDays(entries, today)` | Number of distinct logged dates up to `today`. |
| `bestDay(entries, today)` | `{ date, minutes }` with the highest single-day total; ties go to the **earliest** date; `null` when no entries. |
| `consistency(entries, days = 30, today)` | `round(activeDaysInWindow / days * 100)` over the trailing `days` window ending today; since each day is counted at most once the result is always 0–100, and non-finite/non-positive windows return 0. |
| `heatLevel(minutes)` | `0` for 0; `1` for 1–30; `2` for 31–75; `3` for 76–140; `4` for 141+. |
| `heatmap(entries, weeks = 26, today)` | Flat `HeatCell[]` (`{ date, minutes, level, isToday, weekday }`) covering the last `weeks * 7` days ending today, oldest first; `weekday` is 0=Sun…6=Sat. |
| `heatmapWeeks(entries, weeks = 26, today)` | Monday-first `HeatWeek[]` (`{ start, days: (HeatCell \| null)[] }`). The final week contains `today`; every slot after `today` is `null`. Non-finite or non-positive week counts return `[]`. |
| `lastNDays(entries, n = 7, today)` | `n` `{ date, minutes }` rows oldest → today with summed minutes (used by the "Last 7 days" strip); returns `[]` for non-finite or non-positive `n`. |
| `patternCounts(entries, today)` | Only DSA entries with valid patterns; sorted by count descending, then by `PATTERNS` order. |
| `categoryMinutes(entries, today)` | Always returns all four categories (zeros included). |
| `formatHours(minutes)` | Compact hours label used by stat cards: `<60` renders as e.g. `45m`; otherwise one decimal (`12.5h`) or a rounded integer from 100 hours upward (`123h`). |
| `formatMinutesLong(minutes)` | Human duration: `75` → `1h 15m`, `60` → `1h`, `45` → `45m`, non-finite or ≤ 0 → `0m`. Used by the weekly review and report card. |
| `clampMinutes(value)` | Rounds and clamps to 5–600; non-finite input falls back to 25. |

### 3.5 Weekly and monthly summaries

`weekSummary(entries, weekStart, today)` returns a `WeekSummary` for the Monday-first week containing `weekStart`:

- `days`: seven day rows (`date`, `minutes`, `entries`, `active`, `isFuture`, `isToday`, `level`), where future days are zeroed and inactive.
- Aggregates: `activeDays`, `totalMinutes`, `entriesCount`, `avgMood` (`null` when no entries), `categoryMinutes`, `topCategory` (ties resolved in `CATEGORIES` order), `patterns`, `bestDay` (ties to earliest).
- `takeaways`: non-blank `notes` from the week's entries, newest date first (entries on the same date keep their original order), mapped to `{ date, title, category, text }`.
- `previous`: the seven days immediately before the week (`activeDays`, `totalMinutes`, `avgMood`), and deltas `deltaMinutes`, `deltaActiveDays`, used by the Review view's comparison copy.
- `headline`: friendly sentence; empty weeks get `"Nothing logged this week yet — one 25-minute session is enough to start."`, otherwise `"<active> of <elapsed> days logged · <duration> focused"`.

`monthSummary(entries, month, today)` returns a `MonthSummary` for a `YYYY-MM` month:

- An unparseable `month` falls back to the month containing `today`.
- `days`: every calendar date of the month with `day`, `minutes` (0 for future dates), `level`, `isFuture`.
- `elapsedDays` counts days on or before `today`; `activeDays` counts elapsed days with at least one entry.
- `hours` is `totalMinutes / 60` rounded to one decimal; `consistency` is `round(activeDays / elapsedDays * 100)` (0 when nothing has elapsed, e.g. a future month).
- `moodAverage` is `null` with no entries; `topCategory` resolves ties in `CATEGORIES` order; `topPatterns` uses `patternCounts` (DSA only).
- This `MonthSummary` is the exact input to the report-card renderer.

### 3.6 CV bullet

`cvBullet(entries, today)` produces a single plain-text résumé bullet from real data. With nothing logged it returns `"Log your first day and a CV-ready bullet will appear here."`. Otherwise the bullet reads `Maintained a <streak>-day daily learning streak (best <longest> days; <days> active days; <hours>h logged)`; when DSA entries exist it appends `; solved and logged <n> DSA problems across <k> pattern(s) (<top1> and <top2>)`, naming up to the two most-practised patterns when any are tagged. It reads from the same pure layer as the UI, so the Today view's copy action and any future export always agree.

### 3.7 Demo data

`demoEntries(today)` is deterministic and generates **30 entries** (`demo-0` … `demo-29`) relative to `today`:

- Every entry is on or before yesterday (none on `today`), with deliberate gaps in the older history.
- It contains a live **15-day run ending yesterday**, with no longer or equal run elsewhere in the history.
- DSA entries carry valid patterns where appropriate, and moods cycle through 1–5. Notes are a fixed demo reminder.
- It produces a complete CV bullet and realistic weekly/monthly summaries.

`demoEntries` is used only when no saved data exists (`loadState` with a missing key) or when saved data is unreadable/unavailable.

---

## 4. Persistence and validation (`src/lib/storage.ts`)

### 4.1 Storage keys and constants

| Name | Value | Purpose |
| --- | --- | --- |
| `STORAGE_KEY` (exported) | `"streakos:v1"` | JSON blob `{ entries, demo }`; the key name keeps existing v1/v2 local data loading with no migration step. |
| `UI_KEY` (exported) | `"streakos:ui"` | JSON blob `{ view }` storing the last selected view. |
| `BACKUP_VERSION` (exported) | `2` | Version written into exported backup envelopes. |
| `View` (exported type) | `"today" \| "review" \| "entries"` | Union of routable views. |
| `MAX_ENTRIES` (module-private) | 5000 | Maximum entries accepted from a backup import. |
| `MAX_BACKUP_CHARS` (module-private) | 2,000,000 | Maximum raw backup string length. |

### 4.2 Reading state: `loadState(storage?, today?)`

`loadState` **never throws**. Its result is:

```ts
export interface LoadResult {
  entries: DayEntry[];
  demo: boolean;
  issue: string | null;     // human-readable storage problem for the Notices banner
  available: boolean;       // false when storage cannot be used at all
}
```

Resolution order:

1. No storage object (missing or access throws in the `safeStorage()` probe): return demo entries, `available: false`, and an issue explaining storage is unavailable.
2. `getItem` throws: demo entries + issue + `available: false`.
3. Key missing: return `demoEntries(today)` with `demo: true`, no issue.
4. Raw value is not a string or JSON is malformed or the root is neither an array (legacy raw entries) nor an object with an `entries` array: demo entries with `demo: true`, `available: true`, and an issue naming the format/JSON problem.
5. Valid shape: each raw entry is sanitised with `parseEntryValue` using `allowFuture: true` (so clock changes never destroy previously saved entries) and `strictPattern: false` (non-DSA patterns are stripped rather than rejecting the entry). Invalid or duplicate-id entries are skipped, and if any were skipped the issue reads `"Skipped N invalid saved entry/entries."` An empty saved array loads as an empty real log (`demo: false`) — it never silently re-seeds demo data.
6. Legacy shapes are accepted: a bare array, or `{ entries, demo }` with unknown fields ignored and `demo` coerced by `=== true`.

### 4.3 Writing state: `saveState(entries, demo, storage?)`

Writes `JSON.stringify({ entries, demo: Boolean(demo) })` to `STORAGE_KEY`. Returns `true` on success, `false` when storage is unavailable, `setItem` throws (quota exceeded, private mode, security error) or serialisation fails. It never throws.

### 4.4 View persistence: `loadView` / `saveView`

`loadView` reads `UI_KEY`, parses `{ view }` and returns one of the three views, defaulting to `"today"` for missing, malformed, invalid or unavailable storage. `saveView(view)` writes the same shape and returns a boolean. Neither throws.

### 4.5 Validation APIs

- `parseEntry(value, { today?, allowFuture? })` → `{ ok: true, entry }` or `{ ok: false, error }`. Strict by default: rejects future dates, rejects patterns on non-DSA entries and invalid patterns. Errors are friendly single sentences prefixed with the field name (e.g. `minutes must be an integer from 5 to 600.`).
- `validateEntries(value, { today?, allowFuture? })` → validates an array strictly, rejecting non-arrays, duplicate ids and the first failing entry with a path like `entries[3].date ...`.
- `parseBackup(raw, { today? })` → strict import validation. Enforces non-empty, ≤ 2,000,000 chars, valid JSON, envelope checks, `entries` array shape, ≤ 5000 entries, unique ids, no future dates, and pattern/category consistency. Returns `{ ok: true, entries, source: "backup" | "legacy" }` or `{ ok: false, error }`.

### 4.6 Backup envelope

`serializeBackup(entries, now = new Date())` produces pretty-printed (2-space) JSON:

```json
{
  "app": "StreakOS",
  "version": 2,
  "exportedAt": "2026-12-26T09:15:00.000Z",
  "entries": [ /* DayEntry[] */ ]
}
```

`parseBackup` accepts:

- the v2 envelope (`app: "StreakOS"`, `version: 2`, `entries` array; `exportedAt` optional);
- legacy raw entry arrays and legacy `{ entries, ... }` objects (so v1 backups and old local blobs can be re-imported).

It rejects with specific messages: empty input, oversized input, invalid JSON, unsupported `version` (`"Unsupported backup version — only StreakOS v2 backups can be imported."`), wrong `app` or unrecognised shape, non-array `entries`, over 5000 entries, duplicate ids, future dates, and invalid field values (reporting the first failing path).

### 4.7 Failure-mode matrix

| Situation | Detection | Behaviour in UI |
| --- | --- | --- |
| `localStorage` blocked/unavailable at boot | `loadState` returns `available: false`, `issue` set | Demo entries shown; Notices shows the storage-unavailable warning; `saveFailed` starts `true`, so the save-failure notice shows and every save reports failure. |
| Saved JSON corrupt or unrecognised | `loadState` falls back to demo with an issue | Demo banner + dismissible storage-issue notice; demo entries remain usable in memory. |
| Some saved entries invalid | `loadState` skips them and sets issue | Demo flag stays false, issue notice states how many entries were skipped. |
| Save fails (quota/private mode) | `saveState` returns `false` | `App` sets `saveFailed`; Notices shows `"Storage is unavailable — changes stay in this tab only. Export a backup before closing."` The in-memory session keeps working. |
| Export fails | `serializeBackup`/download throws | Toast `"Couldn't export a backup in this browser."`; no toast claims success. |
| Import file unreadable or invalid | `file.text()` rejects or `parseBackup` fails | Toast `"Couldn't import that backup file."` (read error) or `"That file doesn't look like a StreakOS backup. <reason>"`; existing entries are not changed. |
| Report PNG export unavailable (canvas missing/blocked) | `renderReportPng` throws an `Error` | Caught in ReviewView; toast tells the user the PNG couldn't be generated; button re-enables. |
| Delete fails (id not found) | `onDelete` returns `false` | Inline `role="alert"` in EntriesView: `"Couldn't delete that entry — please try again."` |

---

## 5. Report card (`src/lib/report.ts`)

`CARD_WIDTH = 1200`, `CARD_HEIGHT = 630`. The report card is a self-contained, synchronous canvas drawing with no images or network-loaded fonts.

- **`drawReportCard(ctx, summary: MonthSummary): void`** — paints the full card: warm paper background, brand header, large Instrument Serif month heading, four stat tiles (active days, focus logged as minutes under an hour or hours above, consistency with a progress bar, current streak), a Monday-first month calendar whose cells use five moss/lime heat fills, a highlights panel (top category, top patterns, mood average, encouragement line), and a footer (`"Daily progress, made visible · local-first"` and `streakos · YYYY-MM`).
- **NaN firewall**: every numeric value taken from `summary` is passed through `finite`, `clamp` and `clampInt` helpers, strings are trimmed and bounded, and arrays are read defensively. A zero-entry month, future month, negative numbers, `NaN`, `Infinity` or even an empty summary can never leak `NaN` geometry or throw.
- **Drawing primitives**: rounded rectangles are built with `arcTo` (no reliance on `ctx.roundRect`), long headings shrink or ellipsise to fit, every `ctx.save()` is paired with `ctx.restore()` in `finally` blocks so caller state stays balanced, and an invalid/blank `month` label is derived from the month key when possible.
- **`renderReportPng(summary): Promise<Blob>`** — creates a detached `<canvas>` at 1200×630, gets the `2d` context, calls `drawReportCard`, and resolves the PNG blob from `canvas.toBlob(..., "image/png")`. It rejects with a descriptive `Error` when `document`, the 2D context or the PNG encoder is unavailable (jsdom, SSR, restricted browsers), which the Review view catches and reports via toast.

The Review view names report downloads `streakos-report-<YYYY-MM>.png`; `EntriesView` names backup downloads `streakos-backup-<today>.json` (`application/json`).

---

## 6. Application state and data flow (`src/App.tsx`)

`App` is the single state owner. It renders `Shell` (header/nav/notices), the active view, a `ToastViewport` and a root-level `ConfirmDialog`.

### 6.1 State

| State | Initial value | Notes |
| --- | --- | --- |
| `entries`, `demo`, `storageIssue`, `saveFailed` | from a single `useState(() => loadState())` boot | `saveFailed` also starts `true` when `boot.available` is false. |
| `view` | `loadView()` | Restored from `streakos:ui`; saved on every change. |
| `today` | `todayKey()` | Refreshed by a 30-second interval plus `focus` and `visibilitychange` listeners so a tab left open across midnight rolls over to the new day. |
| `toast` | `null` | One visible toast at a time; newest replaces the previous. Timers are cleaned up on unmount. |
| `confirm` | `null` | Configuration object for the root confirmation dialog. |
| `dayRequest` | `null` | `{ date, nonce }` used to prefill the log form from a heatmap cell. |

### 6.2 Persistence effects

- Whenever `entries` or `demo` change, `saveState(entries, demo)` is called and `saveFailed` is set to `!ok`. Because this is a mount effect, the first render also writes the booted state (demo entries on a first visit, or sanitised entries for an existing log) back under `streakos:v1`.

### 6.3 Actions and toast contract

| Action | Behaviour | Toast / follow-up |
| --- | --- | --- |
| Log entry | If `demo` is active, the first real log replaces the demo entries (`demo` → false) so the user's own log is not polluted. | `Logged <minutes>m of <category><dayPart> — <streak>-day streak.` (plus ` Demo data cleared.` when demo was replaced). For a past day `<dayPart>` is ` for <prettyDate(date)>`; for today it is empty. |
| Clear demo | Empties entries and sets `demo: false`. | `"Demo data cleared."` |
| Delete entry | Removes the entry and remembers the removed object plus its original index. | `"Entry deleted."` with an **Undo** action (toast lasts 7s instead of the default 4.5s). Undo re-inserts the entry at its original index (clamped to the current list length) and is a no-op if an entry with that id already exists. |
| Import backup | After the user confirms in the dialog, replaces entries, sets `demo: false` and returns to the Today view. | `"Imported N entries."` (literal template, so N = 1 still reads `Imported 1 entries.`). |
| Reset all data | After danger confirmation, empties entries and sets `demo: false`. | `"All entries deleted."` |
| Navigate to Entries | Used from Today's `View all entries` button. | — |

`requestConfirm(config)` lets `EntriesView` raise the shared dialog for import replacement and reset-all; `ConfirmRequest` carries `title`, `description`, `confirmLabel`, optional `cancelLabel` and `tone` (`"default" | "danger"`).

### 6.4 Midnight rollover

A `setInterval(…, 30_000)` plus `focus`/`visibilitychange` listeners update `today` when the local date changes. Views respond to the new `today`:

- `LogForm` moves its day picker to the new today if it was still on the old today.
- `ReviewView` moves the selected week/month forward to the new current week/month only if the user was already looking at the current one.

---

## 7. Views and components

### 7.1 `Shell.tsx`

- Full-height layout with a **skip link** (`Skip to main content`, target `#main`).
- Header with the wordmark and a three-item primary navigation (`Today`, `Review`, `Entries`) rendered as buttons with `aria-current="page"` on the active item.
- Notices slot above `<main id="main">` containing the active view.
- Footer tagline and local-first note.

### 7.2 `Notices.tsx`

- Renders nothing when there is no demo flag, no storage issue and no save failure.
- Demo banner (`aria-label="Demo data"`, lime-tinted): explains the 30 demo entries and offers **Clear demo & start Day 1**.
- Storage issue banner with a **Dismiss** button to clear the issue message.
- Save-failure banner (shown when `saveFailed` and no more specific issue is displayed): `"Storage is unavailable — changes stay in this tab only. Export a backup before closing."`

### 7.3 `TodayView.tsx`

- **Hero**: serif headline, today's date, the live streak number and supporting copy. Status reads `"Today is logged — streak secured."` when today has minutes and otherwise `"Log today to keep it alive."`; a zero-streak, unlogged day adds `"Day 1 starts with a single entry."`, and the demo flag appends `" · sample log below"` to the best-streak line.
- **Stat cards** (`<dl>`): active days, total hours (`formatHours(totalMinutes)`), 30-day consistency (`consistency(entries, 30, today)` as a percentage) and longest streak, each with a short hint.
- **Heatmap** with `onRequestDay` wired to prefill the log form.
- **`LogForm`** (`dayRequest` prefilled via nonce).
- **Recent entries**: up to five newest entries sorted by date descending with category/pattern pills; a `View all entries` button navigates to the Entries view.
- **CV bullet card**: `cvBullet(entries, today)` shown as a résumé-ready line with a **Copy** button that calls `navigator.clipboard.writeText(bullet)`. Success toasts `"CV bullet copied"` and flips the button to a copied state for 2 seconds; an unavailable or rejected clipboard toasts `"Couldn't copy — select the text instead."` and the bullet remains selectable text.
- **Responsive layout**: the stat cards are `grid-cols-2` and become 4 across at `lg` (≥ 1024 px); the body is a single column that becomes `lg:grid-cols-12` (7 columns for heatmap + CV bullet, 5 for the log form). Both column wrappers carry `min-w-0` so the heatmap's minimum width can never expand the implicit grid track; with the matching `min-w-0` on the heatmap card and scroll wrapper, page-level horizontal overflow is zero at 480, 390, 360 and 320 px.

### 7.4 `Heatmap.tsx`

- 26-week, Monday-first grid built from `heatmapWeeks(entries, 26, today)`. The grid is a `role="group"` labelled `"Daily activity heatmap"`; weekday labels (`Mon`, `Wed`, `Fri`) sit alongside, month labels sit above the columns where the month changes, and every slot after `today` renders as an empty spacer (no button).
- Each active cell is a focusable button with an accessible label of the form `"<prettyDate> — <minutes> min logged in <n> <entry|entries>"`, or `"<prettyDate> — no activity"` for zero-minute days. Cells use the five-level heat palette and a legend (`Less … More` with `HEAT_RANGES` tooltips such as `1–30 min`, `31–75 min`, `76–140 min`, `141+ min`).
- **Responsive strip**: the grid is wrapped in `-mx-1 mt-5 min-w-0 overflow-x-auto px-1 pb-1` and uses `min-w-[728px] sm:min-w-[540px]`. Below 640 px each cell is **24×24 px** and the strip scrolls horizontally inside its card (the latest weeks start off-screen to the right at the June 2026 end of the strip); at 640 px and up the compact 540 px minimum returns and cells measure roughly 17–27 px depending on viewport (16.8 px at 640, 21.8 at 768, 23.8 at 820, 26.8 at 900; 16.8–18.1 px in the desktop two-column layout). Because the card, wrapper and Today column are all `min-w-0`, this internal scroll never widens the page. The strip fits across the 640–1023 px single-column band; at 1024 px it has 548 px of content in a 508 px wrapper (40 px hidden). There is no visible scroll hint or auto-scroll-to-latest yet — see §10.
- **Keyboard model** (managed inside the component): `ArrowLeft` / `ArrowRight` move one week (±7 days), `ArrowUp` / `ArrowDown` move one day, and `Home` jumps to today. Targets are clamped to the grid's first and last date, so an out-of-range move (including `Home` when today is the last cell) is a no-op rather than leaving the grid; focus follows the roving selection.
- Selecting a cell opens an inline **selected-day detail panel** (`aria-labelledby="selected-day-heading"`) with the long date (`prettyDateLong`), minutes, entry count and entry titles, plus a button that calls `onRequestDay(date)`; `LogForm` then sets that date, scrolls the date field into view and focuses the title input.
- Below the grid, a **Last 7 days** strip (`lastNDays(entries, 7, today)`) renders seven bars in a list whose `aria-label` summarises the last seven days. Bars respect `prefers-reduced-motion` (animation disabled when reduced motion is requested).

### 7.5 `LogForm.tsx`

Controlled form with defaults: category `DSA`, title empty, pattern none, minutes `45`, mood `4`, notes empty, day `today`.

- **Title** (`id="entry-title"`, `maxLength={160}`, `aria-required`/required semantics) with inline error `id="entry-title-error"` rendered with `role="alert"`; focus moves to the title field on failed submit.
- **Category** and **mood** are `PillRadioGroup`s: real radio inputs with roving `tabIndex` and ArrowLeft/Right/Up/Down navigation among options; icons accompany mood labels.
- **Pattern** `<select>` appears only for `DSA` (options: `No pattern` + `PATTERNS`); switching category away from DSA clears the pattern.
- **Minutes**: range slider 5–240 in steps of 5, with a live `<output>` readout and `aria-valuetext` in minutes, quick preset buttons (`aria-pressed`) and a numeric readout. **Day**: date input (`max={today}`) with its own inline error; if the selected day is no longer valid (e.g. after midnight rollover), it falls back to the current today.
- **Notes**: optional textarea (trimmed, ≤ 1000 chars) with a character counter.
- **Muted helper text**: labels and hints on the white/paper card (e.g. the date hint `"No future dates — back-fill a missed day instead."`) use `text-zinc-600` (`#52525b`, measured 7.2:1 on paper); `text-zinc-400` is reserved for the dark hero panel.
- On submit it validates a non-blank title ≤ 160 characters and a valid day not after today, surfacing inline errors and focusing the first invalid field. It builds the entry with `createId()`, clamps minutes through `clampMinutes`, attaches `pattern` only for a `DSA` entry, and calls `onLog(entry)`. It then clears title, notes, pattern, errors and resets the day to `today` while keeping the chosen category, minutes and mood, increments a brief saved-tick indicator, and returns focus to the title input.
- `dayRequest` from the heatmap updates the day, scrolls the date field into view and focuses the title input; a nonce ensures repeated clicks on the same date still trigger the effect (the effect keys on the request object, not on midnight ticks).

### 7.6 `ReviewView.tsx`

Two stacked sections: **Weekly review** and **Monthly report card**.

Weekly review (`weekSummary(entries, weekStart, today)`):

- Week navigator with previous/next buttons (`aria-label="Previous week"`, `"Next week"`). Previous moves back 7 days; next moves forward 7 days and is disabled at the current week (`weekStart >= startOfWeek(today)`). The nav shows the Monday–Sunday date range and a "This week" indicator when applicable.
- Four summary cards: **Active days** (`"N of M"` elapsed days, with active-day delta copy `+2 vs last week` / `-1 vs last week` / `Same as last week`), **Focus** (`formatMinutesLong(totalMinutes)`, with delta copy `+120m vs last week`, `-30m vs last week` or `0m vs last week` and moss/zinc tone), **Mood average** (`x.x / 5` across `N entries` or `—` with `"No entries logged yet"`) and **Best day** (`formatMinutesLong` plus `prettyDate(date)`, or `—` with `"Nothing logged yet"`).
- A seven-bar **Focus minutes per day, Monday to Sunday** chart (`aria-label="Focus minutes per day, Monday to Sunday"`) with per-bar labels `"<Weekday>: <N> minutes logged"`, `"<Weekday>: nothing logged"` or `"<Weekday>: upcoming"`, scaled against the week's longest bar, with a legend for Logged / Today / Rest / upcoming.
- **Takeaways**: every non-blank note from the week's entries, newest first, rendered as quote cards; the empty state reads `"Add a takeaway when logging to build your weekly recap."`
- **Category split** (share of the week's minutes across the four categories) and **top patterns** (up to five with counts, DSA only), both derived from the same summary. The view footer notes: `"Weekly review covers Monday to Sunday. Future days never count."`

Monthly report card:

- A month `<input type="month">` with `max = monthKey(today)` feeds `monthSummary(entries, month, today)`; an invalid or future month value falls back to the current month.
- A compact on-screen summary of the selected month (focused duration, `N% consistency` and supporting month figures) shares the same `monthSummary` input that will be drawn on the PNG.
- **Download report card** button (`aria-busy` and disabled while working) calls `renderReportPng(reportSummary)`, then downloads the blob as `streakos-report-<YYYY-MM>.png` and toasts `"Report card downloaded."`. On failure it toasts `"Couldn't create the report card in this browser."` and re-enables the button in a `finally` block.
- Month state follows `today` into a new month at midnight only if the user was still viewing the old current month.

### 7.7 `EntriesView.tsx`

- **Filter & backup card** (`aria-label="Filter and backup"`): category filter (All + four categories), pattern filter (`"All patterns"` plus only the patterns present in the log, in `PATTERNS` order), **Export backup**, **Import backup** (a visually hidden `<input type="file" accept=".json,application/json">` triggered by a styled `<label>`), and **Reset all data** (only shown when there are entries).
- **Clear filters** appears when either filter is active, plus an empty-state clear button when filters match nothing.
- **Filter consistency**: if the selected pattern no longer exists in any entry (after delete/import/reset), the filter resets automatically to `"All patterns"`.
- **Export** serialises `serializeBackup(entries)`, downloads as `streakos-backup-${today}.json` (`application/json`), and toasts `"Backup exported."` or `"Couldn't export a backup in this browser."`
- **Import** reads the file (`file.text()` with a `FileReader` fallback for older browsers), parses with `parseBackup(raw, { today })`, and:
  - on invalid input, sets an inline alert (`role="alert"`) reading `"That file doesn't look like a StreakOS backup. <reason>"` and toasts `"Couldn't import that backup file."`; no state changes;
  - on a valid backup, always opens the root confirmation dialog (`"Replace your log with this backup?"`, showing the incoming entry count and the number of entries currently in the log, `confirmLabel: "Replace log"`). Confirming calls `onImport(imported)`, which replaces entries, clears the demo flag and shows `"Imported N entries."`; cancelling changes nothing.
- **Reset all data** (rendered only when `entries.length > 0`) opens the danger confirmation (`"Delete all entries?"`, explaining entries live in this browser and advising an export first, `confirmLabel: "Delete everything"`), which clears entries and demo state and toasts `"All entries deleted."`
- **Entry list**: sorted newest first (`sortNewestFirst`), grouped by date (`groupByDate`) with a date heading and per-day total; each row shows title, category pill, optional pattern pill, minutes, mood, notes and a delete button with accessible name `"Delete entry: <title>"`. Multiple entries per day are kept distinct by id.
- Footer copy tells users backups are plain JSON and that deleted entries can be restored from the Undo toast.

### 7.8 Shared UI kit (`src/components/ui.tsx`)

- `CARD` shared card class string; `CATEGORY_STYLES` palette map; `CategoryPill`, `PatternPill`, `Eyebrow`, `DoneTick`.
- `MOOD_META` (labels + lucide icons for moods 1–5) and `MOOD_VALUES`.
- `HEAT_COLORS`, `HEAT_LEVELS`, `HEAT_RANGES` shared between Today and Review.
- **`PillRadioGroup<T>`** — generic accessible radio group: native `<input type="radio">` visually styled as pills, roving `tabIndex`, arrow-key movement with focus and selection, optional `ariaLabel` per option and distinct checked/idle class names.
- **`ToastViewport`** — renders the single toast in a fixed container with `role="status" aria-live="polite" aria-atomic="true"`; optional action button (e.g. Undo) and a dismiss button.
- **`ConfirmDialog`** — wraps its panel in a backdrop that cancels on backdrop mousedown; the panel is `role="alertdialog" aria-modal="true"` labelled by its title and described by its description (both via `useId`). On open it saves `document.activeElement` and focuses the Cancel button (safe default); **Escape** cancels and stops propagation; **Tab/Shift+Tab** are trapped among focusable elements inside the dialog, wrapping at both ends and pulling focus in if it has escaped; cleanup restores focus to the previously focused element if still connected. `tone="danger"` styles the confirm button red.
- Helpers: `sortNewestFirst` (stable by date descending), `groupByDate` (ordered day groups with minutes totals), `downloadBlob`/`downloadText` (object URL + anchor click, revoked after a short delay), `cx`/`cx(...)` class-name joining from `ui-helpers.ts`.

### 7.9 Styling (`src/styles.css`, `tailwind.config.js`)

- Tailwind CSS 3 with custom tokens: palette `paper` (`#F7F7F3`), `ink` (`#131512`), `lime` (`#BFF747`), `lime-dark`, `moss`; display serif `Instrument Serif`, UI sans `Inter Variable` bundled locally via Fontsource (`@fontsource-variable/inter`, `@fontsource/instrument-serif`).
- Custom utility classes: `.hero-glow`, `.dialog-backdrop`, `.toast`, `.spinner`, `.skip-link` (visually hidden until focused).
- Global `:focus-visible` ring styles for links, buttons and form controls (with `:where(...)` low specificity) plus `ring-offset` so focused controls remain legible on paper.
- Animations (`animate-rise`, `animate-grow-bar`, `animate-saved-tick`, `animate-toast-in`, `animate-backdrop-in`, `animate-dialog-in`) are defined in `styles.css` and **disabled under `prefers-reduced-motion: reduce`**; smooth scrolling is also gated behind `prefers-reduced-motion: no-preference`.
- **Contrast discipline**: small muted text on paper or white cards uses `text-zinc-600` (`#52525b`, 7.2:1 on paper); `text-zinc-400` is only used inside the dark `bg-ink` hero panel (6.45:1 worst-case gradient stop). Browser QA caught the heatmap eyebrow (`CONSISTENCY`) and the log-form date hint at `text-zinc-400` on paper measuring 2.39:1; both were moved to `text-zinc-600` and re-measured at 7.2:1.

---

## 8. Accessibility checklist

| Area | Implementation |
| --- | --- |
| Landmarks & navigation | `<header>`, `<nav>` with `aria-current="page"`, `<main id="main">`, `<footer>`; skip link is the first tabbable element. |
| Headings | One logical `h1` per view; sections use `aria-labelledby` pointing at their real headings (`heatmap-title`, `report-heading`, selected-day heading, etc.). |
| Keyboard | Every interactive element is a native `button`, `input`, `select` or `<a>`; radio pills and heatmap cells add roving arrow-key focus; modal dialog traps focus and closes on Escape. |
| Heatmap semantics | Group named `Daily activity heatmap`; each cell button has a full date + outcome label; the detail panel is labelled and updated in place; last-7-days bars are labelled. |
| Form errors | Inline `role="alert"` messages for title/day errors; controls referenced by `aria-describedby`/`aria-invalid` as appropriate. |
| Live regions | Toast viewport is `role="status" aria-live="polite" aria-atomic="true"`; Entries delete error uses `role="alert"`. |
| Dialog | `role="alertdialog" aria-modal="true"`, `aria-labelledby`, `aria-describedby`, initial focus on Cancel, Tab trap, Escape cancellation, backdrop dismissal, focus restoration. |
| Motion | All animations and smooth scrolling respect `prefers-reduced-motion`. |
| Contrast & hit areas | Ink-on-paper and paper-on-ink palettes are high contrast; small muted labels on paper use `text-zinc-600` (measured 7.2:1) while `text-zinc-400` stays on the dark hero (6.45:1); week navigation buttons are 44×44 px (`h-11 w-11`), entry delete buttons 36×36 px (`h-9 w-9`), and heatmap cells 24×24 px at phone widths (< 640 px); QA measured zero interactive targets under 24 px at phone viewports. Browser QA's 22 accessibility and contrast checks all pass on the final build. |
| Responsive layout | Single-column stacking with `min-w-0` grid/card children and an internal `overflow-x-auto` heatmap strip keep page-level horizontal overflow at zero from 1920 px down to 320 px (37/37 viewport checks across 11 viewports). |

---

## 9. Testing and CI

### 9.1 Tooling

- **Vitest 5** with the `jsdom` environment (`vite.config.ts`), setup file `./src/test/setup.ts` (imports `@testing-library/jest-dom/vitest`, registers `cleanup` after each test, clears `localStorage` and resets `window.location.hash`), CSS disabled in tests.
- **React Testing Library** (`@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`) drives the full `App` in `src/test/app.test.tsx`.

### 9.2 Test suites

- `src/lib/streak.test.ts` — pure domain tests: constants, date keys/leap years/DST-safe arithmetic, week/month helpers, `minutesByDay`/totals, `currentStreak`, `longestStreak`, `bestDay`, `consistency`, `heatLevel`, `heatmap`, `heatmapWeeks`, `lastNDays`, `patternCounts`, `categoryMinutes`, `formatHours`/`formatMinutesLong`, `clampMinutes`, `cvBullet`, `weekSummary`, `monthSummary`, and `demoEntries` invariants.
- `src/lib/storage.test.ts` — constants and id generation, `parseEntry`, `validateEntries`, `loadState` (missing key, unavailable storage, malformed JSON, legacy arrays/objects, empty saved list, sanitisation, skipped-entry reporting), `saveState`, `loadView`/`saveView`, `serializeBackup`/`parseBackup` (round-trip, legacy backups, rejections, size and entry caps).
- `src/lib/report.test.ts` — report card constants, `drawReportCard` painting order, zero-entry/future/degenerate summaries, label shrinking/ellipsis, balanced save/restore, `renderReportPng` rejection when canvas encoding is unavailable in jsdom.
- `src/test/app.test.tsx` — 29 full-app integration tests using React Testing Library against the real `App` in jsdom: first-visit demo seed (demo banner, 30 demo entries, 15-day streak, heatmap, saved state); logging a valid today entry and replacing demo data; empty-title inline validation (`aria-invalid`, focus retained, nothing saved); back-dating a yesterday DSA entry with a pattern and confirming non-DSA entries omit patterns; view navigation (`aria-current`), weekly headline and moving between weeks; entries listing, category/pattern filters, empty state and clear; corrupt-JSON recovery with demo data and a dismissible notice; recovery when `localStorage.getItem` throws (storage-unavailable notice); `streakos:ui` persistence, remount restore and invalid-value fallback to Today; report-card PNG download (`streakos-report-<YYYY-MM>.png`) and the friendly error toast when no 2D canvas context is available; deleting demo and real entries with Undo (including demo-state and saved-log invariants); clearing demo data to the zero state with a link back to Today; the reset-all confirmation dialog focus trap, Escape/Cancel abort and confirmed deletion; backup export (`streakos-backup-<YYYY-MM-DD>.json`, including an empty log after clearing demo data); valid backup import confirmation, cancel and storage/UI replacement; invalid backups (malformed JSON, unsupported versions, bad entries, future-dated entries) showing inline errors without touching the log; heatmap keyboard navigation (arrow keys and Home) with per-day descriptions, selected-day detail and "Log for this day"; CV bullet copy with toast, clipboard-unavailable recovery and refresh after logging; and midnight rollover of Today, the form's default day and the heatmap, including keeping a deliberately chosen back-date.

> Counts for the current tree: `npm test` runs **4 Vitest files / 177 tests** — 85 in `streak.test.ts`, 50 in `storage.test.ts`, 13 in `report.test.ts`, 29 in `app.test.tsx` — all passing (typically 10–35 s on this host, longer under heavy load; the jsdom run emits a harmless `HTMLCanvasElement's getContext()` not-implemented warning). `npm run typecheck` and `npm run build` complete cleanly; the production build emits about 325 kB of JS (98 kB gzip) and 53 kB of CSS (18 kB gzip).

### 9.3 Browser QA

- `docs/QA.md` records the headless-Chrome QA run (Chrome 159 driven over CDP on port 9341 with an isolated temporary profile, against the Vite dev server on `localhost:5199`): **170/170 checks passed** on the final build — functional flows 109/109, accessibility and contrast 22/22, viewport matrix 37/37 across 11 viewports (1920 → 320 px) and screenshot capture 2/2. `GLOBAL` no-console-error, no-uncaught-error and no-external-request guards run in every suite and are included in those counts. The five delivered images live in `docs/screenshots/` (`desktop.png`, `review.png`, `entries.png`, `mobile.png`, `report-card.png`).
- **Defects found by QA, fixed in source and re-verified** (fixes made by the Lead, not by QA; all affected suites re-run):
  1. *Today overflowed horizontally below 600 px* — at a 390 px viewport the layout viewport widened to 598 px because the single-column grid track took its minimum from the heatmap's 540 px grid. Fixed by adding `min-w-0` to both Today column wrappers (`TodayView.tsx`) and to the heatmap card and scroll wrapper (`Heatmap.tsx`); now `innerWidth = scrollWidth = body.scrollWidth` at 480, 390, 360 and 320 px.
  2. *Heatmap cells were 17×17 px touch targets on phones* — fixed with `min-w-[728px] sm:min-w-[540px]` on the grid inside the scrollable wrapper, giving **24×24 px** cells below 640 px with internal horizontal scrolling instead of page overflow.
  3. *Two 11 px muted labels measured 2.39:1 contrast* — the heatmap `CONSISTENCY` eyebrow and the Log form date hint used `text-zinc-400` on paper; moved to `text-zinc-600` and re-measured at **7.2:1**.
- **Non-blocking observations**: the heatmap becomes an internal horizontal scroll strip at 1024 px and below 640 px with no visible scroll affordance or auto-scroll-to-latest; the 24 px cell size applies at ≤639 px only, so tablets at 600–820 px still see 16.8–23.8 px cells; the report card intentionally ellipsises long Top Patterns values (`fitText`).
- **Limits** (stated in the report): one browser engine on Windows, CDP emulation rather than real devices, no Safari/Firefox/iOS run, no screen-reader session or axe-core scan (roles, names and sampled computed contrast were checked programmatically), and native file pickers were not automated. The QA harness itself lives in a temp folder, not in the repository; `docs/QA.md` lists the commands to re-run it.

### 9.4 CI/CD

- `.github/workflows/ci.yml` runs on pushes and pull requests: Node 22, `npm ci`, `npm run typecheck` (`tsc -b`), `npm test` (`vitest run`) and `npm run build` (`tsc -b && vite build`).
- `.github/workflows/deploy.yml` publishes the static `dist/` output to GitHub Pages from `main`.
- Vite builds with `base: './'`, so the bundle works from the project-pages sub-path without rewriting asset URLs.

### 9.5 Type safety

`tsconfig.json` enables `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax` and `allowImportingTsExtensions`; `npm run typecheck` is `tsc -b` and is also the first half of `npm run build`. Both pass on the current tree (verified on Node 26 and npm 11 locally; CI pins Node 22).

---

## 10. Tradeoffs, limits and possible next steps

- **`localStorage` is best-effort storage**, not a database: no transactions, no multi-tab merge, and the `v1` key is kept for backward compatibility. Backups are the portable escape hatch; a future IndexedDB adapter could sit behind the same `loadState`/`saveState` API.
- **No routing library**: the active view is a single persisted enum rather than URL routes, so links cannot deep-link directly to a view. This keeps the bundle small; adding hash routing later only needs `loadView`/`saveView` to read/write `location.hash`.
- **Month summary fallback**: an invalid month string resolves to the current month instead of throwing, which keeps the report card resilient but means callers must not rely on invalid input being rejected there.
- **Canvas typography depends on bundled fonts being loaded**; the report drawing falls back to `Georgia`/`system-ui` if `Instrument Serif`/`Inter` are unavailable, so exported PNGs remain legible even before fonts finish loading.
- **Demo entries are deterministic relative to `today`** and stored like real entries on first write, so clearing them or logging a real entry is an explicit transition (the latter clears demo data automatically).
- **Future entries are tolerated in existing local state** so clock changes do not destroy history, but they are ignored by all statistics until their date arrives; imports and new form submissions are strictly not-future.
- **The heatmap becomes an internal horizontal scroll strip** at 1024 px and below 640 px (it fits at 1100 px and across the 640–1023 px single-column band). The latest weeks start off-screen on phones, and there is no visible scroll affordance or auto-scroll-to-latest; an edge fade or "scroll for latest" hint, or keeping the 24 px cells at tablet widths too (they apply below 640 px only), are sensible follow-ups listed in `docs/QA.md` (O1, O2).
- **Accessibility and layout were verified by scripted browser QA, not a manual assistive-technology audit**: 170 checks across headless Chrome flows, accessibility/contrast assertions and 11 viewports passed, but no screen reader (VoiceOver/NVDA/TalkBack), axe-core scan, Firefox/Safari run or real mobile device was part of that pass. Midnight rollover with the tab left open was covered by Vitest fake timers, not by advancing the system clock in the browser; and the QA harness itself is kept in a temp folder, so re-running it means reproducing the script from `docs/QA.md`.
