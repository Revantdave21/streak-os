import { useEffect, useMemo, useState } from "react";
import {
  CATEGORIES,
  activeDays,
  addDays,
  clampMinutes,
  consistency,
  currentStreak,
  cvBullet,
  demoEntries,
  formatHours,
  heatmap,
  lastNDays,
  prettyDate,
  todayKey,
  totalMinutes,
  type Category,
  type DayEntry,
  type HeatLevel,
} from "./lib/streak";

const STORAGE_KEY = "streakos:v1";

const CATEGORY_STYLE: Record<Category, string> = {
  DSA: "bg-emerald-100 text-emerald-800",
  Learning: "bg-sky-100 text-sky-800",
  Project: "bg-violet-100 text-violet-800",
  Reading: "bg-amber-100 text-amber-800",
};

const HEAT_CLASS: Record<HeatLevel, string> = {
  0: "bg-[#E9EAE2]",
  1: "bg-[#CDEBC0]",
  2: "bg-[#A5D98F]",
  3: "bg-[#6FBF5E]",
  4: "bg-[#2F8F3E]",
};

function loadEntries(): { entries: DayEntry[]; demo: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { entries: demoEntries(), demo: true };
    const parsed = JSON.parse(raw) as { entries?: DayEntry[]; demo?: boolean };
    return { entries: Array.isArray(parsed.entries) ? parsed.entries : [], demo: !!parsed.demo };
  } catch {
    return { entries: demoEntries(), demo: true };
  }
}

export default function App() {
  const today = todayKey();
  const [{ entries, demo }, setState] = useState(loadEntries);

  const [category, setCategory] = useState<Category>("DSA");
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState(45);
  const [notes, setNotes] = useState("");
  const [mood, setMood] = useState<DayEntry["mood"]>(4);
  const [copied, setCopied] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ entries, demo }));
    } catch {
      /* storage unavailable — app still works in-memory */
    }
  }, [entries, demo]);

  const streak = useMemo(() => currentStreak(entries, today), [entries, today]);
  const days = useMemo(() => activeDays(entries), [entries]);
  const hours = useMemo(() => formatHours(totalMinutes(entries)), [entries]);
  const monthConsistency = useMemo(() => consistency(entries, 30, today), [entries, today]);
  const week = useMemo(() => lastNDays(entries, 7, today), [entries, today]);
  const weekMax = Math.max(60, ...week.map((d) => d.minutes));
  const cells = useMemo(() => heatmap(entries, 26, today), [entries, today]);
  const loggedToday = entries.some((e) => e.date === today);
  const recent = useMemo(
    () => [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
    [entries],
  );
  const bullet = useMemo(() => cvBullet(entries, today), [entries, today]);

  const save = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const entry: DayEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date: today,
      category,
      title: cleanTitle,
      minutes: clampMinutes(minutes),
      notes: notes.trim(),
      mood,
    };
    setState((s) => ({ entries: [entry, ...s.entries], demo: false }));
    setTitle("");
    setNotes("");
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  const remove = (id: string) =>
    setState((s) => ({ entries: s.entries.filter((e) => e.id !== id), demo: false }));

  const clearAll = () => setState({ entries: [], demo: false });

  const copyBullet = async () => {
    try {
      await navigator.clipboard.writeText(bullet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `streakos-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-20 pt-8 sm:px-8">
      {/* Header */}
      <header className="animate-rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-lime shadow-soft">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M12 2c1 3.5-2.5 4.8-2.5 8a2.5 2.5 0 0 0 5 0c0-1-.5-1.8-.5-1.8S17 9.5 17 13a5 5 0 1 1-10 0c0-4.5 4-6.5 5-11Z" fill="currentColor" />
              </svg>
            </span>
            <span className="text-lg font-extrabold tracking-tight">StreakOS</span>
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-500 shadow-soft">
              {prettyDate(today)}
            </span>
          </div>
          <h1 className="mt-5 max-w-xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            Daily progress, <span className="font-serif font-normal italic">made visible.</span>
          </h1>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-zinc-600">
            One honest entry a day — DSA, learning, building, reading. Small, consistent,
            and impossible to argue with in an interview.
          </p>
        </div>

        <div className="rounded-3xl bg-ink px-6 py-5 text-white shadow-lift">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-lime">Current streak</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-5xl font-extrabold tabular-nums">{streak}</span>
            <span className="text-sm text-zinc-400">{streak === 1 ? "day" : "days"}</span>
          </div>
          <div className="mt-1 text-xs text-zinc-400">
            {loggedToday ? "Today is logged. See you tomorrow." : "Log today to keep it alive."}
          </div>
        </div>
      </header>

      {demo && entries.length > 0 && (
        <div className="animate-rise mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-soft">
          <span>
            <strong>Demo data</strong> is loaded so you can see the design working. Your real
            streak starts the moment you clear this and log today.
          </span>
          <button
            onClick={clearAll}
            className="ml-auto rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-white transition hover:opacity-85 active:scale-[0.97]"
          >
            Clear demo, start Day 1
          </button>
        </div>
      )}

      {/* Stats */}
      <section className="animate-rise mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4" style={{ animationDelay: "60ms" }}>
        <Stat label="Active days" value={String(days)} hint="days with ≥1 entry" />
        <Stat label="Total focus" value={hours} hint="across all categories" />
        <Stat label="Last 30 days" value={`${monthConsistency}%`} hint="consistency" />
        <Stat
          label="This week"
          value={`${week.filter((d) => d.minutes > 0).length}/7`}
          hint="days logged"
        />
      </section>

      <div className="mt-3 grid gap-3 lg:grid-cols-5">
        {/* Left: heatmap + week chart */}
        <div className="space-y-3 lg:col-span-3">
          <section className="animate-rise rounded-3xl bg-white p-5 shadow-soft sm:p-6" style={{ animationDelay: "120ms" }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Last 6 months</h2>
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                Less
                {[0, 1, 2, 3, 4].map((l) => (
                  <span key={l} className={`heat-cell h-3 w-3 rounded-[4px] ${HEAT_CLASS[l as HeatLevel]}`} />
                ))}
                More
              </div>
            </div>
            <div className="scroll-fade mt-4 overflow-x-auto pb-1">
              <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]">
                {cells.map((cell) => (
                  <div
                    key={cell.date}
                    title={`${prettyDate(cell.date)} — ${cell.minutes ? `${cell.minutes} min` : "no entry"}`}
                    className={`heat-cell h-3.5 w-3.5 rounded-[4px] ${HEAT_CLASS[cell.level]} ${
                      cell.isToday ? "ring-2 ring-ink ring-offset-1" : ""
                    }`}
                  />
                ))}
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-zinc-500">
              Every filled square is a day you showed up. Recruiters don&apos;t need to read
              your diary — the pattern speaks.
            </p>
          </section>

          <section className="animate-rise rounded-3xl bg-white p-5 shadow-soft sm:p-6" style={{ animationDelay: "180ms" }}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">This week</h2>
              <span className="text-xs text-zinc-500">{formatHours(week.reduce((s, d) => s + d.minutes, 0))} total</span>
            </div>
            <div className="mt-5 flex h-32 items-end gap-2.5">
              {week.map((d, i) => (
                <div key={d.date} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[10px] font-medium tabular-nums text-zinc-400">
                    {d.minutes ? `${d.minutes}m` : ""}
                  </span>
                  <div className="flex h-24 w-full items-end">
                    <div
                      className={`bar-grow w-full rounded-t-lg ${d.date === today ? "bg-ink" : "bg-[#A5D98F]"}`}
                      style={{
                        height: `${Math.max(3, (d.minutes / weekMax) * 100)}%`,
                        animationDelay: `${i * 50}ms`,
                      }}
                    />
                  </div>
                  <span className={`text-[11px] ${d.date === today ? "font-bold text-ink" : "text-zinc-500"}`}>
                    {prettyDate(d.date).split(" ")[0]}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* CV bullet */}
          <section className="animate-rise rounded-3xl bg-white p-5 shadow-soft sm:p-6" style={{ animationDelay: "240ms" }}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold">Your CV bullet — auto-generated</h2>
              <button
                onClick={() => void copyBullet()}
                className="rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-white transition hover:opacity-85 active:scale-[0.97]"
              >
                {copied ? "Copied ✓" : "Copy"}
              </button>
            </div>
            <p className="mt-3 rounded-2xl bg-paper px-4 py-3 text-sm leading-relaxed text-zinc-700">• {bullet}</p>
            <p className="mt-2 text-xs text-zinc-500">Updates itself from your real entries. Paste it under your skills section.</p>
          </section>
        </div>

        {/* Right: today form + recent */}
        <div className="space-y-3 lg:col-span-2">
          <section className="animate-rise rounded-3xl bg-white p-5 shadow-soft sm:p-6" style={{ animationDelay: "150ms" }}>
            <h2 className="text-sm font-bold">{loggedToday ? "Log more for today" : "Log today"}</h2>

            <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Category">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  role="tab"
                  aria-selected={category === c}
                  onClick={() => setCategory(c)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-[0.97] ${
                    category === c ? "bg-ink text-white shadow-soft" : "bg-paper text-zinc-600 hover:bg-zinc-200/70"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <label className="mt-5 block text-xs font-semibold text-zinc-500" htmlFor="title">
              {category === "DSA" ? "Problem (name + pattern)" : category === "Project" ? "What did you build / ship?" : category === "Reading" ? "What did you read?" : "What did you learn?"}
            </label>
            <input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
              placeholder={
                category === "DSA"
                  ? "e.g. Merge Intervals — intervals pattern"
                  : category === "Project"
                    ? "e.g. Fixed auth bug + wrote tests"
                    : category === "Reading"
                      ? "e.g. Finished chapter 3, notes copied"
                      : "e.g. SQL window functions — practice set"
              }
              className="mt-1.5 w-full rounded-2xl border border-zinc-200 bg-paper px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-ink focus:bg-white focus:ring-4 focus:ring-lime/40"
            />

            <div className="mt-5 flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-500" htmlFor="minutes">
                Time spent
              </label>
              <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-bold tabular-nums">{minutes} min</span>
            </div>
            <input
              id="minutes"
              type="range"
              min={5}
              max={240}
              step={5}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              className="mt-2 w-full"
              style={{ "--fill": `${((minutes - 5) / 235) * 100}%` } as React.CSSProperties}
            />

            <label className="mt-5 block text-xs font-semibold text-zinc-500" htmlFor="notes">
              One-line takeaway <span className="font-normal text-zinc-400">(optional, but gold in 3 months)</span>
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="The trick, the mistake, the link to revisit…"
              className="mt-1.5 w-full resize-none rounded-2xl border border-zinc-200 bg-paper px-4 py-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-ink focus:bg-white focus:ring-4 focus:ring-lime/40"
            />

            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500">Mood</span>
              <div className="flex gap-1">
                {([1, 2, 3, 4, 5] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMood(m)}
                    aria-label={`Mood ${m}`}
                    className={`h-8 w-8 rounded-full text-xs font-bold transition active:scale-90 ${
                      mood === m ? "bg-ink text-lime" : "bg-paper text-zinc-500 hover:bg-zinc-200/70"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={save}
              disabled={!title.trim()}
              className="mt-6 w-full rounded-2xl bg-ink py-3.5 text-sm font-bold text-white shadow-soft transition hover:opacity-90 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-30"
            >
              {justSaved ? "Logged ✓ — streak updated" : loggedToday ? "Add another entry" : "Log today → keep the streak"}
            </button>
          </section>

          <section className="animate-rise rounded-3xl bg-white p-5 shadow-soft sm:p-6" style={{ animationDelay: "210ms" }}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Recent entries</h2>
              {entries.length > 0 && (
                <button onClick={exportJson} className="text-xs font-semibold text-zinc-500 transition hover:text-ink">
                  Export JSON ↓
                </button>
              )}
            </div>
            {recent.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-zinc-200 px-4 py-8 text-center">
                <p className="text-sm font-semibold">No entries yet</p>
                <p className="mx-auto mt-1 max-w-[240px] text-xs leading-relaxed text-zinc-500">
                  Your first square is one log away. It takes 20 seconds.
                </p>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-zinc-100">
                {recent.map((e) => (
                  <li key={e.id} className="group flex items-start gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${CATEGORY_STYLE[e.category]}`}>
                          {e.category}
                        </span>
                        <span className="text-[11px] text-zinc-400">{prettyDate(e.date)} · {e.minutes}m</span>
                        {e.date === today && (
                          <span className="rounded-full bg-lime px-2 py-0.5 text-[10px] font-bold text-ink">today</span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-sm font-medium text-ink" title={e.title}>
                        {e.title}
                      </p>
                      {e.notes && <p className="truncate text-xs text-zinc-500" title={e.notes}>{e.notes}</p>}
                    </div>
                    <button
                      onClick={() => remove(e.id)}
                      aria-label={`Delete ${e.title}`}
                      className="rounded-full p-1.5 text-zinc-300 opacity-0 transition hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {futureHint(entries, today) && (
              <p className="mt-2 text-xs text-zinc-400">{futureHint(entries, today)}</p>
            )}
            <p className="mt-3 border-t border-zinc-100 pt-3 text-[11px] leading-relaxed text-zinc-400">
              Stored only in your browser (localStorage). Export JSON weekly as a backup —
              that file is your proof of work.
            </p>
          </section>
        </div>
      </div>

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
        <span>
          StreakOS · Built for placement season · <span className="text-zinc-600">20 seconds a day beats 20 hours once.</span>
        </span>
        <span>
          {prettyDate(addDays(today, -30))} → {prettyDate(today)}
        </span>
      </footer>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-soft transition duration-200 hover:-translate-y-0.5 hover:shadow-lift">
      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">{label}</div>
      <div className="mt-1.5 text-3xl font-extrabold tabular-nums tracking-tight">{value}</div>
      <div className="mt-0.5 text-xs text-zinc-500">{hint}</div>
    </div>
  );
}

function futureHint(entries: DayEntry[], today: string): string | null {
  if (!entries.length) return null;
  const latest = [...entries].sort((a, b) => b.date.localeCompare(a.date))[0].date;
  if (latest < today) {
    const gap = daysBetween(latest, today);
    return gap > 1 ? `Last entry ${gap} days ago — today is a fresh start, not a failure.` : null;
  }
  return null;
}

function daysBetween(a: string, b: string): number {
  const parse = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d).getTime();
  };
  return Math.round((parse(b) - parse(a)) / 86_400_000);
}
