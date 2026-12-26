import { describe, expect, it } from "vitest";
import { CATEGORIES, PATTERNS, demoEntries, type DayEntry } from "./streak";
import {
  BACKUP_VERSION,
  STORAGE_KEY,
  UI_KEY,
  createId,
  loadState,
  loadView,
  parseBackup,
  parseEntry,
  saveState,
  saveView,
  serializeBackup,
  validateEntries,
  type View,
} from "./storage";

const TODAY = "2026-12-26";

class MemoryStorage implements Storage {
  private items = new Map<string, string>();

  get length(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }

  getItem(key: string): string | null {
    return this.items.has(key) ? this.items.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.items.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  setItem(key: string, value: string): void {
    this.items.set(key, String(value));
  }
}

class ReadFailStorage extends MemoryStorage {
  override getItem(): string | null {
    throw new Error("storage blocked");
  }
}

class WriteFailStorage extends MemoryStorage {
  override setItem(): void {
    throw new Error("quota exceeded");
  }
}

function rawEntry(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "e1",
    date: "2026-12-20",
    category: "DSA",
    title: "Two Sum",
    minutes: 45,
    notes: "Hash map notes",
    mood: 4,
    ...overrides,
  };
}

function validDsa(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...rawEntry(), pattern: "Arrays & Hashing", ...overrides };
}

function validEntry(overrides: Partial<DayEntry> = {}): DayEntry {
  return {
    id: "e1",
    date: "2026-12-20",
    category: "DSA",
    title: "Two Sum",
    minutes: 45,
    notes: "Hash map notes",
    mood: 4,
    pattern: "Arrays & Hashing",
    ...overrides,
  };
}

function sampleEntries(): DayEntry[] {
  return [
    validEntry(),
    {
      id: "e2",
      date: "2026-12-21",
      category: "Reading",
      title: "Chapter 3",
      minutes: 30,
      notes: "Reading notes",
      mood: 5,
    },
  ];
}

describe("storage constants and createId", () => {
  it("exports the storage, ui and backup constants", () => {
    expect(STORAGE_KEY).toBe("streakos:v1");
    expect(UI_KEY).toBe("streakos:ui");
    expect(BACKUP_VERSION).toBe(2);
  });

  it("creates prefixed, unique, bounded ids", () => {
    const prefix = createId("demo");
    expect(prefix.startsWith("demo-")).toBe(true);
    expect(prefix.length).toBeGreaterThan(5);
    expect(prefix.length).toBeLessThanOrEqual(120);

    const ids = new Set(Array.from({ length: 50 }, () => createId()));
    expect(ids.size).toBe(50);
    for (const id of ids) {
      expect(id.startsWith("e-")).toBe(true);
    }
  });

  it("falls back to a default prefix for blank or invalid custom prefixes", () => {
    expect(createId("  ").startsWith("e-")).toBe(true);
    expect(createId("   x   ").startsWith("x-")).toBe(true);
  });
});

describe("parseEntry", () => {
  it("accepts a valid DSA entry with pattern and sanitizes strings/extras", () => {
    const result = parseEntry(
      validDsa({
        id: "  e1  ",
        title: "  Two Sum  ",
        notes: "  notes  ",
        extra: "ignored",
      }),
      { today: TODAY },
    );
    expect(result).toEqual({
      ok: true,
      entry: {
        id: "e1",
        date: "2026-12-20",
        category: "DSA",
        title: "Two Sum",
        minutes: 45,
        notes: "notes",
        mood: 4,
        pattern: "Arrays & Hashing",
      } satisfies DayEntry,
    });
  });

  it("accepts every supported DSA pattern and category", () => {
    for (const pattern of PATTERNS) {
      const result = parseEntry(validDsa({ pattern }), { today: TODAY });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.entry.pattern).toBe(pattern);
    }
    for (const category of CATEGORIES) {
      const raw = { ...rawEntry(), category };
      const result = parseEntry(raw, { today: TODAY });
      expect(result.ok).toBe(true);
    }
  });

  it("omits pattern when absent and allows null/blank notes to stay trimmed", () => {
    const result = parseEntry({ ...rawEntry(), notes: "   " }, { today: TODAY });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.entry.notes).toBe("");
    expect("pattern" in result.entry).toBe(false);
  });

  it("rejects non-object values", () => {
    for (const value of [null, undefined, 42, "entry", [], [rawEntry()]]) {
      const result = parseEntry(value, { today: TODAY });
      expect(result).toEqual({ ok: false, error: "Entry must be an object." });
    }
  });

  it("rejects invalid ids", () => {
    for (const id of [undefined, 12, "", "   ", "x".repeat(121)]) {
      const result = parseEntry(rawEntry({ id }), { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("id");
    }
    expect(parseEntry(rawEntry({ id: "x".repeat(120) }), { today: TODAY }).ok).toBe(true);
  });

  it("rejects invalid calendar dates and accepts leap days", () => {
    const badDates = [undefined, 20261220, "2026-2-1", "2026-13-01", "2026-00-10", "2026-04-31", "2026-02-29", "2026-01-00"];
    for (const date of badDates) {
      const result = parseEntry(rawEntry({ date }), { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("date");
    }
    expect(parseEntry(rawEntry({ date: "2024-02-29" }), { today: TODAY }).ok).toBe(true);
    expect(parseEntry(rawEntry({ date: "2026-01-31" }), { today: TODAY }).ok).toBe(true);
  });

  it("rejects future dates by default and allows them with allowFuture or an explicit today", () => {
    const future = rawEntry({ date: "2026-12-27" });
    const rejected = parseEntry(future, { today: TODAY });
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.error).toBe("date cannot be in the future.");

    expect(parseEntry(future, { today: TODAY, allowFuture: true }).ok).toBe(true);
    expect(parseEntry(future, { today: "2026-12-27" }).ok).toBe(true);
    expect(parseEntry(rawEntry({ date: TODAY }), { today: TODAY }).ok).toBe(true);
  });

  it("rejects invalid categories", () => {
    for (const category of [undefined, "dsa", "Other", 3, null]) {
      const result = parseEntry(rawEntry({ category }), { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("category");
    }
  });

  it("rejects blank, non-string, and overlong titles", () => {
    for (const title of [undefined, 5, "", "   ", "t".repeat(161)]) {
      const result = parseEntry(rawEntry({ title }), { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("title");
    }
    expect(parseEntry(rawEntry({ title: "t".repeat(160) }), { today: TODAY }).ok).toBe(true);
  });

  it("validates minutes as an integer from 5 to 600", () => {
    for (const minutes of [undefined, "45", 4, 601, 44.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = parseEntry(rawEntry({ minutes }), { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe("minutes must be an integer from 5 to 600.");
    }
    for (const minutes of [5, 600]) {
      expect(parseEntry(rawEntry({ minutes }), { today: TODAY }).ok).toBe(true);
    }
  });

  it("validates notes as a string up to 1000 trimmed characters", () => {
    for (const notes of [undefined, 12, null, "n".repeat(1001)]) {
      const result = parseEntry(rawEntry({ notes }), { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("notes");
    }
    expect(parseEntry(rawEntry({ notes: "n".repeat(1000) }), { today: TODAY }).ok).toBe(true);
    expect(parseEntry(rawEntry({ notes: `  ${"n".repeat(1000)}  ` }), { today: TODAY }).ok).toBe(true);
  });

  it("validates mood as an integer from 1 to 5", () => {
    for (const mood of [undefined, "4", 0, 6, 3.5, Number.NaN]) {
      const result = parseEntry(rawEntry({ mood }), { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("mood");
    }
    for (const mood of [1, 5]) {
      expect(parseEntry(rawEntry({ mood }), { today: TODAY }).ok).toBe(true);
    }
  });

  it("rejects patterns on non-DSA entries and invalid DSA patterns", () => {
    const nonDsa = parseEntry(
      { ...rawEntry(), category: "Reading", pattern: "Arrays & Hashing" },
      { today: TODAY },
    );
    expect(nonDsa).toEqual({
      ok: false,
      error: "pattern is only allowed on DSA entries.",
    });

    for (const pattern of ["Not A Pattern", 5, null, ""]) {
      const result = parseEntry(validDsa({ pattern }), { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("pattern");
    }
  });
});

describe("validateEntries", () => {
  it("rejects non-arrays", () => {
    for (const value of [null, undefined, "[]", {}, rawEntry()]) {
      expect(validateEntries(value, { today: TODAY })).toEqual({
        ok: false,
        error: "entries must be an array.",
      });
    }
  });

  it("accepts an empty list and returns sanitized copies", () => {
    expect(validateEntries([], { today: TODAY })).toEqual({ ok: true, entries: [] });

    const raw = validDsa({ title: "  Trim me  ", extra: true });
    const result = validateEntries([raw], { today: TODAY });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.entries[0]).toEqual({
      ...validEntry(),
      title: "Trim me",
    });
    expect("extra" in result.entries[0]).toBe(false);
  });

  it("reports the first failing path with a friendly single-sentence error", () => {
    const result = validateEntries(
      [validDsa(), rawEntry({ id: "e2", date: "2026-12-21", minutes: 4 })],
      { today: TODAY },
    );
    expect(result).toEqual({
      ok: false,
      error: "entries[1].minutes must be an integer from 5 to 600.",
    });

    const nonObject = validateEntries([null], { today: TODAY });
    expect(nonObject).toEqual({ ok: false, error: "entries[0] must be an object." });
  });

  it("rejects duplicate ids", () => {
    const result = validateEntries(
      [validDsa(), validDsa({ date: "2026-12-21" })],
      { today: TODAY },
    );
    expect(result).toEqual({
      ok: false,
      error: 'entries[1].id must be unique (duplicate of "e1").',
    });
  });

  it("rejects future dates and non-DSA patterns under strict validation", () => {
    const future = validateEntries([rawEntry({ date: "2026-12-27" })], { today: TODAY });
    expect(future).toEqual({
      ok: false,
      error: "entries[0].date cannot be in the future.",
    });
    expect(
      validateEntries([rawEntry({ date: "2026-12-27" })], {
        today: TODAY,
        allowFuture: true,
      }).ok,
    ).toBe(true);

    const badPattern = validateEntries(
      [{ ...rawEntry(), category: "Reading", pattern: "Trees" }],
      { today: TODAY },
    );
    expect(badPattern).toEqual({
      ok: false,
      error: "entries[0].pattern is only allowed on DSA entries.",
    });
  });
});

describe("loadState", () => {
  it("returns seeded demo entries when the key is missing", () => {
    const storage = new MemoryStorage();
    expect(loadState(storage, "2026-03-15")).toEqual({
      entries: demoEntries("2026-03-15"),
      demo: true,
      issue: null,
      available: true,
    });
    expect(loadState(storage, "2026-03-15").entries.length).toBeGreaterThan(0);
  });

  it("reports unavailable storage with demo data and available=false", () => {
    const nullResult = loadState(null, TODAY);
    expect(nullResult.entries).toEqual(demoEntries(TODAY));
    expect(nullResult.demo).toBe(true);
    expect(nullResult.available).toBe(false);
    expect(nullResult.issue).toMatch(/unavailable/i);

    const throwing = loadState(new ReadFailStorage(), TODAY);
    expect(throwing.entries).toEqual(demoEntries(TODAY));
    expect(throwing.demo).toBe(true);
    expect(throwing.available).toBe(false);
    expect(typeof throwing.issue).toBe("string");
  });

  it("reports malformed JSON and unrecognised roots with demo fallback", () => {
    for (const raw of [
      "{not json",
      JSON.stringify("hello"),
      JSON.stringify(42),
      JSON.stringify(null),
      JSON.stringify({ entries: "not-an-array" }),
      JSON.stringify({ foo: true }),
    ]) {
      const storage = new MemoryStorage();
      storage.setItem(STORAGE_KEY, raw);
      const result = loadState(storage, TODAY);
      expect(result.entries).toEqual(demoEntries(TODAY));
      expect(result.demo).toBe(true);
      expect(result.available).toBe(true);
      expect(typeof result.issue).toBe("string");
      expect(result.issue!.length).toBeGreaterThan(0);
    }
  });

  it("loads legacy raw arrays and legacy objects, stripping unknown fields", () => {
    const arrayStorage = new MemoryStorage();
    arrayStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([validDsa({ extra: "nope" })]),
    );
    const fromArray = loadState(arrayStorage, TODAY);
    expect(fromArray).toEqual({
      entries: [validEntry()],
      demo: false,
      issue: null,
      available: true,
    });

    const objectStorage = new MemoryStorage();
    objectStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ entries: sampleEntries(), demo: true, ignored: 1 }),
    );
    const fromObject = loadState(objectStorage, TODAY);
    expect(fromObject).toEqual({
      entries: sampleEntries(),
      demo: true,
      issue: null,
      available: true,
    });
  });

  it("loads an empty saved list without falling back to demo data", () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ entries: [], demo: false }));
    expect(loadState(storage, TODAY)).toEqual({
      entries: [],
      demo: false,
      issue: null,
      available: true,
    });
  });

  it("sanitizes locally: keeps future entries and drops non-DSA patterns", () => {
    const future = { ...rawEntry({ id: "future", date: "2027-01-05" }) };
    const reading = rawEntry({
      id: "read",
      date: "2026-12-21",
      category: "Reading",
      pattern: "Graphs / BFS-DFS",
    });
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ entries: [reading, future], demo: false }),
    );
    const result = loadState(storage, TODAY);
    expect(result.issue).toBeNull();
    expect(result.entries).toHaveLength(2);
    expect(result.entries[0]).toMatchObject({ id: "read", category: "Reading" });
    expect("pattern" in result.entries[0]).toBe(false);
    expect(result.entries[1]).toMatchObject({ id: "future", date: "2027-01-05" });
  });

  it("drops invalid and duplicate entries and reports the skipped count", () => {
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        demo: true,
        entries: [
          validDsa({ id: "e1" }),
          rawEntry({ id: "bad-minutes", minutes: 4 }),
          validDsa({ id: "e1", date: "2026-12-21" }),
          rawEntry({ id: "e2", category: "Reading", date: "2026-12-22" }),
        ],
      }),
    );
    const result = loadState(storage, TODAY);
    expect(result.entries).toEqual([
      validEntry(),
      {
        id: "e2",
        date: "2026-12-22",
        category: "Reading",
        title: "Two Sum",
        minutes: 45,
        notes: "Hash map notes",
        mood: 4,
      },
    ]);
    expect(result.demo).toBe(true);
    expect(result.issue).toBe("Skipped 2 invalid saved entries.");
    expect(result.available).toBe(true);
  });

  it("uses singular wording for one skipped entry and does not fall back when all are invalid", () => {
    const oneStorage = new MemoryStorage();
    oneStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ entries: [rawEntry({ id: "bad", mood: 9 })], demo: false }),
    );
    const one = loadState(oneStorage, TODAY);
    expect(one.issue).toBe("Skipped 1 invalid saved entry.");
    expect(one.entries).toEqual([]);
    expect(one.demo).toBe(false);

    const allStorage = new MemoryStorage();
    allStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        entries: [rawEntry({ id: "bad1", minutes: 999 }), null],
        demo: false,
      }),
    );
    const all = loadState(allStorage, TODAY);
    expect(all).toEqual({
      entries: [],
      demo: false,
      issue: "Skipped 2 invalid saved entries.",
      available: true,
    });
  });

  it("ignores an explicitly passed empty storage without throwing", () => {
    const storage = new MemoryStorage();
    expect(loadState(storage, TODAY).available).toBe(true);
  });
});

describe("saveState", () => {
  it("writes {entries, demo} under the storage key and round-trips", () => {
    const storage = new MemoryStorage();
    const entries = sampleEntries();
    expect(saveState(entries, true, storage)).toBe(true);

    const stored = JSON.parse(storage.getItem(STORAGE_KEY)!);
    expect(stored).toEqual({ entries, demo: true });

    const loaded = loadState(storage, TODAY);
    expect(loaded.entries).toEqual(entries);
    expect(loaded.demo).toBe(true);
    expect(loaded.issue).toBeNull();
  });

  it("returns false on null storage or write failures and never throws", () => {
    expect(saveState(sampleEntries(), false, null)).toBe(false);
    expect(saveState(sampleEntries(), false, new WriteFailStorage())).toBe(false);
  });

  it("coerces demo to a boolean when saving", () => {
    const storage = new MemoryStorage();
    saveState([], false, storage);
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!)).toEqual({
      entries: [],
      demo: false,
    });
  });
});

describe("loadView / saveView", () => {
  it("persists every valid view and reads it back", () => {
    const storage = new MemoryStorage();
    for (const view of ["today", "review", "entries"] as View[]) {
      expect(saveView(view, storage)).toBe(true);
      expect(storage.getItem(UI_KEY)).toBe(JSON.stringify({ view }));
      expect(loadView(storage)).toBe(view);
    }
  });

  it("defaults to today for missing, invalid, or unavailable storage", () => {
    const missing = new MemoryStorage();
    expect(loadView(missing)).toBe("today");

    for (const raw of [
      "{bad",
      "null",
      "[]",
      JSON.stringify({ view: "plan" }),
      JSON.stringify({ view: 3 }),
      JSON.stringify("review"),
      JSON.stringify({}),
    ]) {
      const storage = new MemoryStorage();
      storage.setItem(UI_KEY, raw);
      expect(loadView(storage)).toBe("today");
    }

    expect(loadView(null)).toBe("today");
    expect(loadView(new ReadFailStorage())).toBe("today");
  });

  it("returns false for invalid views, null storage, or write failures", () => {
    const storage = new MemoryStorage();
    expect(saveView("plan" as View, storage)).toBe(false);
    expect(storage.getItem(UI_KEY)).toBeNull();
    expect(saveView("review", null)).toBe(false);
    expect(saveView("review", new WriteFailStorage())).toBe(false);
  });
});

describe("serializeBackup", () => {
  it("serializes a pretty-printed v2 envelope with exportedAt", () => {
    const entries = sampleEntries();
    const now = new Date("2026-12-26T10:20:30.000Z");
    const raw = serializeBackup(entries, now);

    expect(raw).toBe(
      JSON.stringify(
        {
          app: "StreakOS",
          version: 2,
          exportedAt: "2026-12-26T10:20:30.000Z",
          entries,
        },
        null,
        2,
      ),
    );
    expect(raw).toContain("\n  ");
    expect(JSON.parse(raw)).toEqual({
      app: "StreakOS",
      version: 2,
      exportedAt: "2026-12-26T10:20:30.000Z",
      entries,
    });
  });
});

describe("parseBackup", () => {
  it("parses a v2 envelope as source backup and round-trips serialized data", () => {
    const entries = sampleEntries();
    const raw = serializeBackup(entries, new Date("2026-12-26T00:00:00.000Z"));
    const result = parseBackup(raw, { today: TODAY });
    expect(result).toEqual({ ok: true, entries, source: "backup" });
  });

  it("accepts an envelope without exportedAt and ignores unknown envelope fields", () => {
    const raw = JSON.stringify({
      app: "StreakOS",
      version: 2,
      entries: [validDsa({ extra: 1 })],
      extraTopLevel: "ignored",
    });
    const result = parseBackup(raw, { today: TODAY });
    expect(result).toEqual({ ok: true, entries: [validEntry()], source: "backup" });
  });

  it("accepts legacy raw arrays and legacy {entries, demo} objects", () => {
    const arrayResult = parseBackup(JSON.stringify(sampleEntries()), { today: TODAY });
    expect(arrayResult).toEqual({
      ok: true,
      entries: sampleEntries(),
      source: "legacy",
    });

    const objectResult = parseBackup(
      JSON.stringify({ entries: sampleEntries(), demo: true }),
      { today: TODAY },
    );
    expect(objectResult).toEqual({
      ok: true,
      entries: sampleEntries(),
      source: "legacy",
    });

    expect(parseBackup("[]", { today: TODAY })).toEqual({
      ok: true,
      entries: [],
      source: "legacy",
    });
  });

  it("rejects empty, blank, non-string, and oversized payloads", () => {
    expect(parseBackup("", { today: TODAY })).toEqual({
      ok: false,
      error: "The backup is empty.",
    });
    expect(parseBackup("   \n ", { today: TODAY })).toEqual({
      ok: false,
      error: "The backup is empty.",
    });
    expect(parseBackup(undefined as unknown as string, { today: TODAY })).toEqual({
      ok: false,
      error: "The backup is empty.",
    });

    const huge = `[${" ".repeat(2_000_001)}]`;
    const hugeResult = parseBackup(huge, { today: TODAY });
    expect(hugeResult.ok).toBe(false);
    if (!hugeResult.ok) expect(hugeResult.error).toMatch(/too large/i);
  });

  it("rejects invalid JSON", () => {
    const result = parseBackup("{not json", { today: TODAY });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/valid JSON/i);
  });

  it("rejects unsupported versions, wrong apps, and unrecognised shapes", () => {
    const wrongVersion = parseBackup(
      JSON.stringify({ app: "StreakOS", version: 1, entries: [] }),
      { today: TODAY },
    );
    expect(wrongVersion.ok).toBe(false);
    if (!wrongVersion.ok) expect(wrongVersion.error).toMatch(/version/i);

    const futureVersion = parseBackup(
      JSON.stringify({ app: "StreakOS", version: 3, entries: [] }),
      { today: TODAY },
    );
    expect(futureVersion.ok).toBe(false);
    if (!futureVersion.ok) expect(futureVersion.error).toMatch(/version/i);

    for (const raw of [
      JSON.stringify({ app: "OtherApp", version: 2, entries: [] }),
      JSON.stringify({ app: "StreakOS", entries: [] }),
      JSON.stringify({ version: 2, entries: [] }),
      JSON.stringify({}),
      JSON.stringify({ demo: true }),
      JSON.stringify({ entries: "nope" }),
      JSON.stringify("text"),
      JSON.stringify(42),
      JSON.stringify(null),
      JSON.stringify(true),
    ]) {
      const result = parseBackup(raw, { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
    }
  });

  it("rejects envelopes whose entries field is not an array", () => {
    const body = JSON.stringify({ app: "StreakOS", version: 2, entries: {} });
    expect(parseBackup(body, { today: TODAY })).toEqual({
      ok: false,
      error: "entries must be an array.",
    });
  });

  it("reports the first failing entry path with a friendly sentence", () => {
    const raw = JSON.stringify({
      app: "StreakOS",
      version: 2,
      entries: [validDsa(), rawEntry({ id: "e2", date: "2026-12-21", minutes: 4 })],
    });
    expect(parseBackup(raw, { today: TODAY })).toEqual({
      ok: false,
      error: "entries[1].minutes must be an integer from 5 to 600.",
    });

    const legacy = parseBackup(
      JSON.stringify([validDsa(), validDsa({ date: "2026-12-21" })]),
      { today: TODAY },
    );
    expect(legacy).toEqual({
      ok: false,
      error: 'entries[1].id must be unique (duplicate of "e1").',
    });
  });

  it("rejects future dates unless they are not after today", () => {
    const futureRaw = JSON.stringify({ app: "StreakOS", version: 2, entries: [rawEntry({ date: "2026-12-27" })] });
    expect(parseBackup(futureRaw, { today: TODAY })).toEqual({
      ok: false,
      error: "entries[0].date cannot be in the future.",
    });

    const todayRaw = JSON.stringify({ app: "StreakOS", version: 2, entries: [rawEntry({ date: TODAY })] });
    expect(parseBackup(todayRaw, { today: TODAY }).ok).toBe(true);
  });

  it("rejects non-DSA patterns and invalid DSA patterns on import", () => {
    const nonDsa = parseBackup(
      JSON.stringify({
        app: "StreakOS",
        version: 2,
        entries: [{ ...rawEntry(), category: "Reading", pattern: "Trees" }],
      }),
      { today: TODAY },
    );
    expect(nonDsa).toEqual({
      ok: false,
      error: "entries[0].pattern is only allowed on DSA entries.",
    });

    const badPattern = parseBackup(
      JSON.stringify([validDsa({ pattern: "Not A Pattern" })]),
      { today: TODAY },
    );
    expect(badPattern.ok).toBe(false);
    if (!badPattern.ok) expect(badPattern.error).toContain("entries[0].pattern");
  });

  it("rejects more than 5000 entries and accepts exactly 5000", () => {
    const tooMany = JSON.stringify(Array.from({ length: 5001 }, () => ({})));
    const rejected = parseBackup(tooMany, { today: TODAY });
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.error).toMatch(/too many entries/i);

    const maxEntries = Array.from({ length: 5000 }, (_, i) => ({
      ...rawEntry({ id: `e${i}`, date: TODAY }),
    }));
    const accepted = parseBackup(JSON.stringify(maxEntries), { today: TODAY });
    expect(accepted.ok).toBe(true);
    if (accepted.ok) {
      expect(accepted.entries).toHaveLength(5000);
      expect(accepted.source).toBe("legacy");
    }
  });

  it("rejects invalid fields from legacy objects as well", () => {
    const bad = parseBackup(
      JSON.stringify({ entries: [rawEntry({ mood: 0 })], demo: false }),
      { today: TODAY },
    );
    expect(bad).toEqual({
      ok: false,
      error: "entries[0].mood must be an integer from 1 to 5.",
    });
  });

  it("defaults today to the current date when opts is omitted", () => {
    const farFuture = new Date();
    farFuture.setFullYear(farFuture.getFullYear() + 2);
    const y = farFuture.getFullYear();
    const m = String(farFuture.getMonth() + 1).padStart(2, "0");
    const d = String(farFuture.getDate()).padStart(2, "0");
    const result = parseBackup(
      JSON.stringify([rawEntry({ date: `${y}-${m}-${d}` })]),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("entries[0].date cannot be in the future.");
  });
});
