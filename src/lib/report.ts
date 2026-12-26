import type { HeatLevel, MonthSummary } from "./streak";

/**
 * Monthly report card — a self-contained 1200×630 canvas drawing.
 *
 * Synchronous and asset-free: no images, no web-font loading, only standard
 * 2D canvas APIs (rounded rectangles are built from arcTo so older browsers
 * without ctx.roundRect still render). Every value taken from the summary is
 * funnelled through finite/clamped sanitizers first, so a zero-entry month,
 * a future month, or partially broken data can never produce NaN geometry.
 */

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/* ------------------------------------------------------------------ */
/* Palette & type                                                       */
/* ------------------------------------------------------------------ */

const PAPER = "#F7F7F3";
const INK = "#131512";
const INK_SOFT = "#2A2D28";
const LIME = "#BFF747";
const LIME_DARK = "#9BE815";
const MOSS = "#3F6A44";
const MUTED = "#6B6F66";
const CARD_BG = "#FFFFFF";
const CARD_BORDER = "#E3E4D9";
const TRACK = "#E9EAE0";

/** Heat fills for levels 0–4: pale paper-grey deepening to moss. */
const HEAT_FILLS: readonly string[] = [
  "#E9EAE0",
  "#DDEBB8",
  "#AED47A",
  "#6FA85C",
  "#3F6A44",
];

const SERIF = `"Instrument Serif", Georgia, serif`;
const SANS = `"Inter Variable", Inter, system-ui, sans-serif`;

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const WEEKDAY_LABELS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;

/* ------------------------------------------------------------------ */
/* Sanitizers — the NaN firewall                                        */
/* ------------------------------------------------------------------ */

function finite(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clamp(value: unknown, min: number, max: number, fallback = 0): number {
  return Math.min(max, Math.max(min, finite(value, fallback)));
}

function clampInt(value: unknown, min: number, max: number, fallback = 0): number {
  return Math.round(clamp(value, min, max, fallback));
}

/** Trim a one-decimal hour count: 12.5 → "12.5", 3.0 → "3". */
function trimHours(hours: number): string {
  const tenth = Math.round(clamp(hours, 0, 100000) * 10) / 10;
  return String(tenth);
}

interface CleanDay {
  day: number;
  minutes: number;
  level: HeatLevel;
  isFuture: boolean;
  /** Monday-first column: 0 = Monday … 6 = Sunday. */
  column: number;
}

interface CleanSummary {
  monthKey: string;
  label: string;
  daysInMonth: number;
  elapsedDays: number;
  activeDays: number;
  totalMinutes: number;
  hours: number;
  consistency: number;
  currentStreak: number;
  moodAverage: number | null;
  topCategory: string | null;
  topPatterns: Array<{ pattern: string; count: number }>;
  days: CleanDay[];
}

/** Monday-first weekday column for a YYYY-MM-DD key, or 0 when unparsable. */
function mondayFirstColumn(dateKey: unknown): number {
  if (typeof dateKey !== "string") return 0;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return 0;
  const weekday = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getDay();
  return Number.isFinite(weekday) ? (weekday + 6) % 7 : 0;
}

function labelFromMonthKey(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return "";
  const monthIndex = Number(match[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) return "";
  return `${MONTH_NAMES[monthIndex]} ${match[1]}`;
}

function sanitize(summary: MonthSummary | null | undefined): CleanSummary {
  const raw = (summary ?? {}) as Partial<MonthSummary>;

  const monthKey = typeof raw.month === "string" ? raw.month.trim() : "";
  const rawLabel = typeof raw.label === "string" ? raw.label.trim().replace(/\s+/g, " ") : "";
  const label = rawLabel || labelFromMonthKey(monthKey) || "This month";

  const rawDays = Array.isArray(raw.days) ? raw.days : [];
  const daysInMonth = clampInt(
    raw.daysInMonth,
    1,
    31,
    rawDays.length > 0 ? Math.min(31, rawDays.length) : 30,
  );
  const elapsedDays = clampInt(raw.elapsedDays, 0, daysInMonth, daysInMonth);

  const days: CleanDay[] = rawDays.slice(0, 31).map((d, index) => {
    const cell = (d ?? {}) as Partial<MonthSummary["days"][number]>;
    return {
      day: clampInt(cell.day, 1, 31, index + 1),
      minutes: Math.max(0, finite(cell.minutes)),
      level: clampInt(cell.level, 0, 4) as HeatLevel,
      isFuture: cell.isFuture === true,
      column: mondayFirstColumn(cell.date),
    };
  });
  // Defensive: monthSummary always lists every day, but a hand-built or
  // legacy summary with no days should still draw a full calendar grid.
  if (days.length === 0) {
    const firstColumn = mondayFirstColumn(`${monthKey || "2026-01"}-01`);
    for (let i = 0; i < daysInMonth; i += 1) {
      days.push({
        day: i + 1,
        minutes: 0,
        level: 0,
        isFuture: i >= elapsedDays,
        column: (firstColumn + i) % 7,
      });
    }
  }

  const moodRaw = raw.moodAverage;
  const moodAverage =
    typeof moodRaw === "number" && Number.isFinite(moodRaw)
      ? clamp(moodRaw, 1, 5)
      : null;

  const topCategory =
    typeof raw.topCategory === "string" && raw.topCategory.trim() !== ""
      ? raw.topCategory.trim()
      : null;

  const topPatterns = (Array.isArray(raw.topPatterns) ? raw.topPatterns : [])
    .slice(0, 2)
    .map((p) => ({
      pattern: typeof p?.pattern === "string" ? p.pattern.trim() : "",
      count: Math.max(0, Math.round(finite(p?.count))),
    }))
    .filter((p) => p.pattern !== "");

  const totalMinutes = Math.max(0, Math.round(finite(raw.totalMinutes)));
  const hoursRaw = finite(raw.hours);
  const hours = hoursRaw > 0 ? hoursRaw : totalMinutes / 60;

  return {
    monthKey,
    label,
    daysInMonth,
    elapsedDays,
    activeDays: clampInt(raw.activeDays, 0, daysInMonth),
    totalMinutes,
    hours,
    consistency: clampInt(raw.consistency, 0, 100),
    currentStreak: clampInt(raw.currentStreak, 0, 100000),
    moodAverage,
    topCategory,
    topPatterns,
    days,
  };
}

/* ------------------------------------------------------------------ */
/* Canvas primitives (manual rounded rects for compatibility)          */
/* ------------------------------------------------------------------ */

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const w = Math.max(0, finite(width));
  const h = Math.max(0, finite(height));
  const r = Math.max(0, Math.min(finite(radius), w / 2, h / 2));
  const left = finite(x);
  const top = finite(y);
  ctx.beginPath();
  ctx.moveTo(left + r, top);
  ctx.lineTo(left + w - r, top);
  ctx.arcTo(left + w, top, left + w, top + r, r);
  ctx.lineTo(left + w, top + h - r);
  ctx.arcTo(left + w, top + h, left + w - r, top + h, r);
  ctx.lineTo(left + r, top + h);
  ctx.arcTo(left, top + h, left, top + h - r, r);
  ctx.lineTo(left, top + r);
  ctx.arcTo(left, top, left + r, top, r);
  ctx.closePath();
}

function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fillStyle: string,
): void {
  roundRectPath(ctx, x, y, width, height, radius);
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function strokeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  strokeStyle: string,
  lineWidth: number,
): void {
  roundRectPath(ctx, x, y, width, height, radius);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = Math.max(0, finite(lineWidth));
  ctx.stroke();
}

interface TextOptions {
  font: string;
  color: string;
  align?: CanvasTextAlign;
  alpha?: number;
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: TextOptions,
): void {
  ctx.save();
  try {
    ctx.font = options.font;
    ctx.fillStyle = options.color;
    ctx.textAlign = options.align ?? "left";
    ctx.textBaseline = "alphabetic";
    if (options.alpha !== undefined) ctx.globalAlpha = clamp(options.alpha, 0, 1, 1);
    ctx.fillText(text, finite(x), finite(y));
  } finally {
    ctx.restore();
  }
}

/** Measured width with a deterministic fallback when measureText misbehaves. */
function measuredWidth(ctx: CanvasRenderingContext2D, text: string, fontSize: number): number {
  try {
    const width = ctx.measureText(text).width;
    if (typeof width === "number" && Number.isFinite(width) && width > 0) return width;
  } catch {
    /* fall through to the estimate */
  }
  return Math.max(0, text.length) * Math.max(0, finite(fontSize)) * 0.52;
}

/**
 * Shrink a font (then ellipsise as a last resort) until `text` fits
 * `maxWidth`. This is what keeps a long month label inside the card.
 */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  fontFor: (size: number) => string,
): { text: string; font: string; size: number } {
  const limit = Math.max(1, finite(maxWidth, 1));
  let size = Math.max(minSize, finite(startSize, minSize));
  let candidate = text;
  for (;;) {
    ctx.font = fontFor(size);
    if (measuredWidth(ctx, candidate, size) <= limit || size <= minSize) break;
    size = Math.max(minSize, size - (size > 48 ? 4 : 2));
  }
  ctx.font = fontFor(size);
  while (candidate.length > 1 && measuredWidth(ctx, `${candidate}…`, size) > limit) {
    candidate = candidate.slice(0, -1);
  }
  const display =
    candidate.length < text.length ? `${candidate}…` : candidate;
  return { text: display, font: fontFor(size), size };
}

/* ------------------------------------------------------------------ */
/* Layout                                                               */
/* ------------------------------------------------------------------ */

const PAD_X = 56;
const FRAME = 20;

function drawBackground(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Soft lime glow bleeding in from the top-right corner.
  ctx.save();
  try {
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = LIME;
    ctx.beginPath();
    ctx.arc(CARD_WIDTH - 60, 36, 200, 0, Math.PI * 2);
    ctx.fill();
  } finally {
    ctx.restore();
  }

  // Hairline ink frame inset from the card edge.
  strokeRoundRect(
    ctx,
    FRAME,
    FRAME,
    CARD_WIDTH - FRAME * 2,
    CARD_HEIGHT - FRAME * 2,
    24,
    INK,
    2,
  );
}

function drawHeader(ctx: CanvasRenderingContext2D): void {
  // Brand mark: ink tile with three ascending lime streak bars.
  const markX = PAD_X;
  const markY = 44;
  const markSize = 46;
  fillRoundRect(ctx, markX, markY, markSize, markSize, 12, INK);
  const barBaseline = markY + 34;
  const barHeights = [12, 20, 28];
  barHeights.forEach((h, i) => {
    fillRoundRect(ctx, markX + 10 + i * 11, barBaseline - h, 7, h, 3, LIME);
  });

  drawText(ctx, "StreakOS", markX + 62, markY + 30, {
    font: `700 30px ${SANS}`,
    color: INK,
  });
  drawText(ctx, "DAILY PROGRESS, MADE VISIBLE", markX + 63, markY + 50, {
    font: `600 11px ${SANS}`,
    color: MUTED,
  });

  // Top-right pill.
  ctx.font = `700 13px ${SANS}`;
  const pillText = "MONTHLY REPORT";
  const pillPadX = 20;
  const pillTextWidth = measuredWidth(ctx, pillText, 13);
  const pillWidth = pillTextWidth + pillPadX * 2;
  const pillX = CARD_WIDTH - PAD_X - pillWidth;
  const pillY = 49;
  const pillHeight = 36;
  fillRoundRect(ctx, pillX, pillY, pillWidth, pillHeight, pillHeight / 2, INK);
  drawText(ctx, pillText, pillX + pillWidth / 2, pillY + 24, {
    font: `700 13px ${SANS}`,
    color: PAPER,
    align: "center",
  });
}

function drawMonthHeading(ctx: CanvasRenderingContext2D, s: CleanSummary): void {
  const maxWidth = CARD_WIDTH - PAD_X * 2;
  const fitted = fitText(ctx, s.label, maxWidth, 80, 30, (size) => `${size}px ${SERIF}`);
  const baselineY = 176;
  drawText(ctx, fitted.text, PAD_X, baselineY, { font: fitted.font, color: INK });

  // Lime accent rule beneath the month name.
  fillRoundRect(ctx, PAD_X + 2, baselineY + 16, 84, 8, 4, LIME_DARK);

  const subline =
    s.elapsedDays === 0
      ? "This month hasn't started yet — one 25-minute session is enough to start."
      : s.activeDays === 0
        ? "A fresh month — one 25-minute session is enough to start."
        : `${s.activeDays} of ${s.elapsedDays} ${s.elapsedDays === 1 ? "day" : "days"} logged · ${s.consistency}% consistency`;
  drawText(ctx, subline, PAD_X, baselineY + 48, {
    font: `400 20px ${SANS}`,
    color: MUTED,
  });
}

interface StatTile {
  label: string;
  value: string;
  sub: string;
  showProgress?: boolean;
}

function drawStatTiles(ctx: CanvasRenderingContext2D, s: CleanSummary): void {
  const focusValue = s.totalMinutes < 60
    ? `${s.totalMinutes}m`
    : `${trimHours(s.hours)}h`;

  const tiles: StatTile[] = [
    {
      label: "ACTIVE DAYS",
      value: String(s.activeDays),
      sub:
        s.elapsedDays > 0
          ? `of ${s.elapsedDays} elapsed ${s.elapsedDays === 1 ? "day" : "days"}`
          : `of ${s.daysInMonth} days in month`,
    },
    {
      label: "FOCUS LOGGED",
      value: focusValue,
      sub: s.totalMinutes === 1 ? "1 minute this month" : `${s.totalMinutes} minutes this month`,
    },
    {
      label: "CONSISTENCY",
      value: `${s.consistency}%`,
      sub: s.elapsedDays > 0 ? "of elapsed days logged" : "no elapsed days yet",
      showProgress: true,
    },
    {
      label: "CURRENT STREAK",
      value: String(s.currentStreak),
      sub: s.currentStreak === 1 ? "day in a row" : "days in a row",
    },
  ];

  const gap = 16;
  const tileWidth = (CARD_WIDTH - PAD_X * 2 - gap * (tiles.length - 1)) / tiles.length;
  const tileY = 234;
  const tileHeight = 116;

  tiles.forEach((tile, index) => {
    const x = PAD_X + index * (tileWidth + gap);
    fillRoundRect(ctx, x, tileY, tileWidth, tileHeight, 18, CARD_BG);
    strokeRoundRect(ctx, x, tileY, tileWidth, tileHeight, 18, CARD_BORDER, 1);

    drawText(ctx, tile.label, x + 22, tileY + 30, {
      font: `700 12px ${SANS}`,
      color: MUTED,
    });
    drawText(ctx, tile.value, x + 22, tileY + 80, {
      font: `44px ${SERIF}`,
      color: INK,
    });
    if (tile.showProgress) {
      const barX = x + 22;
      const barY = tileY + 90;
      const barWidth = tileWidth - 44;
      const barHeight = 6;
      fillRoundRect(ctx, barX, barY, barWidth, barHeight, barHeight / 2, TRACK);
      const fillWidth = (barWidth * clamp(s.consistency, 0, 100)) / 100;
      if (fillWidth > 0) {
        fillRoundRect(ctx, barX, barY, fillWidth, barHeight, barHeight / 2, LIME_DARK);
      }
    }
    drawText(ctx, tile.sub, x + 22, tileY + 107, {
      font: `400 14px ${SANS}`,
      color: MUTED,
    });
  });
}

function drawCalendarPanel(ctx: CanvasRenderingContext2D, s: CleanSummary): void {
  const panelX = PAD_X;
  const panelY = 366;
  const panelWidth = 690;
  const panelHeight = 184;
  fillRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 18, CARD_BG);
  strokeRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 18, CARD_BORDER, 1);

  drawText(ctx, "EVERY DAY THIS MONTH", panelX + 24, panelY + 30, {
    font: `700 12px ${SANS}`,
    color: INK,
  });

  // Legend, top-right: Less → five heat swatches → More.
  const legendTextWidth = measuredWidth(ctx, "Less", 12);
  const moreTextWidth = measuredWidth(ctx, "More", 12);
  const swatch = 11;
  const swatchGap = 4;
  const legendSwatchesWidth = HEAT_FILLS.reduce(
    (sum, _fill, i) => sum + swatch + (i > 0 ? swatchGap : 0),
    0,
  );
  const legendTotal = legendTextWidth + 8 + legendSwatchesWidth + 8 + moreTextWidth;
  let legendX = panelX + panelWidth - 24 - legendTotal;
  drawText(ctx, "Less", legendX, panelY + 30, { font: `400 12px ${SANS}`, color: MUTED });
  legendX += legendTextWidth + 8;
  HEAT_FILLS.forEach((fill, i) => {
    fillRoundRect(ctx, legendX + i * (swatch + swatchGap), panelY + 19, swatch, swatch, 3, fill);
  });
  legendX += legendSwatchesWidth + 8;
  drawText(ctx, "More", legendX, panelY + 30, { font: `400 12px ${SANS}`, color: MUTED });

  // Grid geometry: 7 Monday-first columns, as many rows as the month needs.
  const gridX = panelX + 24;
  const gridY = panelY + 44;
  const gapX = 7;
  const gapY = 5;
  const cellWidth = Math.floor((panelWidth - 48 - gapX * 6) / 7);
  const firstColumn = s.days[0]?.column ?? 0;
  const rows = clampInt(Math.ceil((firstColumn + s.days.length) / 7), 1, 6, 1);
  const availHeight = panelHeight - 64;
  const cellHeight = Math.max(
    8,
    Math.min(34, Math.floor((availHeight - gapY * (rows - 1)) / rows)),
  );

  WEEKDAY_LABELS.forEach((label, col) => {
    drawText(ctx, label, gridX + col * (cellWidth + gapX) + cellWidth / 2, gridY + 2, {
      font: `600 11px ${SANS}`,
      color: MUTED,
      align: "center",
    });
  });

  const cellsY = gridY + 10;
  s.days.forEach((cellInfo, index) => {
    const position = firstColumn + index;
    const col = position % 7;
    const row = Math.floor(position / 7);
    const x = gridX + col * (cellWidth + gapX);
    const y = cellsY + row * (cellHeight + gapY);
    const level = clampInt(cellInfo.level, 0, 4);
    const fill = HEAT_FILLS[level] ?? HEAT_FILLS[0];
    fillRoundRect(ctx, x, y, cellWidth, cellHeight, 6, fill);
    if (cellInfo.isFuture) {
      // Future days stay visible but recede.
      ctx.save();
      try {
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = PAPER;
        ctx.fillRect(x, y, cellWidth, cellHeight);
      } finally {
        ctx.restore();
      }
    }
    drawText(ctx, String(cellInfo.day), x + 10, y + cellHeight - 5, {
      font: `600 11px ${SANS}`,
      color: level >= 3 ? PAPER : INK_SOFT,
      alpha: cellInfo.isFuture ? 0.5 : 1,
    });
  });
}

function drawHighlightsPanel(ctx: CanvasRenderingContext2D, s: CleanSummary): void {
  const panelX = PAD_X + 690 + 16;
  const panelY = 366;
  const panelWidth = CARD_WIDTH - PAD_X - panelX;
  const panelHeight = 184;
  fillRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 18, CARD_BG);
  strokeRoundRect(ctx, panelX, panelY, panelWidth, panelHeight, 18, CARD_BORDER, 1);

  drawText(ctx, "HIGHLIGHTS", panelX + 24, panelY + 30, {
    font: `700 12px ${SANS}`,
    color: INK,
  });

  const row = (label: string, value: string, baselineY: number, valueColor: string, valueSize = 19) => {
    drawText(ctx, label, panelX + 24, baselineY, {
      font: `600 11px ${SANS}`,
      color: MUTED,
    });
    const fitted = fitText(ctx, value, panelWidth - 150, valueSize, 14, (size) => `700 ${size}px ${SANS}`);
    drawText(ctx, fitted.text, panelX + panelWidth - 24, baselineY, {
      font: fitted.font,
      color: valueColor,
      align: "right",
    });
  };

  const divider = (y: number) => {
    ctx.save();
    try {
      ctx.fillStyle = CARD_BORDER;
      ctx.fillRect(panelX + 24, y, panelWidth - 48, 1);
    } finally {
      ctx.restore();
    }
  };

  const firstPattern = s.topPatterns[0];
  const patternsValue = firstPattern
    ? s.topPatterns.map((p) => `${p.pattern} · ${p.count}`).join(", ")
    : "No patterns yet";
  const moodValue = s.moodAverage === null ? "—" : `${s.moodAverage.toFixed(1)} / 5`;

  row("TOP CATEGORY", s.topCategory ?? "—", panelY + 62, s.topCategory ? MOSS : MUTED);
  divider(panelY + 72);
  row("TOP PATTERNS", patternsValue, panelY + 98, firstPattern ? INK : MUTED);
  divider(panelY + 108);
  row("MOOD AVERAGE", moodValue, panelY + 134, s.moodAverage === null ? MUTED : INK);

  const encouragement =
    s.activeDays === 0
      ? "One session is enough to start."
      : s.currentStreak > 0
        ? `${s.currentStreak}-day streak — keep it alive.`
        : "Small days add up.";
  drawText(ctx, encouragement, panelX + 24, panelY + 164, {
    font: `italic 17px ${SERIF}`,
    color: MOSS,
  });
}

function drawFooter(ctx: CanvasRenderingContext2D, s: CleanSummary): void {
  const baselineY = 586;
  drawText(ctx, "Daily progress, made visible · local-first", PAD_X, baselineY, {
    font: `400 14px ${SANS}`,
    color: MUTED,
  });
  const rightText = /^\d{4}-\d{2}$/.test(s.monthKey) ? `streakos · ${s.monthKey}` : "StreakOS";
  drawText(ctx, rightText, CARD_WIDTH - PAD_X, baselineY, {
    font: `600 14px ${SANS}`,
    color: MUTED,
    align: "right",
  });
}

/* ------------------------------------------------------------------ */
/* Public API                                                           */
/* ------------------------------------------------------------------ */

/**
 * Draw the monthly report card onto `ctx` at 1200×630.
 * Synchronous, uses no external assets, and balances save/restore even
 * when the summary carries degenerate values.
 */
export function drawReportCard(ctx: CanvasRenderingContext2D, summary: MonthSummary): void {
  if (!ctx || typeof ctx.fillText !== "function" || typeof ctx.measureText !== "function") {
    throw new TypeError("drawReportCard requires a CanvasRenderingContext2D.");
  }
  const s = sanitize(summary);
  ctx.save();
  try {
    drawBackground(ctx);
    drawHeader(ctx);
    drawMonthHeading(ctx, s);
    drawStatTiles(ctx, s);
    drawCalendarPanel(ctx, s);
    drawHighlightsPanel(ctx, s);
    drawFooter(ctx, s);
  } finally {
    ctx.restore();
  }
}

/**
 * Render the card to a PNG blob in the browser. Rejects with an Error when
 * a canvas / 2D context / PNG encoder is unavailable (e.g. jsdom, SSR).
 */
export async function renderReportPng(summary: MonthSummary): Promise<Blob> {
  if (typeof document === "undefined") {
    throw new Error("Report card PNG needs a browser canvas (document is unavailable).");
  }
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Report card PNG needs a 2D canvas context, which this browser did not provide.");
  }
  drawReportCard(ctx, summary);

  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((result) => resolve(result), "image/png");
    } catch {
      resolve(null);
    }
  });
  if (!blob) {
    throw new Error("Could not encode the report card as a PNG in this browser.");
  }
  return blob;
}
