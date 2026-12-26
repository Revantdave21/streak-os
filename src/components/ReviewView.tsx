import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileDown,
  Smile,
  Trophy,
} from "lucide-react";
import {
  CATEGORIES,
  addDays,
  formatMinutesLong,
  monthKey,
  monthSummary,
  prettyDate,
  startOfWeek,
  weekSummary,
  type DayEntry,
} from "../lib/streak";
import { renderReportPng } from "../lib/report";
import {
  CARD,
  CATEGORY_STYLES,
  CategoryPill,
  cx,
  downloadBlob,
} from "./ui";

export interface ReviewViewProps {
  entries: DayEntry[];
  today: string;
  notify: (message: string) => void;
}

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

function weekdayShort(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
  });
}

function weekdayLong(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "long",
  });
}

function dayOfMonth(date: string): number {
  return Number(date.slice(8, 10));
}

interface StatTileProps {
  label: string;
  value: string;
  suffix?: string;
  meta?: string;
  metaTone?: "moss" | "zinc";
  icon: typeof CalendarDays;
  tint: string;
}

function StatTile({
  label,
  value,
  suffix,
  meta,
  metaTone = "zinc",
  icon: Icon,
  tint,
}: StatTileProps) {
  return (
    <div className={cx(CARD, "flex flex-col p-4 sm:p-5")}>
      <dt className="flex items-center gap-2.5 text-xs font-semibold text-zinc-600">
        <span
          aria-hidden="true"
          className={cx(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
            tint,
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        {label}
      </dt>
      <dd className="mt-3 flex flex-1 flex-col justify-end">
        <span className="flex items-baseline gap-1.5">
          <span className="font-serif text-[32px] leading-none tracking-tight text-ink">
            {value}
          </span>
          {suffix ? (
            <span className="text-xs font-semibold text-zinc-600">
              {suffix}
            </span>
          ) : null}
        </span>
        {meta ? (
          <span
            className={cx(
              "mt-2 block text-[11px] font-medium leading-snug",
              metaTone === "moss" ? "text-moss" : "text-zinc-600",
            )}
          >
            {meta}
          </span>
        ) : null}
      </dd>
    </div>
  );
}

export function ReviewView({ entries, today, notify }: ReviewViewProps) {
  const currentWeekStart = startOfWeek(today);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(today));
  const [month, setMonth] = useState(() => monthKey(today));
  const [downloading, setDownloading] = useState(false);

  const previousTodayRef = useRef(today);
  useEffect(() => {
    const previous = previousTodayRef.current;
    previousTodayRef.current = today;
    if (previous === today) return;
    setWeekStart((current) =>
      current === startOfWeek(previous) ? startOfWeek(today) : current,
    );
    setMonth((current) =>
      current === monthKey(previous) ? monthKey(today) : current,
    );
  }, [today]);

  const summary = useMemo(
    () => weekSummary(entries, weekStart, today),
    [entries, weekStart, today],
  );

  const report = useMemo(
    () => monthSummary(entries, month, today),
    [entries, month, today],
  );

  const elapsedDays = summary.days.filter((day) => !day.isFuture).length;
  const isAtCurrentWeek = weekStart >= currentWeekStart;
  const maxDayMinutes = Math.max(1, ...summary.days.map((day) => day.minutes));
  const categoryTotal = CATEGORIES.reduce(
    (sum, category) => sum + summary.categoryMinutes[category],
    0,
  );
  const maxPatternCount = Math.max(
    1,
    ...summary.patterns.slice(0, 5).map((item) => item.count),
  );

  const goPreviousWeek = () => setWeekStart((current) => addDays(current, -7));
  const goNextWeek = () => {
    setWeekStart((current) => {
      const next = addDays(current, 7);
      return next > currentWeekStart ? currentWeekStart : next;
    });
  };

  const deltaMinutes = summary.deltaMinutes;
  const deltaFocusText =
    deltaMinutes > 0
      ? `+${formatMinutesLong(deltaMinutes)} vs last week`
      : deltaMinutes < 0
        ? `-${formatMinutesLong(Math.abs(deltaMinutes))} vs last week`
        : "0m vs last week";
  const deltaFocusTone: "moss" | "zinc" =
    deltaMinutes > 0 ? "moss" : "zinc";

  const deltaActive = summary.deltaActiveDays;
  const deltaActiveText =
    deltaActive > 0
      ? `+${deltaActive} vs last week`
      : deltaActive < 0
        ? `${deltaActive} vs last week`
        : "Same as last week";

  const handleMonthChange = (raw: string) => {
    const currentMonth = monthKey(today);
    if (MONTH_PATTERN.test(raw) && raw <= currentMonth) setMonth(raw);
    else setMonth(currentMonth);
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const targetMonth = MONTH_PATTERN.test(month) ? month : monthKey(today);
      const reportSummary = monthSummary(entries, targetMonth, today);
      const blob = await renderReportPng(reportSummary);
      downloadBlob(blob, `streakos-report-${reportSummary.month}.png`);
      notify("Report card downloaded.");
    } catch {
      notify("Couldn't create the report card in this browser.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss">
          Look back
        </p>
        <h1 className="font-serif text-[40px] leading-[1.02] tracking-tight text-ink sm:text-[48px]">
          Weekly review
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-zinc-600">
          {summary.headline}
        </p>
      </header>

      {/* Week navigator */}
      <div
        className={cx(
          CARD,
          "flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4",
        )}
      >
        <button
          type="button"
          aria-label="Previous week"
          onClick={goPreviousWeek}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white text-ink transition hover:border-ink/30 hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-white"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <p className="font-serif text-[22px] leading-tight tracking-tight text-ink sm:text-[26px]">
              {prettyDate(summary.days[0].date)} –{" "}
              {prettyDate(summary.days[summary.days.length - 1].date)}
            </p>
            {summary.isCurrentWeek ? (
              <span className="inline-flex items-center rounded-full bg-lime px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.12em] text-ink">
                This week
              </span>
            ) : null}
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
            Monday → Sunday
          </p>
        </div>

        <button
          type="button"
          aria-label="Next week"
          onClick={goNextWeek}
          disabled={isAtCurrentWeek}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white text-ink transition hover:border-ink/30 hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:border-ink/[0.06] disabled:bg-paper/60 disabled:text-zinc-300 disabled:hover:border-ink/[0.06] disabled:hover:bg-paper/60"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Summary cards */}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatTile
          label="Active days"
          value={`${summary.activeDays} of ${elapsedDays}`}
          meta={deltaActiveText}
          icon={CalendarDays}
          tint="bg-lime/50 text-ink"
        />
        <StatTile
          label="Focus"
          value={formatMinutesLong(summary.totalMinutes)}
          meta={deltaFocusText}
          metaTone={deltaFocusTone}
          icon={Clock}
          tint="bg-sky-50 text-sky-700"
        />
        <StatTile
          label="Mood average"
          value={summary.avgMood === null ? "—" : summary.avgMood.toFixed(1)}
          suffix={summary.avgMood === null ? undefined : "/ 5"}
          meta={
            summary.avgMood === null
              ? "No entries logged yet"
              : `Across ${summary.entriesCount} ${
                  summary.entriesCount === 1 ? "entry" : "entries"
                } this week`
          }
          icon={Smile}
          tint="bg-amber-50 text-amber-800"
        />
        <StatTile
          label="Best day"
          value={
            summary.bestDay
              ? formatMinutesLong(summary.bestDay.minutes)
              : "—"
          }
          meta={
            summary.bestDay
              ? prettyDate(summary.bestDay.date)
              : "Nothing logged yet"
          }
          icon={Trophy}
          tint="bg-emerald-50 text-emerald-700"
        />
      </dl>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Day bars */}
        <section
          aria-labelledby="day-bars-heading"
          className={cx(CARD, "p-5 sm:p-6 lg:col-span-7")}
        >
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
                Rhythm
              </p>
              <h2
                id="day-bars-heading"
                className="mt-1 font-serif text-[30px] leading-[1.05] tracking-tight text-ink"
              >
                Day by day
              </h2>
            </div>
            <span className="rounded-full border border-ink/[0.07] bg-paper/80 px-2.5 py-1 text-[11px] font-semibold text-zinc-600">
              {formatMinutesLong(summary.totalMinutes)} total
            </span>
          </div>

          <ul
            aria-label="Focus minutes per day, Monday to Sunday"
            className="mt-6 grid grid-cols-7 gap-1.5 sm:gap-3"
          >
            {summary.days.map((day) => {
              const heightPercent =
                day.active && day.minutes > 0
                  ? Math.max(8, Math.round((day.minutes / maxDayMinutes) * 100))
                  : 0;
              return (
                <li
                  key={day.date}
                  aria-label={`${weekdayLong(day.date)}: ${
                    day.isFuture
                      ? "upcoming"
                      : day.active
                        ? `${day.minutes} minutes logged`
                        : "nothing logged"
                  }`}
                  className={cx(
                    "flex flex-col items-center gap-2",
                    day.isFuture && "opacity-40",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cx(
                      "text-[11px] font-semibold tabular-nums leading-none",
                      day.minutes > 0
                        ? "text-ink"
                        : day.isFuture
                          ? "text-zinc-300"
                          : "text-zinc-600",
                    )}
                  >
                    {day.isFuture
                      ? "–"
                      : day.minutes > 0
                        ? `${day.minutes}m`
                        : "0m"}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cx(
                      "flex h-24 w-full max-w-[58px] items-end justify-center rounded-2xl bg-ink/[0.035] p-1.5 sm:h-32 sm:p-2",
                      day.isToday && "ring-2 ring-ink ring-offset-2 ring-offset-white",
                    )}
                  >
                    {day.active && day.minutes > 0 ? (
                      <span
                        className={cx(
                          "bar-grow w-full rounded-xl",
                          day.isToday ? "bg-ink" : "bg-lime-dark",
                        )}
                        style={{ height: `${heightPercent}%` }}
                      />
                    ) : null}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cx(
                      "text-[11px] font-semibold leading-none",
                      day.isToday ? "text-ink" : "text-zinc-600",
                    )}
                  >
                    {weekdayShort(day.date)}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cx(
                      "text-[10px] font-medium tabular-nums leading-none",
                      day.isToday ? "text-moss" : "text-zinc-600",
                    )}
                  >
                    {dayOfMonth(day.date)}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-ink/[0.06] pt-4 text-[11px] font-medium text-zinc-600">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-[3px] bg-lime-dark"
              />
              Logged
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-[3px] bg-ink"
              />
              Today
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-[3px] border border-dashed border-ink/30"
              />
              Rest / upcoming
            </span>
          </div>
        </section>

        {/* Category split + top patterns */}
        <div className="space-y-6 lg:col-span-5">
          <section
            aria-labelledby="category-split-heading"
            className={cx(CARD, "p-5 sm:p-6")}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
              Balance
            </p>
            <h2
              id="category-split-heading"
              className="mt-1 font-serif text-[30px] leading-[1.05] tracking-tight text-ink"
            >
              Category split
            </h2>

            {categoryTotal > 0 ? (
              <ul className="mt-5 space-y-4">
                {CATEGORIES.map((category) => {
                  const minutes = summary.categoryMinutes[category];
                  const share =
                    categoryTotal > 0
                      ? Math.round((minutes / categoryTotal) * 100)
                      : 0;
                  const style = CATEGORY_STYLES[category];
                  return (
                    <li key={category}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                          <span
                            aria-hidden="true"
                            className={cx("h-2 w-2 rounded-full", style.dot)}
                          />
                          {category}
                        </span>
                        <span className="text-xs font-medium tabular-nums text-zinc-600">
                          {formatMinutesLong(minutes)} · {share}%
                        </span>
                      </div>
                      <div
                        aria-hidden="true"
                        className="mt-2 h-2.5 overflow-hidden rounded-full bg-ink/[0.05]"
                      >
                        <div
                          className={cx(
                            "bar-grow h-full rounded-full",
                            style.bar,
                          )}
                          style={{
                            width: `${minutes > 0 ? Math.max(share, 3) : 0}%`,
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-ink/12 bg-paper/60 px-4 py-5 text-sm leading-relaxed text-zinc-600">
                No minutes logged this week yet — your category split will
                appear here once you start.
              </p>
            )}
          </section>

          <section
            aria-labelledby="patterns-heading"
            className={cx(CARD, "p-5 sm:p-6")}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
              DSA focus
            </p>
            <h2
              id="patterns-heading"
              className="mt-1 font-serif text-[30px] leading-[1.05] tracking-tight text-ink"
            >
              Top patterns
            </h2>

            {summary.patterns.length > 0 ? (
              <ol className="mt-5 space-y-2.5">
                {summary.patterns.slice(0, 5).map((item, index) => (
                  <li
                    key={item.pattern}
                    className="relative overflow-hidden rounded-xl border border-ink/[0.06] bg-paper/60 px-3 py-2.5"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 bg-lime/35"
                      style={{
                        width: `${Math.round(
                          (item.count / maxPatternCount) * 100,
                        )}%`,
                      }}
                    />
                    <span className="relative flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-ink text-[10px] font-bold tabular-nums text-lime">
                          {index + 1}
                        </span>
                        <span className="min-w-0 break-words text-sm font-medium text-ink">
                          {item.pattern}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-600 ring-1 ring-inset ring-ink/[0.06]">
                        ×{item.count}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-ink/12 bg-paper/60 px-4 py-5 text-sm leading-relaxed text-zinc-600">
                Tag DSA entries with a pattern to see your focus areas.
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Takeaways */}
      <section
        aria-labelledby="takeaways-heading"
        className={cx(CARD, "p-5 sm:p-6")}
      >
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
              Notes to self
            </p>
            <h2
              id="takeaways-heading"
              className="mt-1 font-serif text-[30px] leading-[1.05] tracking-tight text-ink"
            >
              Takeaways
            </h2>
          </div>
          {summary.takeaways.length > 0 ? (
            <span className="rounded-full border border-ink/[0.07] bg-paper/80 px-2.5 py-1 text-[11px] font-semibold text-zinc-600">
              {summary.takeaways.length}{" "}
              {summary.takeaways.length === 1 ? "note" : "notes"}
            </span>
          ) : null}
        </div>

        {summary.takeaways.length > 0 ? (
          <ul className="mt-5 grid gap-3 md:grid-cols-2">
            {summary.takeaways.map((item, index) => (
              <li
                key={`${item.date}-${item.title}-${index}`}
                className="rounded-2xl border border-ink/[0.06] bg-paper/70 p-4"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <CategoryPill category={item.category} />
                  <span className="text-[11px] font-semibold tabular-nums text-zinc-600">
                    {prettyDate(item.date)}
                  </span>
                  <span className="min-w-0 break-words text-xs font-semibold text-ink">
                    {item.title}
                  </span>
                </div>
                <p className="mt-2.5 border-l-2 border-lime-dark pl-3 text-sm leading-relaxed text-zinc-700">
                  {item.text}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-ink/12 bg-paper/60 px-4 py-5 text-sm leading-relaxed text-zinc-600">
            Add a takeaway when logging to build your weekly recap.
          </p>
        )}
      </section>

      {/* Monthly report card */}
      <section
        aria-labelledby="report-heading"
        className="hero-panel relative overflow-hidden rounded-3xl border border-white/10 p-5 text-paper sm:p-7"
      >
        <div aria-hidden="true" className="hero-glow pointer-events-none absolute inset-0 opacity-70" />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-lime">
              Shareable
            </p>
            <h2
              id="report-heading"
              className="mt-1 font-serif text-[32px] leading-[1.03] tracking-tight text-paper sm:text-[38px]"
            >
              Monthly report card
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-zinc-300">
              A 1200×630 card of your month — active days, focus hours,
              consistency, streak and the month heatmap. Saved straight to your
              device as a PNG.
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="sm:w-44">
                <label
                  htmlFor="report-month"
                  className="block text-xs font-semibold text-zinc-300"
                >
                  Report month
                </label>
                <input
                  id="report-month"
                  name="report-month"
                  type="month"
                  value={month}
                  max={monthKey(today)}
                  onChange={(event) => handleMonthChange(event.target.value)}
                  className="mt-1.5 block w-full rounded-xl border border-white/15 bg-ink/70 px-3 py-2.5 text-sm font-medium text-paper outline-none transition focus:border-lime focus:ring-4 focus:ring-lime/15 [color-scheme:dark]"
                />
              </div>
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                aria-busy={downloading || undefined}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-lime px-4 py-3 text-sm font-bold text-ink shadow-sm transition hover:bg-lime-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-2 focus-visible:ring-offset-ink disabled:cursor-wait disabled:opacity-70"
              >
                {downloading ? (
                  <span
                    aria-hidden="true"
                    className="spinner h-4 w-4 rounded-full border-2 border-ink/25 border-t-ink"
                  />
                ) : (
                  <FileDown className="h-4 w-4" aria-hidden="true" />
                )}
                Download report card
              </button>
            </div>

            <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-relaxed text-zinc-300">
              <span className="font-serif text-[22px] leading-none text-paper">
                {report.label}
              </span>
              <span className="text-paper/40" aria-hidden="true">
                ·
              </span>
              <span>
                {report.activeDays} active{" "}
                {report.activeDays === 1 ? "day" : "days"} of{" "}
                {report.elapsedDays}
              </span>
              <span className="text-paper/40" aria-hidden="true">
                ·
              </span>
              <span>{formatMinutesLong(report.totalMinutes)} focused</span>
              <span className="text-paper/40" aria-hidden="true">
                ·
              </span>
              <span>{report.consistency}% consistency</span>
            </p>
          </div>
        </div>
      </section>

      <p className="text-[11px] font-medium text-zinc-600">
        Weekly review covers Monday to Sunday. Future days never count.
      </p>
    </div>
  );
}
