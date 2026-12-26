import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  Angry,
  Check,
  Frown,
  Laugh,
  Meh,
  Smile,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Category, DayEntry, HeatLevel, Pattern } from "../lib/streak";
import { cx } from "./ui-helpers";

export { cx };

/* -------------------------------------------------------------------------- */
/* Shared visual tokens                                                       */
/* -------------------------------------------------------------------------- */

export const CARD =
  "rounded-3xl border border-ink/[0.07] bg-white/85 shadow-soft backdrop-blur-[2px]";

export const CATEGORY_STYLES: Record<
  Category,
  { chip: string; dot: string; bar: string; soft: string; text: string }
> = {
  DSA: {
    chip: "bg-emerald-50 text-emerald-800 ring-emerald-600/15",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
    soft: "bg-emerald-50",
    text: "text-emerald-700",
  },
  Learning: {
    chip: "bg-sky-50 text-sky-800 ring-sky-600/15",
    dot: "bg-sky-500",
    bar: "bg-sky-500",
    soft: "bg-sky-50",
    text: "text-sky-700",
  },
  Project: {
    chip: "bg-violet-50 text-violet-800 ring-violet-600/15",
    dot: "bg-violet-500",
    bar: "bg-violet-500",
    soft: "bg-violet-50",
    text: "text-violet-700",
  },
  Reading: {
    chip: "bg-amber-50 text-amber-900 ring-amber-600/15",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
    soft: "bg-amber-50",
    text: "text-amber-800",
  },
};

export const MOOD_META: Record<
  DayEntry["mood"],
  { label: string; icon: LucideIcon }
> = {
  1: { label: "Rough", icon: Angry },
  2: { label: "Low", icon: Frown },
  3: { label: "Okay", icon: Meh },
  4: { label: "Good", icon: Smile },
  5: { label: "Great", icon: Laugh },
};

export const MOOD_VALUES: Array<DayEntry["mood"]> = [1, 2, 3, 4, 5];

/** Heat levels 0 → 4: rest day, then quartile-like bands of focus minutes. */
export const HEAT_COLORS: Record<HeatLevel, string> = {
  0: "#E8EAE1",
  1: "#E1F6B3",
  2: "#C7F07C",
  3: "#9BE815",
  4: "#2F6B3F",
};

export const HEAT_LEVELS: HeatLevel[] = [0, 1, 2, 3, 4];

export const HEAT_RANGES: Record<HeatLevel, { short: string; long: string }> = {
  0: { short: "0m", long: "Rest day (0m)" },
  1: { short: "≤30m", long: "Light (1–30m)" },
  2: { short: "≤75m", long: "Steady (31–75m)" },
  3: { short: "≤140m", long: "Strong (76–140m)" },
  4: { short: "141m+", long: "Deep (141m+)" },
};

/* -------------------------------------------------------------------------- */
/* Small presentational atoms                                                */
/* -------------------------------------------------------------------------- */

export function CategoryPill({
  category,
  className,
}: {
  category: Category;
  className?: string;
}) {
  const style = CATEGORY_STYLES[category];
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-4 ring-1 ring-inset",
        style.chip,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cx("h-1.5 w-1.5 rounded-full", style.dot)}
      />
      {category}
    </span>
  );
}

export function PatternPill({
  pattern,
  className,
}: {
  pattern: Pattern;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center rounded-md bg-ink/[0.05] px-1.5 py-0.5 text-[11px] font-medium leading-4 text-zinc-600 ring-1 ring-inset ring-ink/[0.06]",
        className,
      )}
    >
      {pattern}
    </span>
  );
}

export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cx(
        "text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-600",
        className,
      )}
    >
      {children}
    </p>
  );
}

/* -------------------------------------------------------------------------- */
/* Radio groups (WAI-ARIA radiogroup with roving tabindex + arrow keys)       */
/* -------------------------------------------------------------------------- */

export interface RadioOption<T extends string> {
  value: T;
  label: ReactNode;
  ariaLabel?: string;
  checkedClassName?: string;
  idleClassName?: string;
}

interface PillRadioGroupProps<T extends string> {
  label: string;
  value: T;
  options: Array<RadioOption<T>>;
  onChange: (value: T) => void;
  className?: string;
  optionClassName?: string;
  checkedClassName?: string;
  idleClassName?: string;
  /** Minimal tab stop behaviour when the group itself is in a toolbar. */
  compact?: boolean;
}

export function PillRadioGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  optionClassName,
  checkedClassName = "border-ink bg-ink text-paper shadow-sm",
  idleClassName = "border-ink/10 bg-white/80 text-zinc-600 hover:border-ink/25 hover:text-ink",
  compact = false,
}: PillRadioGroupProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const focusOption = (index: number) => {
    const count = options.length;
    if (count === 0) return;
    const next = ((index % count) + count) % count;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        focusOption(index + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        focusOption(index - 1);
        break;
      case "Home":
        event.preventDefault();
        focusOption(0);
        break;
      case "End":
        event.preventDefault();
        focusOption(options.length - 1);
        break;
      default:
        break;
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx(
        "flex flex-wrap items-center",
        compact ? "gap-1" : "gap-1.5",
        className,
      )}
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={option.ariaLabel}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cx(
              "inline-flex items-center justify-center gap-1.5 rounded-full border text-[13px] font-semibold leading-none transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper",
              compact ? "px-3 py-1.5" : "px-3.5 py-2",
              optionClassName,
              checked
                ? cx(checkedClassName, option.checkedClassName)
                : cx(idleClassName, option.idleClassName),
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Toast                                                                      */
/* -------------------------------------------------------------------------- */

export interface ToastState {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function ToastViewport({
  toast,
  onDismiss,
}: {
  toast: ToastState | null;
  onDismiss: (id: number) => void;
}) {
  if (!toast) return null;
  const toastId = toast.id;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex justify-center px-4 print:hidden">
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="toast-enter pointer-events-auto flex max-w-[min(92vw,580px)] items-center gap-3 rounded-2xl border border-white/10 bg-ink px-4 py-3 text-sm font-medium text-paper shadow-lift"
      >
        <span className="min-w-0 text-pretty">{toast.message}</span>
        {toast.actionLabel && toast.onAction ? (
          <button
            type="button"
            onClick={() => {
              const run = toast.onAction;
              onDismiss(toastId);
              run?.();
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-lime px-2.5 py-1.5 text-xs font-bold text-ink transition hover:bg-lime-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
          >
            {toast.actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Confirm dialog (role="alertdialog", focus trap, Escape/overlay cancel)     */
/* -------------------------------------------------------------------------- */

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  onConfirm: () => void;
  onCancel: () => void;
}

const FOCUSABLE_SELECTOR = [
  "button:not([disabled])",
  "[href]",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "danger",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const handleDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    };
    document.addEventListener("keydown", handleDocumentKeyDown);
    cancelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", handleDocumentKeyDown);
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [open, onCancel]);

  if (!open) return null;

  const getFocusable = (): HTMLElement[] => {
    const root = dialogRef.current;
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
      return;
    }
    if (event.key !== "Tab") return;
    const items = getFocusable();
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    const inside = dialogRef.current?.contains(active) ?? false;
    if (event.shiftKey) {
      if (!inside || active === first) {
        event.preventDefault();
        last.focus();
      }
    } else if (!inside || active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="dialog-backdrop fixed inset-0 z-[80] flex items-end justify-center bg-ink/45 p-4 backdrop-blur-[2px] sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={handleKeyDown}
        className="dialog-panel w-full max-w-md rounded-3xl border border-ink/[0.08] bg-paper p-6 shadow-lift"
      >
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className={cx(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset",
              tone === "danger"
                ? "bg-red-50 text-red-700 ring-red-600/15"
                : "bg-lime/40 text-ink ring-ink/10",
            )}
          >
            {tone === "danger" ? (
              <AlertTriangle className="h-5 w-5" />
            ) : (
              <Sparkles className="h-5 w-5" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="font-serif text-[28px] leading-[1.08] tracking-tight text-ink"
            >
              {title}
            </h2>
            <div
              id={descriptionId}
              className="mt-2 text-sm leading-relaxed text-zinc-600"
            >
              {description}
            </div>
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center rounded-full border border-ink/15 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-ink/30 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={cx(
              "inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-paper",
              tone === "danger"
                ? "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-700"
                : "bg-ink text-lime hover:bg-zinc-800 focus-visible:ring-ink",
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Entry helpers shared by views                                              */
/* -------------------------------------------------------------------------- */

export function sortNewestFirst(entries: DayEntry[]): DayEntry[] {
  return [...entries].sort((a, b) =>
    a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
  );
}

export interface DayGroup {
  date: string;
  entries: DayEntry[];
  minutes: number;
}

export function groupByDate(entries: DayEntry[]): DayGroup[] {
  const groups = new Map<string, DayEntry[]>();
  for (const entry of entries) {
    const bucket = groups.get(entry.date);
    if (bucket) bucket.push(entry);
    else groups.set(entry.date, [entry]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([date, list]) => ({
      date,
      entries: [...list].sort((a, b) => b.minutes - a.minutes),
      minutes: list.reduce((sum, entry) => sum + entry.minutes, 0),
    }));
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(
  text: string,
  filename: string,
  mime = "application/json",
): void {
  downloadBlob(new Blob([text], { type: `${mime};charset=utf-8` }), filename);
}

/** Small success tick used in buttons when an action just completed. */
export function DoneTick() {
  return <Check className="h-4 w-4" aria-hidden="true" />;
}
