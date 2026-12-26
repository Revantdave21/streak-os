import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { CalendarDays, SquarePen } from "lucide-react";
import {
  addDays,
  formatMinutesLong,
  heatmapWeeks,
  lastNDays,
  prettyDateLong,
  type DayEntry,
  type HeatCell,
} from "../lib/streak";
import {
  CARD,
  CategoryPill,
  HEAT_COLORS,
  HEAT_LEVELS,
  HEAT_RANGES,
  PatternPill,
  cx,
} from "./ui";

export interface HeatmapProps {
  entries: DayEntry[];
  today: string;
  /** Called when the user asks to pre-fill the log form for a past day. */
  onRequestDay?: (date: string) => void;
}

const WEEKDAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""] as const;

function formatMonthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(year, monthNumber - 1, 1).toLocaleDateString(undefined, {
    month: "short",
  });
}

function weekdayShort(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
  });
}

function dayNumber(date: string): number {
  return Number(date.slice(8, 10));
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function")
      return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const listener = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener?.("change", listener);
    return () => query.removeEventListener?.("change", listener);
  }, []);
  return reduced;
}

export function Heatmap({ entries, today, onRequestDay }: HeatmapProps) {
  const weeks = useMemo(() => heatmapWeeks(entries, 26, today), [entries, today]);

  const countsByDate = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      if (entry.date > today) continue;
      counts.set(entry.date, (counts.get(entry.date) ?? 0) + 1);
    }
    return counts;
  }, [entries, today]);

  const cellDates = useMemo(() => {
    const dates = new Set<string>();
    for (const week of weeks) {
      for (const cell of week.days) {
        if (cell) dates.add(cell.date);
      }
    }
    return dates;
  }, [weeks]);

  const orderedDates = useMemo(
    () => Array.from(cellDates).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    [cellDates],
  );
  const firstDate = orderedDates[0] ?? today;
  const lastDate = orderedDates[orderedDates.length - 1] ?? today;

  const monthLabels = useMemo(() => {
    const labels: Array<{ weekIndex: number; month: string; text: string }> =
      [];
    for (let index = 0; index < weeks.length; index += 1) {
      const month = weeks[index].start.slice(0, 7);
      const previousMonth =
        index > 0 ? weeks[index - 1].start.slice(0, 7) : null;
      if (month === previousMonth) continue;
      const previous = labels[labels.length - 1];
      let weekIndex = index;
      if (previous && weekIndex - previous.weekIndex < 2) {
        weekIndex = previous.weekIndex + 2;
      }
      if (weekIndex >= weeks.length) continue;
      if (weeks[weekIndex].start.slice(0, 7) !== month) continue;
      labels.push({ weekIndex, month, text: formatMonthLabel(month) });
    }
    return labels;
  }, [weeks]);

  const [selected, setSelected] = useState<string>(() => today);
  const previousTodayRef = useRef(today);

  // If the day rolls over at midnight, follow today only when the user was
  // still sitting on today's cell.
  useEffect(() => {
    const previousToday = previousTodayRef.current;
    previousTodayRef.current = today;
    if (previousToday === today) return;
    setSelected((current) => (current === previousToday ? today : current));
  }, [today]);

  const selectedDate = cellDates.has(selected) ? selected : today;
  const selectedIsToday = selectedDate === today;

  const dayEntries = useMemo(
    () => entries.filter((entry) => entry.date === selectedDate),
    [entries, selectedDate],
  );
  const dayMinutes = useMemo(
    () => dayEntries.reduce((sum, entry) => sum + entry.minutes, 0),
    [dayEntries],
  );

  const recent = useMemo(() => lastNDays(entries, 7, today), [entries, today]);
  const recentMax = useMemo(
    () => Math.max(1, ...recent.map((day) => day.minutes)),
    [recent],
  );

  const reducedMotion = usePrefersReducedMotion();
  const cellRefs = useRef(new Map<string, HTMLButtonElement>());

  const selectDate = (date: string) => {
    if (!cellDates.has(date)) return;
    setSelected(date);
    cellRefs.current.get(date)?.focus();
  };

  const handleCellKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    date: string,
  ) => {
    let target: string | null = null;
    switch (event.key) {
      case "ArrowLeft":
        target = addDays(date, -7);
        break;
      case "ArrowRight":
        target = addDays(date, 7);
        break;
      case "ArrowUp":
        target = addDays(date, -1);
        break;
      case "ArrowDown":
        target = addDays(date, 1);
        break;
      case "Home":
        target = today;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (!target) return;
    if (target < firstDate || target > lastDate) return;
    selectDate(target);
  };

  const describeCell = (cell: HeatCell): string => {
    const dateLabel = prettyDateLong(cell.date);
    if (cell.minutes <= 0) return `${dateLabel} — no activity`;
    const count = countsByDate.get(cell.date) ?? 0;
    return `${dateLabel} — ${cell.minutes} min logged in ${count} ${
      count === 1 ? "entry" : "entries"
    }`;
  };

  const gridColumns = `26px repeat(${Math.max(weeks.length, 1)}, minmax(0, 1fr))`;

  return (
    <section
      aria-labelledby="heatmap-title"
      className={cx(CARD, "min-w-0 p-5 sm:p-6")}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
            Consistency
          </p>
          <h2
            id="heatmap-title"
            className="mt-1 font-serif text-[30px] leading-[1.05] tracking-tight text-ink sm:text-[34px]"
          >
            Activity — last 26 weeks
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/[0.07] bg-paper/80 px-2.5 py-1 text-[11px] font-medium text-zinc-600">
          <CalendarDays className="h-3.5 w-3.5 text-zinc-600" aria-hidden="true" />
          Mon-first weeks
        </span>
      </div>

      <div className="-mx-1 mt-5 min-w-0 overflow-x-auto px-1 pb-1">
        <div
          role="group"
          aria-label="Daily activity heatmap"
          className="min-w-[728px] sm:min-w-[540px]"
        >
          <div
            className="grid gap-[3px]"
            style={{ gridTemplateColumns: gridColumns }}
          >
            {monthLabels.map((label) => (
              <span
                key={label.month}
                className="whitespace-nowrap pb-1.5 pl-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600"
                style={{ gridColumn: label.weekIndex + 2, gridRow: 1 }}
              >
                {label.text}
              </span>
            ))}

            {WEEKDAY_LABELS.map((label, dayIndex) => (
              <Fragment key={dayIndex}>
                {label ? (
                  <span
                    className="flex items-center pr-1.5 text-[10px] font-medium leading-none text-zinc-600"
                    style={{ gridColumn: 1, gridRow: dayIndex + 2 }}
                  >
                    {label}
                  </span>
                ) : null}
                {weeks.map((week, weekIndex) => {
                  const cell = week.days[dayIndex];
                  if (!cell) {
                    return (
                      <span
                        key={`empty-${weekIndex}-${dayIndex}`}
                        aria-hidden="true"
                        style={{
                          gridColumn: weekIndex + 2,
                          gridRow: dayIndex + 2,
                        }}
                      />
                    );
                  }
                  const isSelected = cell.date === selectedDate;
                  const description = describeCell(cell);
                  return (
                    <button
                      key={cell.date}
                      ref={(node) => {
                        if (node) cellRefs.current.set(cell.date, node);
                        else cellRefs.current.delete(cell.date);
                      }}
                      type="button"
                      aria-label={description}
                      title={description}
                      aria-pressed={isSelected}
                      tabIndex={isSelected ? 0 : -1}
                      data-level={cell.level}
                      data-date={cell.date}
                      onClick={() => selectDate(cell.date)}
                      onKeyDown={(event) =>
                        handleCellKeyDown(event, cell.date)
                      }
                      className={cx(
                        "heat-cell relative block aspect-square w-full cursor-pointer rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-white",
                        cell.isToday && "heat-cell-today",
                        isSelected && "heat-cell-selected",
                      )}
                      style={{
                        gridColumn: weekIndex + 2,
                        gridRow: dayIndex + 2,
                        backgroundColor: HEAT_COLORS[cell.level],
                      }}
                    />
                  );
                })}
              </Fragment>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-medium text-zinc-600">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
          Less
        </span>
        {HEAT_LEVELS.map((level) => (
          <span
            key={level}
            className="inline-flex items-center gap-1.5"
            title={HEAT_RANGES[level].long}
          >
            <span
              aria-hidden="true"
              className="h-3.5 w-3.5 rounded-[4px] ring-1 ring-inset ring-ink/[0.06]"
              style={{ backgroundColor: HEAT_COLORS[level] }}
            />
            <span className="tabular-nums text-zinc-600">
              {HEAT_RANGES[level].short}
            </span>
          </span>
        ))}
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
          More
        </span>
      </div>

      {/* Selected-day detail panel */}
      <div
        aria-labelledby="selected-day-heading"
        className="mt-5 rounded-2xl border border-ink/[0.06] bg-paper/75 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
              Selected day
            </p>
            <h3
              id="selected-day-heading"
              className="mt-1 font-serif text-[25px] leading-[1.1] tracking-tight text-ink"
            >
              {prettyDateLong(selectedDate)}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedIsToday ? (
              <span className="inline-flex items-center rounded-full bg-lime px-2.5 py-1 text-[11px] font-bold leading-none text-ink">
                Today
              </span>
            ) : null}
            {dayMinutes > 0 ? (
              <span className="inline-flex items-center rounded-full border border-ink/[0.08] bg-white px-2.5 py-1 text-[11px] font-semibold leading-none text-ink">
                {dayMinutes} min logged
              </span>
            ) : null}
            {!selectedIsToday && onRequestDay ? (
              <button
                type="button"
                onClick={() => onRequestDay(selectedDate)}
                className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-white px-2.5 py-1 text-[11px] font-semibold leading-none text-ink transition hover:border-ink/35 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
              >
                <SquarePen className="h-3 w-3" aria-hidden="true" />
                Log for this day
              </button>
            ) : null}
          </div>
        </div>

        {dayEntries.length > 0 ? (
          <ul className="mt-4 space-y-2">
            {dayEntries.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-ink/[0.05] bg-white/90 px-3 py-2"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <CategoryPill category={entry.category} />
                  {entry.pattern ? (
                    <PatternPill pattern={entry.pattern} />
                  ) : null}
                  <span className="min-w-0 break-words text-sm font-medium text-ink">
                    {entry.title}
                  </span>
                </div>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-zinc-600">
                  {formatMinutesLong(entry.minutes)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm leading-relaxed text-zinc-600">
            Nothing logged on this day.
          </p>
        )}
      </div>

      {/* Last 7 days */}
      <div className="mt-6 border-t border-ink/[0.06] pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="text-sm font-semibold text-ink">Last 7 days</h3>
          <span className="text-[11px] font-medium text-zinc-600">
            minutes logged per day
          </span>
        </div>
        <ul
          aria-label="Last 7 days of focus"
          className="mt-3 grid grid-cols-7 gap-1.5 sm:gap-3"
        >
          {recent.map((day) => {
            const active = day.minutes > 0;
            const isToday = day.date === today;
            const heightPercent = active
              ? Math.max(8, Math.round((day.minutes / recentMax) * 100))
              : 0;
            return (
              <li
                key={day.date}
                aria-label={`${prettyDateLong(day.date)}: ${
                  active ? `${day.minutes} minutes logged` : "no activity"
                }`}
                className="flex min-w-0 flex-col items-center gap-1.5"
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    "text-[11px] font-semibold tabular-nums",
                    active ? "text-ink" : "text-zinc-300",
                  )}
                >
                  {active ? day.minutes : "0"}
                </span>
                <span
                  aria-hidden="true"
                  className="flex h-24 w-full items-end justify-center rounded-xl bg-ink/[0.035] p-1"
                >
                  {active ? (
                    <span
                      className={cx(
                        "w-full rounded-lg",
                        isToday ? "bg-ink" : "bg-lime-dark",
                        reducedMotion ? "" : "bar-grow",
                      )}
                      style={{ height: `${heightPercent}%` }}
                    />
                  ) : null}
                </span>
                <span
                  aria-hidden="true"
                  className={cx(
                    "flex flex-col items-center gap-0.5 text-[10px] font-semibold leading-none sm:flex-row sm:gap-1",
                    isToday ? "text-ink" : "text-zinc-600",
                  )}
                >
                  <span className="uppercase tracking-[0.06em]">
                    {isToday ? "Today" : weekdayShort(day.date)}
                  </span>
                  <span className="tabular-nums text-zinc-600">
                    {dayNumber(day.date)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
