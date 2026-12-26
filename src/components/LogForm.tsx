import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, CalendarDays, Check, Flame, NotebookPen } from "lucide-react";
import {
  PATTERNS,
  clampMinutes,
  isValidDateKey,
  type Category,
  type DayEntry,
  type Pattern,
} from "../lib/streak";
import { createId } from "../lib/storage";
import {
  CARD,
  MOOD_META,
  MOOD_VALUES,
  PillRadioGroup,
  cx,
  type RadioOption,
} from "./ui";

export interface DayRequest {
  date: string;
  nonce: number;
}

export interface LogFormProps {
  today: string;
  onLog: (entry: DayEntry) => void;
  dayRequest?: DayRequest | null;
  className?: string;
}

const CATEGORY_OPTIONS: Array<{
  value: Category;
  label: string;
}> = [
  { value: "DSA", label: "DSA" },
  { value: "Learning", label: "Learning" },
  { value: "Project", label: "Project" },
  { value: "Reading", label: "Reading" },
];

const TITLE_PLACEHOLDERS: Record<Category, string> = {
  DSA: "e.g. Trapping Rain Water — two pointers",
  Learning: "e.g. Read “Designing Data-Intensive Applications”, ch. 3",
  Project: "e.g. Built the review view skeleton",
  Reading: "e.g. 20 pages of “Atomic Habits”",
};

const MINUTE_PRESETS = [25, 45, 60, 90];

const LABEL_CLASS =
  "block text-xs font-semibold tracking-[0.01em] text-zinc-600";

const FIELD_CLASS =
  "mt-1.5 block w-full rounded-xl border border-ink/10 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-zinc-600 shadow-[0_1px_1px_rgba(19,21,18,0.02)] transition focus:border-ink/45 focus:outline-none focus:ring-4 focus:ring-ink/[0.07]";

type MoodString = `${DayEntry["mood"]}`;

const MOOD_OPTIONS: Array<RadioOption<MoodString>> = MOOD_VALUES.map(
  (value) => {
    const meta = MOOD_META[value];
    const Icon = meta.icon;
    return {
      value: String(value) as MoodString,
      label: (
        <>
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{meta.label}</span>
        </>
      ),
      ariaLabel: meta.label,
      checkedClassName: "border-ink bg-ink text-lime shadow-sm",
      idleClassName:
        "border-ink/10 bg-white text-zinc-600 hover:border-ink/30 hover:text-ink",
    };
  },
);

export function LogForm({ today, onLog, dayRequest, className }: LogFormProps) {
  const [category, setCategory] = useState<Category>("DSA");
  const [title, setTitle] = useState("");
  const [pattern, setPattern] = useState<Pattern | "">("");
  const [minutes, setMinutes] = useState(45);
  const [mood, setMood] = useState<DayEntry["mood"]>(4);
  const [notes, setNotes] = useState("");
  const [day, setDay] = useState(today);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [dayError, setDayError] = useState<string | null>(null);
  const [savedTick, setSavedTick] = useState(0);

  const titleRef = useRef<HTMLInputElement>(null);
  const previousTodayRef = useRef(today);

  // Midnight rollover: if the day picker was still on the old today, move it.
  useEffect(() => {
    const previous = previousTodayRef.current;
    previousTodayRef.current = today;
    if (previous === today) return;
    setDay((current) => (current === previous ? today : current));
  }, [today]);

  // Heatmap "Log for this day" request.
  useEffect(() => {
    if (!dayRequest) return;
    if (isValidDateKey(dayRequest.date) && dayRequest.date <= today) {
      setDay(dayRequest.date);
      setDayError(null);
      const input = document.getElementById("entry-date");
      input?.scrollIntoView?.({ behavior: "smooth", block: "center" });
      titleRef.current?.focus({ preventScroll: true });
    }
    // Only react to a new request (nonce), not midnight ticks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayRequest]);

  // Clear the little "Saved" tick shortly after a log.
  useEffect(() => {
    if (savedTick === 0) return;
    const timer = window.setTimeout(() => setSavedTick(0), 2200);
    return () => window.clearTimeout(timer);
  }, [savedTick]);

  const heading = day === today ? "Log today" : "Log an entry";

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedNotes = notes.trim();

    let titleProblem: string | null = null;
    if (!trimmedTitle) titleProblem = "Add a short title before logging.";
    else if (trimmedTitle.length > 160)
      titleProblem = "Keep the title to 160 characters or fewer.";
    setTitleError(titleProblem);

    let dayProblem: string | null = null;
    if (!isValidDateKey(day)) {
      dayProblem = "Choose a valid day on or before today.";
    } else if (day > today) {
      dayProblem = "You can’t log a future day — choose today or earlier.";
    }
    setDayError(dayProblem);

    if (titleProblem || dayProblem) {
      if (titleProblem) titleRef.current?.focus();
      else document.getElementById("entry-date")?.focus();
      return;
    }

    const safeMinutes = clampMinutes(minutes);
    const entry: DayEntry = {
      id: createId(),
      date: day,
      category,
      title: trimmedTitle,
      minutes: safeMinutes,
      notes: trimmedNotes,
      mood,
    };
    if (category === "DSA" && pattern) entry.pattern = pattern;

    onLog(entry);

    setTitle("");
    setNotes("");
    setPattern("");
    setTitleError(null);
    setDayError(null);
    setDay(today);
    setSavedTick((tick) => tick + 1);
    titleRef.current?.focus();
  };

  return (
    <section
      aria-labelledby="log-heading"
      className={cx(CARD, "relative overflow-hidden p-5 sm:p-6", className)}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-lime/30 blur-3xl"
      />
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
              Daily log
            </p>
            <h2
              id="log-heading"
              className="mt-1 font-serif text-[30px] leading-[1.05] tracking-tight text-ink sm:text-[34px]"
            >
              {heading}
            </h2>
          </div>
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-ink text-lime shadow-sm"
          >
            <NotebookPen className="h-[18px] w-[18px]" />
          </span>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          Twenty seconds to log it is enough. Future days stay locked —
          back-fill a missed one any time.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          {/* Category */}
          <div>
            <p className="text-xs font-semibold text-zinc-600">Category</p>
            <PillRadioGroup<Category>
              label="Category"
              value={category}
              options={CATEGORY_OPTIONS.map((option) => ({
                value: option.value,
                label: option.label,
                checkedClassName: "border-ink bg-ink text-lime shadow-sm",
                idleClassName:
                  "border-ink/10 bg-white/90 text-zinc-600 hover:border-ink/30 hover:text-ink",
              }))}
              onChange={setCategory}
              className="mt-2 gap-1.5 sm:gap-2"
              optionClassName="flex-1 basis-[calc(25%-0.5rem)] px-2 py-2 sm:flex-none sm:basis-auto sm:px-3.5"
            />
          </div>

          {/* Title */}
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="entry-title" className={LABEL_CLASS}>
                What did you do?
              </label>
              <span
                aria-hidden="true"
                className="text-[11px] tabular-nums text-zinc-600"
              >
                {title.length}/160
              </span>
            </div>
            <input
              ref={titleRef}
              id="entry-title"
              name="title"
              type="text"
              required
              value={title}
              maxLength={160}
              autoComplete="off"
              spellCheck={false}
              placeholder={TITLE_PLACEHOLDERS[category]}
              aria-invalid={titleError ? true : undefined}
              aria-describedby={titleError ? "entry-title-error" : undefined}
              onChange={(event) => {
                setTitle(event.target.value);
                if (titleError && event.target.value.trim()) setTitleError(null);
              }}
              className={cx(
                FIELD_CLASS,
                titleError &&
                  "border-red-400 bg-red-50/30 focus:border-red-500 focus:ring-red-500/10",
              )}
            />
            {titleError ? (
              <p
                id="entry-title-error"
                role="alert"
                className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-red-700"
              >
                {titleError}
              </p>
            ) : null}
          </div>

          {/* Pattern (DSA only) + Day */}
          <div
            className={cx(
              "grid gap-4",
              category === "DSA" ? "sm:grid-cols-2" : "sm:grid-cols-1",
            )}
          >
            {category === "DSA" ? (
              <div className="animate-rise">
                <label htmlFor="entry-pattern" className={LABEL_CLASS}>
                  Pattern
                </label>
                <select
                  id="entry-pattern"
                  name="pattern"
                  value={pattern}
                  onChange={(event) =>
                    setPattern(event.target.value as Pattern | "")
                  }
                  className={cx(FIELD_CLASS, "appearance-none pr-9 bg-select")}
                >
                  <option value="">No pattern</option>
                  {PATTERNS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div>
              <label htmlFor="entry-date" className={LABEL_CLASS}>
                Day
              </label>
              <input
                id="entry-date"
                name="date"
                type="date"
                value={day}
                max={today}
                aria-invalid={dayError ? true : undefined}
                aria-describedby={dayError ? "entry-date-error" : undefined}
                onChange={(event) => {
                  setDay(event.target.value);
                  if (dayError) setDayError(null);
                }}
                className={cx(
                  FIELD_CLASS,
                  "appearance-none",
                  dayError &&
                    "border-red-400 bg-red-50/30 focus:border-red-500 focus:ring-red-500/10",
                )}
              />
              {dayError ? (
                <p
                  id="entry-date-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-red-700"
                >
                  {dayError}
                </p>
              ) : (
                <p className="mt-1.5 flex items-center gap-1 text-[11px] text-zinc-600">
                  <CalendarDays className="h-3 w-3" aria-hidden="true" />
                  No future dates — back-fill a missed day instead.
                </p>
              )}
            </div>
          </div>

          {/* Minutes */}
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="entry-minutes" className={LABEL_CLASS}>
                Minutes
              </label>
              <output
                htmlFor="entry-minutes"
                className="rounded-full bg-lime/60 px-2.5 py-0.5 text-xs font-bold tabular-nums text-ink"
              >
                {minutes} min
              </output>
            </div>
            <input
              id="entry-minutes"
              name="minutes"
              type="range"
              min={5}
              max={240}
              step={5}
              value={minutes}
              aria-valuetext={`${minutes} minutes`}
              onChange={(event) =>
                setMinutes(clampMinutes(Number(event.target.value)))
              }
              className="mt-3 w-full cursor-pointer"
            />
            <div className="mt-1.5 flex items-center justify-between text-[10px] font-medium text-zinc-600">
              <span>5m</span>
              <span>4h</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {MINUTE_PRESETS.map((preset) => {
                const active = minutes === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMinutes(preset)}
                    className={cx(
                      "rounded-full border px-3 py-1 text-xs font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-white",
                      active
                        ? "border-ink bg-ink text-lime"
                        : "border-ink/10 bg-white text-zinc-600 hover:border-ink/30 hover:text-ink",
                    )}
                  >
                    {preset} min
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mood */}
          <div>
            <p className="text-xs font-semibold text-zinc-600">Mood</p>
            <PillRadioGroup<MoodString>
              label="Mood"
              value={String(mood) as MoodString}
              options={MOOD_OPTIONS}
              onChange={(next) =>
                setMood(Number(next) as DayEntry["mood"])
              }
              className="mt-2 gap-1.5 sm:gap-2"
              optionClassName="flex-1 basis-[calc(20%-0.4rem)] px-2 py-2 text-xs sm:flex-none sm:basis-auto sm:px-3.5 sm:text-[13px]"
            />
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="entry-notes" className={LABEL_CLASS}>
              Takeaway (optional)
            </label>
            <textarea
              id="entry-notes"
              name="notes"
              rows={2}
              value={notes}
              maxLength={1000}
              placeholder="One line you'd want to remember in a week"
              onChange={(event) => setNotes(event.target.value)}
              className={cx(FIELD_CLASS, "resize-y leading-relaxed")}
            />
          </div>

          {/* Submit */}
          <div className="flex flex-col gap-3 border-t border-ink/[0.06] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-1.5 text-xs text-zinc-600">
              <Flame className="h-3.5 w-3.5 text-moss" aria-hidden="true" />
              Small, real, repeated — that&rsquo;s the whole system.
            </p>
            <div className="flex items-center gap-3">
              {savedTick > 0 ? (
                <span
                  aria-hidden="true"
                  className="saved-tick inline-flex items-center gap-1 text-xs font-semibold text-moss"
                >
                  <Check className="h-3.5 w-3.5" />
                  Saved
                </span>
              ) : null}
              <button
                type="submit"
                className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-bold text-lime shadow-lift transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-white active:translate-y-px sm:w-auto"
              >
                Log entry
                <ArrowRight
                  className="h-4 w-4 transition group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
