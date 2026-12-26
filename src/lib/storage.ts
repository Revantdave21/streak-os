import {
  CATEGORIES,
  PATTERNS,
  demoEntries,
  todayKey,
  type DayEntry,
  type Pattern,
} from "./streak";

export const STORAGE_KEY = "streakos:v1";
export const UI_KEY = "streakos:ui";
export const BACKUP_VERSION = 2;

export type View = "today" | "review" | "entries";

export interface LoadResult {
  entries: DayEntry[];
  demo: boolean;
  issue: string | null;
  available: boolean;
}

const VIEWS: readonly View[] = ["today", "review", "entries"];
const MAX_ENTRIES = 5000;
const MAX_BACKUP_CHARS = 2_000_000;

type Failure = { ok: false; field: string | null; message: string };
type ParsedEntry = { ok: true; entry: DayEntry } | Failure;
type ParseEntryResult =
  | { ok: true; entry: DayEntry }
  | { ok: false; error: string };
type ValidateEntriesResult =
  | { ok: true; entries: DayEntry[] }
  | { ok: false; error: string };
type ParseBackupResult =
  | { ok: true; entries: DayEntry[]; source: "backup" | "legacy" }
  | { ok: false; error: string };

interface EntryOpts {
  today: string;
  allowFuture: boolean;
  strictPattern: boolean;
}

function safeStorage(): Storage | null {
  try {
    if (typeof globalThis === "undefined") return null;
    const candidate = globalThis.localStorage;
    return candidate ?? null;
  } catch {
    return null;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRealDateKey(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonth = [
    31,
    leap ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return day <= daysInMonth[month - 1];
}

function isView(value: unknown): value is View {
  return typeof value === "string" && (VIEWS as readonly string[]).includes(value);
}

function fail(field: string | null, message: string): Failure {
  return { ok: false, field, message };
}

function parseEntryValue(value: unknown, opts: EntryOpts): ParsedEntry {
  if (!isPlainObject(value)) {
    return fail(null, "must be an object.");
  }

  const rawId = value.id;
  if (typeof rawId !== "string") {
    return fail("id", "must be a non-empty string up to 120 characters.");
  }
  const id = rawId.trim();
  if (id.length === 0 || id.length > 120) {
    return fail("id", "must be a non-empty string up to 120 characters.");
  }

  const rawDate = value.date;
  if (typeof rawDate !== "string" || !isRealDateKey(rawDate)) {
    return fail("date", "must be a real date in YYYY-MM-DD format.");
  }
  if (!opts.allowFuture && rawDate > opts.today) {
    return fail("date", "cannot be in the future.");
  }

  const rawCategory = value.category;
  if (
    typeof rawCategory !== "string" ||
    !(CATEGORIES as readonly string[]).includes(rawCategory)
  ) {
    return fail(
      "category",
      `must be one of ${CATEGORIES.join(", ")}.`,
    );
  }
  const category = rawCategory as DayEntry["category"];

  const rawTitle = value.title;
  if (typeof rawTitle !== "string") {
    return fail("title", "must be a non-empty string up to 160 characters.");
  }
  const title = rawTitle.trim();
  if (title.length === 0 || title.length > 160) {
    return fail("title", "must be a non-empty string up to 160 characters.");
  }

  const rawMinutes = value.minutes;
  if (
    typeof rawMinutes !== "number" ||
    !Number.isInteger(rawMinutes) ||
    rawMinutes < 5 ||
    rawMinutes > 600
  ) {
    return fail("minutes", "must be an integer from 5 to 600.");
  }

  const rawNotes = value.notes;
  if (typeof rawNotes !== "string") {
    return fail("notes", "must be a string up to 1000 characters.");
  }
  const notes = rawNotes.trim();
  if (notes.length > 1000) {
    return fail("notes", "must be a string up to 1000 characters.");
  }

  const rawMood = value.mood;
  if (
    typeof rawMood !== "number" ||
    !Number.isInteger(rawMood) ||
    rawMood < 1 ||
    rawMood > 5
  ) {
    return fail("mood", "must be an integer from 1 to 5.");
  }
  const mood = rawMood as DayEntry["mood"];

  let pattern: Pattern | undefined;
  if (category === "DSA") {
    if (value.pattern !== undefined) {
      const rawPattern = value.pattern;
      if (
        typeof rawPattern !== "string" ||
        !(PATTERNS as readonly string[]).includes(rawPattern)
      ) {
        return fail(
          "pattern",
          `must be one of ${PATTERNS.join(", ")}.`,
        );
      }
      pattern = rawPattern as Pattern;
    }
  } else if (value.pattern !== undefined && opts.strictPattern) {
    return fail("pattern", "is only allowed on DSA entries.");
  }

  const entry: DayEntry = {
    id,
    date: rawDate,
    category,
    title,
    minutes: rawMinutes,
    notes,
    mood,
  };
  if (pattern !== undefined) entry.pattern = pattern;
  return { ok: true, entry };
}

export function createId(prefix = "e"): string {
  const base =
    typeof prefix === "string" && prefix.trim().length > 0
      ? prefix.trim()
      : "e";
  let random = "";
  try {
    if (
      typeof globalThis !== "undefined" &&
      globalThis.crypto &&
      typeof globalThis.crypto.randomUUID === "function"
    ) {
      random = globalThis.crypto.randomUUID();
    }
  } catch {
    random = "";
  }
  if (!random) {
    const stamp = Date.now().toString(36);
    const partA = Math.random().toString(36).slice(2, 10);
    const partB = Math.random().toString(36).slice(2, 10);
    random = `${stamp}-${partA}${partB}`;
  }
  return `${base}-${random}`.slice(0, 120);
}

export function parseEntry(
  value: unknown,
  opts: { today?: string; allowFuture?: boolean } = {},
): ParseEntryResult {
  const today = opts.today ?? todayKey();
  const allowFuture = opts.allowFuture ?? false;
  const parsed = parseEntryValue(value, {
    today,
    allowFuture,
    strictPattern: true,
  });
  if (!parsed.ok) {
    const error = parsed.field
      ? `${parsed.field} ${parsed.message}`
      : `Entry ${parsed.message}`;
    return { ok: false, error };
  }
  return { ok: true, entry: parsed.entry };
}

export function validateEntries(
  value: unknown,
  opts: { today?: string; allowFuture?: boolean } = {},
): ValidateEntriesResult {
  if (!Array.isArray(value)) {
    return { ok: false, error: "entries must be an array." };
  }
  const today = opts.today ?? todayKey();
  const allowFuture = opts.allowFuture ?? false;
  const entries: DayEntry[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < value.length; i += 1) {
    const parsed = parseEntryValue(value[i], {
      today,
      allowFuture,
      strictPattern: true,
    });
    if (!parsed.ok) {
      const error = parsed.field
        ? `entries[${i}].${parsed.field} ${parsed.message}`
        : `entries[${i}] ${parsed.message}`;
      return { ok: false, error };
    }
    if (seen.has(parsed.entry.id)) {
      return {
        ok: false,
        error: `entries[${i}].id must be unique (duplicate of "${parsed.entry.id}").`,
      };
    }
    seen.add(parsed.entry.id);
    entries.push(parsed.entry);
  }
  return { ok: true, entries };
}

function demoResult(today: string): LoadResult {
  return {
    entries: demoEntries(today),
    demo: true,
    issue: null,
    available: true,
  };
}

function fallbackResult(
  today: string,
  issue: string,
  available: boolean,
): LoadResult {
  return {
    entries: demoEntries(today),
    demo: true,
    issue,
    available,
  };
}

export function loadState(
  storage: Storage | null = safeStorage(),
  today = todayKey(),
): LoadResult {
  if (!storage) {
    return fallbackResult(
      today,
      "Storage is unavailable in this browser — demo entries are shown instead.",
      false,
    );
  }

  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return fallbackResult(
      today,
      "Saved data couldn't be read because storage is unavailable — demo entries are shown instead.",
      false,
    );
  }

  if (raw === null || raw === undefined) {
    return demoResult(today);
  }

  if (typeof raw !== "string") {
    return fallbackResult(
      today,
      "Saved data wasn't in a recognised format — demo entries are shown instead.",
      true,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fallbackResult(
      today,
      "Saved data isn't valid JSON — demo entries are shown instead.",
      true,
    );
  }

  let rawEntries: unknown[];
  let demo: boolean;
  if (Array.isArray(parsed)) {
    rawEntries = parsed;
    demo = false;
  } else if (isPlainObject(parsed) && Array.isArray(parsed.entries)) {
    rawEntries = parsed.entries;
    demo = parsed.demo === true;
  } else {
    return fallbackResult(
      today,
      "Saved data wasn't in a recognised format — demo entries are shown instead.",
      true,
    );
  }

  const entries: DayEntry[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const rawEntry of rawEntries) {
    const result = parseEntryValue(rawEntry, {
      today,
      allowFuture: true,
      strictPattern: false,
    });
    if (!result.ok) {
      skipped += 1;
      continue;
    }
    if (seen.has(result.entry.id)) {
      skipped += 1;
      continue;
    }
    seen.add(result.entry.id);
    entries.push(result.entry);
  }

  let issue: string | null = null;
  if (skipped > 0) {
    issue = `Skipped ${skipped} invalid saved ${skipped === 1 ? "entry" : "entries"}.`;
  }

  return { entries, demo, issue, available: true };
}

export function saveState(
  entries: DayEntry[],
  demo: boolean,
  storage: Storage | null = safeStorage(),
): boolean {
  if (!storage) return false;
  try {
    const payload = JSON.stringify({ entries, demo: Boolean(demo) });
    storage.setItem(STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function loadView(storage: Storage | null = safeStorage()): View {
  if (!storage) return "today";
  try {
    const raw = storage.getItem(UI_KEY);
    if (typeof raw !== "string") return "today";
    const parsed: unknown = JSON.parse(raw);
    if (isPlainObject(parsed) && isView(parsed.view)) {
      return parsed.view;
    }
    return "today";
  } catch {
    return "today";
  }
}

export function saveView(
  view: View,
  storage: Storage | null = safeStorage(),
): boolean {
  if (!storage || !isView(view)) return false;
  try {
    storage.setItem(UI_KEY, JSON.stringify({ view }));
    return true;
  } catch {
    return false;
  }
}

export function serializeBackup(entries: DayEntry[], now = new Date()): string {
  return JSON.stringify(
    {
      app: "StreakOS",
      version: BACKUP_VERSION,
      exportedAt: now.toISOString(),
      entries,
    },
    null,
    2,
  );
}

export function parseBackup(
  raw: string,
  opts: { today?: string } = {},
): ParseBackupResult {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { ok: false, error: "The backup is empty." };
  }
  if (raw.length > MAX_BACKUP_CHARS) {
    return {
      ok: false,
      error:
        "That backup is too large to import (the limit is 2,000,000 characters).",
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "That backup isn't valid JSON." };
  }

  let source: "backup" | "legacy";
  let rawEntries: unknown;

  if (Array.isArray(parsed)) {
    source = "legacy";
    rawEntries = parsed;
  } else if (isPlainObject(parsed)) {
    const declaresEnvelope =
      "app" in parsed || "version" in parsed || "exportedAt" in parsed;
    if (declaresEnvelope) {
      if (parsed.app !== "StreakOS" || parsed.version !== BACKUP_VERSION) {
        if ("version" in parsed && parsed.version !== BACKUP_VERSION) {
          return {
            ok: false,
            error:
              "Unsupported backup version — only StreakOS v2 backups can be imported.",
          };
        }
        return {
          ok: false,
          error:
            "Unrecognised backup format — expected a StreakOS v2 backup or legacy entries.",
        };
      }
      source = "backup";
      rawEntries = parsed.entries;
    } else if ("entries" in parsed) {
      source = "legacy";
      rawEntries = parsed.entries;
    } else {
      return {
        ok: false,
        error:
          "Unrecognised backup format — expected a StreakOS v2 backup or legacy entries.",
      };
    }
  } else {
    return {
      ok: false,
      error:
        "Unrecognised backup format — expected a StreakOS v2 backup or legacy entries.",
    };
  }

  if (!Array.isArray(rawEntries)) {
    return { ok: false, error: "entries must be an array." };
  }
  if (rawEntries.length > MAX_ENTRIES) {
    return {
      ok: false,
      error: "That backup has too many entries (the limit is 5,000 entries).",
    };
  }

  const validated = validateEntries(rawEntries, {
    today: opts.today,
    allowFuture: false,
  });
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }
  return { ok: true, entries: validated.entries, source };
}
