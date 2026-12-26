# StreakOS v2 — Independent Code Review

| | |
| --- | --- |
| Reviewer | ReviewDev (independent of the implementation owners) |
| Review date | 2026-12-26; final verification 10:05:33–10:05:56 local; docs-refresh re-check 10:09:14–10:10:16 local; release-state refresh 10:48:54–10:49:14 local (D2 resolved addendum) |
| Repository | `C:\Users\REVANT\streak-os` (uncommitted v2 work on top of `HEAD 876f137`) |
| Binding spec | [`docs/V2-SPEC.md`](V2-SPEC.md) |
| Host toolchain | Windows, Node `v26.13.0`, npm `11.20.0`, host locale `en-IN` |
| CI toolchain | `ubuntu-latest`, Node 22 (`.github/workflows/ci.yml:11-16`, `deploy.yml:19-27`) |
| Deliverable | This file only (`docs/REVIEW.md`); the reviewer modified no application, test, config or other documentation file |

## Verdict

**No blocking application defect was found.** On the final snapshot (`2026-12-26 10:49`), `npm run typecheck`, `npm test` and `npm run build` all pass, and the implementation conforms to the v2 specification across domain logic, storage/validation, report-card rendering, UI behaviour, accessibility, security posture and CI.

All **medium** items are now closed. D1 (stale testing docs) was resolved during the review, and **D2 (missing QA assets) is resolved by the release-state addendum below**: QADev landed `docs/QA.md` (**170/170 checks green**) and `docs/screenshots/` (5 PNGs), README now links and embeds them, and three real defects found by browser QA (phone overflow, undersized phone heatmap targets, two low-contrast labels) were fixed in source and re-verified by QA before its final run. Only low/info items remain (D3 optional integration-coverage depth, D4 nits, D6 Node-version note; D5 is accurate). See section 4 for the full timeline of transient issues that were found and fixed.

| ID | Severity | Status | Finding |
| --- | --- | --- | --- |
| D1 | Medium | **Resolved during review** | Testing documentation lagged behind the expanding integration suite (stale 148 → 157 counts and "no integration suite yet" wording). DocsDev refreshed all locations (last polish 10:51:57); README / ARCHITECTURE / CV now state **4 files / 177 tests / 29 integration tests** plus **Browser QA 170/170** and match the observed run. |
| D2 | Medium | **Resolved by addendum (10:49)** | QA assets were missing at the 10:05 snapshot. Landed 10:44–10:49: `docs/QA.md` (170/170 checks green: flows 109, a11y 22, viewports 37, shots 2), 5 PNGs in `docs/screenshots/` (`desktop`, `review`, `entries`, `report-card`, `mobile`), README updated (`README.md:13,43,169-175`); all links/embeds resolve. Three defects QA found (phone Today overflow, 17px phone heatmap cells, two 2.39:1 labels) were fixed in source and re-verified by QA; reviewer re-ran typecheck/tests/build at 10:48–10:49 (all green, 177/177). |
| D3 | Low | Open — optional | Residual full-app integration coverage gaps: write-time save-failure notice, legacy backup formats imported through the UI, toast auto-dismiss timing, and visibility/focus refresh (only the 30 s date ticker is driven through the UI). Underlying helpers are unit-tested. |
| D4 | Low (nit) | Open — optional | Inert `eslint-disable-next-line react-hooks/exhaustive-deps` at `src/components/LogForm.tsx:115` (no ESLint configured); non-sequential section numbers in `src/test/app.test.tsx` comments. |
| D5 | Info | Accurate | Test-runtime wording now says "typically 10–35 s on this host and longer when the machine is loaded" (`README.md:188`, `docs/ARCHITECTURE.md:471`), which matches observed runs (13.55 s, 15.05 s, 22.39 s normal; 52.16 s under heavy load). |
| D6 | Info | Note | CI uses Node 22 while local verification uses Node 26.13; disclosed at `README.md:186`. `package.json` has no `engines` field, which is acceptable. |

## 1. Scope and method

Reviewed at snapshot **2026-12-26 10:05:56** (`HEAD 876f137`; uncommitted v2 changes: modified `.github/workflows/ci.yml`, `README.md`, `index.html`, `package-lock.json`, `package.json`, `src/App.tsx`, `src/lib/streak.ts`, `src/lib/streak.test.ts`, `src/main.tsx`, `src/styles.css`, `tailwind.config.js`, `tsconfig.json`, `vite.config.ts`; new `.github/workflows/deploy.yml`, `docs/`, `public/`, `src/components/`, `src/lib/{report,storage}*.ts`, `src/test/`, `src/vite-env.d.ts`).

- **Spec**: read `docs/V2-SPEC.md` in full and checked each functional, data, UI, accessibility, security and delivery requirement against the implementation.
- **Code**: read `src/App.tsx`, `src/main.tsx`, `src/styles.css`, every file in `src/components/`, `src/lib/streak.ts`, `src/lib/storage.ts`, `src/lib/report.ts`, `src/lib/report.test.ts`, `src/lib/storage.test.ts`, `src/lib/streak.test.ts`, `src/test/setup.ts`, `src/test/app.test.tsx`, `vite.config.ts`, `tsconfig.json`, `package.json`, `package-lock.json`, `index.html`, `tailwind.config.js`, both workflows, `README.md`, `docs/ARCHITECTURE.md`, `docs/CV.md`, `LICENSE`, and `public/*`.
- **Commands**: ran `npm run typecheck`, `npm test` and `npm run build` on the final tree (section 2), with per-file/test JSON and dot-reporter cross-checks.
- **Timing note**: other workers were editing during the review. `src/test/app.test.tsx` grew from 9 to 29 tests while this review was in progress, and `README.md` / `docs/ARCHITECTURE.md` / `docs/CV.md` were refreshed several times. Sections 2, 3 and 5 describe the 10:05 code snapshot plus the 10:48–10:49 release-state refresh; section 4 records the transient failures and the post-snapshot QA-driven fixes.
- **Release-state refresh (10:48–10:49)**: after QADev landed `docs/QA.md` / `docs/screenshots/*` and seven components received the QA-driven responsive/contrast class fixes, the reviewer re-ran typecheck, tests and build and re-verified every README/docs reference and link (section 2, "Release-state refresh").

## 2. Verification commands and observed results (final snapshot)

| Command | Result | Observed output |
| --- | --- | --- |
| `npm run typecheck` (`tsc -b`) | **PASS**, exit 0 | No diagnostics (10:05:33–10:05:40). |
| `npm test` (`vitest run`) | **PASS**, exit 0 | `Test Files  4 passed (4)` · `Tests  177 passed (177)` · `Duration  15.05s (tests 53%, environment 35%, setup 9%, import 2%)` (10:05:40–10:05:56). |
| `npm run build` (`tsc -b && vite build`) | **PASS**, exit 0 | Vite `v8.4.6`, `2257 modules transformed`, `built in 720ms`; `dist/index.html 2.77 kB │ gzip 0.78 kB`; `dist/assets/index-CLJ7i9xW.css 53.44 kB │ gzip 17.94 kB`; `dist/assets/index-nDJh9SVz.js 325.20 kB │ gzip 98.34 kB`; 13 bundled `woff2` font assets (Inter variable + Instrument Serif). |

Snapshot under test: `src/test/app.test.tsx` — 55,793 bytes, 1,505 lines, mtime 2026-12-26 10:00:18, SHA-256 `00C545D346A5CDBB80C27F0310DAFB288EFDADB91995DE13139811BC97649097`.

After DocsDev's final documentation refresh at 10:09:12 (README / ARCHITECTURE only; no code or test file changed — `app.test.tsx` mtime and hash unchanged), the suite was re-run at 10:09:14–10:10:16: `npx vitest run --reporter=json` exit 0, 4 files, **177/177 passed** (`report.test.ts` 13, `storage.test.ts` 50, `streak.test.ts` 85, `app.test.tsx` 29). Typecheck and build results are unchanged because only Markdown changed.

### Release-state refresh (2026-12-26 10:48:54–10:49:14 local)

After QADev landed `docs/QA.md` and `docs/screenshots/*`, and after the seven components changed for the QA-driven responsive/contrast fixes (section 4), the three commands were re-run on the release-state tree:

| Command | Result | Observed output |
| --- | --- | --- |
| `npm run typecheck` (`tsc -b`) | **PASS**, exit 0 | No diagnostics (10:48:54). |
| `npx vitest run` | **PASS**, exit 0 | `Test Files  4 passed (4)` · `Tests  177 passed (177)` · `Duration  13.55s (tests 60%, environment 31%, setup 7%, import 2%, transform 1%)` (10:48:54–10:49:14); only stderr line is the documented jsdom canvas warning. |
| `npm run build` (`tsc -b && vite build`) | **PASS**, exit 0 | Vite `v8.4.6`, `2257 modules transformed`, `built in 626ms`; `dist/index.html 2.77 kB │ gzip 0.78 kB`; `dist/assets/index-C5YHhZj9.css 53.39 kB │ gzip 17.94 kB`; `dist/assets/index-CI7yrELM.js 325.25 kB │ gzip 98.32 kB`. |

Test sources were untouched after 10:00:18 (`app.test.tsx` SHA-256 `00C545D3…` unchanged; unit test files mtime 08:54–09:00). Changed since 10:05: `Shell.tsx`, `ui.tsx` (10:27:51); `LogForm.tsx`, `EntriesView.tsx`, `ReviewView.tsx` (10:28:10); `Heatmap.tsx`, `TodayView.tsx` (10:36:42). The QA-fix markers the reviewer inspected are `min-w-0` on grid children/card/wrapper (`TodayView.tsx:297,353,389`; `Heatmap.tsx:196,199,216`), `min-w-[728px] sm:min-w-[540px]` on the heatmap grid (`Heatmap.tsx:220`) and `text-zinc-600` on the two muted labels (`Heatmap.tsx:200`, `LogForm.tsx:341`). No app logic, storage, report or test file changed.

Docs at the end of the refresh (10:51:44–10:52): `README.md` 20,658 B mtime 10:51:44 (SHA-256 `7F0270A4…`, 231 lines); `docs/ARCHITECTURE.md` 52,960 B mtime 10:51:44 (SHA-256 `E0BF586A…`); `docs/QA.md` 17,844 B mtime 10:49:15 (SHA-256 `0A0E3D17…`, 157 lines; it was still being finalised at 10:48–10:49, 17,602 → 17,849 → 17,844 B); `docs/CV.md` 10,329 B mtime 10:51:57 (SHA-256 `BAFC8EA0…`, 109 lines; Browser QA row at `:32`); `docs/V2-SPEC.md` 08:52:23. DocsDev polished README/ARCHITECTURE after 10:44 (10:50:25, 10:51:17, 10:51:44) while this refresh was being written; the reviewer re-checked the final line numbers and link/embed resolution at 10:51:50–10:52. All image links and relative Markdown links in README and `docs/*.md` resolve on disk.

`npm test` prints this line to stderr in jsdom:

```text
Not implemented: HTMLCanvasElement's getContext() method: without installing the @napi-rs/canvas npm package
```

That is the expected, already-documented jsdom canvas limitation (`README.md:188`, `docs/ARCHITECTURE.md:471`); it is harmless and no test fails. No `canvas` / `@napi-rs/canvas` package is in `package-lock.json`, by design.

### Test suite composition (observed)

| File | Tests | Focus |
| --- | --- | --- |
| `src/lib/streak.test.ts` | 85 | Dates, leap/DST-safe arithmetic, week/month helpers, current/longest streak, heatmap grid, week and month summaries, patterns, consistency, CV bullet, deterministic demo data |
| `src/lib/storage.test.ts` | 50 | Validation, load/save, legacy array and object forms, corruption, backup serialize/parse caps, view persistence |
| `src/lib/report.test.ts` | 13 | 1200×630 card, paint order, calendar, balanced save/restore, degenerate clamping, `renderReportPng` rejection in jsdom |
| `src/test/app.test.tsx` | 29 | Full-app React Testing Library integration through `<App />` (16 `describe` blocks; see below) |
| **Total** | **177** | `85 + 50 + 13 + 29 = 177`, all passing |

`src/test/app.test.tsx` describe blocks and test counts (line numbers as of the reviewed snapshot):

| `describe` (line) | Tests | Scenarios |
| --- | --- | --- |
| `first visit and demo data` (`:125`) | 1 | Demo banner, 30 demo entries, 15-day streak, heatmap, saved `{ demo: true, entries: 30 }` |
| `logging entries` (`:165`) | 3 | Replaces demo with one real entry; empty-title inline validation (`aria-invalid`, focus, nothing saved); back-dated yesterday DSA entry with pattern, non-DSA omits pattern |
| `review view` (`:285`) | 1 | `aria-current`, weekly headline, previous/next week navigation and label |
| `entries view` (`:343`) | 1 | 30 rows, category radiogroup filter, pattern select, combined empty state, clear filters |
| `storage resilience` (`:409`) | 2 | Corrupt stored JSON → dismissible notice + regenerated demo; `localStorage.getItem` throwing → storage-unavailable notice and app still renders |
| `view persistence` (`:464`) | 1 | `streakos:ui` written, restored on remount, invalid value falls back to Today |
| `report card download` (`:500`) | 2 | Friendly error toast when no 2D canvas context; PNG blob drawn, downloaded as `streakos-report-<YYYY-MM>.png` |
| `deleting entries and undo` (`:600`) | 2 | Demo entry delete + Undo restores at original position keeping demo state; real entry delete + Undo keeps saved log (`demo: false`) |
| `clearing demo data` (`:697`) | 1 | Clear demo → zero state, link back to Today |
| `reset all data confirmation dialog` (`:750`) | 2 | Focus trap between Cancel / Delete everything; Escape / Cancel abort; confirmed deletion shows empty log |
| `backup export` (`:862`) | 2 | v2 JSON envelope with timestamped filename; valid empty backup after clearing demo |
| `valid backup import` (`:950`) | 2 | Confirmation dialog → replace log and storage/UI on confirm; Cancel keeps log untouched |
| `invalid backup import` (`:1062`) | 2 | Malformed JSON, unsupported versions, bad entries rejected inline without touching log; future-dated entries rejected |
| `heatmap keyboard navigation and day selection` (`:1190`) | 2 | Roving tabindex, Arrow keys ±day/±week, Home, per-day accessible names; selected-day panel and "Log for this day" moves the form date |
| `CV bullet` (`:1323`) | 3 | Clipboard copy + toast; clipboard-unavailable fallback message; bullet refreshes after logging (replaces 15-day demo bullet with 1-day real one) |
| `midnight rollover` (`:1403`) | 2 | Date ticker rolls Today, form default day and heatmap over; deliberately chosen back-date is preserved when midnight passes |

## 3. Findings

### D1 — Stale testing documentation (Medium; resolved during review)

When `src/test/app.test.tsx` first landed with 9 tests, `README.md`, `docs/ARCHITECTURE.md` and `docs/CV.md` still described 3 files / 148 tests and "no integration suite yet". DocsDev updated them at 09:52, again at 10:04 when the suite expanded to 29 integration tests, again at 10:09 (README docs tree includes `REVIEW.md`), at 10:44 (browser-QA link at `:13`, QA sentence at `:43`, QA docs in the tree), and once more at 10:50–10:51:57 (README QA verification bullet at `:192`, docs tree at `:169-175`, ARCHITECTURE §9 QA notes at `:475-481`, CV Browser QA row at `:32`). Verified current lines (post-10:51) match the observed run:

| Location | Current claim | Matches snapshot |
| --- | --- | --- |
| `README.md:167` | `app.test.tsx` in the source tree | Yes |
| `README.md:188` | **4 test files, 177 tests passed** — 85 + 50 + 13 + 29; runtime typically 10–35 s, longer when loaded | Yes (177 passed; 13.55 s / 15.05 s / 22.39 s; 52.16 s on a loaded host) |
| `README.md:189` | Summary of integration coverage (download, delete/Undo, reset dialog, export/import, heatmap keyboard, CV bullet, midnight rollover) | Yes, consistent with the test titles in section 2 |
| `README.md:191` | Build ~325 kB JS / 98 kB gzip, ~53 kB CSS / 18 kB gzip, 2,257 modules | Yes (325.25 / 98.32; 53.39 / 17.94; release-state build) |
| `README.md:13,43,169-175,192` | Browser QA link, screenshot note ("All four screenshots above are captured from the running app; the same browser QA run also captured `docs/screenshots/entries.png`"), docs tree with `ARCHITECTURE.md`, `CV.md`, `V2-SPEC.md`, `REVIEW.md` (`:173`), `QA.md` (`:174`), `screenshots/` (`:175`), and QA bullet 170/170 | Yes (D2 resolved) |
| `docs/ARCHITECTURE.md:462` | RTL drives the full `App` in `src/test/app.test.tsx` | Yes |
| `docs/ARCHITECTURE.md:469` | 29 full-app integration tests, scenario list | Yes (29 tests; matches titles) |
| `docs/ARCHITECTURE.md:471` | 4 files / 177 tests — 85, 50, 13, 29; build sizes | Yes |
| `docs/ARCHITECTURE.md:475-481` | QA section: 170 checks, Chrome 159/CDP, 3 defects, stated limits | Yes (matches `docs/QA.md`) |
| `docs/CV.md:30,32` | 177 Vitest tests across four suites (85/50/13/29); Browser QA 170/170 checks (109 flows, 22 a11y, 37 viewports, 2 shots) | Yes (`docs/CV.md` updated 10:51:57) |
| `docs/CV.md:101-102` | 177 automated tests including 29 RTL integration tests | Yes |

No doc correction is outstanding on test counts. Any further test additions after 10:00:18 would of course need the same two-place refresh (README and ARCHITECTURE/CV); the release gate in section 7 covers that.

### D2 — Missing QA document and screenshot assets (Medium; **resolved by addendum**, 10:49)

At the 10:05 snapshot, `docs/` contained exactly `ARCHITECTURE.md`, `CV.md`, `REVIEW.md` (this file) and `V2-SPEC.md`. `docs/QA.md` did not exist and there was no `docs/screenshots/` directory (`Test-Path docs\QA.md` → `False`; `Test-Path docs\screenshots` → `False`). Yet the repository referenced them:

- `README.md:19` — `![...](docs/screenshots/desktop.png)`
- `README.md:39` — `docs/screenshots/review.png` and `docs/screenshots/mobile.png`
- `README.md:41` — `docs/screenshots/report-card.png`
- `README.md:175` — tree line `docs/screenshots/` (was `:171` before the 10:44 QA additions)
- `docs/V2-SPEC.md:213` — assigns `docs/QA.md` and `docs/screenshots/*` to QADev (task `4ac450d7`, still `in_progress` at snapshot)

At 10:09 the README documentation tree (`README.md:166-171` then) listed `ARCHITECTURE.md`, `CV.md`, `V2-SPEC.md`, `REVIEW.md` and `screenshots/`; `QA.md` followed at 10:44 (now `README.md:169-175`).

Impact at snapshot: on GitHub the README showed four broken images and a directory tree entry for a folder that did not exist; the spec's delivery checklist for Browser QA could not be ticked. Resolution was to land `docs/QA.md` and the PNGs under those exact filenames (QADev), **or** with lead sign-off remove the embeds and tree line and amend `V2-SPEC.md:213`. No application or test code change was implied.

**Addendum (2026-12-26 10:49) — resolved in full.** QADev landed the QA deliverables and the lead's release-state refresh confirms:

- **`docs/QA.md`** — present (157 lines; 17,844 B at 10:49:15; SHA-256 `0A0E3D17…`), verdict **PASS — 170/170 checks green on the final build**: functional flows 109/109, accessibility 22/22, viewports 37/37 (11 viewports × 3 views + 2 navigation + 2 GLOBAL), screenshots 2/2. It records three real defects found by browser QA and fixed during QA, each re-verified on a full re-run:
  - **BUG-1 (fixed):** phone Today view overflowed horizontally (layout viewport **598 px**). Fixed with `min-w-0` on the relevant grid children/card/wrapper (`TodayView.tsx:297,353,389`; `Heatmap.tsx:196,199,216`).
  - **BUG-2 (fixed):** heatmap cells were **17 px** on phones (below the touch-target criterion). Fixed to **24 px** on phones with `min-w-[728px] sm:min-w-[540px]` on the heatmap grid (`Heatmap.tsx:220`), giving the heatmap its own horizontal scroll on narrow screens.
  - **BUG-3 (fixed):** two 11 px `text-zinc-400` labels ("CONSISTENCY" eyebrow and the Log form date hint) measured **2.39:1** on paper `#f7f7f3` (below WCAG AA 4.5:1). Changed to `text-zinc-600` (`Heatmap.tsx:200`, `LogForm.tsx:341`); both now measure **7.2:1** and the read-rendered-colours check passes 22/22.
- **`docs/screenshots/`** — 5 PNGs captured 10:44 from the final build: `desktop.png` (1440×1000), `review.png` (1440×1000), `entries.png` (1440×1000, new), `report-card.png` (1200×630), `mobile.png` (390×844). README embeds four of them (`README.md:19,39,41`) and states "All four screenshots above are captured from the running app; the same browser QA run also captured `docs/screenshots/entries.png` (the Entries view)" (`README.md:43`); `entries.png` is catalogued in `docs/QA.md` and listed in the README tree (`README.md:175`). Every Markdown image/link reference across README and `docs/*.md` resolved when checked at 10:51.
- **`README.md`** (20,658 B, 10:51:44; SHA-256 `7F0270A4…`, 231 lines) — links `docs/QA.md` in the links bar (`:13`), within the Screenshots section (`:43`), in the Testing section (`:192`, **170/170 checks green**), and in the docs tree (`:169-175` lists `REVIEW.md` at `:173`, `QA.md` at `:174`, `screenshots/` at `:175`). `docs/ARCHITECTURE.md` was refreshed at the same minute (52,960 B, 10:51:44; SHA-256 `E0BF586A…`) with QA notes at `:475-481` and test counts at `:469-471`.
- **Source change scope** — only contrast/responsive class fixes in seven components (`Shell.tsx`, `ui.tsx`, `LogForm.tsx`, `EntriesView.tsx`, `ReviewView.tsx`, `Heatmap.tsx`, `TodayView.tsx`; mtimes 10:27–10:36). No app logic, storage, report, config, test or spec file changed; `src/test/app.test.tsx` hash unchanged (29 tests).
- **Reviewer re-check** — `npm run typecheck`, `npx vitest run` and `npm run build` re-run at 10:48:54–10:49:14: all exit 0, 177/177 tests in 13.55 s, build 2,257 modules (section 2, "Release-state refresh"). `docs/QA.md` was still being finalised while this addendum was written (17,602 → 17,849 → 17,844 B between 10:48:44 and 10:49:15); its substantive numbers did not change.

D2 is therefore **closed**. Optional follow-ups arising from QA's own observations (O1/O2) are listed in section 7.

### D3 — Residual integration coverage gaps (Low, non-blocking, informational)

The expanded suite closes nearly all flows that were previously uncovered (report-card download happy path, delete + Undo for demo and real entries, clear demo, reset-all dialog focus trap/abort/confirm, backup export incl. empty log, valid import confirm/cancel, invalid and future-dated import rejection, heatmap keyboard navigation and "Log for this day", CV bullet copy/fallback/refresh, midnight rollover incl. preserving a deliberate back-date). Remaining gaps, all of which have unit-level coverage or are cosmetic:

- **Write-time save failure notice** — `App.tsx:73-74` sets `saveFailed` when `saveState` returns `false` and `Notices.tsx:50-63` renders `"Storage is unavailable — changes stay in this tab only…"`. The integration suite exercises read-time storage failures (corrupt JSON, `getItem` throwing) but never stubs `localStorage.setItem`/`saveState` to fail on write. `saveState` failure itself is covered in `storage.test.ts`.
- **Legacy backup formats through the import UI** — raw legacy array and legacy object backups are accepted by `parseBackup` (covered in `storage.test.ts`), but only the v2 envelope is exercised through the file input in `app.test.tsx`.
- **Toast auto-dismiss timing** — the 4.5 s normal / 7 s Undo lifetimes are not driven with fake timers (the suite deliberately fakes only `Date`, `app.test.tsx:74-76`); the action-click dismissal is tested (`:633`).
- **Midnight ticker and focus refresh** — midnight rollover is driven by advancing the faked clock and firing visibility/focus events; only the timer path is covered. Visibility/focus refresh of `today` when the tab was hidden is not separately asserted.
- **Dialog backdrop click** — Escape and Cancel are tested for `ConfirmDialog`; clicking the backdrop is not.

Browser QA (`docs/QA.md`, flows B1–B4) additionally exercises write-time storage failure and legacy raw entry-array backups in a real browser; the jsdom integration suite itself still does not. These gaps are documented as coverage depth, not known bugs. No test in the suite is skipped, focused or pending (`Select-String '\.(skip|only|todo)\('` → none).

### D4 — Minor nits (Low)

- `src/components/LogForm.tsx:115` carries the repository's only `// eslint-disable-next-line react-hooks/exhaustive-deps`, but no ESLint dependency, config or script exists in `package.json` or the repo root, so the directive is inert. Keep it only if lint is planned; otherwise remove it.
- The section banner comments in `src/test/app.test.tsx` are numbered non-sequentially and out of order (`1, 2, 5, 7, 14, 15, 6, 8, 9, 10, 11, 12, 13, 16, 17, 18` at `:122, :162, :282, :340, :406, :461, :497, :597, :694, :747, :843, :941, :1059, :1161, :1320, :1400`). Purely cosmetic; renumber in one pass (`1`–`16`) the next time the file is touched.
- `void args;` at `src/test/app.test.tsx:543` is purposeful (satisfies `noUnusedParameters` for a recording variadic proxy stub) and not dead code.

Positive checks on hygiene: no `@ts-ignore`, `@ts-expect-error`, `: any`, or test `.skip`/`.only`/`.todo` in `src/`; `eslint-disable` appears only at `LogForm.tsx:115`. `ReviewView.tsx:521` caps displayed patterns at five (`summary.patterns.slice(0, 5)`), matching the spec.

### D5 — Test-duration wording (Info)

`README.md:188` says "Runtime is typically 10–35 s on this host and longer when the machine is loaded" and `docs/ARCHITECTURE.md:471` says "typically 10–35 s on this host, longer under heavy load". Observed on this host during the review: 13.55 s, 15.05 s and 22.39 s for the final 177-test suite, 52.16 s for the same suite at 09:58 while the host was heavily loaded, and 6.08–10.58 s for earlier 157/170-test versions. The current wording matches the observations and is accurate. Not a defect.

### D6 — CI vs local Node version (Info)

CI pins Node 22 (`ci.yml:11-16`, `deploy.yml:19-27`); local verification used Node 26.13 / npm 11.20, disclosed at `README.md:186`. No `engines` field in `package.json`; fine for this project. No remote GitHub Actions run was observed (see section 6).

## 4. Issues found during the review (all resolved before sign-off)

`src/test/app.test.tsx` landed and expanded from 9 to 29 tests while this review was running, and `README.md` / `ARCHITECTURE.md` / `CV.md` were updated twice. The intermediate states were reported to IntegrationDev and DocsDev by message and were fixed. Full timeline for transparency:

| Time | Tree state | Observed |
| --- | --- | --- |
| 09:43:42 | `app.test.tsx` 16,553 B, 9 tests | `npm test` exit 1: **5 of 9** new tests failing — (a) hard-coded `en-US` date strings failed on this `en-IN` host (`Intl` locale), (b) `findByRole("status")` matched both the toast and `LogForm`'s `<output>` (implicit status role), (c) two assertions expected the demo streak to persist after the first real log. Test-side issues; reported. |
| 09:46:38 | 17,315 B | Locale/role fixes applied; demo-streak expectations still wrong (155/157). `npm run typecheck` / `build` exit 2: `TS7006` at `app.test.tsx:115` (`args` implicit any) and `TS2454` at `:495` (`revokeObjectURL` used before assigned). Reported. |
| 09:49:17 | 17,584 B | Demo-streak expectations corrected to `V2-SPEC.md:167` ("use new streak after save"; demo replaced by the new entry → 1-day, then 2-day after back-dating yesterday); `args: unknown[]` and definite assignment applied. **Green**: typecheck 0, 157/157 tests, build 0. |
| 09:52:06 | docs refresh #1 | README / ARCHITECTURE / CV updated to 4 files / 157 tests (accurate at that moment). |
| 09:53:16 | `app.test.tsx` 41,471 B (22 tests) | typecheck 0, build 0, tests 169/170: 1 failure at `:894` asserting a demo entry dated `TODAY` exists in the exported backup. This was **test-side**: `demoEntries(today)` (`src/lib/streak.ts`) spans `back: 1..34` days, so demo data deliberately has no today entry (the first test itself asserts today's cell has no activity). Reported; fixed to `toBe(false)` at 09:54:54. Earlier in the same edit, `demo-0` `toMatchObject` needed the `"2026-11-22"` / `"Learning"` values, also test-side. |
| 09:56:03 | 55,659 B (29 tests) | 176/177 passing, 2 test-side issues reported: (1) midnight test expected the hero's `Best streak: 15 days · sample log below.` span, but `TodayView.tsx:206-212` also appends ` Day 1 starts with a single entry.` because after midnight streak is 0 and today is unlogged; (2) `TS6133` unused `user` variable. Also new tests initially looked for an `"Log an entry"` heading on Today (LogForm renders `"Log today"` when day is today) and expected the demo CV bullet after logging (it correctly refreshes to the 1-day real bullet). All test-side. |
| 09:57:33 | 55,567 B | 177/177 tests passing (`npx vitest run`, 52.16 s under load), `npm run typecheck` exit 2: `TS6133` at `:1472`. Reported. |
| 09:59:08–09:59:30 | 55,525–55,531 B | `user` removed, but the midnight test callback at `:1471` was still non-`async` while calling `await waitFor(...)` at `:1486` → `TS1308`. Reported. |
| 10:00:18 | **55,793 B, 1,505 lines, 29 tests** | Callback made `async`. typecheck 0; `npm test` 177/177 (22.39 s, exit 0); build 0. |
| 10:04:17–10:04:18 | docs refresh #2 | README / ARCHITECTURE / CV updated to 4 files / 177 tests / 29 integration tests and scenario lists; verified accurate in D1. |
| 10:05:33–10:05:56 | final verification | typecheck 0; `npm test` 177/177 in 15.05 s (exit 0); build 0 (2257 modules, 720 ms). Recorded in section 2. |
| 10:09:12 | docs refresh #3 | DocsDev added `REVIEW.md` to the README docs tree (`README.md:170`, shifting later README lines by one; screenshots tree line now `:171`) and refreshed the test-runtime wording. No code or test file changed. Citations in this review updated to the post-10:09 line numbers. |
| 10:09:14–10:10:16 | post-docs re-check | `npx vitest run --reporter=json` exit 0: 4 files, 177/177 passed (13 / 50 / 85 / 29); `app.test.tsx` hash unchanged (`00C545D3…`). |
| 10:27:51–10:36:42 | QA-driven source fixes | Browser QA found and QADev reported 3 real defects, fixed in seven components (class-only changes, no logic/test edits): **BUG-1** phone Today overflow (layout viewport 598 px) → `min-w-0` on grid children/card/wrapper (`TodayView.tsx:297,353,389`; `Heatmap.tsx:196,199,216`), mtime 10:27:51 (`Shell.tsx`, `ui.tsx`), 10:28:10 (`LogForm.tsx`, `EntriesView.tsx`, `ReviewView.tsx`); **BUG-2** 17 px phone heatmap cells → 24 px via `min-w-[728px] sm:min-w-[540px]` (`Heatmap.tsx:220`) and **BUG-3** two 11 px muted labels at 2.39:1 → `text-zinc-600` at 7.2:1 (`Heatmap.tsx:200`, `LogForm.tsx:341`), mtime 10:36:42 (`Heatmap.tsx`, `TodayView.tsx`). QA re-ran every affected suite on the fixed build. |
| 10:44:19–10:44:26 | QA assets landed | `docs/screenshots/{desktop,review,entries,report-card,mobile}.png` (1440×1000, 1440×1000, 1440×1000, 1200×630, 390×844), captured from the final build. |
| 10:44:36–10:49:15 | docs refresh #4 + QA report | `README.md` adds a `Browser QA: docs/QA.md` link (`:13`), a QA sentence (`:43`), and `QA.md`/`screenshots/` tree entries (now `:174-175`); `docs/QA.md` landed: 157 lines, **170/170 checks green** (flows 109, a11y 22, viewports 37, shots 2); final size 17,844 B at 10:49:15 (still settling 10:48–10:49). All README/docs links and image embeds resolve. **D2 resolved.** |
| 10:50:25–10:51:57 | docs polish #5 | DocsDev finalised README (20,658 B, 231 lines: screenshot note `:43` now says four embeds + `entries.png`; QA bullet `:192`), ARCHITECTURE (52,960 B: QA notes `:475-481`, counts `:469-471`) and CV (10,329 B, 109 lines: Browser QA row `:32`; counts `:30,102-103`). No code/test/QA-report change; citations in this review re-checked against the final line numbers at 10:51:50–10:52:45. |
| 10:48:54–10:49:14 | release-state verification | typecheck 0; `npx vitest run` 177/177 in 13.55 s (exit 0); build 0 (2257 modules, 626 ms, JS 325.25 kB / 98.32 gzip, CSS 53.39 kB / 17.94 gzip). Recorded in section 2. |

**Assessment of the demo-streak failures:** the application was right and the early tests were wrong. `docs/V2-SPEC.md:167` requires that when demo data is active, submitting replaces the demo entries with just the new entry and sets `demo: false`, and that the toast uses "the new streak after save". `src/App.tsx:114-126` implements exactly that (`nextEntries = demoWasActive ? [entry] : [entry, ...entries]`; streak computed from `nextEntries`), so the toast/hero correctly reports a 1-day streak after the first real log (2-day once yesterday is back-filled). No application code was changed to satisfy any test; only test expectations/annotations and docs were corrected.

**Lesson for the release**: run `npm run typecheck && npm test && npm run build` before handing in (the spec requires all three); `tsc -b` type-checks test files too. Avoid hard-coded English date strings in tests on non-US hosts — `prettyDate` / `prettyDateLong` from `src/lib/streak.ts` are the locale-safe source of truth (the current suite now derives its expected strings that way).

## 5. Specification conformance — verified sound

| Area | Verification |
| --- | --- |
| Date & streak logic (`src/lib/streak.ts`) | Local calendar keys `YYYY-MM-DD`; date parts used for arithmetic (no UTC day shift via `toISOString()` for day math); current streak keeps the "alive until midnight" rule; best streak, Monday-first 26-week heatmap grid, week and month summaries, pattern counts, consistency, CV bullet, and deterministic demo entries generated from `today` (30 entries, none on today). 85 unit tests. |
| Persistence & validation (`src/lib/storage.ts`) | `streakos:v1` for data, `streakos:ui` for active view; versioned envelope; legacy array and legacy object load; malformed data reported rather than silently dropped; storage-unavailable handling; backups serialized/parsed with validation, duplicate-ID/future-date rejection, entry-size caps; no direct `localStorage` access in components or `App.tsx` (only `src/test/*` and `storage.ts`). 50 unit tests. |
| Report card (`src/lib/report.ts`) | 1200×630 layout, paper background, brand/month/stats/highlights/mini calendar, balanced `save`/`restore`, clamping of degenerate numeric input, label shrinking/ellipsis, clean rejection when canvas encoding is unavailable, PNG download through `renderReportPng`. Unit tests with a recording 2D context plus two integration tests (`app.test.tsx:500-595`). |
| App state & logging (`src/App.tsx`) | Single state owner with save effect, derived `today` refreshed by 30 s timer/focus/visibility, demo replacement on first real log (`:114-126`), toasts with replace/reset behaviour, backups/import, delete + Undo, reset-all behind confirmation, corrupt-store and storage-error recovery. |
| Components (`src/components/*`) | `Shell` (skip link `#main`, landmarks, footer link `rel="noreferrer noopener"` at `:121-124`); `Notices` (demo banner, storage issue, save-failure, dismiss, toasts); `TodayView` (hero, stat cards, heatmap, CV bullet, 7-day strip); `Heatmap` (grid, roving tabindex, arrow/Home navigation, per-day labels, selected-day panel); `LogForm` (inline errors, `aria-invalid`, focus restore, live `<output>`); `ReviewView` (week nav, stats, patterns capped at five, month picker up to current month, report download); `EntriesView` (category radiogroup, pattern select, empty states, delete/Undo, import accept `.json,application/json`, export); `ui` (focus-trapped dialog with Escape/backdrop/Cancel and focus restore, toast viewport). One integration `describe` per flow (section 2). |
| Styling & accessibility (`src/styles.css`, Tailwind tokens) | Project tokens (`paper`, `ink`, `lime`, `moss`, soft/lift shadows), visible focus rings, reduced-motion handling, 44 px icon targets, range-input styling. Keyboard flows exercised in the integration suite for the heatmap, confirm dialog and form validation focus. Post-snapshot QA-driven class fixes: `min-w-0` responsive containment (`TodayView.tsx:297,353,389`; `Heatmap.tsx:196,199,216`), minimum heatmap cell size `min-w-[728px] sm:min-w-[540px]` (`Heatmap.tsx:220`) and `text-zinc-600` on the two muted 11 px labels (`Heatmap.tsx:200`, `LogForm.tsx:341`); QA re-measured 7.2:1 and 24 px phone cells, 22/22 a11y and 37/37 viewports (`docs/QA.md`). |
| Security & privacy | Grep across `src` found no `dangerouslySetInnerHTML`, `eval`, `new Function`, `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `console.log` or `debugger`; no `window.confirm`/`alert`/`prompt` in app code (tests guard `console.error`). Only outbound link is a normal anchor with `rel="noreferrer noopener"` (`Shell.tsx:121-124`); no runtime network or analytics. Import validates and never executes or injects backup content. |
| Build & deploy config | `base: "./"` for GitHub Pages project path; strict TypeScript project build (`tsc -b`, `noUnusedLocals`, `noUnusedParameters`); Vitest + jsdom with `css: false` and `src/test/setup.ts` (jest-dom, cleanup, `localStorage.clear()`, hash reset); CI `npm ci` → typecheck → test → build on push/PR to `main`; deploy workflow publishes `dist/` with Pages permissions and concurrency. |
| Metadata & assets | `index.html` title/description/theme/OG/Twitter tags and favicon; `public/favicon.svg`, `public/og-card.png` (1200×630), `public/og-card.svg`; bundled Inter variable and Instrument Serif via `@fontsource`; `LICENSE` present (MIT). |

### Spec delivery checklist (`docs/V2-SPEC.md:207-215`) status at snapshot

| Deliverable | Status |
| --- | --- |
| `src/lib/streak.ts`, `streak.test.ts` | Present, 85 tests pass |
| `src/lib/storage.ts`, `storage.test.ts` | Present, 50 tests pass |
| `src/lib/report.ts`, `report.test.ts` | Present, 13 tests pass |
| `index.html`, `src/main.tsx`, `tailwind.config.js`, `public/*` | Present |
| `src/App.tsx`, `src/components/*`, `src/styles.css` | Present |
| `README.md`, `docs/ARCHITECTURE.md`, `docs/CV.md` | Present; counts refreshed to 4 files / 177 tests / 29 integration tests (D1 resolved); README links `QA.md` and embeds the screenshots (D2 resolved) |
| `src/test/app.test.tsx`, `src/test/setup.ts` | Present, 29 integration tests pass (residual gaps D3, nits D4) |
| `docs/QA.md`, `docs/screenshots/*` | **Present (D2 resolved)** — `docs/QA.md` 170/170 checks green (157 lines, 17,844 B at 10:49:15); 5 PNGs in `docs/screenshots/` (`desktop`, `review`, `entries`, `report-card`, `mobile`) |
| `docs/REVIEW.md` | This file; linked from `README.md:13` and listed in the README docs tree (`README.md:173`) |

## 6. Limitations of this review

- Snapshot-based review of an uncommitted working tree while owners were still active (`app.test.tsx` grew 9 → 29 tests during review). The 10:05 code snapshot was read in full; the post-10:05 changes were class-only responsive/contrast fixes in seven components (mtimes 10:27–10:36). For those, the reviewer spot-checked the fix markers (`min-w-0`, `min-w-[728px]`, `text-zinc-600`), re-ran the full typecheck/test/build triple (green) and relied on QADev's re-run browser suites (`docs/QA.md`, 170/170) rather than re-reading all seven files line by line. Re-run the three commands after any further change.
- No remote GitHub Actions run was observed; workflow YAML was reviewed statically. `npm ci` was not re-run on this host to avoid mutating the shared `node_modules` during parallel work; `package-lock.json` was inspected and the installed toolchain was used.
- No browser/visual E2E, cross-browser, viewport or screen-reader testing was performed by the reviewer; that is QADev's lane, now reported in `docs/QA.md` (headless Chrome on one OS; no real devices or screen reader — see its Limitations). The reviewer confirms the QA assets exist, are linked and embed correctly, and that the numbers cited here match `docs/QA.md`; the reviewer did not re-execute QA's Chrome suites. Accessibility by the reviewer was assessed by code inspection plus the jsdom keyboard/focus assertions in `app.test.tsx`.
- No ESLint run exists to run (D4).
- Counts and line numbers refer to the release-state tree at 10:49–10:52 local; README/ARCHITECTURE/CV were still being polished during 10:50–10:51:57 (line numbers were re-verified after the final save; later edits shift them again). `docs/QA.md` was still being finalised between 10:48 and 10:49 (17,602 → 17,849 → 17,844 B); the reviewer verified its verdict, check counts and defect descriptions against the release-state file.

## 7. Recommended follow-ups before release

1. **QADev — D2 done (resolved 10:49).** `docs/QA.md` (170/170 checks green) and five PNGs landed 10:44; three defects found by QA were fixed and re-verified (BUG-1 phone Today overflow 598 px → viewport width; BUG-2 phone heatmap cells 17 px → 24 px; BUG-3 two labels 2.39:1 → 7.2:1). Optional, non-blocking follow-ups from QA's own observations: **O1** add a scroll affordance for the horizontally scrollable heatmap on phones/tablets (auto-scroll to the latest week or an edge fade); **O2** extend the 24 px minimum cell rule beyond ≤639 px — QA measured 16.8–23.8 px cells at tablet widths (600–820 px), and its 24 px assertion is scoped to ≤480 px.
2. **DocsDev — D2 docs done.** README links `QA.md` (`:13`), carries the QA sentence (`:43`) and QA verification bullet (`:192`), and the docs tree (`:169-175`) lists `ARCHITECTURE.md`, `CV.md`, `V2-SPEC.md`, `REVIEW.md` (`:173`), `QA.md` (`:174`), `screenshots/` (`:175`); all Markdown links/embeds resolve. If any test count changes again, refresh `README.md:188-192`, `docs/ARCHITECTURE.md:469-471`, `docs/CV.md:30,32,102-103`.
3. **IntegrationDev (D3/D4, optional, low)** — remove or act on the inert `eslint-disable` at `LogForm.tsx:115`; if time allows, add jsdom integration tests for write-time save failure, a legacy-format backup import, toast auto-dismiss, and visibility/focus date refresh (QA's browser flows B1–B4 already cover the first two at browser level); renumber the section banner comments.
4. **Release gate** — on the final tree run `npm run typecheck && npm test && npm run build`. Observed green on the release-state tree at 10:48:54–10:49:14: exit 0, 4 files / 177 tests passing in 13.55 s, build 2,257 modules in 626 ms (JS 325.25 kB / 98.32 kB gzip, CSS 53.39 kB / 17.94 kB gzip), with the documented jsdom canvas warning as the only stderr noise. Then commit and let CI/deploy (`ci.yml`, `deploy.yml`) publish. Optional post-release polish: D3/D4, O1/O2.
