import { describe, expect, it } from "vitest";
import {
  addDays,
  clampMinutes,
  consistency,
  currentStreak,
  heatLevel,
  heatmap,
  todayKey,
  type DayEntry,
} from "./streak";

const entry = (date: string, minutes = 30): DayEntry => ({
  id: date,
  date,
  category: "DSA",
  title: "test",
  minutes,
  notes: "",
  mood: 3,
});

describe("streak logic", () => {
  it("counts a streak ending yesterday when today is not logged yet", () => {
    const today = "2026-12-24";
    const entries = [entry(addDays(today, -1)), entry(addDays(today, -2)), entry(addDays(today, -4))];
    expect(currentStreak(entries, today)).toBe(2);
  });

  it("counts today when logged", () => {
    const today = "2026-12-24";
    const entries = [entry(today), entry(addDays(today, -1))];
    expect(currentStreak(entries, today)).toBe(2);
  });

  it("returns 0 with no entries", () => {
    expect(currentStreak([], "2026-12-24")).toBe(0);
  });

  it("computes consistency over the last N days", () => {
    const today = "2026-12-24";
    const entries = [entry(today), entry(addDays(today, -2))];
    expect(consistency(entries, 4, today)).toBe(50);
  });

  it("buckets heat levels by minutes", () => {
    expect(heatLevel(0)).toBe(0);
    expect(heatLevel(30)).toBe(1);
    expect(heatLevel(31)).toBe(2);
    expect(heatLevel(76)).toBe(3);
    expect(heatLevel(141)).toBe(4);
  });

  it("heatmap sums multiple entries on the same day", () => {
    const today = todayKey(new Date(2026, 11, 24));
    const cells = heatmap([entry(today, 20), entry(today, 20)], 1, today);
    expect(cells[cells.length - 1].minutes).toBe(40);
  });

  it("clamps minutes to a sane range", () => {
    expect(clampMinutes(0)).toBe(5);
    expect(clampMinutes(9999)).toBe(600);
    expect(clampMinutes(Number.NaN)).toBe(25);
  });
});
