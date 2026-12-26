import type { ReactNode } from "react";
import {
  CalendarDays,
  CalendarRange,
  Flame,
  History,
  ListTodo,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { View } from "../lib/storage";
import { prettyDate } from "../lib/streak";
import { cx } from "./ui-helpers";

export interface ShellProps {
  view: View;
  today: string;
  onNavigate: (view: View) => void;
  notices?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ view: View; label: string; icon: LucideIcon }> = [
  { view: "today", label: "Today", icon: ListTodo },
  { view: "review", label: "Review", icon: CalendarRange },
  { view: "entries", label: "Entries", icon: History },
];

export function Shell({
  view,
  today,
  onNavigate,
  notices,
  children,
}: ShellProps) {
  return (
    <div className="relative flex min-h-screen flex-col">
      <a
        href="#main"
        className="skip-link inline-flex items-center rounded-full bg-ink px-4 py-2 text-sm font-semibold text-lime shadow-lift"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-ink/[0.06] bg-paper/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3 sm:px-6 lg:px-8">
          <div className="order-1 flex min-w-0 flex-1 items-center gap-2.5 sm:flex-none">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-ink text-lime shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
            >
              <Flame className="h-[18px] w-[18px]" strokeWidth={2.2} />
            </span>
            <span className="font-serif text-[26px] leading-none tracking-tight text-ink">
              StreakOS
            </span>
            <span
              aria-hidden="true"
              className="ml-1 hidden translate-y-[1px] rounded-full bg-ink/[0.06] px-1.5 py-0.5 font-sans text-[9px] font-bold uppercase leading-none tracking-[0.14em] text-zinc-600 lg:inline-block"
            >
              v2
            </span>
          </div>

          <nav
            aria-label="Primary"
            className="order-3 -mx-1 flex w-full items-center gap-1 rounded-full border border-ink/[0.06] bg-white/70 p-1 shadow-sm sm:order-2 sm:mx-0 sm:ml-3 sm:w-auto"
          >
            {NAV_ITEMS.map((item) => {
              const active = item.view === view;
              const Icon = item.icon;
              return (
                <button
                  key={item.view}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => onNavigate(item.view)}
                  className={cx(
                    "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold leading-5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper sm:flex-none",
                    active
                      ? "bg-ink text-lime shadow-sm"
                      : "text-zinc-600 hover:bg-ink/[0.05] hover:text-ink",
                  )}
                >
                  <Icon
                    className="h-3.5 w-3.5"
                    strokeWidth={2.2}
                    aria-hidden="true"
                  />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="order-2 ml-auto flex items-center gap-2 text-xs font-medium text-zinc-600 sm:order-3">
            <CalendarDays
              className="h-3.5 w-3.5 text-zinc-600"
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">{prettyDate(today)}</span>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-5 sm:px-6 sm:pt-7 lg:px-8">
        {notices}
        <main id="main" tabIndex={-1} className="outline-none">
          {children}
        </main>
      </div>

      <footer className="mt-auto border-t border-ink/[0.06] bg-paper/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs leading-relaxed text-zinc-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="max-w-md text-pretty">
            Your log lives in this browser only. Export a backup to move it.
          </p>
          <p className="flex items-center gap-2">
            <span className="hidden text-zinc-300 sm:inline" aria-hidden="true">
              ·
            </span>
            <a
              href="https://github.com/revantdave21"
              target="_blank"
              rel="noreferrer noopener"
              className="font-medium text-zinc-600 underline decoration-zinc-300 decoration-1 underline-offset-4 transition hover:text-ink hover:decoration-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 rounded"
            >
              Built by Revant Dave
            </a>
            <span className="text-zinc-300" aria-hidden="true">
              ·
            </span>
            <span>local-first, no account</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
