import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Flame,
  Quote,
  Target,
  Trophy,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  activeDays,
  consistency,
  currentStreak,
  cvBullet,
  formatHours,
  formatMinutesLong,
  longestStreak,
  prettyDate,
  totalMinutes,
  type DayEntry,
} from "../lib/streak";
import { Heatmap } from "./Heatmap";
import { LogForm, type DayRequest } from "./LogForm";
import {
  CARD,
  CategoryPill,
  PatternPill,
  cx,
} from "./ui";

export interface TodayViewProps {
  entries: DayEntry[];
  demo: boolean;
  today: string;
  onLog: (entry: DayEntry) => void;
  notify: (message: string) => void;
  onViewEntries: () => void;
  dayRequest: DayRequest | null;
  onRequestDay: (date: string) => void;
}

interface StatCard {
  label: string;
  value: string;
  suffix?: string;
  hint: string;
  icon: LucideIcon;
  tint: string;
}

export function TodayView({
  entries,
  demo,
  today,
  onLog,
  notify,
  onViewEntries,
  dayRequest,
  onRequestDay,
}: TodayViewProps) {
  const streak = useMemo(() => currentStreak(entries, today), [entries, today]);
  const longest = useMemo(
    () => longestStreak(entries, today),
    [entries, today],
  );
  const active = useMemo(() => activeDays(entries, today), [entries, today]);
  const total = useMemo(() => totalMinutes(entries, today), [entries, today]);
  const last30 = useMemo(
    () => consistency(entries, 30, today),
    [entries, today],
  );
  const bullet = useMemo(() => cvBullet(entries, today), [entries, today]);

  const todayMinutes = useMemo(
    () =>
      entries
        .filter((entry) => entry.date === today)
        .reduce((sum, entry) => sum + entry.minutes, 0),
    [entries, today],
  );
  const todayLogged = todayMinutes > 0;

  const recent = useMemo(
    () =>
      [...entries]
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
        .slice(0, 5),
    [entries],
  );

  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (copiedTimer.current !== null)
        window.clearTimeout(copiedTimer.current);
    },
    [],
  );

  const handleCopy = async () => {
    try {
      if (
        typeof navigator === "undefined" ||
        !navigator.clipboard ||
        typeof navigator.clipboard.writeText !== "function"
      ) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(bullet);
      notify("CV bullet copied");
      setCopied(true);
      if (copiedTimer.current !== null)
        window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => {
        setCopied(false);
        copiedTimer.current = null;
      }, 2000);
    } catch {
      setCopied(false);
      notify("Couldn't copy — select the text instead.");
    }
  };

  const stats: StatCard[] = [
    {
      label: "Active days",
      value: String(active),
      suffix: active === 1 ? "day" : "days",
      hint: "days with at least one log",
      icon: CalendarDays,
      tint: "bg-lime/50 text-ink",
    },
    {
      label: "Focus logged",
      value: formatHours(total),
      hint: "all time, in this browser",
      icon: Clock,
      tint: "bg-sky-50 text-sky-700",
    },
    {
      label: "Last 30 days",
      value: `${last30}%`,
      hint: "days logged",
      icon: Target,
      tint: "bg-amber-50 text-amber-800",
    },
    {
      label: "Longest streak",
      value: String(longest),
      suffix: longest === 1 ? "day" : "days",
      hint: longest > 0 ? "personal best so far" : "your first run starts here",
      icon: Trophy,
      tint: "bg-emerald-50 text-emerald-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section
        aria-labelledby="hero-title"
        className="hero-panel relative isolate overflow-hidden rounded-[30px] bg-ink px-5 py-7 text-paper shadow-lift sm:px-9 sm:py-9"
      >
        <div
          aria-hidden="true"
          className="hero-glow pointer-events-none absolute inset-0 -z-10"
        />
        <div
          aria-hidden="true"
          className="hero-grid pointer-events-none absolute inset-0 -z-10 opacity-[0.35]"
        />

        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase leading-none tracking-[0.14em] text-lime">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                Today · {prettyDate(today)}
              </span>
              {demo ? (
                <span className="inline-flex items-center rounded-full border border-lime/30 bg-lime/10 px-3 py-1 text-[11px] font-semibold uppercase leading-none tracking-[0.14em] text-lime">
                  Demo data
                </span>
              ) : null}
            </div>

            <h1
              id="hero-title"
              className="mt-5 text-balance font-serif text-[46px] leading-[0.96] tracking-[-0.02em] sm:text-[62px] lg:text-[66px]"
            >
              You're on a{" "}
              <span className="whitespace-nowrap text-lime">{streak}-day streak</span>
            </h1>

            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-zinc-300">
              <span className="font-medium text-paper">
                {todayLogged
                  ? "Today is logged — streak secured."
                  : "Log today to keep it alive."}
              </span>{" "}
              <span className="text-zinc-400">
                Best streak: {longest} {longest === 1 ? "day" : "days"}
                {demo ? " · sample log below" : ""}.
                {streak === 0 && !todayLogged
                  ? " Day 1 starts with a single entry."
                  : ""}
              </span>
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={cx(
                    "h-1.5 w-1.5 rounded-full",
                    todayLogged ? "bg-lime" : "bg-zinc-500",
                  )}
                />
                {todayLogged
                  ? `${todayMinutes} min logged today`
                  : "Nothing logged today yet"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-zinc-600"
                />
                {active} active {active === 1 ? "day" : "days"} on record
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-end gap-6 lg:flex-col lg:items-end lg:gap-2 lg:border-l lg:border-white/10 lg:pl-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400 lg:text-right">
              Personal best
            </p>
            <p className="font-serif text-[56px] leading-none tracking-tight text-lime lg:text-right">
              {longest}
              <span className="ml-1.5 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
                {longest === 1 ? "day" : "days"}
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Stat cards */}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className={cx(
                CARD,
                "flex flex-col justify-between p-4 sm:p-5",
              )}
            >
              <dt className="flex items-center gap-2.5 text-xs font-semibold text-zinc-600">
                <span
                  aria-hidden="true"
                  className={cx(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                    stat.tint,
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                {stat.label}
              </dt>
              <dd className="mt-3">
                <span className="flex items-baseline gap-1.5">
                  <span className="font-serif text-[36px] leading-none tracking-tight text-ink">
                    {stat.value}
                  </span>
                  {stat.suffix ? (
                    <span className="text-xs font-semibold text-zinc-600">
                      {stat.suffix}
                    </span>
                  ) : null}
                </span>
                <span className="mt-1.5 block text-[11px] leading-snug text-zinc-600">
                  {stat.hint}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <Heatmap entries={entries} today={today} onRequestDay={onRequestDay} />

          {/* CV bullet */}
          <section
            aria-labelledby="cv-heading"
            className={cx(CARD, "relative overflow-hidden p-5 sm:p-6")}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-8 -right-4 text-[160px] leading-none text-ink/[0.035] select-none"
            >
              <Quote className="h-40 w-40" />
            </div>

            <div className="relative flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
                  Proof of work
                </p>
                <h2
                  id="cv-heading"
                  className="mt-1 font-serif text-[30px] leading-[1.05] tracking-tight text-ink sm:text-[34px]"
                >
                  CV bullet
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-white",
                  copied
                    ? "border-moss/30 bg-lime/40 text-ink"
                    : "border-ink/12 bg-white text-ink hover:border-ink/30 hover:bg-paper",
                )}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-moss" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Copy bullet
              </button>
            </div>

            <blockquote className="relative mt-4 rounded-2xl border border-ink/[0.06] bg-paper/80 px-4 py-4 text-[15px] font-medium leading-relaxed text-ink sm:px-5 sm:py-5 sm:text-base">
              {bullet}
            </blockquote>

            <p className="relative mt-3 text-xs leading-relaxed text-zinc-600">
              Generated from your real log, not a template.
            </p>
          </section>
        </div>

        <div className="min-w-0 space-y-6 lg:col-span-5">
          <LogForm
            today={today}
            onLog={onLog}
            dayRequest={dayRequest}
          />

          {/* Recent entries */}
          <section
            aria-labelledby="recent-heading"
            className={cx(CARD, "p-5 sm:p-6")}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
                  History
                </p>
                <h2
                  id="recent-heading"
                  className="mt-1 font-serif text-[30px] leading-[1.05] tracking-tight text-ink sm:text-[34px]"
                >
                  Recent entries
                </h2>
              </div>
              <span className="mt-1 shrink-0 rounded-full border border-ink/[0.07] bg-paper/80 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-zinc-600">
                {entries.length} total
              </span>
            </div>

            {recent.length > 0 ? (
              <ul className="mt-4 divide-y divide-ink/[0.055]">
                {recent.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[11px] font-semibold tabular-nums text-zinc-600">
                          {prettyDate(entry.date)}
                        </span>
                        <CategoryPill category={entry.category} />
                        {entry.pattern ? (
                          <PatternPill pattern={entry.pattern} />
                        ) : null}
                      </div>
                      <p className="mt-1 break-words text-sm font-medium leading-snug text-ink">
                        {entry.title}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-ink/[0.045] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-zinc-600">
                      {formatMinutesLong(entry.minutes)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-ink/15 bg-paper/60 px-4 py-6 text-center">
                <p className="text-sm font-medium text-ink">
                  No entries yet.
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                  Log your first session with the form above — it will show up
                  here and on the heatmap.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={onViewEntries}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-ink/12 bg-white px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-ink/30 hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-white"
            >
              View all entries
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
