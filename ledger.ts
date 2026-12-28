export const STORAGE_KEY = "balance-ticker:v1";
export const DATA_VERSION = 1 as const;
export const MAX_AMOUNT_CENTS = 999_999_999; // $9,999,999.99
export const MAX_LABEL_LENGTH = 50;
export const MAX_STORED_ENTRIES = 10_000;
export const MIN_DATE_KEY = "1900-01-01";

export type EntryType = "income" | "expense";

export interface Entry {
  id: string;
  type: EntryType;
  amountCents: number;
  label: string;
  /** Local calendar date in YYYY-MM-DD format. */
  date: string;
  /** ISO timestamp recording when the entry was created. */
  createdAt: string;
}

export interface LedgerData {
  version: typeof DATA_VERSION;
  openingBalanceCents: number;
  entries: Entry[];
}

export const EMPTY_LEDGER: LedgerData = {
  version: DATA_VERSION,
  openingBalanceCents: 0,
  entries: [],
};

export const RANGE_KEYS = ["day", "week", "month", "year"] as const;
export type RangeKey = (typeof RANGE_KEYS)[number];

export const RANGES: Record<
  RangeKey,
  { label: string; caption: string; days: number }
> = {
  day: { label: "Day", caption: "Today", days: 1 },
  week: { label: "Week", caption: "Last 7 days", days: 7 },
  month: { label: "Month", caption: "Last 30 days", days: 30 },
  year: { label: "Year", caption: "Last 365 days", days: 365 },
};

export interface BalancePoint {
  id: string;
  /** Short label rendered on the x-axis. Empty means "no tick label". */
  axisLabel: string;
  /** Tooltip heading. */
  title: string;
  /** Tooltip supporting line. */
  subtitle: string;
  balanceCents: number;
  /** Horizontal position normalized to 0..1. */
  x: number;
  kind: "baseline" | "day" | "event" | "now";
}

export interface RangeMetrics {
  range: RangeKey;
  windowStart: string;
  windowEnd: string;
  startBalanceCents: number;
  currentBalanceCents: number;
  incomeCents: number;
  expenseCents: number;
  netKeptCents: number;
  percentChange: number | null;
  entryCount: number;
  points: BalancePoint[];
}

export type ParseResult =
  | { ok: true; cents: number }
  | { ok: false; error: string };

export type TextResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/* -------------------------------------------------------------------------- */
/* Dates                                                                      */
/* -------------------------------------------------------------------------- */

function pad(value: number, length = 2): string {
  return String(value).padStart(length, "0");
}

/** Formats a Date as a local YYYY-MM-DD key. */
export function toDateKey(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function getTodayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

/** Parses a YYYY-MM-DD key as a local date. Returns null for impossible dates. */
export function parseDateKey(key: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function isDateKey(key: string): boolean {
  return parseDateKey(key) !== null;
}

export function addDays(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  if (!date) throw new Error(`Invalid date key: ${dateKey}`);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});
const FULL_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const TIME_OF_DAY = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

function dateFromKey(dateKey: string): Date {
  const date = parseDateKey(dateKey);
  if (!date) throw new Error(`Invalid date key: ${dateKey}`);
  return date;
}

export function formatMonthDay(dateKey: string): string {
  return MONTH_DAY.format(dateFromKey(dateKey));
}

export function formatFullDate(dateKey: string): string {
  return FULL_DATE.format(dateFromKey(dateKey));
}

export function formatTimeOfDay(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return "";
  return TIME_OF_DAY.format(date);
}

export function formatEntryDate(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return "Today";
  if (dateKey === addDays(todayKey, -1)) return "Yesterday";
  const date = dateFromKey(dateKey);
  if (date.getFullYear() === dateFromKey(todayKey).getFullYear()) {
    return formatMonthDay(dateKey);
  }
  return formatFullDate(dateKey);
}

export function formatWindowRange(startKey: string, endKey: string): string {
  if (startKey === endKey) return formatFullDate(startKey);
  const start = dateFromKey(startKey);
  const end = dateFromKey(endKey);
  if (start.getFullYear() === end.getFullYear()) {
    return `${formatMonthDay(startKey)} – ${formatMonthDay(endKey)}, ${end.getFullYear()}`;
  }
  return `${formatFullDate(startKey)} – ${formatFullDate(endKey)}`;
}

export function windowStartFor(range: RangeKey, todayKey: string): string {
  return addDays(todayKey, -(RANGES[range].days - 1));
}

/* -------------------------------------------------------------------------- */
/* Money & input formatting                                                   */
/* -------------------------------------------------------------------------- */

const USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const MINUS = "−";

export function formatCurrency(cents: number): string {
  return USD.format(cents / 100).replace("-", MINUS);
}

export function formatSignedCurrency(cents: number): string {
  if (cents === 0) return formatCurrency(0);
  const absolute = formatCurrency(Math.abs(cents));
  return cents > 0 ? `+${absolute}` : `${MINUS}${absolute}`;
}

export function formatCurrencyParts(cents: number): {
  negative: boolean;
  symbol: string;
  whole: string;
  fraction: string;
} {
  const formatted = formatCurrency(Math.abs(cents));
  const [wholePart, fraction = "00"] = formatted.replace(/[^\d.,]/g, "").split(".");
  return {
    negative: cents < 0,
    symbol: "$",
    whole: wholePart,
    fraction,
  };
}

export function formatSignedPercent(percent: number | null): string {
  if (percent === null || !Number.isFinite(percent)) return "—";
  const rounded = Number(percent.toFixed(1));
  if (rounded === 0) return "0.0%";
  const absolute = Math.abs(rounded).toFixed(1);
  return rounded > 0 ? `+${absolute}%` : `${MINUS}${absolute}%`;
}

export function formatCompactCurrency(cents: number): string {
  const negative = cents < 0;
  const value = Math.abs(cents) / 100;
  const sign = negative ? MINUS : "";
  if (value === 0) return "$0";
  if (value >= 1_000_000_000) {
    return `${sign}$${trimTrailingZero(value / 1_000_000_000)}B`;
  }
  if (value >= 1_000_000) {
    return `${sign}$${trimTrailingZero(value / 1_000_000)}M`;
  }
  if (value >= 10_000) {
    return `${sign}$${trimTrailingZero(value / 1_000)}k`;
  }
  if (value < 10 && !Number.isInteger(value)) {
    return `${sign}$${value.toFixed(2)}`;
  }
  return `${sign}$${Math.round(value).toLocaleString("en-US")}`;
}

function trimTrailingZero(value: number): string {
  return value.toFixed(1).replace(/\.0$/, "");
}

export function centsToInput(cents: number): string {
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100);
  const fraction = pad(absolute % 100);
  return `${cents < 0 ? "-" : ""}${whole}.${fraction}`;
}

function parseMoney(raw: string, allowNegative: boolean): ParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: allowNegative ? "Enter a starting balance." : "Enter an amount.",
    };
  }

  let cleaned = trimmed.replace(/[$,\s]/g, "");
  let negative = false;

  if (cleaned.startsWith("-") || cleaned.startsWith(MINUS)) {
    if (!allowNegative) {
      return { ok: false, error: "Amount must be greater than $0." };
    }
    negative = true;
    cleaned = cleaned.slice(1);
  } else if (cleaned.startsWith("+")) {
    cleaned = cleaned.slice(1);
  }

  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) {
    return { ok: false, error: "Enter a valid amount." };
  }

  const [wholeRaw = "0", fractionRaw = ""] = cleaned.split(".");
  if (fractionRaw.length > 2) {
    return { ok: false, error: "Use at most 2 decimal places." };
  }

  const whole = wholeRaw === "" ? 0 : Number(wholeRaw);
  const fraction = Number(fractionRaw.padEnd(2, "0") || "0");
  const absoluteCents = whole * 100 + fraction;

  if (!Number.isSafeInteger(absoluteCents) || absoluteCents > MAX_AMOUNT_CENTS) {
    return { ok: false, error: "Amount can't exceed $9,999,999.99." };
  }

  const cents = negative ? -absoluteCents : absoluteCents;
  if (!allowNegative && cents <= 0) {
    return { ok: false, error: "Amount must be greater than $0." };
  }

  return { ok: true, cents };
}

/** Parses a positive entry amount into integer cents. */
export function parseAmountToCents(raw: string): ParseResult {
  return parseMoney(raw, false);
}

/** Parses an opening balance into integer cents. Zero and negatives are allowed. */
export function parseOpeningBalance(raw: string): ParseResult {
  return parseMoney(raw, true);
}

export function validateLabel(raw: string): TextResult {
  const value = raw.trim().replace(/\s+/g, " ");
  if (!value) return { ok: false, error: "Add a short label." };
  if (value.length > MAX_LABEL_LENGTH) {
    return {
      ok: false,
      error: `Keep the label to ${MAX_LABEL_LENGTH} characters or fewer.`,
    };
  }
  return { ok: true, value };
}

export function validateEntryDate(raw: string, todayKey: string): TextResult {
  if (!isDateKey(raw)) return { ok: false, error: "Choose a valid date." };
  if (raw < MIN_DATE_KEY) {
    return { ok: false, error: "Date can't be earlier than Jan 1, 1900." };
  }
  if (raw > todayKey) {
    return { ok: false, error: "Future dates aren't supported yet." };
  }
  return { ok: true, value: raw };
}

/* -------------------------------------------------------------------------- */
/* Ledger calculations                                                        */
/* -------------------------------------------------------------------------- */

export function signedCents(entry: Pick<Entry, "type" | "amountCents">): number {
  return entry.type === "income" ? entry.amountCents : -entry.amountCents;
}

function activeEntries(data: LedgerData, todayKey: string): Entry[] {
  return data.entries.filter((entry) => entry.date <= todayKey);
}

export function getCurrentBalanceCents(
  data: LedgerData,
  todayKey: string,
): number {
  return activeEntries(data, todayKey).reduce(
    (total, entry) => total + signedCents(entry),
    data.openingBalanceCents,
  );
}

export function sortEntriesForDisplay(entries: Entry[]): Entry[] {
  return [...entries].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    const aCreated = Date.parse(a.createdAt) || 0;
    const bCreated = Date.parse(b.createdAt) || 0;
    if (aCreated !== bCreated) return bCreated - aCreated;
    return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  });
}

function buildPoints(
  data: LedgerData,
  range: RangeKey,
  now: Date,
  todayKey: string,
  windowStart: string,
  windowEntries: Entry[],
  startBalanceCents: number,
): BalancePoint[] {
  const points: BalancePoint[] = [];

  if (range === "day") {
    const dayStart = dateFromKey(todayKey).getTime();
    const nowMs = now.getTime();
    const span = Math.max(nowMs - dayStart, 60_000);

    points.push({
      id: "baseline",
      axisLabel: "Open",
      title: "Opening balance",
      subtitle: `Before today's entries · ${formatFullDate(todayKey)}`,
      balanceCents: startBalanceCents,
      x: 0,
      kind: "baseline",
    });

    const sortedToday = [...windowEntries].sort((a, b) => {
      const aTime = Date.parse(a.createdAt) || 0;
      const bTime = Date.parse(b.createdAt) || 0;
      if (aTime !== bTime) return aTime - bTime;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });

    let running = startBalanceCents;
    let previousX = 0;

    for (const entry of sortedToday) {
      running += signedCents(entry);
      const createdMs = Date.parse(entry.createdAt) || nowMs;
      const ratio = Math.min(1, Math.max(previousX, (createdMs - dayStart) / span));
      previousX = ratio;
      const timeLabel = formatTimeOfDay(entry.createdAt);
      points.push({
        id: `event-${entry.id}`,
        axisLabel: timeLabel || "Entry",
        title: entry.label,
        subtitle: `${entry.type === "income" ? "Income" : "Expense"} · ${timeLabel || "Today"}`,
        balanceCents: running,
        x: ratio,
        kind: "event",
      });
    }

    points.push({
      id: "now",
      axisLabel: "Now",
      title: "Current balance",
      subtitle: `Today · ${TIME_OF_DAY.format(now)}`,
      balanceCents: running,
      x: 1,
      kind: "now",
    });

    return points;
  }

  points.push({
    id: "baseline",
    axisLabel: "",
    title: "Opening balance",
    subtitle: `Before ${formatMonthDay(windowStart)}`,
    balanceCents: startBalanceCents,
    x: 0,
    kind: "baseline",
  });

  const deltaByDate = new Map<string, number>();
  for (const entry of windowEntries) {
    deltaByDate.set(
      entry.date,
      (deltaByDate.get(entry.date) ?? 0) + signedCents(entry),
    );
  }

  const days = RANGES[range].days;
  let running = startBalanceCents;

  for (let index = 0; index < days; index += 1) {
    const dateKey = addDays(windowStart, index);
    running += deltaByDate.get(dateKey) ?? 0;
    points.push({
      id: dateKey,
      axisLabel: dateKey === todayKey ? "Today" : formatMonthDay(dateKey),
      title: formatFullDate(dateKey),
      subtitle: "End of day balance",
      balanceCents: running,
      x: (index + 1) / days,
      kind: "day",
    });
  }

  return points;
}

export function computeRangeMetrics(
  data: LedgerData,
  range: RangeKey,
  now: Date = new Date(),
): RangeMetrics {
  const todayKey = toDateKey(now);
  const windowStart = windowStartFor(range, todayKey);
  const active = activeEntries(data, todayKey);

  let startBalanceCents = data.openingBalanceCents;
  const windowEntries: Entry[] = [];

  for (const entry of active) {
    if (entry.date < windowStart) {
      startBalanceCents += signedCents(entry);
    } else {
      windowEntries.push(entry);
    }
  }

  let incomeCents = 0;
  let expenseCents = 0;
  for (const entry of windowEntries) {
    if (entry.type === "income") incomeCents += entry.amountCents;
    else expenseCents += entry.amountCents;
  }

  const netKeptCents = incomeCents - expenseCents;
  const currentBalanceCents = startBalanceCents + netKeptCents;
  const percentChange =
    startBalanceCents > 0
      ? (netKeptCents / startBalanceCents) * 100
      : null;

  const points = buildPoints(
    data,
    range,
    now,
    todayKey,
    windowStart,
    windowEntries,
    startBalanceCents,
  );

  return {
    range,
    windowStart,
    windowEnd: todayKey,
    startBalanceCents,
    currentBalanceCents,
    incomeCents,
    expenseCents,
    netKeptCents,
    percentChange,
    entryCount: windowEntries.length,
    points,
  };
}

/* -------------------------------------------------------------------------- */
/* Storage                                                                    */
/* -------------------------------------------------------------------------- */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

function sanitizeEntry(raw: unknown): Entry | null {
  if (!isRecord(raw)) return null;
  const { id, type, amountCents, label, date, createdAt } = raw;

  if (typeof id !== "string" || !id.trim() || id.length > 128) return null;
  if (type !== "income" && type !== "expense") return null;
  if (
    !isSafeInteger(amountCents) ||
    amountCents <= 0 ||
    amountCents > MAX_AMOUNT_CENTS
  ) {
    return null;
  }
  if (typeof label !== "string") return null;
  const trimmedLabel = label.trim();
  if (!trimmedLabel || trimmedLabel.length > MAX_LABEL_LENGTH) return null;
  if (typeof date !== "string" || !isDateKey(date) || date < MIN_DATE_KEY) {
    return null;
  }
  if (
    typeof createdAt !== "string" ||
    Number.isNaN(new Date(createdAt).getTime())
  ) {
    return null;
  }

  return { id, type, amountCents, label: trimmedLabel, date, createdAt };
}

/**
 * Validates untrusted parsed JSON. Returns a normalized ledger or null when the
 * payload should not be trusted.
 */
export function sanitizeLedgerData(raw: unknown): LedgerData | null {
  if (!isRecord(raw)) return null;
  if (raw.version !== DATA_VERSION) return null;
  if (
    !isSafeInteger(raw.openingBalanceCents) ||
    Math.abs(raw.openingBalanceCents) > MAX_AMOUNT_CENTS
  ) {
    return null;
  }
  if (!Array.isArray(raw.entries) || raw.entries.length > MAX_STORED_ENTRIES) {
    return null;
  }

  const entries: Entry[] = [];
  for (const item of raw.entries) {
    const entry = sanitizeEntry(item);
    if (!entry) return null;
    entries.push(entry);
  }

  return {
    version: DATA_VERSION,
    openingBalanceCents: raw.openingBalanceCents,
    entries,
  };
}

export interface LoadLedgerResult {
  data: LedgerData;
  warning: string | null;
  storageAvailable: boolean;
}

export function loadLedger(storage: StorageLike | null): LoadLedgerResult {
  if (!storage) {
    return {
      data: EMPTY_LEDGER,
      warning:
        "Browser storage is unavailable. Changes will only last for this session.",
      storageAvailable: false,
    };
  }

  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      data: EMPTY_LEDGER,
      warning:
        "Browser storage is unavailable. Changes will only last for this session.",
      storageAvailable: false,
    };
  }

  if (raw === null) {
    return { data: EMPTY_LEDGER, warning: null, storageAvailable: true };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    const sanitized = sanitizeLedgerData(parsed);
    if (!sanitized) {
      return {
        data: EMPTY_LEDGER,
        warning:
          "Saved ledger data couldn't be read, so a clean ledger was started.",
        storageAvailable: true,
      };
    }
    return { data: sanitized, warning: null, storageAvailable: true };
  } catch {
    return {
      data: EMPTY_LEDGER,
      warning:
        "Saved ledger data couldn't be read, so a clean ledger was started.",
      storageAvailable: true,
    };
  }
}

export function saveLedger(storage: StorageLike | null, data: LedgerData): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
