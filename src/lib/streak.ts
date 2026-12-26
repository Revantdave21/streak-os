export type Category = "DSA" | "Learning" | "Project" | "Reading";

export const CATEGORIES: Category[] = ["DSA", "Learning", "Project", "Reading"];

export const PATTERNS = [
  "Arrays & Hashing",
  "Two Pointers",
  "Sliding Window",
  "Stack",
  "Binary Search",
  "Linked List",
  "Trees",
  "Graphs / BFS-DFS",
  "Heap / Priority Queue",
  "Backtracking",
  "Dynamic Programming",
  "Greedy",
  "Intervals",
  "Bit Manipulation",
  "SQL",
  "Other",
] as const;

export type Pattern = (typeof PATTERNS)[number];

const PATTERN_INDEX: ReadonlyMap<string, number> = new Map(
  PATTERNS.map((pattern, index): [string, number] => [pattern, index]),
);
const CATEGORY_SET: ReadonlySet<string> = new Set(CATEGORIES);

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

/* -------------------------------------------------------------------------- */
/* Dates                                                                      */
/* -------------------------------------------------------------------------- */

export function toKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayKey(now = new Date()): string {
  return toKey(now);
}

function parseDateKey(key: string): [number, number, number] | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** True only for strings that are a real calendar day in `YYYY-MM-DD` form. */
export function isValidDateKey(key: unknown): key is string {
  if (typeof key !== "string") return false;
  const parts = parseDateKey(key);
  if (!parts) return false;
  const [year, month, day] = parts;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** Local-calendar arithmetic: adding calendar days never drifts across DST. */
export function addDays(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + delta);
  return toKey(date);
}

/** Whole calendar days from `from` to `to` (`to - from`), DST-safe via UTC. */
export function daysBetween(from: string, to: string): number {
  if (!isValidDateKey(from) || !isValidDateKey(to)) return Number.NaN;
  const [fy, fm, fd] = parseDateKey(from)!;
  const [ty, tm, td] = parseDateKey(to)!;
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86_400_000);
}

/** Monday of the week containing `key`. */
export function startOfWeek(key: string): string {
  const parts = parseDateKey(key);
  if (!parts) return key;
  const weekday = new Date(parts[0], parts[1] - 1, parts[2]).getDay(); // 0 = Sun
  const offset = (weekday + 6) % 7; // Mon = 0 ... Sun = 6
  return addDays(key, -offset);
}

/** The seven dates Monday → Sunday of the week containing `weekStart`. */
export function weekDates(weekStart: string): string[] {
  const start = startOfWeek(weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** `YYYY-MM` for a `YYYY-MM-DD` day key. */
export function monthKey(key: string): string {
  return key.slice(0, 7);
}

function parseMonthKey(month: string): { year: number; month: number } | null {
  if (typeof month !== "string") return null;
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (year < 100 || monthNumber < 1 || monthNumber > 12) return null;
  return { year, month: monthNumber };
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** `"2026-12"` → `"December 2026"`. Returns the input unchanged when invalid. */
export function monthLabel(month: string): string {
  const parsed = parseMonthKey(month);
  if (!parsed) return month;
  return `${MONTH_NAMES[parsed.month - 1]} ${month.slice(0, 4)}`;
}

/** Every calendar date of a `YYYY-MM` month, oldest first. Invalid → `[]`. */
export function monthDates(month: string): string[] {
  const parsed = parseMonthKey(month);
  if (!parsed) return [];
  const count = new Date(parsed.year, parsed.month, 0).getDate();
  const prefix = `${String(parsed.year).padStart(4, "0")}-${String(parsed.month).padStart(2, "0")}-`;
  return Array.from({ length: count }, (_, i) => `${prefix}${String(i + 1).padStart(2, "0")}`);
}

/** Move a `YYYY-MM` month by `delta` months (negative moves backwards). */
export function shiftMonth(month: string, delta: number): string {
  const parsed = parseMonthKey(month);
  if (!parsed) return month;
  const step = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  const total = parsed.year * 12 + (parsed.month - 1) + step;
  const year = Math.floor(total / 12);
  const monthNumber = total - year * 12 + 1;
  return `${String(year).padStart(4, "0")}-${String(monthNumber).padStart(2, "0")}`;
}

export function prettyDate(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** Long form for the selected-day panel, e.g. "Thursday, 24 December 2026". */
export function prettyDateLong(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/* -------------------------------------------------------------------------- */
/* Core helpers                                                               */
/* -------------------------------------------------------------------------- */

/** Valid entries dated on or before `today`; stats never see future dates. */
function upTo(entries: DayEntry[], today: string): DayEntry[] {
  return entries.filter((e) => isValidDateKey(e.date) && e.date <= today);
}

function weekdayOf(key: string): number {
  const parts = parseDateKey(key);
  if (!parts) return 0;
  return new Date(parts[0], parts[1] - 1, parts[2]).getDay();
}

function emptyCategoryMinutes(): Record<Category, number> {
  return { DSA: 0, Learning: 0, Project: 0, Reading: 0 };
}

function meanMood(entries: DayEntry[]): number | null {
  if (entries.length === 0) return null;
  const sum = entries.reduce((total, e) => total + e.mood, 0);
  return Math.round((sum / entries.length) * 10) / 10;
}

function topCategoryOf(totals: Record<Category, number>): Category | null {
  let best: Category | null = null;
  let bestMinutes = 0;
  for (const category of CATEGORIES) {
    if (totals[category] > bestMinutes) {
      best = category;
      bestMinutes = totals[category];
    }
  }
  return best;
}

function bestDayOf(entries: DayEntry[]): { date: string; minutes: number } | null {
  const byDay = minutesByDay(entries);
  let best: { date: string; minutes: number } | null = null;
  for (const date of [...byDay.keys()].sort()) {
    const minutes = byDay.get(date)!;
    // Strict `>` keeps the earliest date on ties (dates are walked oldest first).
    if (!best || minutes > best.minutes) best = { date, minutes };
  }
  return best;
}

/** Minutes logged per calendar day. */
export function minutesByDay(entries: DayEntry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) map.set(e.date, (map.get(e.date) ?? 0) + e.minutes);
  return map;
}

/* -------------------------------------------------------------------------- */
/* Streaks & stats                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Current streak. Today counts if logged; if today is not logged yet the
 * streak is still alive and counts back from yesterday (no punishment for
 * logging in the evening). Entries dated after `today` are ignored.
 */
export function currentStreak(entries: DayEntry[], today = todayKey()): number {
  const days = minutesByDay(upTo(entries, today));
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Longest run of consecutive active days up to `today`; 0 with no entries. */
export function longestStreak(entries: DayEntry[], today = todayKey()): number {
  const dates = [...new Set(upTo(entries, today).map((e) => e.date))].sort();
  let longest = 0;
  let run = 0;
  let previous = "";
  for (const date of dates) {
    run = previous !== "" && daysBetween(previous, date) === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
    previous = date;
  }
  return longest;
}

export function totalMinutes(entries: DayEntry[], today = todayKey()): number {
  return upTo(entries, today).reduce((sum, e) => sum + e.minutes, 0);
}

export function activeDays(entries: DayEntry[], today = todayKey()): number {
  return new Set(upTo(entries, today).map((e) => e.date)).size;
}

/** Highest-day total up to `today`; ties go to the earliest date. */
export function bestDay(
  entries: DayEntry[],
  today = todayKey(),
): { date: string; minutes: number } | null {
  return bestDayOf(upTo(entries, today));
}

/** Percentage (0–100) of the last `days` days with at least one entry. */
export function consistency(entries: DayEntry[], days = 30, today = todayKey()): number {
  if (!Number.isFinite(days) || days <= 0) return 0;
  const set = minutesByDay(upTo(entries, today));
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
  const byDay = minutesByDay(upTo(entries, today));
  const total = weeks * 7;
  const cells: HeatCell[] = [];
  for (let i = total - 1; i >= 0; i -= 1) {
    const date = addDays(today, -i);
    const minutes = byDay.get(date) ?? 0;
    cells.push({
      date,
      minutes,
      level: heatLevel(minutes),
      isToday: date === today,
      weekday: weekdayOf(date),
    });
  }
  return cells;
}

export interface HeatWeek {
  /** Monday of the week. */
  start: string;
  /** Exactly 7 slots Monday → Sunday; slots after `today` are `null`. */
  days: Array<HeatCell | null>;
}

/**
 * Monday-first heatmap columns. The final week contains `today` (its future
 * slots are `null`) and the first week starts `weeks - 1` weeks before the
 * current week's Monday.
 */
export function heatmapWeeks(entries: DayEntry[], weeks = 26, today = todayKey()): HeatWeek[] {
  if (!Number.isFinite(weeks) || weeks <= 0) return [];
  const count = Math.floor(weeks);
  if (count <= 0) return [];
  const byDay = minutesByDay(upTo(entries, today));
  const currentStart = startOfWeek(today);
  const result: HeatWeek[] = [];
  for (let w = count - 1; w >= 0; w -= 1) {
    const start = addDays(currentStart, -7 * w);
    const days: Array<HeatCell | null> = [];
    for (let i = 0; i < 7; i += 1) {
      const date = addDays(start, i);
      if (date > today) {
        days.push(null);
        continue;
      }
      const minutes = byDay.get(date) ?? 0;
      days.push({
        date,
        minutes,
        level: heatLevel(minutes),
        isToday: date === today,
        weekday: weekdayOf(date),
      });
    }
    result.push({ start, days });
  }
  return result;
}

/** Minutes summed per weekday for the last `n` days, oldest first. */
export function lastNDays(entries: DayEntry[], n = 7, today = todayKey()): { date: string; minutes: number }[] {
  if (!Number.isFinite(n) || n <= 0) return [];
  const byDay = minutesByDay(upTo(entries, today));
  return Array.from({ length: Math.floor(n) }, (_, i) => {
    const date = addDays(today, -(Math.floor(n) - 1 - i));
    return { date, minutes: byDay.get(date) ?? 0 };
  });
}

/**
 * DSA pattern counts up to `today` for entries carrying a valid pattern,
 * sorted by count descending then `PATTERNS` order. Non-DSA entries and
 * entries without a (valid) pattern are ignored.
 */
export function patternCounts(
  entries: DayEntry[],
  today = todayKey(),
): Array<{ pattern: Pattern; count: number }> {
  const counts = new Map<Pattern, number>();
  for (const e of upTo(entries, today)) {
    if (e.category !== "DSA" || !e.pattern) continue;
    if (!PATTERN_INDEX.has(e.pattern)) continue;
    counts.set(e.pattern, (counts.get(e.pattern) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([pattern, count]) => ({ pattern, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return PATTERN_INDEX.get(a.pattern)! - PATTERN_INDEX.get(b.pattern)!;
    });
}

/** Focus minutes per category up to `today`; all four categories are present. */
export function categoryMinutes(entries: DayEntry[], today = todayKey()): Record<Category, number> {
  const totals = emptyCategoryMinutes();
  for (const e of upTo(entries, today)) {
    if (CATEGORY_SET.has(e.category)) totals[e.category] += e.minutes;
  }
  return totals;
}

/* -------------------------------------------------------------------------- */
/* Formatting & CV bullet                                                     */
/* -------------------------------------------------------------------------- */

export function formatHours(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = minutes / 60;
  return `${h >= 100 ? Math.round(h) : h.toFixed(1)}h`;
}

/** Human duration: 75 → "1h 15m", 60 → "1h", 45 → "45m", 0 → "0m". */
export function formatMinutesLong(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0m";
  const total = Math.round(minutes);
  if (total <= 0) return "0m";
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** One CV-ready bullet generated from real tracked data. */
export function cvBullet(entries: DayEntry[], today = todayKey()): string {
  const eligible = upTo(entries, today);
  const days = new Set(eligible.map((e) => e.date)).size;
  if (days === 0) return "Log your first day and a CV-ready bullet will appear here.";

  const streak = currentStreak(entries, today);
  const longest = longestStreak(entries, today);
  const minutes = eligible.reduce((sum, e) => sum + e.minutes, 0);
  const hours = Math.round((minutes / 60) * 10) / 10;

  let bullet =
    `Maintained a ${streak}-day daily learning streak (best ${longest} days; ` +
    `${days} active days; ${hours}h logged)`;

  const dsaEntries = eligible.filter((e) => e.category === "DSA");
  if (dsaEntries.length > 0) {
    const counts = patternCounts(eligible, today);
    const top = counts
      .slice(0, 2)
      .map((c) => c.pattern)
      .join(" and ");
    bullet +=
      `; solved and logged ${dsaEntries.length} DSA problems across ` +
      `${counts.length} ${counts.length === 1 ? "pattern" : "patterns"}`;
    if (top) bullet += ` (${top})`;
  }

  return `${bullet}.`;
}

/* -------------------------------------------------------------------------- */
/* Weekly & monthly summaries                                                 */
/* -------------------------------------------------------------------------- */

export interface WeekSummary {
  weekStart: string;
  weekEnd: string;
  isCurrentWeek: boolean;
  days: Array<{
    date: string;
    minutes: number;
    entries: number;
    active: boolean;
    isFuture: boolean;
    isToday: boolean;
    level: HeatLevel;
  }>;
  activeDays: number;
  totalMinutes: number;
  entriesCount: number;
  avgMood: number | null;
  categoryMinutes: Record<Category, number>;
  topCategory: Category | null;
  patterns: Array<{ pattern: Pattern; count: number }>;
  takeaways: Array<{ date: string; title: string; category: Category; text: string }>;
  bestDay: { date: string; minutes: number } | null;
  previous: { activeDays: number; totalMinutes: number; avgMood: number | null };
  deltaMinutes: number;
  deltaActiveDays: number;
  headline: string;
}

const EMPTY_WEEK_HEADLINE =
  "Nothing logged this week yet — one 25-minute session is enough to start.";

/** Monday → Sunday summary for the week containing `weekStart`. */
export function weekSummary(entries: DayEntry[], weekStart: string, today = todayKey()): WeekSummary {
  const start = startOfWeek(weekStart);
  const end = addDays(start, 6);
  const isCurrentWeek = start === startOfWeek(today);

  // Entries dated after today are ignored everywhere.
  const eligible = upTo(entries, today);
  const inWeek = eligible.filter((e) => e.date >= start && e.date <= end);
  const byDay = minutesByDay(inWeek);
  const countByDay = new Map<string, number>();
  for (const e of inWeek) countByDay.set(e.date, (countByDay.get(e.date) ?? 0) + 1);

  const days: WeekSummary["days"] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const isFuture = date > today;
    const minutes = isFuture ? 0 : byDay.get(date) ?? 0;
    const count = isFuture ? 0 : countByDay.get(date) ?? 0;
    return {
      date,
      minutes,
      entries: count,
      active: !isFuture && count > 0,
      isFuture,
      isToday: date === today,
      level: isFuture ? 0 : heatLevel(minutes),
    };
  });

  const activeDays = days.filter((d) => d.active).length;
  const elapsedDays = days.filter((d) => !d.isFuture).length;
  const totalMinutes = inWeek.reduce((sum, e) => sum + e.minutes, 0);
  const categories = categoryMinutes(inWeek, today);

  const takeaways = inWeek
    .map((e, index) => ({ e, index, text: typeof e.notes === "string" ? e.notes.trim() : "" }))
    .filter((item) => item.text.length > 0)
    .sort((a, b) => b.e.date.localeCompare(a.e.date) || a.index - b.index)
    .map(({ e, text }) => ({ date: e.date, title: e.title, category: e.category, text }));

  const prevStart = addDays(start, -7);
  const prevEnd = addDays(start, -1);
  const prevEntries = eligible.filter((e) => e.date >= prevStart && e.date <= prevEnd);
  const previous = {
    activeDays: new Set(prevEntries.map((e) => e.date)).size,
    totalMinutes: prevEntries.reduce((sum, e) => sum + e.minutes, 0),
    avgMood: meanMood(prevEntries),
  };

  const headline =
    activeDays === 0
      ? EMPTY_WEEK_HEADLINE
      : `${activeDays} of ${elapsedDays} days logged · ${formatMinutesLong(totalMinutes)} focused`;

  return {
    weekStart: start,
    weekEnd: end,
    isCurrentWeek,
    days,
    activeDays,
    totalMinutes,
    entriesCount: inWeek.length,
    avgMood: meanMood(inWeek),
    categoryMinutes: categories,
    topCategory: topCategoryOf(categories),
    patterns: patternCounts(inWeek, today),
    takeaways,
    bestDay: bestDayOf(inWeek),
    previous,
    deltaMinutes: totalMinutes - previous.totalMinutes,
    deltaActiveDays: activeDays - previous.activeDays,
    headline,
  };
}

export interface MonthSummary {
  month: string;
  label: string;
  daysInMonth: number;
  elapsedDays: number;
  activeDays: number;
  totalMinutes: number;
  hours: number;
  consistency: number;
  currentStreak: number;
  moodAverage: number | null;
  categoryMinutes: Record<Category, number>;
  topCategory: Category | null;
  topPatterns: Array<{ pattern: Pattern; count: number }>;
  days: Array<{ date: string; day: number; minutes: number; level: HeatLevel; isFuture: boolean }>;
}

/** Calendar-month summary for a `YYYY-MM` month as of `today`. */
export function monthSummary(entries: DayEntry[], month: string, today = todayKey()): MonthSummary {
  // An unparseable month falls back to the month containing `today`.
  const resolved = parseMonthKey(month) ? month : monthKey(today);
  const dates = monthDates(resolved);
  const eligible = upTo(entries, today);
  const inMonth = eligible.filter((e) => e.date.slice(0, 7) === resolved);
  const byDay = minutesByDay(inMonth);

  const days: MonthSummary["days"] = dates.map((date) => {
    const isFuture = date > today;
    const minutes = isFuture ? 0 : byDay.get(date) ?? 0;
    return {
      date,
      day: Number(date.slice(8, 10)),
      minutes,
      level: isFuture ? 0 : heatLevel(minutes),
      isFuture,
    };
  });

  const elapsedDays = days.filter((d) => !d.isFuture).length;
  const activeDays = days.filter((d) => !d.isFuture && byDay.has(d.date)).length;
  const total = inMonth.reduce((sum, e) => sum + e.minutes, 0);
  const categories = categoryMinutes(inMonth, today);

  return {
    month: resolved,
    label: monthLabel(resolved),
    daysInMonth: dates.length,
    elapsedDays,
    activeDays,
    totalMinutes: total,
    hours: Math.round((total / 60) * 10) / 10,
    consistency: elapsedDays ? Math.round((activeDays / elapsedDays) * 100) : 0,
    currentStreak: currentStreak(entries, today),
    moodAverage: meanMood(inMonth),
    categoryMinutes: categories,
    topCategory: topCategoryOf(categories),
    topPatterns: patternCounts(inMonth, today),
    days,
  };
}

/* -------------------------------------------------------------------------- */
/* Misc                                                                       */
/* -------------------------------------------------------------------------- */

export function clampMinutes(value: number): number {
  if (!Number.isFinite(value)) return 25;
  return Math.min(600, Math.max(5, Math.round(value)));
}

/* -------------------------------------------------------------------------- */
/* Demo data                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Deterministic demo log so the first open shows the design working.
 * Clearly labelled in the UI and removable with one click — real streaks
 * should be earned, not seeded.
 *
 * 30 entries (ids `demo-0` … `demo-29`), dates `today - back`, with three
 * deliberate gaps in the older history and a live 15-day run ending yesterday.
 */
export function demoEntries(today = todayKey()): DayEntry[] {
  const plan: Array<{
    back: number;
    category: Category;
    title: string;
    minutes: number;
    pattern?: Pattern;
  }> = [
    { back: 34, category: "Learning", title: "React hooks — useEffect deep dive", minutes: 45 },
    { back: 33, category: "DSA", title: "Two Sum — hash map pattern", minutes: 30, pattern: "Arrays & Hashing" },
    { back: 32, category: "Project", title: "StreakOS heatmap component", minutes: 90 },
    { back: 30, category: "DSA", title: "Valid Anagram — sorting vs map", minutes: 25, pattern: "Arrays & Hashing" },
    { back: 29, category: "Reading", title: "System design basics, ch. 1", minutes: 40 },
    { back: 28, category: "Learning", title: "TypeScript discriminated unions", minutes: 60 },
    { back: 27, category: "DSA", title: "Binary Search — rotated array", minutes: 35, pattern: "Binary Search" },
    { back: 26, category: "Project", title: "Wired localStorage persistence", minutes: 75 },
    { back: 24, category: "DSA", title: "LRU Cache — design + implement", minutes: 110, pattern: "Linked List" },
    { back: 23, category: "Learning", title: "Git rebase vs merge", minutes: 30 },
    { back: 22, category: "Project", title: "Polished empty states", minutes: 50 },
    { back: 21, category: "DSA", title: "Merge Intervals", minutes: 40, pattern: "Intervals" },
    { back: 20, category: "Reading", title: "How databases index queries", minutes: 35 },
    { back: 19, category: "DSA", title: "Number of Islands — BFS/DFS", minutes: 65, pattern: "Graphs / BFS-DFS" },
    { back: 18, category: "Learning", title: "SQL joins with examples", minutes: 45 },
    { back: 15, category: "DSA", title: "Course Schedule — topo sort", minutes: 70, pattern: "Graphs / BFS-DFS" },
    { back: 14, category: "DSA", title: "Daily warm-up: FizzBuzz variants", minutes: 20, pattern: "Other" },
    { back: 13, category: "Learning", title: "HTTP status codes, properly", minutes: 30 },
    { back: 12, category: "Project", title: "Mobile layout pass", minutes: 85 },
    { back: 11, category: "DSA", title: "Coin Change — DP table by hand", minutes: 95, pattern: "Dynamic Programming" },
    { back: 10, category: "Reading", title: "The Pragmatic Programmer, ch. 2", minutes: 40 },
    { back: 9, category: "DSA", title: "Product of Array Except Self", minutes: 45, pattern: "Arrays & Hashing" },
    { back: 8, category: "Learning", title: "Big-O cheatsheet, annotated", minutes: 35 },
    { back: 7, category: "Project", title: "Keyboard shortcuts + focus states", minutes: 60 },
    { back: 6, category: "DSA", title: "House Robber — DP rolling array", minutes: 50, pattern: "Dynamic Programming" },
    { back: 5, category: "DSA", title: "Climbing Stairs + memoisation", minutes: 30, pattern: "Dynamic Programming" },
    { back: 4, category: "Learning", title: "CSS transitions that feel smooth", minutes: 45 },
    { back: 3, category: "Project", title: "README with screenshots + roadmap", minutes: 70 },
    { back: 2, category: "DSA", title: "Longest Substring — sliding window", minutes: 55, pattern: "Sliding Window" },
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
    ...(p.pattern ? { pattern: p.pattern } : {}),
  }));
}
