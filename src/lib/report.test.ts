import { describe, expect, it } from "vitest";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  drawReportCard,
  renderReportPng,
} from "./report";
import type { MonthSummary } from "./streak";

/* ------------------------------------------------------------------ */
/* Recording fake 2D context                                            */
/* ------------------------------------------------------------------ */

interface RecordedCall {
  method: string;
  args: unknown[];
  fillStyle?: unknown;
  strokeStyle?: unknown;
  font?: unknown;
}

/**
 * Minimal CanvasRenderingContext2D stand-in: records every call (with the
 * styles in effect at the time), implements save/restore state stacking,
 * and estimates text width deterministically from the font size so the
 * renderer's fit-to-width logic runs exactly as it would against a real
 * measureText.
 */
class FakeCtx {
  fillStyle: string = "";
  strokeStyle: string = "";
  font: string = "";
  lineWidth: number = 1;
  globalAlpha: number = 1;
  textAlign: string = "start";
  textBaseline: string = "alphabetic";

  readonly calls: RecordedCall[] = [];
  private stack: Array<Record<string, unknown>> = [];

  private record(method: string, args: unknown[]): void {
    this.calls.push({
      method,
      args,
      fillStyle: this.fillStyle,
      font: this.font,
    });
  }

  save(): void {
    this.record("save", []);
    this.stack.push({
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      font: this.font,
      lineWidth: this.lineWidth,
      globalAlpha: this.globalAlpha,
      textAlign: this.textAlign,
      textBaseline: this.textBaseline,
    });
  }

  restore(): void {
    this.record("restore", []);
    const state = this.stack.pop();
    if (state) Object.assign(this, state);
  }

  beginPath(): void { this.record("beginPath", []); }
  closePath(): void { this.record("closePath", []); }
  moveTo(x: number, y: number): void { this.record("moveTo", [x, y]); }
  lineTo(x: number, y: number): void { this.record("lineTo", [x, y]); }
  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number): void {
    this.record("arcTo", [x1, y1, x2, y2, radius]);
  }
  arc(x: number, y: number, radius: number, start: number, end: number): void {
    this.record("arc", [x, y, radius, start, end]);
  }
  rect(x: number, y: number, w: number, h: number): void { this.record("rect", [x, y, w, h]); }
  fill(): void { this.record("fill", []); }
  stroke(): void { this.record("stroke", []); }
  fillRect(x: number, y: number, w: number, h: number): void { this.record("fillRect", [x, y, w, h]); }
  fillText(text: string, x: number, y: number): void { this.record("fillText", [text, x, y]); }

  measureText(text: string): { width: number } {
    this.record("measureText", [text]);
    const sizeMatch = /(\d+(?:\.\d+)?)px/.exec(this.font);
    const size = sizeMatch ? Number(sizeMatch[1]) : 16;
    return { width: text.length * size * 0.52 };
  }

  /* -- inspection helpers ------------------------------------------- */

  texts(): string[] {
    return this.calls
      .filter((c) => c.method === "fillText")
      .map((c) => String(c.args[0]));
  }

  textCalls(): RecordedCall[] {
    return this.calls.filter((c) => c.method === "fillText");
  }

  count(method: string): number {
    return this.calls.filter((c) => c.method === method).length;
  }

  numericArgs(): number[] {
    const nums: number[] = [];
    for (const call of this.calls) {
      for (const arg of call.args) {
        if (typeof arg === "number") nums.push(arg);
      }
    }
    return nums;
  }

  fontSizeOf(text: string): number | null {
    const call = this.textCalls().find((c) => c.args[0] === text);
    if (!call || typeof call.font !== "string") return null;
    const match = /(\d+(?:\.\d+)?)px/.exec(call.font);
    return match ? Number(match[1]) : null;
  }
}

function asCtx(fake: FakeCtx): CanvasRenderingContext2D {
  return fake as unknown as CanvasRenderingContext2D;
}

/* ------------------------------------------------------------------ */
/* Fixtures                                                             */
/* ------------------------------------------------------------------ */

function daysForDecember(): MonthSummary["days"] {
  return Array.from({ length: 31 }, (_, i) => {
    const day = i + 1;
    const minutes = i >= 26 ? 0 : i % 5 === 0 ? 90 : i % 3 === 0 ? 45 : 0;
    const level = (minutes >= 76 ? 3 : minutes >= 31 ? 2 : minutes > 0 ? 1 : 0) as MonthSummary["days"][number]["level"];
    return {
      date: `2026-12-${String(day).padStart(2, "0")}`,
      day,
      minutes,
      level,
      isFuture: i >= 26,
    };
  });
}

function makeSummary(overrides: Partial<MonthSummary> = {}): MonthSummary {
  return {
    month: "2026-12",
    label: "December 2026",
    daysInMonth: 31,
    elapsedDays: 26,
    activeDays: 15,
    totalMinutes: 750,
    hours: 12.5,
    consistency: 58,
    currentStreak: 6,
    moodAverage: 4.2,
    categoryMinutes: { DSA: 300, Learning: 200, Project: 150, Reading: 100 },
    topCategory: "DSA",
    topPatterns: [
      { pattern: "Greedy", count: 4 },
      { pattern: "Two Pointers", count: 3 },
    ],
    days: daysForDecember(),
    ...overrides,
  };
}

function zeroSummary(): MonthSummary {
  return makeSummary({
    activeDays: 0,
    totalMinutes: 0,
    hours: 0,
    consistency: 0,
    currentStreak: 0,
    moodAverage: null,
    topCategory: null,
    topPatterns: [],
    categoryMinutes: { DSA: 0, Learning: 0, Project: 0, Reading: 0 },
    days: daysForDecember().map((d) => ({ ...d, minutes: 0, level: 0 as MonthSummary["days"][number]["level"] })),
  });
}

function expectNoBadGeometry(fake: FakeCtx): void {
  const nums = fake.numericArgs();
  expect(nums.length).toBeGreaterThan(50);
  for (const n of nums) {
    expect(Number.isFinite(n)).toBe(true);
  }
  // Every drawn text sits inside the card bounds.
  for (const call of fake.textCalls()) {
    const x = call.args[1] as number;
    const y = call.args[2] as number;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThanOrEqual(CARD_WIDTH);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(CARD_HEIGHT);
  }
}

/* ------------------------------------------------------------------ */
/* Tests                                                                */
/* ------------------------------------------------------------------ */

describe("report card constants", () => {
  it("is 1200×630", () => {
    expect(CARD_WIDTH).toBe(1200);
    expect(CARD_HEIGHT).toBe(630);
  });
});

describe("drawReportCard", () => {
  it("paints the paper background across the full card first", () => {
    const fake = new FakeCtx();
    drawReportCard(asCtx(fake), makeSummary());
    const firstPaint = fake.calls.find((c) => c.method === "fillRect");
    expect(firstPaint?.args).toEqual([0, 0, CARD_WIDTH, CARD_HEIGHT]);
    expect(firstPaint?.fillStyle).toBe("#F7F7F3");
  });

  it("draws the brand, month label, stats, highlights and footer", () => {
    const fake = new FakeCtx();
    drawReportCard(asCtx(fake), makeSummary());
    const texts = fake.texts();
    const joined = texts.join("\n");

    expect(joined).toContain("StreakOS");
    expect(joined).toContain("December 2026");
    expect(joined).toContain("Daily progress, made visible · local-first");

    // Four stat tiles.
    for (const label of ["ACTIVE DAYS", "FOCUS LOGGED", "CONSISTENCY", "CURRENT STREAK"]) {
      expect(joined).toContain(label);
    }
    expect(texts).toContain("15");
    expect(texts).toContain("12.5h");
    expect(texts).toContain("58%");
    expect(texts).toContain("6");

    // Highlights.
    expect(joined).toContain("DSA");
    expect(joined).toContain("Greedy");
    expect(joined).toContain("Two Pointers");
    expect(joined).toContain("4.2 / 5");
  });

  it("draws a Monday-first calendar with a weekday label per column", () => {
    const fake = new FakeCtx();
    drawReportCard(asCtx(fake), makeSummary());
    const texts = fake.texts();
    for (const label of ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]) {
      expect(texts).toContain(label);
    }
    // One filled cell per day of the month, plus panel/tile chrome.
    expect(fake.count("fill")).toBeGreaterThanOrEqual(31);
    expect(fake.count("fillRect")).toBeGreaterThanOrEqual(1);
    // Day numbers 1..31 are drawn.
    for (const day of ["1", "15", "31"]) {
      expect(texts).toContain(day);
    }
    expectNoBadGeometry(fake);
  });

  it("keeps save/restore balanced", () => {
    const fake = new FakeCtx();
    drawReportCard(asCtx(fake), makeSummary());
    expect(fake.count("save")).toBeGreaterThan(0);
    expect(fake.count("save")).toBe(fake.count("restore"));
  });

  it("renders a zero-entry month without placeholders leaking NaN or stale stats", () => {
    const fake = new FakeCtx();
    expect(() => drawReportCard(asCtx(fake), zeroSummary())).not.toThrow();
    const texts = fake.texts();
    const joined = texts.join("\n");

    expect(joined).toContain("December 2026");
    expect(texts).toContain("0");
    expect(texts).toContain("0%");
    expect(texts).toContain("0m");
    expect(joined).toContain("—");
    expect(joined).toContain("No patterns yet");
    expect(joined).toContain("One session is enough to start.");
    expect(joined).not.toContain("NaN");
    expect(fake.count("save")).toBe(fake.count("restore"));
    expectNoBadGeometry(fake);
  });

  it("shrinks a long month label to fit the card width", () => {
    const fake = new FakeCtx();
    const longLabel = "September 2026 in the International Month of Extraordinary Streaks";
    drawReportCard(asCtx(fake), makeSummary({ label: longLabel }));
    const drawn = fake.texts().find((t) => t.startsWith("September"));
    expect(drawn).toBeTruthy();
    const size = fake.fontSizeOf(drawn as string);
    expect(size).not.toBeNull();
    expect(size as number).toBeLessThan(80);
    // Fake measureText: width = chars × size × 0.52 — must fit the content box.
    const approxWidth = (drawn as string).length * (size as number) * 0.52;
    expect(approxWidth).toBeLessThanOrEqual(CARD_WIDTH - 112);
    expectNoBadGeometry(fake);
  });

  it("ellipsises an absurdly long month label instead of overflowing", () => {
    const fake = new FakeCtx();
    const absurd = `${"ExtraordinarilyLongMonthName".repeat(8)} 2026`;
    drawReportCard(asCtx(fake), makeSummary({ label: absurd }));
    const drawn = fake.texts().find((t) => t.startsWith("Extraordinarily"));
    expect(drawn).toBeTruthy();
    expect((drawn as string).endsWith("…")).toBe(true);
    expect((drawn as string).length).toBeLessThan(absurd.length);
    expectNoBadGeometry(fake);
  });

  it("derives the month label from the month key when the label is blank", () => {
    const fake = new FakeCtx();
    drawReportCard(asCtx(fake), makeSummary({ label: "", month: "2026-09" }));
    expect(fake.texts().join("\n")).toContain("September 2026");
  });

  it("handles a future month (zero elapsed days) without dividing by zero", () => {
    const fake = new FakeCtx();
    const summary = makeSummary({
      month: "2027-01",
      label: "January 2027",
      elapsedDays: 0,
      activeDays: 0,
      consistency: 0,
    });
    expect(() => drawReportCard(asCtx(fake), summary)).not.toThrow();
    expect(fake.texts().join("\n")).toContain("hasn't started yet");
    expectNoBadGeometry(fake);
  });

  it("clamps degenerate numeric input (NaN, Infinity, negatives, >100%) to safe geometry", () => {
    const fake = new FakeCtx();
    const broken = {
      ...zeroSummary(),
      activeDays: Number.NaN,
      totalMinutes: -500,
      hours: Number.POSITIVE_INFINITY,
      consistency: 999,
      currentStreak: -3,
      moodAverage: Number.NaN,
      days: daysForDecember().map((d, i) => ({
        ...d,
        minutes: i === 0 ? Number.NaN : -10,
        level: (i === 1 ? 99 : -1) as MonthSummary["days"][number]["level"],
      })),
    } as unknown as MonthSummary;

    expect(() => drawReportCard(asCtx(fake), broken)).not.toThrow();
    const texts = fake.texts();
    expect(texts).toContain("0");
    expect(texts).toContain("100%");
    expect(texts.join("\n")).not.toContain("NaN");
    expect(texts.join("\n")).not.toContain("Infinity");
    expect(fake.count("save")).toBe(fake.count("restore"));
    expectNoBadGeometry(fake);
  });

  it("tolerates a null/empty summary instead of throwing", () => {
    const fake = new FakeCtx();
    expect(() => drawReportCard(asCtx(fake), null as unknown as MonthSummary)).not.toThrow();
    expect(fake.texts().join("\n")).toContain("This month");
    expectNoBadGeometry(fake);
  });
});

describe("renderReportPng", () => {
  it("rejects with an Error when no canvas encoder is available (jsdom)", async () => {
    // jsdom has no 2D canvas implementation, so renderReportPng must
    // surface that as a rejected Error rather than throwing synchronously
    // or resolving garbage. Browsers are covered by manual QA.
    const result = renderReportPng(makeSummary());
    await expect(result).rejects.toBeInstanceOf(Error);
    await expect(result.catch((e: unknown) => (e as Error).message)).resolves.toMatch(
      /canvas|context|PNG/i,
    );
  });
});
