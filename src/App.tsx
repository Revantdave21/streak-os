import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { currentStreak, prettyDate, todayKey, type DayEntry } from "./lib/streak";
import {
  loadState,
  loadView,
  saveState,
  saveView,
  type View,
} from "./lib/storage";
import { Shell } from "./components/Shell";
import { Notices } from "./components/Notices";
import { TodayView } from "./components/TodayView";
import { ReviewView } from "./components/ReviewView";
import { EntriesView, type ConfirmRequest } from "./components/EntriesView";
import {
  ConfirmDialog,
  ToastViewport,
  type ToastState,
} from "./components/ui";
import type { DayRequest } from "./components/LogForm";

interface ToastOptions {
  actionLabel?: string;
  onAction?: () => void;
}

const TOAST_MS = 4500;
const TOAST_WITH_ACTION_MS = 7000;

export default function App() {
  // Boot once from storage. `loadState` never throws; it falls back to demo
  // data and reports an issue when storage is unavailable or corrupt.
  const [boot] = useState(() => loadState());
  const [entries, setEntries] = useState<DayEntry[]>(boot.entries);
  const [demo, setDemo] = useState<boolean>(boot.demo);
  const [storageIssue, setStorageIssue] = useState<string | null>(boot.issue);
  const [saveFailed, setSaveFailed] = useState<boolean>(!boot.available);

  const [view, setView] = useState<View>(() => loadView());
  const [today, setToday] = useState<string>(() => todayKey());

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastSeq = useRef(0);

  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const [dayRequest, setDayRequest] = useState<DayRequest | null>(null);
  const dayRequestNonce = useRef(0);

  /* ------------------------------------------------------------------ */
  /* Today ticker: keep the day fresh across midnight and tab sleep.    */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    const refresh = () => {
      const next = todayKey();
      setToday((current) => (current === next ? current : next));
    };
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    refresh();
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  /* ------------------------------------------------------------------ */
  /* Persist every entries/demo change.                                  */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    const ok = saveState(entries, demo);
    setSaveFailed(!ok);
  }, [entries, demo]);

  /* ------------------------------------------------------------------ */
  /* Toasts: newest replaces the old one and restarts the timer.        */
  /* ------------------------------------------------------------------ */
  const dismissToast = useCallback((id: number) => {
    setToast((current) => (current && current.id === id ? null : current));
  }, []);

  const notify = useCallback((message: string, options?: ToastOptions) => {
    toastSeq.current += 1;
    setToast({
      id: toastSeq.current,
      message,
      actionLabel: options?.actionLabel,
      onAction: options?.onAction,
    });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const duration = toast.onAction ? TOAST_WITH_ACTION_MS : TOAST_MS;
    const timer = window.setTimeout(() => {
      setToast((current) => (current && current.id === toast.id ? null : current));
    }, duration);
    return () => window.clearTimeout(timer);
  }, [toast]);

  /* ------------------------------------------------------------------ */
  /* Navigation                                                          */
  /* ------------------------------------------------------------------ */
  const navigate = useCallback((next: View) => {
    setView(next);
    saveView(next);
  }, []);

  /* ------------------------------------------------------------------ */
  /* Entry actions                                                       */
  /* ------------------------------------------------------------------ */
  const handleLog = useCallback(
    (entry: DayEntry) => {
      const demoWasActive = demo;
      const nextEntries = demoWasActive ? [entry] : [entry, ...entries];
      const streak = currentStreak(nextEntries, today);
      const dayPart =
        entry.date !== today ? ` for ${prettyDate(entry.date)}` : "";
      const message = `Logged ${entry.minutes}m of ${entry.category}${dayPart} — ${streak}-day streak.${
        demoWasActive ? " Demo data cleared." : ""
      }`;
      setEntries(nextEntries);
      setDemo(false);
      notify(message);
    },
    [demo, entries, notify, today],
  );

  const handleClearDemo = useCallback(() => {
    setEntries([]);
    setDemo(false);
    notify("Demo data cleared.");
  }, [notify]);

  const handleDelete = useCallback(
    (id: string): boolean => {
      const index = entries.findIndex((entry) => entry.id === id);
      if (index === -1) return false;
      const removed = entries[index];
      setEntries(entries.filter((entry) => entry.id !== id));
      notify("Entry deleted.", {
        actionLabel: "Undo",
        onAction: () => {
          setEntries((current) => {
            if (current.some((entry) => entry.id === removed.id)) return current;
            const restored = [...current];
            restored.splice(Math.min(index, restored.length), 0, removed);
            return restored;
          });
        },
      });
      return true;
    },
    [entries, notify],
  );

  const handleImport = useCallback(
    (imported: DayEntry[]) => {
      setEntries(imported);
      setDemo(false);
      notify(`Imported ${imported.length} entries.`);
    },
    [notify],
  );

  const handleResetAll = useCallback(() => {
    setEntries([]);
    setDemo(false);
    notify("All entries deleted.");
  }, [notify]);

  const requestConfirm = useCallback((config: ConfirmRequest) => {
    setConfirm(config);
  }, []);

  const handleConfirm = useCallback(() => {
    const pending = confirm;
    setConfirm(null);
    if (pending) pending.onConfirm();
  }, [confirm]);

  const handleCancelConfirm = useCallback(() => {
    setConfirm(null);
  }, []);

  const handleRequestDay = useCallback(
    (date: string) => {
      dayRequestNonce.current += 1;
      setDayRequest({ date, nonce: dayRequestNonce.current });
    },
    [],
  );

  const notices = useMemo(
    () => (
      <Notices
        demo={demo}
        onClearDemo={handleClearDemo}
        storageIssue={storageIssue}
        onDismissIssue={() => setStorageIssue(null)}
        saveFailed={saveFailed}
      />
    ),
    [demo, handleClearDemo, storageIssue, saveFailed],
  );

  return (
    <>
      <Shell view={view} today={today} onNavigate={navigate} notices={notices}>
        {view === "today" ? (
          <TodayView
            entries={entries}
            demo={demo}
            today={today}
            onLog={handleLog}
            notify={notify}
            onViewEntries={() => navigate("entries")}
            dayRequest={dayRequest}
            onRequestDay={handleRequestDay}
          />
        ) : null}

        {view === "review" ? (
          <ReviewView entries={entries} today={today} notify={notify} />
        ) : null}

        {view === "entries" ? (
          <EntriesView
            entries={entries}
            demo={demo}
            today={today}
            onDelete={handleDelete}
            onImport={handleImport}
            onResetAll={handleResetAll}
            onViewToday={() => navigate("today")}
            notify={notify}
            requestConfirm={requestConfirm}
          />
        ) : null}
      </Shell>

      <ToastViewport toast={toast} onDismiss={dismissToast} />

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.title ?? ""}
        description={confirm?.description ?? null}
        confirmLabel={confirm?.confirmLabel ?? "Confirm"}
        cancelLabel={confirm?.cancelLabel}
        tone={confirm?.tone}
        onConfirm={handleConfirm}
        onCancel={handleCancelConfirm}
      />
    </>
  );
}
