# StreakOS

**Daily progress, made visible.**

A clean, fast daily-progress tracker for students: log one honest entry a day — DSA,
learning, project work, or reading — and watch a GitHub-style heatmap, streak, and weekly
chart build themselves. 20 seconds a day. Zero backend. Your data never leaves your browser.

![Stack](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tests](https://img.shields.io/badge/tests-Vitest-6E9F18?logo=vitest&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

## Why this project exists

Placement season rewards one thing above almost everything else: **proof of consistency**.
A todo-clone proves you can follow a tutorial. A 6-month streak heatmap proves you show up
every day — and it generates its own CV bullet from real tracked data.

## Features

- **Daily log in ~20 seconds** — category pills (DSA / Learning / Project / Reading),
  title, time slider, one-line takeaway, mood. Keyboard-friendly, works with Enter.
- **Streak that doesn't punish evenings** — today counts once logged; if you haven't
  logged yet, the streak counts back from yesterday instead of resetting to zero.
- **6-month heatmap** — GitHub-style cells bucketed by minutes (≤30 / ≤75 / ≤140 / >140),
  smooth hover lift, today ringed.
- **Weekly chart** — animated bars with per-day minutes.
- **Live stats** — active days, total focus hours, 30-day consistency %.
- **Auto CV bullet** — e.g. *"Maintained a 12-day daily learning streak (48 active days,
  36.5h logged); solved and logged 21 DSA problems with patterns and time tracking."*
  One click to copy.
- **Private by design** — localStorage only, no account, no tracking. Export JSON weekly
  as your backup / proof of work.
- **Smooth by default** — one easing curve (`cubic-bezier(0.22, 1, 0.36, 1)`), 150–250ms
  transitions, `prefers-reduced-motion` respected.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

The app ships with clearly-labelled **demo data** so you can see every view working.
Hit **"Clear demo, start Day 1"**, then log today. Your real streak begins there.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run typecheck` | Strict TypeScript, no emit |
| `npm test` | Vitest unit tests for streak logic |
| `npm run build` | Typecheck + production build |

## Project structure

```
src/
  App.tsx            UI: header, stats, heatmap, week chart, CV bullet, daily form
  styles.css         Tailwind + smooth-motion system
  main.tsx           Entry point
  lib/
    streak.ts        Pure logic: streak, heatmap, consistency, CV bullet, demo seed
    streak.test.ts   Unit tests (streak edge cases, heat buckets, clamping)
```

All interesting logic lives in `src/lib/streak.ts` as pure, tested functions — the UI is a
thin layer over it. That separation is the part worth talking about in interviews.

## The daily habit (how to actually get value from this)

1. **Same time daily.** After college, after dinner — pick one anchor, protect it.
2. **One entry per category max.** DSA problem *name + pattern*, not just "did DSA".
3. **Sunday, 5 minutes:** read the week's takeaways, export JSON, update your CV bullet.
4. **Never break twice.** Miss a day? Log the next day immediately. The heatmap forgives;
   back-to-back misses are the only real enemy.

## Roadmap

- [ ] Weekly review view (Sunday summary with takeaways recap)
- [ ] Per-category filters + pattern tags for DSA (sliding window, DP, BFS…)
- [ ] Monthly report image export (shareable heatmap card for LinkedIn)
- [ ] Optional GitHub-contribution sync (commit = square filled)

## License

MIT — see [LICENSE](LICENSE). Built by [Revant Dave](https://github.com/Revantdave21).
