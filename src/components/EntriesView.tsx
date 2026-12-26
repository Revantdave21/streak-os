import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import {
  ArrowRight,
  Clock,
  Download,
  FileJson,
  ListFilter,
  NotebookPen,
  RotateCcw,
  Smile,
  Trash2,
  Upload,
} from "lucide-react";
import {
  PATTERNS,
  formatHours,
  formatMinutesLong,
  prettyDate,
  type Category,
  type DayEntry,
  type Pattern,
} from "../lib/streak";
import {
  parseBackup,
  serializeBackup,
} from "../lib/storage";
import {
  CARD,
  CategoryPill,
  MOOD_META,
  PatternPill,
  PillRadioGroup,
  cx,
  downloadText,
  groupByDate,
  sortNewestFirst,
  type RadioOption,
} from "./ui";

export interface ConfirmRequest {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  onConfirm: () => void;
}

export interface EntriesViewProps {
  entries: DayEntry[];
  demo: boolean;
  today: string;
  onDelete: (id: string) => boolean;
  onImport: (entries: DayEntry[]) => void;
  onResetAll: () => void;
  onViewToday: () => void;
  notify: (message: string) => void;
  requestConfirm: (config: ConfirmRequest) => void;
}

type CategoryFilter = "All" | Category;
type PatternFilter = "All patterns" | Pattern;

const CATEGORY_FILTER_OPTIONS: Array<RadioOption<CategoryFilter>> = [
  { value: "All", label: "All" },
  { value: "DSA", label: "DSA" },
  { value: "Learning", label: "Learning" },
  { value: "Project", label: "Project" },
  { value: "Reading", label: "Reading" },
];

const LABEL_CLASS =
  "block text-xs font-semibold tracking-[0.01em] text-zinc-600";

const FIELD_CLASS =
  "mt-1.5 block w-full rounded-xl border border-ink/10 bg-white px-3.5 py-2.5 text-sm text-ink transition focus:border-ink/45 focus:outline-none focus:ring-4 focus:ring-ink/[0.07]";

const BUTTON_SECONDARY =
  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-ink/12 bg-white px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-ink/30 hover:bg-paper focus-within:outline-none focus-within:ring-2 focus-within:ring-ink focus-within:ring-offset-2 focus-within:ring-offset-white";

function readFileText(file: File): Promise<string> {
  if (typeof file.text === "function") return file.text();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () =>
      reject(reader.error ?? new Error("The file couldn't be read."));
    reader.readAsText(file);
  });
}

function isPattern(value: string): value is Pattern {
  return (PATTERNS as readonly string[]).includes(value);
}

export function EntriesView({
  entries,
  demo,
  today,
  onDelete,
  onImport,
  onResetAll,
  onViewToday,
  notify,
  requestConfirm,
}: EntriesViewProps) {
  const [categoryFilter, setCategoryFilter] =
    useState<CategoryFilter>("All");
  const [patternFilter, setPatternFilter] =
    useState<PatternFilter>("All patterns");
  const [importAlert, setImportAlert] = useState<string | null>(null);
  const [deleteAlert, setDeleteAlert] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const patternsInLog = useMemo(() => {
    const present = new Set<Pattern>();
    for (const entry of entries) {
      if (entry.pattern && isPattern(entry.pattern)) present.add(entry.pattern);
    }
    return PATTERNS.filter((pattern) => present.has(pattern));
  }, [entries]);

  // If the selected pattern disappears (entry deleted, data replaced), fall
  // back to showing everything rather than a permanently empty list.
  useEffect(() => {
    if (
      patternFilter !== "All patterns" &&
      !patternsInLog.includes(patternFilter)
    ) {
      setPatternFilter("All patterns");
    }
  }, [patternsInLog, patternFilter]);

  useEffect(() => {
    if (entries.length === 0) {
      setCategoryFilter("All");
      setPatternFilter("All patterns");
      setDeleteAlert(null);
    }
  }, [entries.length]);

  const totalAllMinutes = useMemo(
    () => entries.reduce((sum, entry) => sum + entry.minutes, 0),
    [entries],
  );

  const filtered = useMemo(
    () =>
      entries.filter((entry) => {
        if (categoryFilter !== "All" && entry.category !== categoryFilter)
          return false;
        if (patternFilter !== "All patterns" && entry.pattern !== patternFilter)
          return false;
        return true;
      }),
    [entries, categoryFilter, patternFilter],
  );

  const groups = useMemo(
    () => groupByDate(sortNewestFirst(filtered)),
    [filtered],
  );

  const filtersActive =
    categoryFilter !== "All" || patternFilter !== "All patterns";

  const clearFilters = () => {
    setCategoryFilter("All");
    setPatternFilter("All patterns");
  };

  const handleDelete = (id: string) => {
    const deleted = onDelete(id);
    setDeleteAlert(
      deleted ? null : "Couldn't delete that entry — please try again.",
    );
  };

  const handleExport = () => {
    try {
      const json = serializeBackup(entries);
      downloadText(json, `streakos-backup-${today}.json`, "application/json");
      notify("Backup exported.");
    } catch {
      notify("Couldn't export a backup in this browser.");
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files && input.files[0];
    if (!file) return;
    setImportAlert(null);
    setDeleteAlert(null);
    try {
      const raw = await readFileText(file);
      const result = parseBackup(raw, { today });
      if (!result.ok) {
        setImportAlert(
          `That file doesn't look like a StreakOS backup. ${result.error}`,
        );
        notify("Couldn't import that backup file.");
        return;
      }
      const imported = result.entries;
      const importedCount = imported.length;
      const currentCount = entries.length;
      requestConfirm({
        title: "Replace your log with this backup?",
        description: (
          <>
            This backup holds{" "}
            <strong className="font-semibold text-ink">
              {importedCount} {importedCount === 1 ? "entry" : "entries"}
            </strong>
            . Replacing swaps out the {currentCount}{" "}
            {currentCount === 1 ? "entry" : "entries"} currently in this
            browser.
          </>
        ),
        confirmLabel: "Replace log",
        onConfirm: () => {
          setImportAlert(null);
          setDeleteAlert(null);
          setCategoryFilter("All");
          setPatternFilter("All patterns");
          onImport(imported);
        },
      });
    } catch {
      setImportAlert(
        "That file doesn't look like a StreakOS backup. The file couldn't be read.",
      );
      notify("Couldn't import that backup file.");
    } finally {
      input.value = "";
    }
  };

  const handleReset = () => {
    const count = entries.length;
    requestConfirm({
      title: "Delete all entries?",
      description: `This removes all ${count} ${
        count === 1 ? "entry" : "entries"
      } from this browser. Export a backup first if you might want them back.`,
      confirmLabel: "Delete everything",
      tone: "danger",
      onConfirm: onResetAll,
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss">
          Your log
        </p>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <h1 className="font-serif text-[40px] leading-[1.02] tracking-tight text-ink sm:text-[48px]">
            All entries
          </h1>
          {demo && entries.length > 0 ? (
            <span className="mb-1.5 inline-flex items-center rounded-full border border-lime-dark/40 bg-lime/25 px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.12em] text-moss">
              Sample data
            </span>
          ) : null}
        </div>
        <p className="text-sm font-medium tabular-nums text-zinc-600">
          {entries.length} {entries.length === 1 ? "entry" : "entries"} ·{" "}
          {formatHours(totalAllMinutes)} logged
        </p>
      </header>

      {/* Toolbar */}
      <section aria-label="Filter and backup" className={cx(CARD, "p-4 sm:p-5")}>
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:gap-6">
            <div>
              <p className={LABEL_CLASS}>Category</p>
              <PillRadioGroup<CategoryFilter>
                label="Filter by category"
                value={categoryFilter}
                options={CATEGORY_FILTER_OPTIONS}
                onChange={setCategoryFilter}
                className="mt-2 gap-1.5"
                optionClassName="px-3 py-1.5 text-xs"
              />
            </div>
            <div className="lg:w-56">
              <label htmlFor="filter-pattern" className={LABEL_CLASS}>
                Filter by pattern
              </label>
              <select
                id="filter-pattern"
                name="filter-pattern"
                value={patternFilter}
                onChange={(event) => {
                  const next = event.target.value;
                  setPatternFilter(
                    next === "All patterns" || isPattern(next)
                      ? (next as PatternFilter)
                      : "All patterns",
                  );
                }}
                className={cx(FIELD_CLASS, "appearance-none bg-select pr-9")}
              >
                <option value="All patterns">All patterns</option>
                {patternsInLog.map((pattern) => (
                  <option key={pattern} value={pattern}>
                    {pattern}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-ink/12 bg-white px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-ink/30 hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-white"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export backup
            </button>

            <label htmlFor="import-backup-input" className={BUTTON_SECONDARY}>
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import backup
            </label>
            <input
              ref={fileInputRef}
              id="import-backup-input"
              name="import-backup"
              type="file"
              accept=".json,application/json"
              aria-label="Import backup"
              onChange={handleFileChange}
              className="sr-only"
            />

            {entries.length > 0 ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:border-red-300 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset all data
              </button>
            ) : null}
          </div>
        </div>

        {importAlert ? (
          <p
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-red-800"
          >
            <FileJson
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>{importAlert}</span>
          </p>
        ) : null}

        {deleteAlert ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-red-800"
          >
            {deleteAlert}
          </p>
        ) : null}
      </section>

      {/* List */}
      {entries.length === 0 ? (
        <section className={cx(CARD, "px-5 py-12 text-center sm:py-16")}>
          <span
            aria-hidden="true"
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-lime/40 text-ink"
          >
            <NotebookPen className="h-6 w-6" />
          </span>
          <h2 className="mt-4 font-serif text-[30px] leading-tight tracking-tight text-ink">
            Nothing here yet — log your first entry.
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-zinc-600">
            Your log is empty. Log your first session on the Today view and it
            will appear here, grouped by day, with totals you can back up.
          </p>
          <button
            type="button"
            onClick={onViewToday}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-lime shadow-sm transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-white"
          >
            Go to Today
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </section>
      ) : filtered.length === 0 ? (
        <section className={cx(CARD, "px-5 py-12 text-center sm:py-14")}>
          <span
            aria-hidden="true"
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ink/[0.05] text-zinc-600"
          >
            <ListFilter className="h-5 w-5" />
          </span>
          <h2 className="mt-4 font-serif text-[28px] leading-tight tracking-tight text-ink">
            No entries match these filters.
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-zinc-600">
            Nothing in your log fits this combination of category and pattern.
            Clear the filters to see all {entries.length}{" "}
            {entries.length === 1 ? "entry" : "entries"} again.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-ink/12 bg-white px-4 py-2 text-xs font-semibold text-ink transition hover:border-ink/30 hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-white"
          >
            Clear filters
          </button>
        </section>
      ) : (
        <div className="space-y-6">
          {filtersActive ? (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-zinc-600">
              Showing {filtered.length} of {entries.length}{" "}
              {entries.length === 1 ? "entry" : "entries"}
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-full px-2 py-0.5 text-xs font-semibold text-moss underline decoration-moss/30 underline-offset-2 transition hover:decoration-moss focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
              >
                Clear filters
              </button>
            </p>
          ) : null}

          <ul className="space-y-5">
            {groups.map((group) => {
              const isToday = group.date === today;
              return (
                <li
                  key={group.date}
                  className="grid gap-3 md:grid-cols-[168px_minmax(0,1fr)] md:gap-5"
                >
                  <div className="flex flex-row flex-wrap items-baseline gap-x-2 gap-y-1 pt-1 md:sticky md:top-20 md:flex-col md:items-start md:self-start">
                    <p className="flex items-center gap-2 text-sm font-bold text-ink">
                      {prettyDate(group.date)}
                      {isToday ? (
                        <span className="rounded-full bg-lime px-2 py-0.5 text-[10px] font-bold uppercase leading-none tracking-[0.1em] text-ink">
                          Today
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[11px] font-medium tabular-nums text-zinc-600">
                      {group.entries.length}{" "}
                      {group.entries.length === 1 ? "entry" : "entries"} ·{" "}
                      {formatMinutesLong(group.minutes)}
                    </p>
                  </div>

                  <ul className="space-y-2.5">
                    {group.entries.map((entry) => {
                      const moodMeta = MOOD_META[entry.mood] ?? MOOD_META[3];
                      const MoodIcon = moodMeta.icon;
                      return (
                        <li
                          key={entry.id}
                          data-entry-id={entry.id}
                          data-entry-title={entry.title}
                          data-category={entry.category}
                          className="group rounded-2xl border border-ink/[0.06] bg-white/90 p-4 shadow-[0_1px_2px_rgba(19,21,18,0.03)] transition hover:border-ink/12 hover:shadow-soft"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                                <CategoryPill category={entry.category} />
                                {entry.pattern ? (
                                  <PatternPill pattern={entry.pattern} />
                                ) : null}
                                {entry.date > today ? (
                                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-zinc-600">
                                    Future
                                  </span>
                                ) : null}
                              </div>
                              <h3 className="mt-2 break-words text-[15px] font-semibold leading-snug text-ink">
                                {entry.title}
                              </h3>
                              {entry.notes ? (
                                <p className="mt-1.5 break-words text-sm leading-relaxed text-zinc-600">
                                  {entry.notes}
                                </p>
                              ) : null}
                              <div className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] font-semibold text-zinc-600">
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Clock
                                    className="h-3.5 w-3.5 text-zinc-600"
                                    aria-hidden="true"
                                  />
                                  {formatMinutesLong(entry.minutes)}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <MoodIcon
                                    className="h-3.5 w-3.5 text-zinc-600"
                                    aria-hidden="true"
                                  />
                                  {moodMeta.label}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={`Delete entry: ${entry.title}`}
                              onClick={() => handleDelete(entry.id)}
                              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-transparent text-zinc-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                            >
                              <Trash2
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Footer note inside view */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ink/[0.06] bg-white/60 px-4 py-3 text-[11px] leading-relaxed text-zinc-600">
        <span className="inline-flex items-center gap-1.5">
          <Smile className="h-3.5 w-3.5 text-zinc-600" aria-hidden="true" />
          Backups are plain JSON — readable, portable and yours.
        </span>
        <span>Deleted entries can be restored from the Undo toast.</span>
      </div>
    </div>
  );
}
