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
}

export function toKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayKey(now = new Date()): string {
  return toKey(now);
}

export function addDays(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + delta);
  return toKey(date);
}

export function prettyDate(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** Minutes logged per calendar day. */
export function minutesByDay(entries: DayEntry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) map.set(e.date, (map.get(e.date) ?? 0) + e.minutes);
  return map;
}

/**
 * Current streak. Today counts if logged; if today is not logged yet the
 * streak is still alive and counts back from yesterday (no punishment for
 * logging in the evening).
 */
export function currentStreak(entries: DayEntry[], today = todayKey()): number {
  const days = minutesByDay(entries);
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function totalMinutes(entries: DayEntry[]): number {
  return entries.reduce((sum, e) => sum + e.minutes, 0);
}

export function activeDays(entries: DayEntry[]): number {
  return minutesByDay(entries).size;
}

/** Percentage (0–100) of the last `days` days with at least one entry. */
export function consistency(entries: DayEntry[], days = 30, today = todayKey()): number {
  const set = minutesByDay(entries);
  let hit = 0;
  for (let i = 0; i < days; i += 1) {
    if (set.has(addDays(today, -i))) hit += 1;
  }
  return Math.round((hit / days) * 100);
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export function heatLevel(minutes: number): HeatLevel {
  if (minutes <= 0) return 0;
  if (minutes <= 30) return 1;
  if (minutes <= 75) return 2;
  if (minutes <= 140) return 3;
  return 4;
}

export interface HeatCell {
  date: string;
  minutes: number;
  level: HeatLevel;
  isToday: boolean;
  /** Weekday 0=Sun … 6=Sat, used to place the cell in a CSS grid. */
  weekday: number;
}

/** Last `weeks * 7` days ending today, oldest first. */
export function heatmap(entries: DayEntry[], weeks = 26, today = todayKey()): HeatCell[] {
  const byDay = minutesByDay(entries);
  const total = weeks * 7;
  const cells: HeatCell[] = [];
  for (let i = total - 1; i >= 0; i -= 1) {
    const date = addDays(today, -i);
    const [y, m, d] = date.split("-").map(Number);
    const minutes = byDay.get(date) ?? 0;
    cells.push({
      date,
      minutes,
      level: heatLevel(minutes),
      isToday: date === today,
      weekday: new Date(y, m - 1, d).getDay(),
    });
  }
  return cells;
}

/** Minutes summed per weekday for the last 7 days, oldest first. */
export function lastNDays(entries: DayEntry[], n = 7, today = todayKey()): { date: string; minutes: number }[] {
  const byDay = minutesByDay(entries);
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, -(n - 1 - i));
    return { date, minutes: byDay.get(date) ?? 0 };
  });
}

export function formatHours(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = minutes / 60;
  return `${h >= 100 ? Math.round(h) : h.toFixed(1)}h`;
}

/** One CV-ready bullet generated from real tracked data. */
export function cvBullet(entries: DayEntry[], today = todayKey()): string {
  const streak = currentStreak(entries, today);
  const days = activeDays(entries);
  const hours = Math.round((totalMinutes(entries) / 60) * 10) / 10;
  const dsa = entries.filter((e) => e.category === "DSA").length;
  const parts = [
    `Maintained a ${streak}-day daily learning streak (${days} active days, ${hours}h logged)`,
  ];
  if (dsa > 0) parts.push(`solved and logged ${dsa} DSA problems with patterns and time tracking`);
  return parts.join("; ") + ".";
}

export function clampMinutes(value: number): number {
  if (!Number.isFinite(value)) return 25;
  return Math.min(600, Math.max(5, Math.round(value)));
}

/**
 * Deterministic demo week/month so the first open shows the design working.
 * Clearly labelled in the UI and removable with one click — real streaks
 * should be earned, not seeded.
 */
export function demoEntries(today = todayKey()): DayEntry[] {
  const plan: Array<{ back: number; category: Category; title: string; minutes: number }> = [
    { back: 34, category: "Learning", title: "React hooks — useEffect deep dive", minutes: 45 },
    { back: 33, category: "DSA", title: "Two Sum — hash map pattern", minutes: 30 },
    { back: 32, category: "Project", title: "StreakOS heatmap component", minutes: 90 },
    { back: 30, category: "DSA", title: "Valid Anagram — sorting vs map", minutes: 25 },
    { back: 29, category: "Reading", title: "System design basics, ch. 1", minutes: 40 },
    { back: 28, category: "Learning", title: "TypeScript discriminated unions", minutes: 60 },
    { back: 27, category: "DSA", title: "Binary Search — rotated array", minutes: 35 },
    { back: 26, category: "Project", title: "Wired localStorage persistence", minutes: 75 },
    { back: 24, category: "DSA", title: "LRU Cache — design + implement", minutes: 110 },
    { back: 23, category: "Learning", title: "Git rebase vs merge", minutes: 30 },
    { back: 22, category: "Project", title: "Polished empty states", minutes: 50 },
    { back: 21, category: "DSA", title: "Merge Intervals", minutes: 40 },
    { back: 20, category: "Reading", title: "How databases index queries", minutes: 35 },
    { back: 19, category: "DSA", title: "Number of Islands — BFS/DFS", minutes: 65 },
    { back: 18, category: "Learning", title: "SQL joins with examples", minutes: 45 },
    { back: 17, category: "Project", title: "Export progress as JSON", minutes: 55 },
    { back: 15, category: "DSA", title: "Course Schedule — topo sort", minutes: 70 },
    { back: 14, category: "DSA", title: "Daily warm-up: FizzBuzz variants", minutes: 20 },
    { back: 13, category: "Learning", title: "HTTP status codes, properly", minutes: 30 },
    { back: 12, category: "Project", title: "Mobile layout pass", minutes: 85 },
    { back: 11, category: "DSA", title: "Coin Change — DP table by hand", minutes: 95 },
    { back: 10, category: "Reading", title: "The Pragmatic Programmer, ch. 2", minutes: 40 },
    { back: 9, category: "DSA", title: "Product of Array Except Self", minutes: 45 },
    { back: 8, category: "Learning", title: "Big-O cheatsheet, annotated", minutes: 35 },
    { back: 7, category: "Project", title: "Keyboard shortcuts + focus states", minutes: 60 },
    { back: 6, category: "DSA", title: "House Robber — DP rolling array", minutes: 50 },
    { back: 5, category: "DSA", title: "Climbing Stairs + memoisation", minutes: 30 },
    { back: 4, category: "Learning", title: "CSS transitions that feel smooth", minutes: 45 },
    { back: 3, category: "Project", title: "README with screenshots + roadmap", minutes: 70 },
    { back: 2, category: "DSA", title: "Longest Substring — sliding window", minutes: 55 },
    { back: 1, category: "Learning", title: "Recursion → iteration drills", minutes: 40 },
  ];
  return plan.map((p, i) => ({
    id: `demo-${i}`,
    date: addDays(today, -p.back),
    category: p.category,
    title: p.title,
    minutes: p.minutes,
    notes: "Demo entry — delete these and start your real streak today.",
    mood: ((i % 5) + 1) as DayEntry["mood"],
  }));
}
