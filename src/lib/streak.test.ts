import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  PATTERNS,
  activeDays,
  addDays,
  bestDay,
  categoryMinutes,
  clampMinutes,
  consistency,
  currentStreak,
  cvBullet,
  daysBetween,
  demoEntries,
  formatHours,
  formatMinutesLong,
  heatLevel,
  heatmap,
  heatmapWeeks,
  isValidDateKey,
  lastNDays,
  longestStreak,
  minutesByDay,
  monthDates,
  monthKey,
  monthLabel,
  monthSummary,
  patternCounts,
  prettyDate,
  prettyDateLong,
  shiftMonth,
  startOfWeek,
  todayKey,
  toKey,
  totalMinutes,
  weekDates,
  weekSummary,
  type Category,
  type DayEntry,
  type MonthSummary,
  type Pattern,
  type WeekSummary,
} from "./streak";

/** Build a valid entry with sane defaults; override only what a test cares about. */
function entry(date: string, minutes = 30, overrides: Partial<DayEntry> = {}): DayEntry {
  return {
    id: `${date}-${Math.random().toString(36).slice(2, 7)}`,
    date,
    category: "DSA",
    title: "Practice",
    minutes,
    notes: "",
    mood: 3,
    ...overrides,
  };
}

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

describe("domain constants", () => {
  it("exposes the four categories in canonical order", () => {
    const listed: Category[] = CATEGORIES;
    expect(listed).toEqual(["DSA", "Learning", "Project", "Reading"]);
  });

  it("exposes the 16 DSA patterns in canonical order", () => {
    expect(PATTERNS).toEqual([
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
    ]);
  });

  it("has no duplicate patterns", () => {
    expect(new Set(PATTERNS).size).toBe(PATTERNS.length);
  });
});

/* -------------------------------------------------------------------------- */
/* Dates                                                                      */
/* -------------------------------------------------------------------------- */

describe("date keys", () => {
  it("toKey pads month and day", () => {
    expect(toKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(toKey(new Date(2026, 11, 31))).toBe("2026-12-31");
  });

  it("todayKey derives from the given clock", () => {
    expect(todayKey(new Date(2026, 5, 9, 23, 59))).toBe("2026-06-09");
    expect(todayKey()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("addDays crosses month, year and leap-day boundaries", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2026-06-15", 0)).toBe("2026-06-15");
    expect(addDays("2026-06-15", 365)).toBe("2027-06-15");
  });

  it("daysBetween is signed, DST-safe and leap-aware", () => {
    expect(daysBetween("2026-03-01", "2026-03-31")).toBe(30);
    expect(daysBetween("2026-03-31", "2026-03-01")).toBe(-30);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2); // EU DST switch window
    expect(daysBetween("2026-10-31", "2026-11-02")).toBe(2); // autumn DST window
    expect(daysBetween("2026-11-01", "2026-11-02")).toBe(1); // US DST fall-back
    expect(daysBetween("2024-02-28", "2024-03-01")).toBe(2);
    expect(daysBetween("2026-02-28", "2026-03-01")).toBe(1);
    expect(daysBetween("2026-06-15", "2026-06-15")).toBe(0);
    expect(Number.isNaN(daysBetween("nope", "2026-06-15"))).toBe(true);
  });

  it("validates real calendar dates only", () => {
    expect(isValidDateKey("2026-12-26")).toBe(true);
    expect(isValidDateKey("2024-02-29")).toBe(true);
    expect(isValidDateKey("2026-02-29")).toBe(false);
    expect(isValidDateKey("2026-02-30")).toBe(false);
    expect(isValidDateKey("2026-13-01")).toBe(false);
    expect(isValidDateKey("2026-00-10")).toBe(false);
    expect(isValidDateKey("2026-04-31")).toBe(false);
    expect(isValidDateKey("2026-4-05")).toBe(false);
    expect(isValidDateKey("26-04-05")).toBe(false);
    expect(isValidDateKey("2026-04-05T00:00:00")).toBe(false);
    expect(isValidDateKey("")).toBe(false);
    expect(isValidDateKey(null)).toBe(false);
    expect(isValidDateKey(20260405)).toBe(false);
  });

  it("startOfWeek returns Monday for every weekday", () => {
    // 2026-12-21 is a Monday.
    expect(startOfWeek("2026-12-21")).toBe("2026-12-21");
    expect(startOfWeek("2026-12-22")).toBe("2026-12-21");
    expect(startOfWeek("2026-12-23")).toBe("2026-12-21");
    expect(startOfWeek("2026-12-24")).toBe("2026-12-21");
    expect(startOfWeek("2026-12-25")).toBe("2026-12-21");
    expect(startOfWeek("2026-12-26")).toBe("2026-12-21");
    expect(startOfWeek("2026-12-27")).toBe("2026-12-21"); // Sunday belongs to the prior Monday
    expect(startOfWeek("2026-12-28")).toBe("2026-12-28");
  });

  it("startOfWeek crosses month and year boundaries", () => {
    expect(startOfWeek("2027-01-01")).toBe("2026-12-28");
    expect(startOfWeek("2026-03-01")).toBe("2026-02-23");
    expect(startOfWeek("2024-03-01")).toBe("2024-02-26");
  });

  it("weekDates returns seven Monday→Sunday dates", () => {
    const dates = weekDates("2026-12-24");
    expect(dates).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
    ]);
    expect(weekDates("2026-12-21")).toEqual(dates);
    expect(weekDates("2026-12-27")).toEqual(dates);
  });

  it("monthKey slices the YYYY-MM prefix", () => {
    expect(monthKey("2026-12-26")).toBe("2026-12");
    expect(monthKey("2026-01-01")).toBe("2026-01");
  });

  it("monthLabel formats readable month names", () => {
    expect(monthLabel("2026-12")).toBe("December 2026");
    expect(monthLabel("2026-01")).toBe("January 2026");
    expect(monthLabel("2024-02")).toBe("February 2024");
    expect(monthLabel("bad")).toBe("bad");
    expect(monthLabel("2026-13")).toBe("2026-13");
  });

  it("monthDates lists every day including leap years", () => {
    expect(monthDates("2026-02")).toHaveLength(28);
    expect(monthDates("2024-02")).toHaveLength(29);
    expect(monthDates("2024-02")[28]).toBe("2024-02-29");
    expect(monthDates("2026-12")[0]).toBe("2026-12-01");
    expect(monthDates("2026-12")[30]).toBe("2026-12-31");
    expect(monthDates("2026-04")).toHaveLength(30);
    expect(monthDates("nope")).toEqual([]);
    expect(monthDates("2026-13")).toEqual([]);
  });

  it("shiftMonth moves across year boundaries", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-06", 0)).toBe("2026-06");
    expect(shiftMonth("2026-01", 25)).toBe("2028-02");
    expect(shiftMonth("2026-01", -13)).toBe("2024-12");
    expect(shiftMonth("2024-02", 12)).toBe("2025-02");
    expect(shiftMonth("bad", 1)).toBe("bad");
  });

  it("prettyDate and prettyDateLong are locale-formatted dates", () => {
    const key = "2026-12-24";
    const date = new Date(2026, 11, 24);
    expect(prettyDate(key)).toBe(
      date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }),
    );
    expect(prettyDateLong(key)).toBe(
      date.toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    );
    expect(prettyDateLong(key)).toContain("2026");
    expect(prettyDateLong(key)).toContain("December");
  });
});

/* -------------------------------------------------------------------------- */
/* Stats & streaks                                                            */
/* -------------------------------------------------------------------------- */

const TODAY = "2026-12-26";

describe("minutesByDay / totals", () => {
  it("sums multiple entries on the same day", () => {
    const entries = [entry("2026-12-26", 20), entry("2026-12-26", 45), entry("2026-12-25", 30)];
    const map = new Map([
      ["2026-12-26", 65],
      ["2026-12-25", 30],
    ]);
    expect(new Map(minutesByDay(entries))).toEqual(map);
  });

  it("totalMinutes and activeDays count distinct days only up to today", () => {
    const entries = [
      entry("2026-12-24", 20),
      entry("2026-12-24", 10),
      entry("2026-12-26", 50),
      entry("2026-12-27", 999), // future, ignored
    ];
    expect(totalMinutes(entries, TODAY)).toBe(80);
    expect(activeDays(entries, TODAY)).toBe(2);
    expect(totalMinutes([], TODAY)).toBe(0);
    expect(activeDays([], TODAY)).toBe(0);
  });

  it("future entries are excluded from every stat when today is omitted", () => {
    const future = addDays(todayKey(), 2);
    const entries = [entry(future, 120), entry(addDays(todayKey(), -1), 15)];
    expect(totalMinutes(entries)).toBe(15);
    expect(activeDays(entries)).toBe(1);
    expect(currentStreak(entries)).toBe(1);
    expect(longestStreak(entries)).toBe(1);
    expect(bestDay(entries)).toEqual({ date: addDays(todayKey(), -1), minutes: 15 });
  });

  it("invalid date keys are ignored by stats", () => {
    const entries = [entry("not-a-date", 60), entry("2026-02-30", 60), entry("2026-12-26", 10)];
    expect(totalMinutes(entries, TODAY)).toBe(10);
    expect(activeDays(entries, TODAY)).toBe(1);
  });
});

describe("currentStreak", () => {
  it("counts today when today is logged", () => {
    const entries = [entry("2026-12-24"), entry("2026-12-25"), entry("2026-12-26")];
    expect(currentStreak(entries, TODAY)).toBe(3);
  });

  it("keeps the streak alive from yesterday when today is not logged yet", () => {
    const entries = [entry("2026-12-24"), entry("2026-12-25")];
    expect(currentStreak(entries, TODAY)).toBe(2);
  });

  it("breaks when yesterday and today are both empty", () => {
    const entries = [entry("2026-12-24"), entry("2026-12-23")];
    expect(currentStreak(entries, TODAY)).toBe(0);
  });

  it("ignores future entries", () => {
    const entries = [entry("2026-12-25"), entry("2026-12-27"), entry("2026-12-28")];
    expect(currentStreak(entries, TODAY)).toBe(1);
  });

  it("returns 0 for empty entries", () => {
    expect(currentStreak([], TODAY)).toBe(0);
  });

  it("spans month and year boundaries", () => {
    const entries = [
      entry("2025-12-30"),
      entry("2025-12-31"),
      entry("2026-01-01"),
      entry("2026-01-02"),
    ];
    expect(currentStreak(entries, "2026-01-02")).toBe(4);
  });
});

describe("longestStreak", () => {
  it("finds the longest run even when it is not the current one", () => {
    const entries = [
      entry("2026-12-01"),
      entry("2026-12-02"),
      entry("2026-12-03"),
      entry("2026-12-04"),
      entry("2026-12-10"),
      entry("2026-12-11"),
    ];
    expect(longestStreak(entries, TODAY)).toBe(4);
  });

  it("is 0 for no entries and 1 for a single day", () => {
    expect(longestStreak([], TODAY)).toBe(0);
    expect(longestStreak([entry("2026-12-20")], TODAY)).toBe(1);
  });

  it("counts multiple entries on one day as one active day", () => {
    const entries = [entry("2026-12-26", 10), entry("2026-12-26", 30), entry("2026-12-25", 5)];
    expect(longestStreak(entries, TODAY)).toBe(2);
  });

  it("ignores future entries", () => {
    const entries = [entry("2026-12-27"), entry("2026-12-28"), entry("2026-12-29")];
    expect(longestStreak(entries, TODAY)).toBe(0);
  });

  it("handles a run crossing a leap day", () => {
    const entries = [entry("2024-02-28"), entry("2024-02-29"), entry("2024-03-01")];
    expect(longestStreak(entries, "2024-03-01")).toBe(3);
  });
});

describe("bestDay", () => {
  it("returns the highest day total and sums same-day entries", () => {
    const entries = [
      entry("2026-12-20", 40),
      entry("2026-12-21", 30),
      entry("2026-12-21", 40),
      entry("2026-12-22", 50),
    ];
    expect(bestDay(entries, TODAY)).toEqual({ date: "2026-12-21", minutes: 70 });
  });

  it("breaks ties in favour of the earliest date", () => {
    const entries = [entry("2026-12-22", 60), entry("2026-12-20", 60), entry("2026-12-21", 60)];
    expect(bestDay(entries, TODAY)).toEqual({ date: "2026-12-20", minutes: 60 });
  });

  it("returns null when nothing is logged", () => {
    expect(bestDay([], TODAY)).toBeNull();
    expect(bestDay([entry("2026-12-27", 500)], TODAY)).toBeNull();
  });
});

describe("consistency", () => {
  it("computes the percentage of logged days in the trailing window", () => {
    const entries = [entry("2026-12-26"), entry("2026-12-24"), entry("2026-12-20")];
    expect(consistency(entries, 10, TODAY)).toBe(30);
    expect(consistency(entries, 7, TODAY)).toBe(43); // 3/7 → 42.857 → 43
    expect(consistency(entries, 1, TODAY)).toBe(100);
  });

  it("excludes days older than the window and future entries", () => {
    const entries = [entry("2026-12-10"), entry("2026-12-26"), entry("2026-12-27")];
    expect(consistency(entries, 7, TODAY)).toBe(14);
  });

  it("returns 0 for empty data or non-positive windows", () => {
    expect(consistency([], 30, TODAY)).toBe(0);
    expect(consistency([entry("2026-12-26")], 0, TODAY)).toBe(0);
  });

  it("defaults to a 30-day window", () => {
    const entries = Array.from({ length: 30 }, (_, i) => entry(addDays(TODAY, -i)));
    expect(consistency(entries, undefined, TODAY)).toBe(100);
  });
});

/* -------------------------------------------------------------------------- */
/* Heatmap                                                                    */
/* -------------------------------------------------------------------------- */

describe("heatLevel", () => {
  it("uses the fixed buckets", () => {
    expect(heatLevel(-10)).toBe(0);
    expect(heatLevel(0)).toBe(0);
    expect(heatLevel(1)).toBe(1);
    expect(heatLevel(30)).toBe(1);
    expect(heatLevel(31)).toBe(2);
    expect(heatLevel(75)).toBe(2);
    expect(heatLevel(76)).toBe(3);
    expect(heatLevel(140)).toBe(3);
    expect(heatLevel(141)).toBe(4);
    expect(heatLevel(999)).toBe(4);
  });
});

describe("heatmap", () => {
  it("returns weeks*7 cells ending today, oldest first", () => {
    const cells = heatmap([entry("2026-12-26", 50)], 2, TODAY);
    expect(cells).toHaveLength(14);
    expect(cells[0].date).toBe("2026-12-13");
    expect(cells[13].date).toBe("2026-12-26");
    expect(cells[13]).toEqual({
      date: "2026-12-26",
      minutes: 50,
      level: 2,
      isToday: true,
      weekday: 6, // Saturday
    });
    expect(cells[0].isToday).toBe(false);
    expect(cells[12].minutes).toBe(0);
    expect(cells[12].level).toBe(0);
  });

  it("maps weekday 0=Sun … 6=Sat correctly", () => {
    const cells = heatmap([], 1, TODAY);
    // 2026-12-20 is a Sunday → the first cell of the final week.
    expect(cells.map((c) => c.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("defaults to 26 weeks and ignores future entries", () => {
    const cells = heatmap([entry("2026-12-27", 300)], undefined, TODAY);
    expect(cells).toHaveLength(26 * 7);
    expect(cells[cells.length - 1].minutes).toBe(0);
    expect(cells[cells.length - 1].level).toBe(0);
  });
});

describe("heatmapWeeks", () => {
  it("returns Monday-first weeks ending with the week containing today", () => {
    const weeks = heatmapWeeks([entry("2026-12-26", 45)], 3, TODAY);
    expect(weeks).toHaveLength(3);
    expect(weeks.map((w) => w.start)).toEqual(["2026-12-07", "2026-12-14", "2026-12-21"]);
    for (const week of weeks) expect(week.days).toHaveLength(7);
    expect(weeks[2].days[0]?.date).toBe("2026-12-21");
    expect(weeks[2].days[5]).toEqual({
      date: "2026-12-26",
      minutes: 45,
      level: 2,
      isToday: true,
      weekday: 6,
    });
    // Saturday is index 5; Sunday 2026-12-27 is in the future → null.
    expect(weeks[2].days[6]).toBeNull();
    // Past weeks are fully populated.
    expect(weeks[0].days.every((d) => d !== null)).toBe(true);
    expect(weeks[0].days[0]?.weekday).toBe(1);
    expect(weeks[0].days[6]?.weekday).toBe(0);
  });

  it("leaves every slot after today as null even mid-week", () => {
    const weeks = heatmapWeeks([], 2, "2026-12-23"); // Wednesday
    const current = weeks[1];
    expect(current.start).toBe("2026-12-21");
    expect(current.days.slice(0, 3).every((d) => d !== null)).toBe(true);
    expect(current.days.slice(3)).toEqual([null, null, null, null]);
    expect(current.days[2]?.isToday).toBe(true);
  });

  it("shows the whole final week when today is Sunday", () => {
    const weeks = heatmapWeeks([], 2, "2026-12-27");
    expect(weeks[1].start).toBe("2026-12-21");
    expect(weeks[1].days.every((d) => d !== null)).toBe(true);
    expect(weeks[1].days[6]).toMatchObject({ date: "2026-12-27", isToday: true });
  });

  it("defaults to 26 weeks and ignores future entries", () => {
    const weeks = heatmapWeeks([entry("2026-12-27", 500)], undefined, TODAY);
    expect(weeks).toHaveLength(26);
    expect(weeks[25].days[6]).toBeNull();
    expect(weeks[25].days[5]?.minutes).toBe(0);
    expect(weeks[0].start).toBe(addDays(startOfWeek(TODAY), -25 * 7));
  });

  it("returns an empty array for non-positive week counts", () => {
    expect(heatmapWeeks([], 0, TODAY)).toEqual([]);
    expect(heatmapWeeks([], -3, TODAY)).toEqual([]);
  });
});

describe("lastNDays", () => {
  it("returns n days oldest → today", () => {
    const entries = [entry("2026-12-26", 25), entry("2026-12-24", 40), entry("2026-12-27", 99)];
    expect(lastNDays(entries, 4, TODAY)).toEqual([
      { date: "2026-12-23", minutes: 0 },
      { date: "2026-12-24", minutes: 40 },
      { date: "2026-12-25", minutes: 0 },
      { date: "2026-12-26", minutes: 25 },
    ]);
  });

  it("defaults to 7 days and returns [] for non-positive n", () => {
    expect(lastNDays([], undefined, TODAY)).toHaveLength(7);
    expect(lastNDays([], 0, TODAY)).toEqual([]);
    expect(lastNDays([], -1, TODAY)).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/* Patterns & categories                                                      */
/* -------------------------------------------------------------------------- */

function dsa(date: string, pattern?: Pattern, overrides: Partial<DayEntry> = {}): DayEntry {
  return entry(date, 30, { category: "DSA", ...(pattern ? { pattern } : {}), ...overrides });
}

describe("patternCounts", () => {
  it("counts DSA patterns sorted by count then PATTERNS order", () => {
    const entries = [
      dsa("2026-12-20", "Binary Search"),
      dsa("2026-12-21", "Arrays & Hashing"),
      dsa("2026-12-22", "Dynamic Programming"),
      dsa("2026-12-23", "Arrays & Hashing"),
      dsa("2026-12-24", "Two Pointers"),
      dsa("2026-12-25", "Binary Search"),
    ];
    expect(patternCounts(entries, TODAY)).toEqual([
      { pattern: "Arrays & Hashing", count: 2 },
      { pattern: "Binary Search", count: 2 },
      { pattern: "Two Pointers", count: 1 },
      { pattern: "Dynamic Programming", count: 1 },
    ]);
  });

  it("ignores non-DSA entries, missing patterns, invalid patterns and future entries", () => {
    const entries = [
      entry("2026-12-20", 30, { category: "Learning", pattern: "Trees" }),
      dsa("2026-12-21"),
      dsa("2026-12-22", "Not A Pattern" as Pattern),
      dsa("2026-12-27", "Stack"),
      dsa("2026-12-24", "Stack"),
    ];
    expect(patternCounts(entries, TODAY)).toEqual([{ pattern: "Stack", count: 1 }]);
  });

  it("returns [] when there are no patterned DSA entries", () => {
    expect(patternCounts([], TODAY)).toEqual([]);
  });
});

describe("categoryMinutes", () => {
  it("always returns all four categories and excludes future entries", () => {
    const entries = [
      entry("2026-12-20", 40, { category: "DSA" }),
      entry("2026-12-21", 25, { category: "DSA" }),
      entry("2026-12-22", 60, { category: "Project" }),
      entry("2026-12-27", 500, { category: "Reading" }),
    ];
    expect(categoryMinutes(entries, TODAY)).toEqual({
      DSA: 65,
      Learning: 0,
      Project: 60,
      Reading: 0,
    });
  });

  it("returns zeros for empty input", () => {
    expect(categoryMinutes([], TODAY)).toEqual({ DSA: 0, Learning: 0, Project: 0, Reading: 0 });
  });
});

/* -------------------------------------------------------------------------- */
/* Formatting & CV bullet                                                     */
/* -------------------------------------------------------------------------- */

describe("formatHours / formatMinutesLong", () => {
  it("formatHours keeps v1 behaviour", () => {
    expect(formatHours(0)).toBe("0m");
    expect(formatHours(45)).toBe("45m");
    expect(formatHours(60)).toBe("1.0h");
    expect(formatHours(90)).toBe("1.5h");
    expect(formatHours(6000)).toBe("100h");
  });

  it("formatMinutesLong renders human durations", () => {
    expect(formatMinutesLong(0)).toBe("0m");
    expect(formatMinutesLong(-5)).toBe("0m");
    expect(formatMinutesLong(Number.NaN)).toBe("0m");
    expect(formatMinutesLong(45)).toBe("45m");
    expect(formatMinutesLong(60)).toBe("1h");
    expect(formatMinutesLong(75)).toBe("1h 15m");
    expect(formatMinutesLong(125)).toBe("2h 5m");
    expect(formatMinutesLong(1440)).toBe("24h");
  });
});

describe("clampMinutes", () => {
  it("keeps values inside 5..600 and rounds", () => {
    expect(clampMinutes(0)).toBe(5);
    expect(clampMinutes(4.4)).toBe(5);
    expect(clampMinutes(25)).toBe(25);
    expect(clampMinutes(44.6)).toBe(45);
    expect(clampMinutes(900)).toBe(600);
    expect(clampMinutes(Number.NaN)).toBe(25);
  });
});

describe("cvBullet", () => {
  it("returns the empty-state sentence when nothing is logged", () => {
    expect(cvBullet([], TODAY)).toBe("Log your first day and a CV-ready bullet will appear here.");
    expect(cvBullet([entry("2026-12-27")], TODAY)).toBe(
      "Log your first day and a CV-ready bullet will appear here.",
    );
  });

  it("builds a non-DSA bullet with streak, best, active days and hours", () => {
    const entries = [
      entry("2026-12-20", 60, { category: "Learning" }),
      entry("2026-12-21", 60, { category: "Project" }),
      entry("2026-12-22", 60, { category: "Reading" }),
      entry("2026-12-25", 60, { category: "Learning" }),
      entry("2026-12-26", 60, { category: "Project" }),
    ];
    expect(cvBullet(entries, TODAY)).toBe(
      "Maintained a 2-day daily learning streak (best 3 days; 5 active days; 5h logged).",
    );
  });

  it("appends DSA problem and pattern details", () => {
    const entries = [
      dsa("2026-12-24", "Arrays & Hashing", { minutes: 30 }),
      dsa("2026-12-25", "Arrays & Hashing", { minutes: 45 }),
      dsa("2026-12-26", "Binary Search", { minutes: 30 }),
      dsa("2026-12-26", "Binary Search", { minutes: 15 }),
      entry("2026-12-23", 45, { category: "Learning" }),
    ];
    expect(cvBullet(entries, TODAY)).toBe(
      "Maintained a 4-day daily learning streak (best 4 days; 4 active days; 2.8h logged); " +
        "solved and logged 4 DSA problems across 2 patterns (Arrays & Hashing and Binary Search).",
    );
  });

  it("uses the singular pattern label when only one pattern is logged", () => {
    const entries = [entry("2026-12-26", 30, { category: "DSA", pattern: "Stack" })];
    expect(cvBullet(entries, TODAY)).toBe(
      "Maintained a 1-day daily learning streak (best 1 days; 1 active days; 0.5h logged); " +
        "solved and logged 1 DSA problems across 1 pattern (Stack).",
    );
  });

  it("omits the pattern list when DSA entries carry no pattern", () => {
    const entries = [entry("2026-12-26", 40, { category: "DSA" })];
    expect(cvBullet(entries, TODAY)).toBe(
      "Maintained a 1-day daily learning streak (best 1 days; 1 active days; 0.7h logged); " +
        "solved and logged 1 DSA problems across 0 patterns.",
    );
  });

  it("ignores future entries and keeps whole-number hours compact", () => {
    const entries = [
      entry("2026-12-25", 120, { category: "Learning" }),
      entry("2026-12-27", 300, { category: "DSA", pattern: "Trees" }),
    ];
    expect(cvBullet(entries, TODAY)).toBe(
      "Maintained a 1-day daily learning streak (best 1 days; 1 active days; 2h logged).",
    );
  });
});

/* -------------------------------------------------------------------------- */
/* Week summary                                                               */
/* -------------------------------------------------------------------------- */

describe("weekSummary", () => {
  const entries: DayEntry[] = [
    entry("2026-12-14", 30, { category: "Learning", mood: 2, notes: "  Prev note  " }),
    entry("2026-12-15", 60, { category: "Learning", mood: 4, notes: "" }),
    dsa("2026-12-21", "Arrays & Hashing", { minutes: 30, mood: 4, notes: "  Hash map insight  " }),
    dsa("2026-12-21", "Two Pointers", { minutes: 20, mood: 5, notes: "Two pointers too" }),
    entry("2026-12-23", 45, { category: "Learning", mood: 5, notes: "   " }),
    entry("2026-12-26", 90, { category: "Project", mood: 3, notes: "Ship weekly view" }),
    dsa("2026-12-27", "Stack", { minutes: 999, mood: 1, notes: "Future note" }),
  ];

  it("summarises the current week for any day inside it", () => {
    const s: WeekSummary = weekSummary(entries, "2026-12-24", TODAY); // Thursday input → normalised
    expect(s.weekStart).toBe("2026-12-21");
    expect(s.weekEnd).toBe("2026-12-27");
    expect(s.isCurrentWeek).toBe(true);

    expect(s.days.map((d) => d.date)).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
    ]);
    expect(s.days[0]).toEqual({
      date: "2026-12-21",
      minutes: 50,
      entries: 2,
      active: true,
      isFuture: false,
      isToday: false,
      level: 2,
    });
    expect(s.days[1]).toEqual({
      date: "2026-12-22",
      minutes: 0,
      entries: 0,
      active: false,
      isFuture: false,
      isToday: false,
      level: 0,
    });
    expect(s.days[2]).toMatchObject({ minutes: 45, entries: 1, active: true, level: 2 });
    expect(s.days[3]).toMatchObject({ minutes: 0, active: false, level: 0 });
    expect(s.days[4]).toMatchObject({ minutes: 0, active: false, level: 0 });
    expect(s.days[5]).toEqual({
      date: "2026-12-26",
      minutes: 90,
      entries: 1,
      active: true,
      isFuture: false,
      isToday: true,
      level: 3,
    });
    // Sunday is after today: future day is empty and inactive even though an entry exists for it.
    expect(s.days[6]).toEqual({
      date: "2026-12-27",
      minutes: 0,
      entries: 0,
      active: false,
      isFuture: true,
      isToday: false,
      level: 0,
    });

    expect(s.activeDays).toBe(3);
    expect(s.totalMinutes).toBe(185);
    expect(s.entriesCount).toBe(4);
    expect(s.avgMood).toBe(4.3); // (4 + 5 + 5 + 3) / 4 = 4.25 → 4.3
    expect(s.categoryMinutes).toEqual({ DSA: 50, Learning: 45, Project: 90, Reading: 0 });
    expect(s.topCategory).toBe("Project");
    expect(s.patterns).toEqual([
      { pattern: "Arrays & Hashing", count: 1 },
      { pattern: "Two Pointers", count: 1 },
    ]);
    expect(s.takeaways).toEqual([
      { date: "2026-12-26", title: "Practice", category: "Project", text: "Ship weekly view" },
      { date: "2026-12-21", title: "Practice", category: "DSA", text: "Hash map insight" },
      { date: "2026-12-21", title: "Practice", category: "DSA", text: "Two pointers too" },
    ]);
    expect(s.bestDay).toEqual({ date: "2026-12-26", minutes: 90 });
    expect(s.previous).toEqual({ activeDays: 2, totalMinutes: 90, avgMood: 3 });
    expect(s.deltaMinutes).toBe(95);
    expect(s.deltaActiveDays).toBe(1);
    expect(s.headline).toBe("3 of 6 days logged · 3h 5m focused");
  });

  it("summarises a past week against the week before it", () => {
    const s = weekSummary(entries, "2026-12-16", TODAY);
    expect(s.weekStart).toBe("2026-12-14");
    expect(s.weekEnd).toBe("2026-12-20");
    expect(s.isCurrentWeek).toBe(false);
    expect(s.days.every((d) => !d.isFuture && !d.isToday)).toBe(true);
    expect(s.days[0]).toMatchObject({ date: "2026-12-14", minutes: 30, entries: 1, active: true, level: 1 });
    expect(s.days[1]).toMatchObject({ date: "2026-12-15", minutes: 60, entries: 1, active: true, level: 2 });
    expect(s.activeDays).toBe(2);
    expect(s.totalMinutes).toBe(90);
    expect(s.entriesCount).toBe(2);
    expect(s.avgMood).toBe(3); // (2 + 4) / 2
    expect(s.categoryMinutes).toEqual({ DSA: 0, Learning: 90, Project: 0, Reading: 0 });
    expect(s.topCategory).toBe("Learning");
    expect(s.patterns).toEqual([]);
    expect(s.takeaways).toEqual([
      { date: "2026-12-14", title: "Practice", category: "Learning", text: "Prev note" },
    ]);
    expect(s.bestDay).toEqual({ date: "2026-12-15", minutes: 60 });
    expect(s.previous).toEqual({ activeDays: 0, totalMinutes: 0, avgMood: null });
    expect(s.deltaMinutes).toBe(90);
    expect(s.deltaActiveDays).toBe(2);
    expect(s.headline).toBe("2 of 7 days logged · 1h 30m focused");
  });

  it("treats a completely future week as empty", () => {
    const s = weekSummary(entries, "2027-01-06", TODAY); // normalises to Mon 2027-01-04
    expect(s.weekStart).toBe("2027-01-04");
    expect(s.weekEnd).toBe("2027-01-10");
    expect(s.isCurrentWeek).toBe(false);
    expect(s.days).toHaveLength(7);
    for (const d of s.days) {
      expect(d.isFuture).toBe(true);
      expect(d.isToday).toBe(false);
      expect(d.minutes).toBe(0);
      expect(d.entries).toBe(0);
      expect(d.active).toBe(false);
      expect(d.level).toBe(0);
    }
    expect(s.activeDays).toBe(0);
    expect(s.totalMinutes).toBe(0);
    expect(s.entriesCount).toBe(0);
    expect(s.avgMood).toBeNull();
    expect(s.categoryMinutes).toEqual({ DSA: 0, Learning: 0, Project: 0, Reading: 0 });
    expect(s.topCategory).toBeNull();
    expect(s.patterns).toEqual([]);
    expect(s.takeaways).toEqual([]);
    expect(s.bestDay).toBeNull();
    expect(s.previous).toEqual({ activeDays: 0, totalMinutes: 0, avgMood: null });
    expect(s.deltaMinutes).toBe(0);
    expect(s.deltaActiveDays).toBe(0);
    expect(s.headline).toBe("Nothing logged this week yet — one 25-minute session is enough to start.");
  });

  it("uses the empty headline and null aggregates for an empty current week", () => {
    const s = weekSummary([], "2026-12-26", TODAY); // Saturday
    expect(s.isCurrentWeek).toBe(true);
    expect(s.activeDays).toBe(0);
    expect(s.avgMood).toBeNull();
    expect(s.topCategory).toBeNull();
    expect(s.bestDay).toBeNull();
    expect(s.headline).toBe("Nothing logged this week yet — one 25-minute session is enough to start.");
    // Elapsed days are ignored when nothing is logged, but the six elapsed slots stay non-future.
    expect(s.days.filter((d) => !d.isFuture)).toHaveLength(6);
  });

  it("breaks topCategory and bestDay ties deterministically and rounds mood averages", () => {
    const tie = [
      entry("2026-12-21", 30, { category: "DSA", mood: 3 }),
      entry("2026-12-22", 30, { category: "Learning", mood: 4 }),
      entry("2026-12-23", 10, { category: "Project", mood: 5 }),
    ];
    const s = weekSummary(tie, "2026-12-21", TODAY);
    expect(s.topCategory).toBe("DSA"); // ties resolve in CATEGORIES order
    expect(s.bestDay).toEqual({ date: "2026-12-21", minutes: 30 });
    expect(s.avgMood).toBe(4);
    expect(s.headline).toBe("3 of 6 days logged · 1h 10m focused");

    const rounded = [
      entry("2026-12-21", 10, { mood: 4 }),
      entry("2026-12-22", 10, { mood: 4 }),
      entry("2026-12-23", 10, { mood: 5 }),
    ];
    expect(weekSummary(rounded, "2026-12-21", TODAY).avgMood).toBe(4.3);
  });

  it("compares a past week against a populated previous week", () => {
    const rows = [
      entry("2026-12-10", 25, { category: "Reading", mood: 2 }),
      entry("2026-12-11", 35, { category: "Reading", mood: 4 }),
      entry("2026-12-15", 40, { category: "DSA", mood: 5 }),
    ];
    const s = weekSummary(rows, "2026-12-14", TODAY);
    expect(s.previous).toEqual({ activeDays: 2, totalMinutes: 60, avgMood: 3 });
    expect(s.deltaMinutes).toBe(-20);
    expect(s.deltaActiveDays).toBe(-1);
    expect(s.totalMinutes).toBe(40);
    expect(s.topCategory).toBe("DSA");
  });
});

/* -------------------------------------------------------------------------- */
/* Month summary                                                              */
/* -------------------------------------------------------------------------- */

describe("monthSummary", () => {
  const entries: DayEntry[] = [
    dsa("2026-11-30", "Stack", { minutes: 500, mood: 1, notes: "Out of month" }),
    entry("2026-12-01", 60, { category: "Learning", mood: 4 }),
    dsa("2026-12-05", "Arrays & Hashing", { minutes: 90, mood: 5 }),
    dsa("2026-12-05", "Trees", { minutes: 30, mood: 3 }),
    dsa("2026-12-24", "Trees", { minutes: 40, mood: 4 }),
    entry("2026-12-25", 50, { category: "Project", mood: 2 }),
    entry("2026-12-26", 35, { category: "Learning", mood: 3 }),
    dsa("2026-12-27", "Graphs / BFS-DFS", { minutes: 900, mood: 1, notes: "Future" }),
  ];

  it("summarises the current month as of today", () => {
    const m: MonthSummary = monthSummary(entries, "2026-12", TODAY);
    expect(m.month).toBe("2026-12");
    expect(m.label).toBe("December 2026");
    expect(m.daysInMonth).toBe(31);
    expect(m.elapsedDays).toBe(26);
    expect(m.activeDays).toBe(5); // 1, 5, 24, 25, 26 (the 5th has two entries)
    expect(m.totalMinutes).toBe(305);
    expect(m.hours).toBe(5.1); // 305 / 60 = 5.0833 → 5.1
    expect(m.consistency).toBe(19); // 5 / 26 = 19.23% → 19
    expect(m.currentStreak).toBe(3); // global streak 24–26, not limited to this month
    expect(m.moodAverage).toBe(3.5); // (4 + 5 + 3 + 4 + 2 + 3) / 6
    expect(m.categoryMinutes).toEqual({ DSA: 160, Learning: 95, Project: 50, Reading: 0 });
    expect(m.topCategory).toBe("DSA");
    expect(m.topPatterns).toEqual([
      { pattern: "Trees", count: 2 },
      { pattern: "Arrays & Hashing", count: 1 },
    ]);

    expect(m.days).toHaveLength(31);
    expect(m.days[0]).toEqual({ date: "2026-12-01", day: 1, minutes: 60, level: 2, isFuture: false });
    expect(m.days[4]).toEqual({ date: "2026-12-05", day: 5, minutes: 120, level: 3, isFuture: false });
    expect(m.days[5]).toEqual({ date: "2026-12-06", day: 6, minutes: 0, level: 0, isFuture: false });
    expect(m.days[25]).toEqual({ date: "2026-12-26", day: 26, minutes: 35, level: 2, isFuture: false });
    expect(m.days[26]).toEqual({ date: "2026-12-27", day: 27, minutes: 0, level: 0, isFuture: true });
    expect(m.days[30]).toEqual({ date: "2026-12-31", day: 31, minutes: 0, level: 0, isFuture: true });
    expect(m.days.map((d) => d.day)).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
  });

  it("fully elapses past months and excludes other months from their totals", () => {
    const m = monthSummary(entries, "2026-11", TODAY);
    expect(m.month).toBe("2026-11");
    expect(m.label).toBe("November 2026");
    expect(m.daysInMonth).toBe(30);
    expect(m.elapsedDays).toBe(30);
    expect(m.activeDays).toBe(1);
    expect(m.totalMinutes).toBe(500);
    expect(m.hours).toBe(8.3);
    expect(m.consistency).toBe(3); // 1 / 30 → 3.33 → 3
    expect(m.currentStreak).toBe(3); // still the global streak ending on today
    expect(m.moodAverage).toBe(1);
    expect(m.categoryMinutes).toEqual({ DSA: 500, Learning: 0, Project: 0, Reading: 0 });
    expect(m.topCategory).toBe("DSA");
    expect(m.topPatterns).toEqual([{ pattern: "Stack", count: 1 }]);
    expect(m.days.every((d) => !d.isFuture)).toBe(true);
    expect(m.days[29]).toEqual({ date: "2026-11-30", day: 30, minutes: 500, level: 4, isFuture: false });
  });

  it("treats a future month as completely unelapsed", () => {
    const m = monthSummary(entries, "2027-01", TODAY);
    expect(m.month).toBe("2027-01");
    expect(m.label).toBe("January 2027");
    expect(m.daysInMonth).toBe(31);
    expect(m.elapsedDays).toBe(0);
    expect(m.activeDays).toBe(0);
    expect(m.totalMinutes).toBe(0);
    expect(m.hours).toBe(0);
    expect(m.consistency).toBe(0);
    expect(m.currentStreak).toBe(3);
    expect(m.moodAverage).toBeNull();
    expect(m.categoryMinutes).toEqual({ DSA: 0, Learning: 0, Project: 0, Reading: 0 });
    expect(m.topCategory).toBeNull();
    expect(m.topPatterns).toEqual([]);
    expect(m.days.every((d) => d.isFuture && d.minutes === 0 && d.level === 0)).toBe(true);
  });

  it("handles empty months, February and leap years", () => {
    const emptyCurrent = monthSummary([], "2026-12", TODAY);
    expect(emptyCurrent.daysInMonth).toBe(31);
    expect(emptyCurrent.elapsedDays).toBe(26);
    expect(emptyCurrent.activeDays).toBe(0);
    expect(emptyCurrent.totalMinutes).toBe(0);
    expect(emptyCurrent.hours).toBe(0);
    expect(emptyCurrent.consistency).toBe(0);
    expect(emptyCurrent.currentStreak).toBe(0);
    expect(emptyCurrent.moodAverage).toBeNull();
    expect(emptyCurrent.topCategory).toBeNull();
    expect(emptyCurrent.days.filter((d) => !d.isFuture)).toHaveLength(26);

    const leapFeb = monthSummary([], "2024-02", TODAY);
    expect(leapFeb.daysInMonth).toBe(29);
    expect(leapFeb.elapsedDays).toBe(29);
    expect(leapFeb.consistency).toBe(0);
    const plainFeb = monthSummary([], "2026-02", TODAY);
    expect(plainFeb.daysInMonth).toBe(28);
    expect(plainFeb.elapsedDays).toBe(28);
  });

  it("falls back to the current month for an invalid month string", () => {
    expect(monthSummary(entries, "not-a-month", TODAY)).toEqual(monthSummary(entries, "2026-12", TODAY));
    expect(monthSummary(entries, "2026-13", TODAY)).toEqual(monthSummary(entries, "2026-12", TODAY));
  });

  it("resolves topCategory ties in CATEGORIES order and rounds mood averages", () => {
    const tie = [
      entry("2026-12-10", 30, { category: "Reading", mood: 4 }),
      entry("2026-12-11", 30, { category: "DSA", mood: 5 }),
      entry("2026-12-12", 5, { category: "Project", mood: 5 }),
    ];
    const m = monthSummary(tie, "2026-12", TODAY);
    expect(m.topCategory).toBe("DSA");
    expect(m.moodAverage).toBe(4.7); // 14 / 3 = 4.666… → 4.7
    expect(m.consistency).toBe(12); // 3 / 26 → 11.5 → 12
  });
});

/* -------------------------------------------------------------------------- */
/* Demo data                                                                  */
/* -------------------------------------------------------------------------- */

describe("demoEntries", () => {
  const demo = demoEntries(TODAY);

  it("returns exactly 30 entries with ids demo-0 … demo-29", () => {
    expect(demo).toHaveLength(30);
    expect(demo.map((e) => e.id)).toEqual(Array.from({ length: 30 }, (_, i) => `demo-${i}`));
    expect(new Set(demo.map((e) => e.id)).size).toBe(30);
    expect(new Set(demo.map((e) => e.date)).size).toBe(30);
  });

  it("keeps every entry on or before today, with none on today itself", () => {
    for (const e of demo) {
      expect(isValidDateKey(e.date)).toBe(true);
      expect(e.date <= TODAY).toBe(true);
      expect(e.date).not.toBe(TODAY);
    }
    expect(demo[0].date).toBe(addDays(TODAY, -34));
    expect(demo[demo.length - 1].date).toBe(addDays(TODAY, -1));
  });

  it("leaves deliberate gaps in the older history", () => {
    const dates = new Set(demo.map((e) => e.date));
    for (const back of [31, 25, 17, 16, 0]) {
      expect(dates.has(addDays(TODAY, -back))).toBe(false);
    }
  });

  it("has a live 15-day run ending yesterday and no equal longer run", () => {
    for (let back = 1; back <= 15; back += 1) {
      expect(demo.some((e) => e.date === addDays(TODAY, -back))).toBe(true);
    }
    expect(currentStreak(demo, TODAY)).toBe(15);
    expect(longestStreak(demo, TODAY)).toBe(15);
    expect(activeDays(demo, TODAY)).toBe(30);
  });

  it("populates valid fields, moods 1..5 cycling and trimmed non-empty notes", () => {
    demo.forEach((e, i) => {
      expect(CATEGORIES).toContain(e.category);
      expect(e.title.length).toBeGreaterThan(0);
      expect(e.minutes).toBeGreaterThan(0);
      expect(e.minutes).toBeLessThanOrEqual(600);
      expect(e.mood).toBe((i % 5) + 1);
      expect(e.notes.trim()).toBe(e.notes);
      expect(e.notes.length).toBeGreaterThan(0);
    });
    expect(demo[0].mood).toBe(1);
    expect(demo[4].mood).toBe(5);
    expect(demo[5].mood).toBe(1);
  });

  it("attaches a valid pattern only to DSA entries", () => {
    let dsaCount = 0;
    let patternedCount = 0;
    for (const e of demo) {
      if (e.category === "DSA") {
        dsaCount += 1;
        expect(e.pattern).toBeDefined();
        expect(PATTERNS).toContain(e.pattern as Pattern);
        patternedCount += 1;
      } else {
        expect("pattern" in e).toBe(false);
      }
    }
    expect(dsaCount).toBe(13);
    expect(patternedCount).toBe(13);
  });

  it("produces the expected totals, best day and pattern breakdown", () => {
    expect(totalMinutes(demo, TODAY)).toBe(1545);
    expect(bestDay(demo, TODAY)).toEqual({ date: addDays(TODAY, -24), minutes: 110 });
    expect(patternCounts(demo, TODAY)).toEqual([
      { pattern: "Arrays & Hashing", count: 3 },
      { pattern: "Dynamic Programming", count: 3 },
      { pattern: "Graphs / BFS-DFS", count: 2 },
      { pattern: "Sliding Window", count: 1 },
      { pattern: "Binary Search", count: 1 },
      { pattern: "Linked List", count: 1 },
      { pattern: "Intervals", count: 1 },
      { pattern: "Other", count: 1 },
    ]);
    expect(consistency(demo, 30, TODAY)).toBe(87); // 26 of the last 30 days (backs 0..29 minus 0, 16, 17, 25)
  });

  it("generates a complete CV bullet from the demo data", () => {
    expect(cvBullet(demo, TODAY)).toBe(
      "Maintained a 15-day daily learning streak (best 15 days; 30 active days; 25.8h logged); " +
        "solved and logged 13 DSA problems across 8 patterns (Arrays & Hashing and Dynamic Programming).",
    );
  });

  it("is deterministic and shifts with the supplied today", () => {
    const again = demoEntries(TODAY);
    expect(again).toEqual(demo);
    expect(again).not.toBe(demo);
    const earlier = demoEntries("2026-03-01");
    expect(earlier[0].date).toBe("2026-01-26");
    expect(earlier[29].date).toBe("2026-02-28");
    expect(earlier.map((e) => e.title)).toEqual(demo.map((e) => e.title));
    const newYear = demoEntries("2026-01-03");
    expect(newYear[0].date).toBe("2025-11-30");
    expect(newYear[29].date).toBe("2026-01-02");
  });

  it("feeds cleanly into week and month summaries", () => {
    const current = weekSummary(demo, TODAY, TODAY);
    expect(current.isCurrentWeek).toBe(true);
    expect(current.totalMinutes).toBeGreaterThan(0);
    // Mon–Fri are covered by the live run (backs 1..5); today (Saturday) is not logged in the demo.
    expect(current.activeDays).toBe(5);
    expect(current.days[5].isToday).toBe(true);
    expect(current.days[5].active).toBe(false);
    expect(current.headline).toBe(
      `5 of 6 days logged · ${formatMinutesLong(current.totalMinutes)} focused`,
    );
    expect(current.days[6].isFuture).toBe(true);
    expect(current.avgMood).not.toBeNull();

    const month = monthSummary(demo, "2026-12", TODAY);
    expect(month.activeDays).toBeGreaterThan(0);
    expect(month.currentStreak).toBe(15);
    expect(month.categoryMinutes.DSA).toBeGreaterThan(0);
  });
});
