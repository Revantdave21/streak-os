import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { prettyDate, prettyDateLong } from "../lib/streak";

/* -------------------------------------------------------------------------- */
/* Fixed clock: Saturday, December 26, 2026, 10:00 local time                 */
/* -------------------------------------------------------------------------- */

const TODAY = "2026-12-26";
const YESTERDAY = "2026-12-25";
const STORAGE_KEY = "streakos:v1";
const UI_KEY = "streakos:ui";

interface StoredState {
  entries: Array<Record<string, unknown>>;
  demo: boolean;
}

function stored(): StoredState | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as StoredState) : null;
}

function storedView(): unknown {
  const raw = localStorage.getItem(UI_KEY);
  return raw ? JSON.parse(raw) : null;
}

/** The toast is the only live "status" region (form <output>s also have role=status). */
function getToast(): HTMLElement {
  const el = document.querySelector<HTMLElement>(
    '[role="status"][aria-live="polite"]',
  );
  if (!el) throw new Error("Expected a toast to be visible");
  return el;
}

async function waitForToast(text: string | RegExp): Promise<HTMLElement> {
  await waitFor(() => expect(getToast()).toHaveTextContent(text));
  return getToast();
}

function seedEntries(entries: Array<Record<string, unknown>>, demo = false): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ entries, demo }));
}

function makeEntry(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "seed-1",
    date: TODAY,
    category: "DSA",
    title: "Seed entry",
    minutes: 30,
    notes: "",
    mood: 4,
    ...overrides,
  };
}

let consoleError: ReturnType<typeof vi.spyOn>;
let createObjectURL: ReturnType<typeof vi.fn>;
let revokeObjectURL!: ReturnType<typeof vi.fn>;
let anchorClick: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // Only Date is faked so timers (toasts, animations) stay real and
  // user-event behaves normally.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 26, 10, 0, 0));

  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

  // jsdom does not implement object URLs or navigation; stub them so download
  // flows are observable and never fall through to "not implemented" errors.
  createObjectURL = vi.fn(() => "blob:streakos-test-url");
  revokeObjectURL = vi.fn();
  Object.defineProperty(URL, "createObjectURL", {
    value: createObjectURL,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    value: revokeObjectURL,
    configurable: true,
    writable: true,
  });
  anchorClick = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});

  // Clipboard API for the CV bullet copy.
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
    configurable: true,
  });
});

afterEach(() => {
  vi.useRealTimers();
  const calls = consoleError.mock.calls;
  consoleError.mockRestore();
  anchorClick.mockRestore();
  if (calls.length > 0) {
    throw new Error(
      `Unexpected console.error output during test:\n${calls
        .map((args: unknown[]) => args.map(String).join(" "))
        .join("\n")}`,
    );
  }
});

/* -------------------------------------------------------------------------- */
/* 1. First visit                                                             */
/* -------------------------------------------------------------------------- */

describe("first visit and demo data", () => {
  it("shows the demo banner, 30 demo entries, a 15-day streak, a heatmap, and saves state", () => {
    render(<App />);

    const banner = screen.getByRole("region", { name: "Demo data" });
    expect(banner).toHaveTextContent(/30 demo entries/);
    expect(
      within(banner).getByRole("button", { name: /Clear demo & start Day 1/i }),
    ).toBeInTheDocument();

    const hero = screen.getByRole("heading", { level: 1 });
    expect(hero).toHaveTextContent("15-day streak");
    expect(screen.getByText(/Best streak: 15 days/)).toBeInTheDocument();

    const heatmap = screen.getByRole("group", {
      name: "Daily activity heatmap",
    });
    expect(within(heatmap).getAllByRole("button").length).toBeGreaterThan(150);
    expect(
      within(heatmap).getByRole("button", {
        name: `${prettyDateLong(YESTERDAY)} — 40 min logged in 1 entry`,
      }),
    ).toBeInTheDocument();
    expect(
      within(heatmap).getByRole("button", {
        name: `${prettyDateLong(TODAY)} — no activity`,
      }),
    ).toHaveAttribute("aria-pressed", "true");

    const data = stored();
    expect(data).not.toBeNull();
    expect(data?.demo).toBe(true);
    expect(data?.entries).toHaveLength(30);
  });
});

/* -------------------------------------------------------------------------- */
/* 2. Logging today from demo state                                            */
/* -------------------------------------------------------------------------- */

describe("logging entries", () => {
  it("logging a valid today entry replaces demo data", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(
      screen.getByLabelText("What did you do?"),
      "Solved LRU cache with a doubly linked list",
    );
    await user.click(screen.getByRole("button", { name: /Log entry/i }));

    // The demo log is discarded, so the toast reports the streak of the real
    // log only (today's single entry = a 1-day streak).
    const toast = await waitForToast(
      "Logged 45m of DSA — 1-day streak. Demo data cleared.",
    );
    expect(toast).toBeInTheDocument();

    expect(
      screen.queryByRole("region", { name: "Demo data" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "1-day streak",
    );

    const data = stored();
    expect(data?.demo).toBe(false);
    expect(data?.entries).toHaveLength(1);
    expect(data?.entries[0]).toMatchObject({
      date: TODAY,
      category: "DSA",
      title: "Solved LRU cache with a doubly linked list",
      minutes: 45,
      mood: 4,
    });
    expect(data?.entries[0]).not.toHaveProperty("pattern");
  });

  it("validates an empty title inline, marks the field invalid, keeps focus, and saves nothing", async () => {
    const user = userEvent.setup();
    render(<App />);

    const title = screen.getByLabelText("What did you do?");
    await user.click(screen.getByRole("button", { name: /Log entry/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Add a short title before logging.");
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(title).toHaveFocus();

    const data = stored();
    expect(data?.demo).toBe(true);
    expect(data?.entries).toHaveLength(30);
  });

  it("back-dates a yesterday DSA entry with a pattern; non-DSA entries omit pattern", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(
      screen.getByLabelText("What did you do?"),
      "Binary search on a rotated array",
    );
    await user.selectOptions(
      screen.getByLabelText("Pattern"),
      "Binary Search",
    );
    fireEvent.change(screen.getByLabelText("Day"), {
      target: { value: YESTERDAY },
    });
    await user.click(screen.getByRole("button", { name: /Log entry/i }));

    await waitForToast(
      `Logged 45m of DSA for ${prettyDate(YESTERDAY)} — 1-day streak. Demo data cleared.`,
    );

    let data = stored()!;
    expect(data.demo).toBe(false);
    expect(data.entries).toHaveLength(1);
    expect(data.entries[0]).toMatchObject({
      date: YESTERDAY,
      category: "DSA",
      title: "Binary search on a rotated array",
      pattern: "Binary Search",
      minutes: 45,
    });

    // Log a non-DSA entry for today; the Pattern select is hidden for it.
    const categoryGroup = screen.getByRole("radiogroup", { name: "Category" });
    await user.click(within(categoryGroup).getByRole("radio", { name: "Learning" }));
    expect(screen.queryByLabelText("Pattern")).not.toBeInTheDocument();

    await user.type(
      screen.getByLabelText("What did you do?"),
      "Read DDIA chapter 4",
    );
    await user.click(screen.getByRole("button", { name: /Log entry/i }));

    await waitFor(() => {
      expect(stored()?.entries).toHaveLength(2);
    });
    data = stored()!;
    const learning = data.entries.find((e) => e.title === "Read DDIA chapter 4")!;
    expect(learning).toMatchObject({
      date: TODAY,
      category: "Learning",
    });
    expect(learning).not.toHaveProperty("pattern");
    // Yesterday + today = a 2-day streak in the real log.
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "2-day streak",
    );
    await waitForToast(/Logged 45m of Learning — 2-day streak/);
  });
});

/* -------------------------------------------------------------------------- */
/* 5. Review view                                                              */
/* -------------------------------------------------------------------------- */

describe("review view", () => {
  it("navigates with aria-current, shows the weekly headline, and moves between weeks", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Review" }));
    expect(screen.getByRole("button", { name: "Review" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Today" })).not.toHaveAttribute(
      "aria-current",
      "page",
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Weekly review" }),
    ).toBeInTheDocument();

    // This week: Mon Dec 21 – Sun Dec 27, with 5 of 6 elapsed days logged.
    expect(screen.getByText("This week")).toBeInTheDocument();
    expect(
      screen.getByText(/5 of 6 days logged · .* focused/),
    ).toBeInTheDocument();
    const next = screen.getByRole("button", { name: "Next week" });
    expect(next).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Previous week" }));
    expect(screen.queryByText("This week")).not.toBeInTheDocument();
    expect(
      screen.getByText((content) => {
        const normalized = content.replace(/\s+/g, " ").trim();
        return (
          normalized ===
          `${prettyDate("2026-12-14")} – ${prettyDate("2026-12-20")}`
        );
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next week" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Next week" }));
    expect(screen.getByText("This week")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next week" })).toBeDisabled();

    // Month report controls.
    const monthInput = screen.getByLabelText("Report month");
    expect(monthInput).toHaveValue("2026-12");
    expect(monthInput).toHaveAttribute("max", "2026-12");
    expect(
      screen.getByRole("button", { name: /Download report card/i }),
    ).toBeInTheDocument();
  });
});

/* -------------------------------------------------------------------------- */
/* 7. Entries view                                                             */
/* -------------------------------------------------------------------------- */

describe("entries view", () => {
  it("lists entries and filters by category, pattern, empty state, and clear", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Entries" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "All entries" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/30 entries · .* logged/)).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /^Delete entry: / }),
    ).toHaveLength(30);

    // Category filter.
    const filterGroup = screen.getByRole("radiogroup", {
      name: "Filter by category",
    });
    await user.click(within(filterGroup).getByRole("radio", { name: "Reading" }));
    expect(within(filterGroup).getByRole("radio", { name: "Reading" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    const readingRows = document.querySelectorAll("li[data-entry-id]");
    expect(readingRows.length).toBeGreaterThan(0);
    expect(readingRows.length).toBeLessThan(30);
    readingRows.forEach((row) => {
      expect(row).toHaveAttribute("data-category", "Reading");
    });

    // Back to All + pattern filter.
    await user.click(within(filterGroup).getByRole("radio", { name: "All" }));
    expect(document.querySelectorAll("li[data-entry-id]")).toHaveLength(30);

    const patternSelect = screen.getByLabelText("Filter by pattern");
    await user.selectOptions(patternSelect, "Arrays & Hashing");
    const patternRows = Array.from(document.querySelectorAll("li[data-entry-id]"));
    expect(patternRows.length).toBeGreaterThan(0);
    expect(patternRows.length).toBeLessThan(30);
    patternRows.forEach((row) => {
      expect(row).toHaveTextContent("Arrays & Hashing");
    });

    // Combine with a category that has no matches for that pattern.
    await user.click(within(filterGroup).getByRole("radio", { name: "Project" }));
    expect(
      screen.getByText("No entries match these filters."),
    ).toBeInTheDocument();
    expect(document.querySelectorAll("li[data-entry-id]")).toHaveLength(0);

    // Clear filters from the empty state.
    const clearButtons = screen.getAllByRole("button", { name: "Clear filters" });
    await user.click(clearButtons[clearButtons.length - 1]);
    expect(document.querySelectorAll("li[data-entry-id]")).toHaveLength(30);
    expect(within(filterGroup).getByRole("radio", { name: "All" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(patternSelect).toHaveValue("All patterns");
  });
});

/* -------------------------------------------------------------------------- */
/* 14. Storage failures                                                        */
/* -------------------------------------------------------------------------- */

describe("storage resilience", () => {
  it("recovers from corrupt saved JSON with demo data and a dismissible notice", async () => {
    const user = userEvent.setup();
    localStorage.setItem(STORAGE_KEY, "{ this is not valid json");

    render(<App />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(/isn't valid JSON/);
    expect(screen.getByRole("region", { name: "Demo data" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "15-day streak",
    );

    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    // The app repaired storage with the fallback demo state.
    const data = stored();
    expect(data?.entries).toHaveLength(30);
    expect(data?.demo).toBe(true);
  });

  it("recovers when localStorage.getItem throws, showing the storage-unavailable notice", async () => {
    const getItem = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("SecurityError: storage denied");
      });

    try {
      render(<App />);
    } finally {
      getItem.mockRestore();
    }

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(/storage is unavailable/i);
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "15-day streak",
    );
    // Storage reads fail, but the in-memory demo log still renders the heatmap.
    expect(
      screen.getAllByRole("button", {
        name: new RegExp(`^${prettyDateLong(YESTERDAY)}`),
      }).length,
    ).toBeGreaterThan(0);
  });
});

/* -------------------------------------------------------------------------- */
/* 15. View persistence                                                        */
/* -------------------------------------------------------------------------- */

describe("view persistence", () => {
  it("stores the active view in streakos:ui, restores it on remount, and falls back to Today for invalid values", async () => {
    const user = userEvent.setup();
    const first = render(<App />);

    await user.click(screen.getByRole("button", { name: "Review" }));
    expect(storedView()).toEqual({ view: "review" });
    first.unmount();

    render(<App />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Weekly review" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Review" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    cleanup();
    localStorage.setItem(UI_KEY, JSON.stringify({ view: "bogus" }));
    render(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "15-day streak",
    );
    expect(screen.getByRole("button", { name: "Today" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

/* -------------------------------------------------------------------------- */
/* 6. Report card download                                                     */
/* -------------------------------------------------------------------------- */

describe("report card download", () => {
  it("shows a friendly error toast when no 2D canvas context is available", async () => {
    const user = userEvent.setup();
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    // Simulate browsers (or blocked canvases) where no 2D context is available.
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => null,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    try {
      localStorage.setItem(UI_KEY, JSON.stringify({ view: "review" }));
      render(<App />);

      const download = screen.getByRole("button", {
        name: "Download report card",
      });
      await user.click(download);

      await waitForToast("Couldn't create the report card in this browser.");
      expect(download).toBeEnabled();
      expect(createObjectURL).not.toHaveBeenCalled();
      expect(anchorClick).not.toHaveBeenCalled();
    } finally {
      HTMLCanvasElement.prototype.getContext = originalGetContext;
    }
  });

  it("draws the report card to a PNG blob and downloads streakos-report-YYYY-MM.png", async () => {
    const user = userEvent.setup();
    const downloads: Array<{ download: string; href: string }> = [];
    anchorClick.mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push({ download: this.download, href: this.href });
    });

    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    const originalToBlob = HTMLCanvasElement.prototype.toBlob;
    const drawn: string[] = [];
    const context = new Proxy({} as Record<string, unknown>, {
      get(target, prop) {
        if (prop in target) return target[prop as string];
        if (prop === "measureText") {
          return (text: string) => ({ width: text.length * 7 });
        }
        return (...args: unknown[]) => {
          void args;
          drawn.push(String(prop));
        };
      },
      set(target, prop, value) {
        (target as Record<string, unknown>)[String(prop)] = value;
        return true;
      },
    });
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => context,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.toBlob = function (
      callback: BlobCallback,
    ): void {
      callback(new Blob(["fake-png-bytes"], { type: "image/png" }));
    };

    try {
      localStorage.setItem(UI_KEY, JSON.stringify({ view: "review" }));
      render(<App />);

      await user.click(
        screen.getByRole("button", { name: "Download report card" }),
      );

      await waitForToast("Report card downloaded.");
      expect(drawn).toContain("fillText");
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const blob = createObjectURL.mock.calls[0][0] as Blob;
      expect(blob.type).toBe("image/png");
      expect(blob.size).toBeGreaterThan(0);
      expect(downloads).toEqual([
        {
          download: "streakos-report-2026-12.png",
          href: "blob:streakos-test-url",
        },
      ]);
      // The object URL is revoked shortly after the click so it does not leak.
      await waitFor(
        () =>
          expect(revokeObjectURL).toHaveBeenCalledWith(
            "blob:streakos-test-url",
          ),
        { timeout: 2500 },
      );
    } finally {
      HTMLCanvasElement.prototype.getContext = originalGetContext;
      HTMLCanvasElement.prototype.toBlob = originalToBlob;
    }
  });
});

/* -------------------------------------------------------------------------- */
/* 8. Delete + Undo                                                            */
/* -------------------------------------------------------------------------- */

describe("deleting entries and undo", () => {
  function rowTitles(): string[] {
    return Array.from(
      document.querySelectorAll<HTMLLIElement>("li[data-entry-id]"),
    ).map((li) => li.getAttribute("data-entry-title") ?? "");
  }

  it("deletes a demo entry and Undo restores it at its original position, keeping demo state", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Entries" }));

    const before = rowTitles();
    expect(before).toHaveLength(30);
    const targetTitle = "Recursion → iteration drills";
    const originalIndex = before.indexOf(targetTitle);
    expect(originalIndex).toBeGreaterThanOrEqual(0);

    await user.click(
      screen.getByRole("button", { name: `Delete entry: ${targetTitle}` }),
    );

    await waitForToast("Entry deleted.");
    expect(rowTitles()).toHaveLength(29);
    expect(rowTitles()).not.toContain(targetTitle);
    await waitFor(() => expect(stored()?.entries).toHaveLength(29));
    expect(stored()?.demo).toBe(true);

    const undo = within(getToast()).getByRole("button", { name: "Undo" });
    await user.click(undo);

    await waitFor(() => expect(rowTitles()).toHaveLength(30));
    expect(rowTitles()[originalIndex]).toBe(targetTitle);
    // Clicking the toast action dismisses the toast.
    expect(
      document.querySelector('[role="status"][aria-live="polite"]'),
    ).toBeNull();
    await waitFor(() => expect(stored()?.entries).toHaveLength(30));
    expect(stored()?.demo).toBe(true);
    expect(
      screen.queryByRole("heading", {
        name: "Nothing here yet — log your first entry.",
      }),
    ).not.toBeInTheDocument();
  });

  it("deletes a real (non-demo) entry, persists demo:false, and Undo keeps the saved log intact", async () => {
    const user = userEvent.setup();
    const first = makeEntry({
      id: "real-1",
      date: TODAY,
      title: "Real entry one",
      minutes: 40,
    });
    const second = makeEntry({
      id: "real-2",
      date: "2026-12-24",
      category: "Reading",
      title: "Real entry two",
      minutes: 25,
    });
    seedEntries([first, second], false);
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Entries" }));

    expect(rowTitles()).toEqual(["Real entry one", "Real entry two"]);

    await user.click(
      screen.getByRole("button", { name: "Delete entry: Real entry one" }),
    );
    await waitForToast("Entry deleted.");
    expect(rowTitles()).toEqual(["Real entry two"]);
    await waitFor(() => {
      expect(stored()).toEqual({
        entries: [expect.objectContaining({ id: "real-2" })],
        demo: false,
      });
    });

    await user.click(within(getToast()).getByRole("button", { name: "Undo" }));
    await waitFor(() =>
      expect(rowTitles()).toEqual(["Real entry one", "Real entry two"]),
    );
    await waitFor(() =>
      expect(stored()?.entries.map((entry) => entry.id)).toEqual([
        "real-1",
        "real-2",
      ]),
    );
    expect(stored()?.demo).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* 9. Clear demo & start Day 1                                                 */
/* -------------------------------------------------------------------------- */

describe("clearing demo data", () => {
  it("clears demo entries, shows the zero state, and links from Entries back to Today", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole("region", { name: "Demo data" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "15-day streak",
    );

    await user.click(
      screen.getByRole("button", { name: "Clear demo & start Day 1" }),
    );

    await waitForToast("Demo data cleared.");
    expect(
      screen.queryByRole("region", { name: "Demo data" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "You're on a 0-day streak",
    );
    await waitFor(() => expect(stored()).toEqual({ entries: [], demo: false }));
    // Today's list is empty and offers a shortcut to the full Entries view.
    expect(screen.getByText("No entries yet.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "View all entries" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Entries" }));
    expect(
      screen.getByRole("heading", {
        name: "Nothing here yet — log your first entry.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("0 entries · 0m logged")).toBeInTheDocument();
    // Reset is only offered when there is something to reset.
    expect(
      screen.queryByRole("button", { name: "Reset all data" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Go to Today" }));
    expect(screen.getByRole("button", { name: "Today" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Log entry" })).toBeInTheDocument();
  });
});

/* -------------------------------------------------------------------------- */
/* 10. Reset all data: confirm dialog, focus trap, Escape / Cancel             */
/* -------------------------------------------------------------------------- */

describe("reset all data confirmation dialog", () => {
  async function openResetDialog(user: ReturnType<typeof userEvent.setup>) {
    const resetButton = screen.getByRole("button", { name: "Reset all data" });
    await user.click(resetButton);
    const dialog = await screen.findByRole("alertdialog");
    return { dialog, resetButton };
  }

  it("traps focus between Cancel and Delete everything, and Escape / Cancel abort without deleting", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Entries" }));

    const { dialog, resetButton } = await openResetDialog(user);
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(
      within(dialog).getByRole("heading", { name: "Delete all entries?" }),
    ).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription(
      "This removes all 30 entries from this browser. Export a backup first if you might want them back.",
    );

    const cancel = within(dialog).getByRole("button", { name: "Cancel" });
    const confirm = within(dialog).getByRole("button", {
      name: "Delete everything",
    });
    // Focus starts on the safe action.
    expect(cancel).toHaveFocus();

    await user.tab();
    expect(confirm).toHaveFocus();
    // Forward wrap: Tab from the last focusable returns to Cancel.
    await user.tab();
    expect(cancel).toHaveFocus();
    // Backward wrap: Shift+Tab from the first focusable jumps to the last.
    await user.tab({ shift: true });
    expect(confirm).toHaveFocus();
    await user.tab({ shift: true });
    expect(cancel).toHaveFocus();

    // Escape closes without changing anything and restores focus to the trigger.
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(resetButton).toHaveFocus();
    expect(stored()?.entries).toHaveLength(30);
    expect(stored()?.demo).toBe(true);
    expect(rowCount()).toBe(30);

    // Cancel also closes without deleting.
    const reopened = await openResetDialog(user);
    await user.click(
      within(reopened.dialog).getByRole("button", { name: "Cancel" }),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(resetButton).toHaveFocus();
    expect(stored()?.entries).toHaveLength(30);
    expect(rowCount()).toBe(30);
    // No reset toast should have fired on abort.
    expect(
      document.querySelector('[role="status"][aria-live="polite"]'),
    ).toBeNull();
  });

  it("deletes everything after explicit confirmation and shows the empty log", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Entries" }));

    const { dialog } = await openResetDialog(user);
    await user.click(
      within(dialog).getByRole("button", { name: "Delete everything" }),
    );

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await waitForToast("All entries deleted.");
    expect(rowCount()).toBe(0);
    expect(
      screen.getByRole("heading", {
        name: "Nothing here yet — log your first entry.",
      }),
    ).toBeInTheDocument();
    await waitFor(() => expect(stored()).toEqual({ entries: [], demo: false }));
    expect(
      screen.queryByRole("region", { name: "Demo data" }),
    ).not.toBeInTheDocument();
  });

  function rowCount(): number {
    return document.querySelectorAll("li[data-entry-id]").length;
  }
});

/* -------------------------------------------------------------------------- */
/* 11. Backup export                                                           */
/* -------------------------------------------------------------------------- */

function readBlobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () =>
      reject(reader.error ?? new Error("Could not read blob"));
    reader.readAsText(blob);
  });
}

function downloadFilename(): string | null {
  const calls = anchorClick.mock.instances as HTMLAnchorElement[];
  return calls.length > 0 ? calls[calls.length - 1].download : null;
}

describe("backup export", () => {
  it("downloads a v2 JSON backup of the current log with a timestamped filename", async () => {
    const user = userEvent.setup();
    const anchors: Array<{ download: string; href: string }> = [];
    anchorClick.mockImplementation(function (this: HTMLAnchorElement) {
      anchors.push({ download: this.download, href: this.href });
    });

    render(<App />);
    await user.click(screen.getByRole("button", { name: "Entries" }));
    await user.click(screen.getByRole("button", { name: "Export backup" }));

    await waitForToast("Backup exported.");
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0][0] as Blob;
    expect(blob.type).toContain("application/json");
    expect(anchors).toEqual([
      {
        download: "streakos-backup-2026-12-26.json",
        href: "blob:streakos-test-url",
      },
    ]);

    const parsed = JSON.parse(await readBlobText(blob)) as {
      app: string;
      version: number;
      exportedAt: string;
      entries: Array<Record<string, unknown>>;
    };
    expect(parsed.app).toBe("StreakOS");
    expect(parsed.version).toBe(2);
    expect(parsed.exportedAt).toBe(new Date(2026, 11, 26, 10, 0, 0).toISOString());
    expect(parsed.entries).toHaveLength(30);
    // Demo entries are stored oldest-first: demo-0 is 34 days before today.
    expect(parsed.entries[0]).toMatchObject({
      id: "demo-0",
      date: "2026-11-22",
      category: "Learning",
    });
    // Demo data deliberately stops at yesterday so the "log today" CTA is live.
    expect(parsed.entries.some((entry) => entry.date === TODAY)).toBe(false);
    expect(parsed.entries.some((entry) => entry.date === YESTERDAY)).toBe(true);
    // Every exported row keeps its required fields and no stray demo-only keys.
    for (const entry of parsed.entries) {
      expect(typeof entry.id).toBe("string");
      expect(typeof entry.date).toBe("string");
      expect(typeof entry.title).toBe("string");
      expect(typeof entry.minutes).toBe("number");
      expect(typeof entry.category).toBe("string");
    }
    await waitFor(
      () =>
        expect(revokeObjectURL).toHaveBeenCalledWith("blob:streakos-test-url"),
      { timeout: 2500 },
    );
  });

  it("still exports a valid empty backup after clearing demo data", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(
      screen.getByRole("button", { name: "Clear demo & start Day 1" }),
    );
    await user.click(screen.getByRole("button", { name: "Entries" }));
    await user.click(screen.getByRole("button", { name: "Export backup" }));

    await waitForToast("Backup exported.");
    const blob = createObjectURL.mock.calls[0][0] as Blob;
    const parsed = JSON.parse(await readBlobText(blob)) as {
      app: string;
      version: number;
      entries: unknown[];
    };
    expect(parsed).toMatchObject({ app: "StreakOS", version: 2, entries: [] });
    expect(downloadFilename()).toBe("streakos-backup-2026-12-26.json");
  });
});

/* -------------------------------------------------------------------------- */
/* 12. Valid backup import                                                     */
/* -------------------------------------------------------------------------- */

function uploadImportFile(content: string, name = "backup.json"): void {
  const input = screen.getByLabelText("Import backup") as HTMLInputElement;
  const file = new File([content], name, { type: "application/json" });
  fireEvent.change(input, { target: { files: [file] } });
}

describe("valid backup import", () => {
  const importedEntries = [
    makeEntry({
      id: "import-1",
      date: TODAY,
      category: "DSA",
      title: "Imported Two Sum",
      minutes: 35,
      pattern: "Arrays & Hashing",
    }),
    makeEntry({
      id: "import-2",
      date: YESTERDAY,
      category: "Reading",
      title: "Imported chapter",
      minutes: 20,
    }),
  ];

  function backupJson(entries: unknown[]): string {
    return JSON.stringify({
      app: "StreakOS",
      version: 2,
      exportedAt: "2026-12-26T04:30:00.000Z",
      entries,
    });
  }

  it("asks for confirmation, replaces the log on confirm, and updates storage and UI", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Entries" }));

    uploadImportFile(backupJson(importedEntries), "streakos-backup.json");

    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByRole("heading", {
        name: "Replace your log with this backup?",
      }),
    ).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription(
      "This backup holds 2 entries. Replacing swaps out the 30 entries currently in this browser.",
    );
    expect(
      within(dialog).getByRole("button", { name: "Cancel" }),
    ).toHaveFocus();

    await user.click(
      within(dialog).getByRole("button", { name: "Replace log" }),
    );

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await waitForToast("Imported 2 entries.");
    await waitFor(() => {
      const state = stored();
      expect(state?.demo).toBe(false);
      expect(state?.entries.map((entry) => entry.id)).toEqual([
        "import-1",
        "import-2",
      ]);
    });
    // The imported entries are what the UI renders, demo banner is gone.
    const rows = Array.from(
      document.querySelectorAll<HTMLLIElement>("li[data-entry-id]"),
    );
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.getAttribute("data-entry-title"))).toEqual([
      "Imported Two Sum",
      "Imported chapter",
    ]);
    expect(screen.getByText("2 entries · 55m logged")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Demo data" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("alert", { name: "Storage notice" }),
    ).not.toBeInTheDocument();
    const input = screen.getByLabelText("Import backup") as HTMLInputElement;
    expect(input.value).toBe("");
  });

  it("keeps the current log untouched when the import confirmation is cancelled", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Entries" }));

    uploadImportFile(backupJson([importedEntries[0]]), "one.json");
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveAccessibleDescription(
      "This backup holds 1 entry. Replacing swaps out the 30 entries currently in this browser.",
    );

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(
      document.querySelectorAll("li[data-entry-id]").length,
    ).toBe(30);
    expect(stored()?.entries).toHaveLength(30);
    expect(stored()?.demo).toBe(true);
    expect(screen.getByRole("region", { name: "Demo data" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Undo" }),
    ).not.toBeInTheDocument();
  });
});

/* -------------------------------------------------------------------------- */
/* 13. Invalid backup import                                                   */
/* -------------------------------------------------------------------------- */

describe("invalid backup import", () => {
  const prefix = "That file doesn't look like a StreakOS backup. ";

  it("shows inline errors and a toast for malformed JSON, unsupported versions, and bad entries without touching the log", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Entries" }));

    // 1. Not JSON at all.
    uploadImportFile("{ definitely not json", "broken.json");
    await waitForToast("Couldn't import that backup file.");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(`${prefix}That backup isn't valid JSON.`);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    // 2. Right envelope, unsupported version.
    uploadImportFile(
      JSON.stringify({
        app: "StreakOS",
        version: 1,
        exportedAt: "2026-12-26T04:30:00.000Z",
        entries: [],
      }),
      "old-version.json",
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        `${prefix}Unsupported backup version — only StreakOS v2 backups can be imported.`,
      ),
    );

    // 3. Wrong app name in the envelope.
    uploadImportFile(
      JSON.stringify({
        app: "SomeOtherApp",
        version: 2,
        exportedAt: "2026-12-26T04:30:00.000Z",
        entries: [],
      }),
      "wrong-app.json",
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        `${prefix}Unrecognised backup format — expected a StreakOS v2 backup or legacy entries.`,
      ),
    );

    // 4. Valid envelope but entries is not an array.
    uploadImportFile(
      JSON.stringify({ app: "StreakOS", version: 2, entries: "nope" }),
      "bad-entries.json",
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        `${prefix}entries must be an array.`,
      ),
    );

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    // Nothing was replaced, demo data and storage are intact.
    expect(
      document.querySelectorAll("li[data-entry-id]").length,
    ).toBe(30);
    expect(stored()?.entries).toHaveLength(30);
    expect(stored()?.demo).toBe(true);
    expect(screen.getByRole("region", { name: "Demo data" })).toBeInTheDocument();
    // The file input is reset so re-picking the same file fires change again.
    expect(
      (screen.getByLabelText("Import backup") as HTMLInputElement).value,
    ).toBe("");
  });

  it("rejects a v2 backup whose entry dates are in the future of today", async () => {
    render(<App />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Entries" }));

    uploadImportFile(
      JSON.stringify({
        app: "StreakOS",
        version: 2,
        exportedAt: "2026-12-26T04:30:00.000Z",
        entries: [makeEntry({ id: "future-1", date: "2026-12-27" })],
      }),
      "future.json",
    );

    await waitForToast("Couldn't import that backup file.");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent ?? "").toMatch(/^That file doesn't look like a StreakOS backup\. /);
    expect(alert.textContent ?? "").not.toContain("valid JSON");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(stored()?.entries).toHaveLength(30);
    expect(stored()?.demo).toBe(true);
  });
});

/* -------------------------------------------------------------------------- */
/* 16. Heatmap keyboard navigation + "Log for this day"                        */
/* -------------------------------------------------------------------------- */

function heatmapGroup(): HTMLElement {
  return screen.getByRole("group", { name: "Daily activity heatmap" });
}

function heatCell(date: string): HTMLButtonElement {
  const cell = heatmapGroup().querySelector<HTMLButtonElement>(
    `button[data-date="${date}"]`,
  );
  if (!cell) throw new Error(`No heatmap cell rendered for ${date}`);
  return cell;
}

function selectedCells(): HTMLButtonElement[] {
  return Array.from(
    heatmapGroup().querySelectorAll<HTMLButtonElement>(
      'button[aria-pressed="true"]',
    ),
  );
}

function selectedDayHeading(): HTMLElement {
  const heading = document.getElementById("selected-day-heading");
  if (!heading) throw new Error("Selected day heading is not rendered");
  return heading;
}

describe("heatmap keyboard navigation and day selection", () => {
  it("moves the roving selection with arrow keys and Home, and describes each day", async () => {
    const user = userEvent.setup();
    render(<App />);

    // Today is selected by default and is the only tab stop in the grid.
    const todayCell = heatCell(TODAY);
    expect(selectedCells()).toEqual([todayCell]);
    expect(todayCell).toHaveAttribute("aria-pressed", "true");
    expect(todayCell).toHaveAttribute("tabindex", "0");
    expect(todayCell).toHaveAccessibleName(
      `${prettyDateLong(TODAY)} — no activity`,
    );
    expect(heatCell(YESTERDAY)).toHaveAttribute("tabindex", "-1");
    expect(heatCell(YESTERDAY)).toHaveAccessibleName(
      `${prettyDateLong(YESTERDAY)} — 40 min logged in 1 entry`,
    );
    expect(selectedDayHeading()).toHaveTextContent(prettyDateLong(TODAY));
    expect(
      screen.queryByRole("button", { name: "Log for this day" }),
    ).not.toBeInTheDocument();

    todayCell.focus();
    expect(todayCell).toHaveFocus();

    // ArrowUp: one day earlier (yesterday), selected and focused.
    await user.keyboard("{ArrowUp}");
    const yesterdayCell = heatCell(YESTERDAY);
    expect(selectedCells()).toEqual([yesterdayCell]);
    expect(yesterdayCell).toHaveFocus();
    expect(yesterdayCell).toHaveAttribute("tabindex", "0");
    expect(todayCell).toHaveAttribute("aria-pressed", "false");
    expect(todayCell).toHaveAttribute("tabindex", "-1");
    expect(selectedDayHeading()).toHaveTextContent(prettyDateLong(YESTERDAY));
    // Picking a cell only inspects it; the log form's own day stays put until
    // the user explicitly chooses "Log for this day".
    expect(
      screen.getByRole("heading", { level: 2, name: "Log today" }),
    ).toBeInTheDocument();
    expect(document.getElementById("entry-date")).toHaveValue(TODAY);

    // ArrowDown: back to today.
    await user.keyboard("{ArrowDown}");
    expect(selectedCells()).toEqual([todayCell]);
    expect(todayCell).toHaveFocus();
    expect(selectedDayHeading()).toHaveTextContent(prettyDateLong(TODAY));

    // ArrowDown again would be a future date: selection must not move.
    await user.keyboard("{ArrowDown}");
    expect(selectedCells()).toEqual([todayCell]);
    expect(todayCell).toHaveFocus();

    // ArrowLeft / ArrowRight move by a full week.
    await user.keyboard("{ArrowLeft}");
    expect(selectedCells()).toEqual([heatCell("2026-12-19")]);
    expect(heatCell("2026-12-19")).toHaveFocus();
    expect(selectedDayHeading()).toHaveTextContent(
      prettyDateLong("2026-12-19"),
    );

    await user.keyboard("{ArrowRight}");
    expect(selectedCells()).toEqual([todayCell]);
    expect(todayCell).toHaveFocus();

    // Home jumps back to today from anywhere.
    await user.keyboard("{ArrowLeft}");
    await user.keyboard("{ArrowLeft}");
    expect(selectedCells()).toEqual([heatCell("2026-12-12")]);
    await user.keyboard("{Home}");
    expect(selectedCells()).toEqual([todayCell]);
    expect(todayCell).toHaveFocus();
    expect(selectedDayHeading()).toHaveTextContent(prettyDateLong(TODAY));

    // Only one cell may remain in the tab order after all the movement.
    const tabbable = Array.from(
      heatmapGroup().querySelectorAll<HTMLButtonElement>(
        'button[tabindex="0"]',
      ),
    );
    expect(tabbable).toEqual([todayCell]);
  });

  it("shows the selected day's entries and 'Log for this day' moves the form to that date", async () => {
    const user = userEvent.setup();
    render(<App />);

    // Click a day with demo activity: 2 Dec 2026 is 24 days before today.
    const pastDate = "2026-12-02";
    await user.click(heatCell(pastDate));
    expect(selectedCells()).toEqual([heatCell(pastDate)]);
    expect(heatCell(pastDate)).toHaveFocus();
    expect(selectedDayHeading()).toHaveTextContent(prettyDateLong(pastDate));
    // Demo data has one entry that day; it should be listed in the detail panel.
    const detail = selectedDayHeading().closest("div.rounded-2xl") as HTMLElement;
    expect(within(detail).getByText("LRU Cache — design + implement")).toBeInTheDocument();
    expect(within(detail).getByText("1h 50m")).toBeInTheDocument();

    const form = screen
      .getByRole("heading", { level: 2, name: "Log today" })
      .closest("section") as HTMLElement;
    const dateInput = document.getElementById("entry-date") as HTMLInputElement;
    const titleInput = screen.getByLabelText("What did you do?");
    expect(dateInput).toHaveValue(TODAY);
    expect(titleInput).not.toHaveFocus();

    await user.click(
      screen.getByRole("button", { name: "Log for this day" }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole("heading", { level: 2, name: "Log an entry" }),
      ).toBeInTheDocument(),
    );
    expect(within(form).getByText("Log an entry")).toBeInTheDocument();
    expect(dateInput).toHaveValue(pastDate);
    expect(dateInput).toHaveAttribute("max", TODAY);
    expect(titleInput).toHaveFocus();
    // Selecting today hides the request button again.
    await user.click(heatCell(TODAY));
    expect(
      screen.queryByRole("button", { name: "Log for this day" }),
    ).not.toBeInTheDocument();
    // The form's chosen day does not silently snap back when the heatmap moves.
    expect(dateInput).toHaveValue(pastDate);
    expect(form).toBeInTheDocument();
  });
});

/* -------------------------------------------------------------------------- */
/* 17. CV bullet                                                               */
/* -------------------------------------------------------------------------- */

describe("CV bullet", () => {
  it("shows a data-driven bullet and copies it to the clipboard with a toast", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
      writable: true,
    });
    render(<App />);

    const blockquote = screen.getByText(/^Maintained a /).closest("blockquote");
    expect(blockquote).not.toBeNull();
    const bullet = blockquote!.textContent ?? "";
    // Demo data has a 15-day run ending yesterday and 30 active days.
    expect(bullet).toMatch(/^Maintained a 15-day daily learning streak \(best 15 days; 30 active days; [\d.]+h logged\)/);
    expect(bullet).toMatch(/solved and logged \d+ DSA problems across \d+ patterns?/);
    expect(bullet.endsWith(".")).toBe(true);

    const copyButton = screen.getByRole("button", { name: "Copy bullet" });
    await user.click(copyButton);

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(bullet);
    await waitForToast("CV bullet copied");
    // The button keeps its accessible name but swaps in a success tick.
    expect(copyButton).toBeInTheDocument();
    expect(copyButton.querySelector("svg")).not.toBeNull();
  });

  it("explains how to recover when the clipboard is unavailable", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
      writable: true,
    });
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Copy bullet" }));

    await waitForToast("Couldn't copy — select the text instead.");
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it("refreshes the bullet after logging so it reflects the real log, not demo data", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
      writable: true,
    });
    render(<App />);

    await user.type(screen.getByLabelText("What did you do?"), "Shipped the CV bullet");
    await user.click(screen.getByRole("button", { name: "Log entry" }));
    await waitForToast(/Demo data cleared\./);

    const blockquote = screen.getByText(/^Maintained a /).closest("blockquote");
    const bullet = blockquote!.textContent ?? "";
    expect(bullet).toMatch(/^Maintained a 1-day daily learning streak \(best 1 days?; 1 active days?; 0\.8h logged\)/);
    expect(bullet).not.toContain("15-day");
    expect(bullet).not.toContain("30 active days");
    // One DSA entry with no pattern chosen is still reported as one problem.
    expect(bullet).toMatch(
      /; solved and logged 1 DSA problems across 0 patterns\.$/,
    );

    await user.click(screen.getByRole("button", { name: "Copy bullet" }));
    await waitForToast("CV bullet copied");
    expect(writeText).toHaveBeenCalledWith(bullet);
  });
});

/* -------------------------------------------------------------------------- */
/* 18. Midnight rollover                                                       */
/* -------------------------------------------------------------------------- */

describe("midnight rollover", () => {
  it("rolls Today, the form's default day, and the heatmap over when the date changes", async () => {
    const user = userEvent.setup();
    render(<App />);

    const NEXT_DAY = "2026-12-27";
    const dateInput = document.getElementById(
      "entry-date",
    ) as HTMLInputElement;

    expect(screen.getByText(`Today · ${prettyDate(TODAY)}`)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "You're on a 15-day streak",
    );
    expect(dateInput).toHaveValue(TODAY);
    expect(dateInput).toHaveAttribute("max", TODAY);
    expect(selectedCells()).toEqual([heatCell(TODAY)]);

    // Cross midnight; nothing changes until the app is told the tab is active.
    vi.setSystemTime(new Date(2026, 11, 27, 0, 0, 5));
    expect(screen.getByText(`Today · ${prettyDate(TODAY)}`)).toBeInTheDocument();

    fireEvent.focus(window);

    await waitFor(() =>
      expect(
        screen.getByText(`Today · ${prettyDate(NEXT_DAY)}`),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByText(`Today · ${prettyDate(TODAY)}`)).not.toBeInTheDocument();
    // The 15-day run ended on the 25th, so by the 27th the current streak is 0,
    // while the personal best is remembered.
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "You're on a 0-day streak",
    );
    const heroText =
      screen.getByRole("heading", { level: 1 }).closest("section")
        ?.textContent ?? "";
    expect(heroText).toContain("Best streak: 15 days");
    // The day picker follows the new today and allows logging on it.
    expect(dateInput).toHaveValue(NEXT_DAY);
    expect(dateInput).toHaveAttribute("max", NEXT_DAY);
    // The heatmap selection (still sitting on "today") follows midnight too.
    expect(selectedCells()).toEqual([heatCell(NEXT_DAY)]);
    expect(selectedDayHeading()).toHaveTextContent(prettyDateLong(NEXT_DAY));

    // A new entry logged after midnight is stored under the new date.
    await user.type(
      screen.getByLabelText("What did you do?"),
      "First entry after midnight",
    );
    await user.click(screen.getByRole("button", { name: "Log entry" }));

    await waitForToast(
      "Logged 45m of DSA — 1-day streak. Demo data cleared.",
    );
    await waitFor(() => {
      const state = stored();
      expect(state?.demo).toBe(false);
      expect(state?.entries).toHaveLength(1);
      expect(state?.entries[0]).toMatchObject({
        date: NEXT_DAY,
        title: "First entry after midnight",
        category: "DSA",
        minutes: 45,
      });
    });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "You're on a 1-day streak",
    );
    expect(
      screen.queryByRole("region", { name: "Demo data" }),
    ).not.toBeInTheDocument();
  });

  it("keeps a deliberately chosen back-date when midnight passes", async () => {
    render(<App />);

    const dateInput = document.getElementById(
      "entry-date",
    ) as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: YESTERDAY } });
    expect(dateInput).toHaveValue(YESTERDAY);
    expect(
      screen.getByRole("heading", { level: 2, name: "Log an entry" }),
    ).toBeInTheDocument();

    vi.setSystemTime(new Date(2026, 11, 27, 0, 0, 5));
    fireEvent.focus(window);

    await waitFor(() =>
      expect(
        screen.getByText(`Today · ${prettyDate("2026-12-27")}`),
      ).toBeInTheDocument(),
    );
    // The picker only follows today when it was still sitting on the old today.
    expect(dateInput).toHaveValue(YESTERDAY);
    expect(dateInput).toHaveAttribute("max", "2026-12-27");
    expect(
      screen.getByRole("heading", { level: 2, name: "Log an entry" }),
    ).toBeInTheDocument();
  });
});
