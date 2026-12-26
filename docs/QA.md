# StreakOS v2 — Browser QA Report

**Run date:** Saturday, 26 December 2026
**Target:** `http://localhost:5199/` (Vite dev server, StreakOS `2.0.0`)
**Verdict:** **PASS — 170 / 170 checks green on the final build.** Three defects were found while QA ran (a responsive overflow, an undersized touch-target problem and a contrast failure); the Lead fixed all three in source during the run, and every affected suite was re-run afterwards. No browser-QA blocking bugs remain. Non-blocking observations are listed at the end of the defect section.

| Suite | Checks | Passed | Failed |
| --- | ---: | ---: | ---: |
| Functional flows (`flows`) | 109 | 109 | 0 |
| Accessibility (`a11y`) | 22 | 22 | 0 |
| Viewport matrix (`viewports`) | 37 | 37 | 0 |
| Screenshot capture (`shots`) | 2 | 2 | 0 |
| **Total** | **170** | **170** | **0** |

`GLOBAL` no-console-error, no-uncaught-error and no-external-request guards run in each suite and are included in the counts above. Final logs: `flow3.log`, `a11y3.log`, `vp3.log`, `shots4.log` (under `C:\Users\REVANT\AppData\Local\Temp\opencode\qa-streakos\`); console errors and page errors were `[]` in every final run. The final build has source timestamps `TodayView.tsx` / `Heatmap.tsx` 10:36:42 and `ReviewView.tsx` 10:28:10; the screenshots were re-captured from it at 10:44.

## Environment and method

- **Browser:** Google Chrome `159.0.8154.113`, headless, driven over Chrome DevTools Protocol on a dedicated port (`9341`) with an isolated temporary profile.
- **Runtime:** Node `v26.13.0`; no test framework or extra dependency.
- **Device emulation:** CDP `Emulation.setDeviceMetricsOverride` at 11 viewports from 1920 to 320 CSS px, with phone-style mobile emulation below 600px.
- **Test data:** Fresh boot shows the shipped 30-entry demo log (`demo-0`…`demo-29`, `demo: true`) on a 15-day streak. Each suite starts from clean `localStorage`; deterministic fixtures were written as `streakos:v1` / `streakos:ui` for import, recovery, storage-failure and legacy-data cases. Today is the system date, `2026-12-26`.
- **Input:** Real CDP mouse clicks, key events and text insertion for dialogs, keyboard navigation, clipboard and download flows. Clipboard used `Browser.grantPermissions`; downloads used `Browser.setDownloadBehavior`.
- **Scope:** Only `docs/QA.md` and `docs/screenshots/*` were written inside the repository. No app source, tests, config or other docs were edited. The QA harness, raw logs, downloaded backup/report files and full-page evidence live outside the repo in `C:\Users\REVANT\AppData\Local\Temp\opencode\qa-streakos\`.

## Functional flows — 109 / 109 passed (`flow3.log`)

| Area | What was exercised |
| --- | --- |
| **T1–T7 Today** | Fresh demo boot (30 entries, 15-day streak, persisted envelope, demo banner); 181-cell heatmap, today ring, roving tabindex, Monday-first columns; validation errors (empty title inline `role="alert"` + `aria-invalid` + focus; future date rejected); logging the first real entry replaces demo data and reports "Demo data cleared."; category/pattern visibility rules; 1-day and multi-day streak hero; selecting yesterday in the heatmap → selected-day detail → "Log for this day" prefill and focus; last-7-days strip; CV bullet matches `cvBullet()`; Copy bullet writes to clipboard; reload persistence. |
| **R1–R5 Review** | Demo boot; weekly h1/sections, THIS WEEK badge, 4 stat tiles, 7 labelled day bars; Previous/Next week navigation and recalculation; report-month selector and summary; downloading the 1200×630 report card PNG with toast; takeaways list. |
| **E1–E5 Entries** | 30 entry cards with delete buttons; Category filter radiogroup and pattern select, combined filters, empty state, filter reset; immediate single delete with Undo (restores original position, demo flag untouched); backup export/import (valid v2 backup, invalid file error, focus-trapped confirmation dialog, validation/normalisation of imported ids); Reset all data dialog (copy, exact count, Tab trap, Escape cancels and restores focus, confirm clears data and shows empty state + "Go to Today"). |
| **B1–B4 Resilience** | Corrupt JSON → demo fallback + exact recovery notice + Dismiss; invalid stored view falls back to Today; unrecognised root, partially invalid entry array (valid kept, invalid skipped) and legacy raw entry array; active view persistence across reload; storage write failure shows the in-session warning while the app stays usable; "Clear demo & start Day 1" empties the log and shows the Entries empty state. |
| **Globals** | No console errors, no uncaught page errors, no external network requests (local-first). |

## Accessibility — 22 / 22 passed (`a11y3.log`)

Checks cover: skip link (first Tab reaches visible "Skip to content"), landmarks, one h1 per view, `aria-current="page"` on the active nav button, labelled radiogroups with roving tabindex and Arrow/End behaviour, accessible names on visible Entries buttons, reduced-motion neutralising animation and transition durations, toast as `role="status"` polite/atomic live region with ~4.5s auto-dismiss, and contrast computed from rendered colours.

**Contrast finding (BUG-3, fixed during QA):** the first a11y run passed 20/22. Two 11px `text-zinc-400` (`#a1a1aa`) labels failed WCAG AA: the heatmap eyebrow "CONSISTENCY" and the Log form date hint "No future dates — back-fill a missed day instead." Each measured **2.39:1** on paper `#f7f7f3` (well below 4.5:1). The Lead updated these muted labels to `text-zinc-600` in source while QA was running (`LogForm.tsx` 10:28:10). After a full re-run both measure **7.2:1** and the suite passes 22/22. The check reads rendered colours, so a regression will be caught.

Measured contrast on the final run:

| Element | Ratio | Requirement |
| --- | ---: | ---: |
| Hero sub-copy (zinc-400 span on dark gradient hero, worst-case stop) | 6.45:1 | 4.5:1 |
| Stat labels (`dt`, "Active days") | 7.2:1 | 4.5:1 |
| Log form label ("What did you do?") | 7.2:1 | 4.5:1 |
| Heatmap eyebrow "CONSISTENCY" | 7.2:1 | 4.5:1 |
| Date-field hint "No future dates — back-fill a missed day instead." | 7.2:1 | 4.5:1 |

## Viewport matrix — 37 / 37 passed (`vp3.log`)

Each viewport was checked on Today, Review and Entries (11 viewports × 3 views = 33 `V1` rows) for: no horizontal overflow (layout viewport stays at the requested width), no visible non-decorative element outside viewport bounds, and no interactive target under 24×24px at phone widths (≤480px). When a `V1` row fails, the runner emits additional `V1b` (out-of-bounds elements) and `V2` (undersized targets) failure rows; the earlier failing run therefore totalled 45 (33 `V1` + 4 `V1b` + 4 `V2` + 2 `V3` + 2 `GLOBAL`). The final passing run totals 37 = 33 `V1` + 2 `V3` (phone header nav shows all three views on one row at 390 and 320) + 2 `GLOBAL`. A geometry probe confirmed zero overflow, zero out-of-bounds elements and zero targets under 24px at every phone viewport.

| Viewport | Today | Review | Entries |
| --- | --- | --- | --- |
| 1920×1080 desktop-xl | PASS | PASS | PASS |
| 1440×1000 desktop | PASS | PASS | PASS |
| 1280×800 laptop | PASS | PASS | PASS |
| 1024×768 tablet-landscape | PASS* | PASS | PASS |
| 820×1180 tablet | PASS | PASS | PASS |
| 768×1024 tablet-portrait | PASS | PASS | PASS |
| 600×900 phablet | PASS | PASS | PASS |
| 480×860 phone-landscape | PASS (was FAIL before fix) | PASS | PASS |
| 390×844 phone | PASS (was FAIL before fix) | PASS | PASS |
| 360×780 phone-android | PASS (was FAIL before fix) | PASS | PASS |
| 320×640 phone-small | PASS (was FAIL before fix) | PASS | PASS |

\* Page-level overflow is zero; the heatmap scrolls inside its own wrapper at 1024px (and below 640px) — see observation O1. It fits at 1100px and across the 640–1023px single-column band.

Final phone metrics (from `evidence/viewport-matrix.json` and a follow-up geometry probe):

| Viewport | `innerWidth` | `doc.scrollWidth` | Elements outside viewport | Targets < 24px | Today cell size | Heatmap wrapper scroll / client |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 480×860 | 480 | 480 | 0 | 0 | 24px | 736 / 414 |
| 390×844 | 390 | 390 | 0 | 0 | 24px | 736 / 324 |
| 360×780 | 360 | 360 | 0 | 0 | 24px | 736 / 294 |
| 320×640 | 320 | 320 | 0 | 0 | 24px | 736 / 254 |

Header nav one-row check passed at both 390×844 and 320×640.

## Defects found, fixed during QA and re-verified

All three were reproducible in the first QA runs and are green on the final build. The fixes were made by the Lead directly in app source during the run (not by QA): `LogForm.tsx` 10:28:10 (muted-label colour classes) and `TodayView.tsx` + `Heatmap.tsx` 10:36:42 (layout classes); the affected suites were re-run from scratch afterwards (`flow3`, `a11y3`, `vp3`, `shots4`).

### BUG-1 (High, fixed) — Today view overflowed horizontally on phones; layout viewport expanded to 598px

- **Where:** Today view at any width below 600px (measured at 480, 390, 360 and 320; also present at 599).
- **Original repro:** Open `http://localhost:5199/` in a 390×844 mobile viewport on a fresh profile and read `window.innerWidth`, `document.documentElement.scrollWidth` and `document.body.scrollWidth`.
- **Original result:** at requested width 390 all three read **598**. The heatmap card spanned x = 16…598 (582px wide) in a 358px content column; eight elements crossed the 390px edge. Full-page captures were 598px wide (`m390-today-full.png` was 598×3538; `m320-today-full.png` 598×3625).
- **Root cause (confirmed by DOM geometry before the fix):**
  - `src/components/TodayView.tsx` — `<div className="grid items-start gap-6 lg:grid-cols-12">` with child `<div className="space-y-6 lg:col-span-7">`. Below `lg` there is one implicit `auto`-sized grid track and the child had default `min-width: auto`, so its min-content contribution came from the heatmap's minimum width (at 390 the grid container stayed 358px wide but `grid-template-columns` computed to `582px`).
  - `src/components/Heatmap.tsx` — the `overflow-x-auto` wrapper could therefore never scroll; the card's min-content width (582px = `min-w-[540px]` group + card padding) expanded the track.
- **Fix landed:** `min-w-0` on the grid children (`TodayView.tsx:297`, `TodayView.tsx:353`) and on the heatmap card/inner wrapper (`Heatmap.tsx:196`, `Heatmap.tsx:199`, `Heatmap.tsx:216`).
- **Re-verified:** at 480/390/360/320, `innerWidth = doc.scrollWidth = body.scrollWidth = 480 / 390 / 360 / 320`, zero out-of-bounds elements, card width equals the column width (e.g. 358px at 390). Full-page evidence is now 390×3868 (`m390-today-full.png`) and 320×4281 (`m320-today-full.png`). Viewport suite: 37/37.

### BUG-2 (Medium, fixed) — Heatmap day cells were 17×17px touch targets on phones

- **Where:** Today view heatmap (`button.heat-cell` inside `[role="group"][aria-label="Daily activity heatmap"]`) at phone widths.
- **Original repro:** At 390×844 read `document.querySelector('[role="group"][aria-label="Daily activity heatmap"] button[data-date]').getBoundingClientRect()` → **16.8×16.8** CSS px (17×17 rounded). Cells measured 16.8px at 320–640, 21.8px at 768 and 23.8px at 820.
- **Why it matters:** WCAG 2.2 AA Target Size (Minimum) 2.5.8 asks for 24×24px or adequate spacing; a 17px cell with a 3px gap totals 20px, so the spacing exception does not apply. The 26-week strip at 27px pitch needs ≈702px, which cannot fit a 390px phone, so scrolling is needed either way.
- **Fix landed:** the heatmap group now uses `min-w-[728px] sm:min-w-[540px]` (`Heatmap.tsx:220`) inside the now-scrollable wrapper: at <640px each cell is **24×24px** and the wrapper scrolls internally; from `sm` up it returns to the compact 540px minimum.
- **Re-verified:** geometry probe: cell size 24px at 600, 480, 390, 360 and 320; zero interactive targets under 24px at all phone viewports; `V2` passes at 480/390/360/320 (the matrix's 24px assertion is scoped to ≤480px).

### BUG-3 (Medium, fixed) — Two 11px muted labels measured 2.39:1 contrast

- **Where:** the heatmap eyebrow "CONSISTENCY" (`Heatmap.tsx`) and the Log form date hint "No future dates — back-fill a missed day instead." (`LogForm.tsx`), both `text-zinc-400` (`#a1a1aa`) at 11px on paper `#f7f7f3`.
- **Original result:** first a11y run passed 20/22; both checks measured **2.39:1** (2.56:1 on white, 2.54:1 on the 85% white card over paper), well below 4.5:1 for small text.
- **Fix landed:** both changed to `text-zinc-600` (`#52525b`) during the run; other dark-hero `zinc-400` uses remain on the dark gradient where they measure 6.45:1.
- **Re-verified:** both labels now measure **7.2:1** on paper; a11y suite 22/22.

## Observations (non-blocking, not counted as failures)

- **O1 — The heatmap is an internal horizontal scroll strip at 1024px and below 640px.** With the fix, Today never overflows the page; instead the heatmap wrapper (`overflow-x-auto`) scrolls by itself. At 1024×768 the wrapper has `clientWidth` 508 vs `scrollWidth` 548 (40px hidden; today cell extends 36px past the wrapper's right edge until scrolled). It fits at 1100px (552 / 552, cell 16.9px) and across the 640–1023px single-column band (e.g. 900px: 810 / 810, cell 26.8px). On phones the strip is 736px of scroll content in a 414–254px wrapper (scroll range 202–482px starting at June 2026); the December "today" cell starts at x=741 and is reached by scrolling the strip horizontally. This is the intended `overflow-x-auto` behaviour and shows no page-level overflow, but there is no visible scroll affordance or auto-scroll-to-latest; an edge fade or "scroll for latest" hint would help discoverability.
- **O2 — 24px heatmap cells apply at ≤639px only.** At 640px (`sm`) the compact `min-w-[540px]` returns and cells are 16.8px; 21.8px at 768 and 23.8px at 820. In the two-column desktop layout (≥1024px) cells are 16.8–18.1px; in the 768–1023px single-column band they range 21.8–26.8px (21.8 at 768, 23.8 at 820, 26.8 at 900). The matrix's 24px target-size assertion is scoped to phone viewports (≤480px), matching the check design; tablets at 600–820px are also touch devices, so the same larger-cell treatment (or a 640px breakpoint shift) would be a sensible follow-up if touch use on tablets matters.
- **O3 — Report-card truncation is intentional.** `report-card.png` shows the Top Patterns value ellipsised ("Dynamic Programming · 3, Grap…"). This is `fitText()` in `src/lib/report.ts`, which shrinks and then ellipsises to fit the fixed 1200×630 card.
- **O4 — Month labels:** no overlap was found in the final screenshots at 1440 or 1024; labels (JUN, JUL, AUG, SEP, OCT, NOV, DEC) are legible.

## Screenshots

Captured on the final build with fresh demo data on 2026-12-26 (report-card toast waited to auto-dismiss before the mobile capture so it does not overlay the image). Files are in `docs/screenshots/`:

| File | Size | State |
| --- | --- | --- |
| `desktop.png` | 1440×1000 | Today view at 1440×1000, top of page (demo banner, streak hero, stat cards, heatmap and log form top). |
| `review.png` | 1440×1000 | Review view at 1440×1000, current week, top of page. |
| `entries.png` | 1440×1000 | Entries view at 1440×1000, demo list with filter bar. |
| `report-card.png` | 1200×630 | Monthly report card PNG downloaded through the Review view's "Download report card" action for December 2026 (demo data). |
| `mobile.png` | 390×844 | Today view top at 390×844 phone emulation. No horizontal overflow on the final build. |

Additional full-page captures and the raw viewport matrix are in the temp evidence folder (`today-full.png` 1440×2160, `review-full.png` 1440×1946, `entries-full.png` 1440×5321, `m390-*-full.png` 390 wide, `m320-*-full.png` 320 wide, `bug-heatmap-1440.png`, `bug-heatmap-1024.png`, `viewport-matrix.json`).

## Limitations

- One browser engine (Chrome 159), one OS (Windows), CDP emulation rather than real devices; no Safari/iOS/Firefox testing.
- No screen-reader session (VoiceOver/NVDA/TalkBack) and no automated axe-core scan. Keyboard, roles/names and sampled computed contrast were verified programmatically; contrast was sampled on key labels and a worst-case gradient stop, not every text node.
- Midnight rollover while the tab stays open was not simulated by advancing the system clock; reload/persistence and date rules for 2026-12-26 were covered.
- Clipboard and download checks ran headlessly with granted permissions; native file pickers were not automated (imports used validated localStorage/File fixtures through the app's UI controls).
- The viewport suite's 24px touch-target assertion applies only at phone widths (≤480px); cell sizes at other widths are reported separately in O2.
- Chrome mobile emulation below 600px widens `window.innerWidth` to fit overflowing content, so the pre-fix overflow was detected via `innerWidth > viewport + 1` as well as `scrollWidth`.

## Re-running the checks

The QA harness is in `C:\Users\REVANT\AppData\Local\Temp\opencode\qa-streakos\` (not part of the repository; the reference script was adapted, not modified):

```powershell
# Requires the dev server on http://localhost:5199 and Chrome at its default install path.
cd C:\Users\REVANT\AppData\Local\Temp\opencode\qa-streakos
node qa.mjs --only=flows
node qa.mjs --only=a11y
node qa.mjs --only=viewports
node qa.mjs --only=shots --shots-dir=C:\Users\REVANT\streak-os\docs\screenshots
```

`lib.mjs` launches headless Chrome on port `9341` with an isolated temporary profile and exits after each run. `evidence/viewport-matrix.json` and `evidence/results.json` are overwritten by each run. Logs quoted here: `flow3.log`, `a11y3.log`, `vp3.log`, `shots4.log` (final); earlier diagnostic runs are kept alongside them in the temp folder only.

