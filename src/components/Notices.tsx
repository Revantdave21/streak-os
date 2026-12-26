import { AlertTriangle, Sparkles, X } from "lucide-react";

export interface NoticesProps {
  demo: boolean;
  onClearDemo: () => void;
  storageIssue: string | null;
  onDismissIssue: () => void;
  saveFailed: boolean;
}

const SAVE_FAILURE_MESSAGE =
  "Storage is unavailable — changes stay in this tab only. Export a backup before closing.";

export function Notices({
  demo,
  onClearDemo,
  storageIssue,
  onDismissIssue,
  saveFailed,
}: NoticesProps) {
  if (!demo && !storageIssue && !saveFailed) return null;

  return (
    <div className="mb-5 space-y-2.5">
      {demo ? (
        <section
          aria-label="Demo data"
          className="animate-rise flex flex-col gap-3 rounded-2xl border border-lime-dark/50 bg-[#EFFAD0] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5"
        >
          <p className="flex items-start gap-2.5 text-sm leading-relaxed text-ink sm:items-center">
            <Sparkles
              className="mt-0.5 h-4 w-4 shrink-0 text-moss sm:mt-0"
              aria-hidden="true"
            />
            <span>
              You're viewing sample data — 30 demo entries show how StreakOS
              works.
            </span>
          </p>
          <button
            type="button"
            onClick={onClearDemo}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-full bg-ink px-4 py-2 text-xs font-bold text-lime shadow-sm transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[#EFFAD0] sm:self-auto"
          >
            Clear demo &amp; start Day 1
          </button>
        </section>
      ) : null}

      {storageIssue || saveFailed ? (
        <section
          role="alert"
          aria-label="Storage notice"
          className="animate-rise rounded-2xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-amber-950 sm:px-5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-1 text-sm leading-relaxed">
              {storageIssue ? <p>{storageIssue}</p> : null}
              {saveFailed ? <p>{SAVE_FAILURE_MESSAGE}</p> : null}
            </div>
            {storageIssue ? (
              <button
                type="button"
                onClick={onDismissIssue}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-900/15 bg-white/70 px-3 py-1 text-xs font-semibold text-amber-950 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800 focus-visible:ring-offset-2 focus-visible:ring-offset-amber-50"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                Dismiss
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
