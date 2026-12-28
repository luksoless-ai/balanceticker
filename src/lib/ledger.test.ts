import { describe, expect, it } from "vitest";
import {
  EMPTY_LEDGER,
  MAX_AMOUNT_CENTS,
  RANGE_KEYS,
  STORAGE_KEY,
  addDays,
  centsToInput,
  computeRangeMetrics,
  formatCompactCurrency,
  formatCurrency,
  formatCurrencyParts,
  formatEntryDate,
  formatSignedCurrency,
  formatSignedPercent,
  formatTimeOfDay,
  formatWindowRange,
  getCurrentBalanceCents,
  getTodayKey,
  isDateKey,
  loadLedger,
  parseAmountToCents,
  parseOpeningBalance,
  sanitizeLedgerData,
  saveLedger,
  sortEntriesForDisplay,
  toDateKey,
  validateEntryDate,
  validateLabel,
  type Entry,
  type LedgerData,
  type StorageLike,
} from "./ledger";

const NOW = new Date(2026, 11, 27, 15, 30, 0); // Dec 27, 2026, 3:30 PM local
const TODAY = "2026-12-27";

function localIso(
  year: number,
  month: number,
  day: number,
  hour = 12,
  minute = 0,
): string {
  return new Date(year, month - 1, day, hour, minute, 0).toISOString();
}

function makeEntry(
  overrides: Partial<Entry> & Pick<Entry, "id" | "date" | "amountCents">,
): Entry {
  return {
    type: "expense",
    label: "Test entry",
    createdAt: localIso(2026, 12, 27, 10, 0),
    ...overrides,
  };
}

function makeLedger(
  entries: Entry[],
  openingBalanceCents = 0,
): LedgerData {
  return { version: 1, openingBalanceCents, entries };
}

function memoryStorage(initial?: string): StorageLike & { value: string | null } {
  return {
    value: initial ?? null,
    getItem(key: string) {
      return key === STORAGE_KEY ? this.value : null;
    },
    setItem(key: string, value: string) {
      if (key === STORAGE_KEY) this.value = value;
    },
  };
}

describe("date helpers", () => {
  it("formats local date keys without UTC drift", () => {
    expect(toDateKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(getTodayKey(NOW)).toBe(TODAY);
  });

  it("validates real calendar dates", () => {
    expect(isDateKey("2026-12-27")).toBe(true);
    expect(isDateKey("2024-02-29")).toBe(true);
    expect(isDateKey("2025-02-29")).toBe(false);
    expect(isDateKey("2026-02-30")).toBe(false);
    expect(isDateKey("2026-13-01")).toBe(false);
    expect(isDateKey("12/27/2026")).toBe(false);
  });

  it("adds days across month, year, and leap boundaries", () => {
    expect(addDays("2026-12-27", 5)).toBe("2027-01-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2025-02-28", 1)).toBe("2025-03-01");
  });

  it("formats friendly entry, time, and window labels", () => {
    expect(formatEntryDate("2026-12-27", TODAY)).toBe("Today");
    expect(formatEntryDate("2026-12-26", TODAY)).toBe("Yesterday");
    expect(formatEntryDate("2026-12-20", TODAY)).toBe("Dec 20");
    expect(formatEntryDate("2025-12-20", TODAY)).toBe("Dec 20, 2025");
    expect(formatTimeOfDay(localIso(2026, 12, 27, 10, 15))).toBe("10:15 AM");
    expect(formatWindowRange("2026-11-28", "2026-12-27")).toBe(
      "Nov 28 – Dec 27, 2026",
    );
    expect(formatWindowRange("2025-12-28", "2026-12-27")).toBe(
      "Dec 28, 2025 – Dec 27, 2026",
    );
  });
});

describe("input parsing and validation", () => {
  it("parses positive money amounts into integer cents", () => {
    expect(parseAmountToCents("1234.56")).toEqual({ ok: true, cents: 123456 });
    expect(parseAmountToCents("$1,234.56")).toEqual({ ok: true, cents: 123456 });
    expect(parseAmountToCents("0.50")).toEqual({ ok: true, cents: 50 });
    expect(parseAmountToCents(".5")).toEqual({ ok: true, cents: 50 });
    expect(parseAmountToCents("12.")).toEqual({ ok: true, cents: 1200 });
    expect(parseAmountToCents("9999999.99")).toEqual({
      ok: true,
      cents: MAX_AMOUNT_CENTS,
    });
  });

  it("rejects invalid entry amounts with helpful messages", () => {
    expect(parseAmountToCents("")).toMatchObject({ ok: false });
    expect(parseAmountToCents("0")).toEqual({
      ok: false,
      error: "Amount must be greater than $0.",
    });
    expect(parseAmountToCents("-5")).toEqual({
      ok: false,
      error: "Amount must be greater than $0.",
    });
    expect(parseAmountToCents("abc")).toEqual({
      ok: false,
      error: "Enter a valid amount.",
    });
    expect(parseAmountToCents("1e3")).toEqual({
      ok: false,
      error: "Enter a valid amount.",
    });
    expect(parseAmountToCents("12.345")).toEqual({
      ok: false,
      error: "Use at most 2 decimal places.",
    });
    expect(parseAmountToCents("10000000")).toEqual({
      ok: false,
      error: "Amount can't exceed $9,999,999.99.",
    });
  });

  it("allows zero and negative opening balances", () => {
    expect(parseOpeningBalance("0")).toEqual({ ok: true, cents: 0 });
    expect(parseOpeningBalance("-1,250.50")).toEqual({
      ok: true,
      cents: -125050,
    });
    expect(parseOpeningBalance("−20")).toEqual({ ok: true, cents: -2000 });
    expect(parseOpeningBalance("")).toMatchObject({ ok: false });
    expect(parseOpeningBalance("-")).toMatchObject({ ok: false });
    expect(parseOpeningBalance("-10000000")).toMatchObject({ ok: false });
  });

  it("validates and normalizes labels", () => {
    expect(validateLabel("  Coffee   run ")).toEqual({
      ok: true,
      value: "Coffee run",
    });
    expect(validateLabel("   ")).toMatchObject({ ok: false });
    expect(validateLabel("a".repeat(50))).toMatchObject({ ok: true });
    expect(validateLabel("a".repeat(51))).toMatchObject({ ok: false });
  });

  it("validates entry dates against today and the minimum date", () => {
    expect(validateEntryDate("2026-12-27", TODAY)).toEqual({
      ok: true,
      value: "2026-12-27",
    });
    expect(validateEntryDate("2026-12-27", TODAY)).toMatchObject({ ok: true });
    expect(validateEntryDate("2026-12-28", TODAY)).toMatchObject({
      ok: false,
      error: "Future dates aren't supported yet.",
    });
    expect(validateEntryDate("2026-02-30", TODAY)).toMatchObject({ ok: false });
    expect(validateEntryDate("1899-12-31", TODAY)).toMatchObject({ ok: false });
  });
});

describe("formatting", () => {
  it("formats currency and signed deltas", () => {
    expect(formatCurrency(123456)).toBe("$1,234.56");
    expect(formatCurrency(-123456)).toBe("−$1,234.56");
    expect(formatSignedCurrency(25000)).toBe("+$250.00");
    expect(formatSignedCurrency(-5000)).toBe("−$50.00");
    expect(formatSignedCurrency(0)).toBe("$0.00");
    expect(formatCurrencyParts(-123456)).toEqual({
      negative: true,
      symbol: "$",
      whole: "1,234",
      fraction: "56",
    });
  });

  it("formats percentages with an explicit direction", () => {
    expect(formatSignedPercent(20)).toBe("+20.0%");
    expect(formatSignedPercent(-12.345)).toBe("−12.3%");
    expect(formatSignedPercent(0)).toBe("0.0%");
    expect(formatSignedPercent(-0.01)).toBe("0.0%");
    expect(formatSignedPercent(null)).toBe("—");
  });

  it("formats compact axis labels and editable amounts", () => {
    expect(formatCompactCurrency(0)).toBe("$0");
    expect(formatCompactCurrency(125000)).toBe("$1,250");
    expect(formatCompactCurrency(1_250_000)).toBe("$12.5k");
    expect(formatCompactCurrency(-2_500_000_000)).toBe("−$25M");
    expect(formatCompactCurrency(123)).toBe("$1.23");
    expect(centsToInput(123456)).toBe("1234.56");
    expect(centsToInput(-500)).toBe("-5.00");
    expect(centsToInput(5)).toBe("0.05");
  });
});

describe("balance calculations", () => {
  it("computes day metrics from the opening position and today's entries", () => {
    const data = makeLedger(
      [
        makeEntry({
          id: "income-1",
          type: "income",
          amountCents: 25000,
          label: "Freelance",
          date: TODAY,
          createdAt: localIso(2026, 12, 27, 10, 15),
        }),
        makeEntry({
          id: "expense-1",
          amountCents: 5000,
          label: "Coffee",
          date: TODAY,
          createdAt: localIso(2026, 12, 27, 11, 0),
        }),
      ],
      100000,
    );

    const metrics = computeRangeMetrics(data, "day", NOW);

    expect(metrics.windowStart).toBe(TODAY);
    expect(metrics.startBalanceCents).toBe(100000);
    expect(metrics.currentBalanceCents).toBe(120000);
    expect(metrics.incomeCents).toBe(25000);
    expect(metrics.expenseCents).toBe(5000);
    expect(metrics.netKeptCents).toBe(20000);
    expect(metrics.percentChange).toBeCloseTo(20);
    expect(metrics.entryCount).toBe(2);

    expect(metrics.points).toHaveLength(4);
    expect(metrics.points.map((point) => point.balanceCents)).toEqual([
      100000, 125000, 120000, 120000,
    ]);
    expect(metrics.points.map((point) => point.axisLabel)).toEqual([
      "Open",
      "10:15 AM",
      "11:00 AM",
      "Now",
    ]);
    expect(metrics.points[0]).toMatchObject({ kind: "baseline", x: 0 });
    expect(metrics.points[1]).toMatchObject({
      kind: "event",
      title: "Freelance",
    });
    expect(metrics.points[3]).toMatchObject({ kind: "now", x: 1 });
    expect(metrics.points[1].x).toBeGreaterThan(0);
    expect(metrics.points[1].x).toBeLessThanOrEqual(1);
  });

  it("produces a flat day line when there are no entries today", () => {
    const data = makeLedger([], 50000);
    const metrics = computeRangeMetrics(data, "day", NOW);

    expect(metrics.currentBalanceCents).toBe(50000);
    expect(metrics.netKeptCents).toBe(0);
    expect(metrics.percentChange).toBe(0);
    expect(metrics.points).toHaveLength(2);
    expect(metrics.points.map((point) => point.balanceCents)).toEqual([
      50000, 50000,
    ]);
    expect(metrics.points.map((point) => point.axisLabel)).toEqual([
      "Open",
      "Now",
    ]);
  });

  it("includes the window start date and excludes earlier entries for Week", () => {
    const data = makeLedger(
      [
        makeEntry({
          id: "before",
          amountCents: 10000,
          date: "2026-12-20",
        }),
        makeEntry({
          id: "boundary",
          type: "income",
          amountCents: 20000,
          date: "2026-12-21",
        }),
        makeEntry({
          id: "mid",
          amountCents: 5000,
          date: "2026-12-23",
        }),
        makeEntry({
          id: "today",
          type: "income",
          amountCents: 2500,
          date: "2026-12-27",
        }),
      ],
      100000,
    );

    const metrics = computeRangeMetrics(data, "week", NOW);

    expect(metrics.windowStart).toBe("2026-12-21");
    expect(metrics.windowEnd).toBe(TODAY);
    expect(metrics.startBalanceCents).toBe(90000);
    expect(metrics.incomeCents).toBe(22500);
    expect(metrics.expenseCents).toBe(5000);
    expect(metrics.netKeptCents).toBe(17500);
    expect(metrics.currentBalanceCents).toBe(107500);
    expect(metrics.percentChange).toBeCloseTo((17500 / 90000) * 100);
    expect(metrics.entryCount).toBe(3);

    expect(metrics.points).toHaveLength(8);
    expect(metrics.points[0]).toMatchObject({
      kind: "baseline",
      balanceCents: 90000,
      axisLabel: "",
      x: 0,
    });
    expect(metrics.points[1]).toMatchObject({
      id: "2026-12-21",
      axisLabel: "Dec 21",
      balanceCents: 110000,
    });
    expect(metrics.points[3]).toMatchObject({
      id: "2026-12-23",
      balanceCents: 105000,
    });
    expect(metrics.points[7]).toMatchObject({
      id: TODAY,
      axisLabel: "Today",
      balanceCents: 107500,
      x: 1,
    });
  });

  it("applies different lookback windows for Month and Year", () => {
    const data = makeLedger(
      [
        makeEntry({
          id: "old-income",
          type: "income",
          amountCents: 50000,
          date: "2026-10-28",
        }),
        makeEntry({
          id: "today-expense",
          amountCents: 2000,
          date: TODAY,
        }),
      ],
      100000,
    );

    const month = computeRangeMetrics(data, "month", NOW);
    const year = computeRangeMetrics(data, "year", NOW);

    expect(month.windowStart).toBe("2026-11-28");
    expect(month.startBalanceCents).toBe(150000);
    expect(month.currentBalanceCents).toBe(148000);
    expect(month.netKeptCents).toBe(-2000);
    expect(month.percentChange).toBeCloseTo((-2000 / 150000) * 100);
    expect(month.entryCount).toBe(1);
    expect(month.points).toHaveLength(31);

    expect(year.windowStart).toBe("2025-12-28");
    expect(year.startBalanceCents).toBe(100000);
    expect(year.currentBalanceCents).toBe(148000);
    expect(year.netKeptCents).toBe(48000);
    expect(year.percentChange).toBeCloseTo(48);
    expect(year.entryCount).toBe(2);
    expect(year.points).toHaveLength(366);
    expect(year.points[0].balanceCents).toBe(100000);
    expect(year.points[1].balanceCents).toBe(100000);
    expect(year.points[year.points.length - 1].balanceCents).toBe(148000);
  });

  it("keeps current balance identical across every range", () => {
    const data = makeLedger(
      [
        makeEntry({
          id: "a",
          type: "income",
          amountCents: 50000,
          date: "2026-11-01",
        }),
        makeEntry({
          id: "b",
          amountCents: 15000,
          date: TODAY,
        }),
      ],
      20000,
    );

    const balances = RANGE_KEYS.map(
      (range) => computeRangeMetrics(data, range, NOW).currentBalanceCents,
    );
    expect(new Set(balances)).toEqual(new Set([55000]));
    expect(getCurrentBalanceCents(data, TODAY)).toBe(55000);
  });

  it("returns null percent change without a positive starting balance", () => {
    const fromZero = makeLedger(
      [
        makeEntry({
          id: "first",
          type: "income",
          amountCents: 10000,
          date: TODAY,
        }),
      ],
      0,
    );
    const zeroMetrics = computeRangeMetrics(fromZero, "month", NOW);
    expect(zeroMetrics.currentBalanceCents).toBe(10000);
    expect(zeroMetrics.netKeptCents).toBe(10000);
    expect(zeroMetrics.percentChange).toBeNull();
    expect(formatSignedPercent(zeroMetrics.percentChange)).toBe("—");

    const fromDebt = makeLedger([], -50000);
    const debtMetrics = computeRangeMetrics(fromDebt, "month", NOW);
    expect(debtMetrics.percentChange).toBeNull();
    expect(debtMetrics.currentBalanceCents).toBe(-50000);

    const fundedLater = makeLedger(
      [
        makeEntry({
          id: "seed",
          type: "income",
          amountCents: 10000,
          date: "2026-12-20",
        }),
        makeEntry({
          id: "gain",
          type: "income",
          amountCents: 5000,
          date: TODAY,
        }),
      ],
      0,
    );
    const week = computeRangeMetrics(fundedLater, "week", NOW);
    expect(week.startBalanceCents).toBe(10000);
    expect(week.percentChange).toBeCloseTo(50);
  });

  it("ignores future-dated entries until their date arrives", () => {
    const data = makeLedger(
      [
        makeEntry({
          id: "today",
          type: "income",
          amountCents: 10000,
          date: TODAY,
        }),
        makeEntry({
          id: "future",
          type: "income",
          amountCents: 99999,
          date: "2026-12-28",
        }),
      ],
      0,
    );

    const metrics = computeRangeMetrics(data, "week", NOW);
    expect(metrics.currentBalanceCents).toBe(10000);
    expect(metrics.entryCount).toBe(1);
  });

  it("sorts activity newest first by date then creation time", () => {
    const entries = [
      makeEntry({
        id: "older",
        date: "2026-12-20",
        amountCents: 100,
        createdAt: localIso(2026, 12, 27, 9, 0),
      }),
      makeEntry({
        id: "today-later",
        date: TODAY,
        amountCents: 100,
        createdAt: localIso(2026, 12, 27, 11, 0),
      }),
      makeEntry({
        id: "yesterday",
        date: "2026-12-26",
        amountCents: 100,
        createdAt: localIso(2026, 12, 26, 9, 0),
      }),
      makeEntry({
        id: "today-earlier",
        date: TODAY,
        amountCents: 100,
        createdAt: localIso(2026, 12, 27, 8, 0),
      }),
    ];

    expect(sortEntriesForDisplay(entries).map((entry) => entry.id)).toEqual([
      "today-later",
      "today-earlier",
      "yesterday",
      "older",
    ]);
  });
});

describe("storage", () => {
  const validData = makeLedger(
    [
      makeEntry({
        id: "entry-1",
        type: "income",
        amountCents: 12345,
        label: "Paycheck",
        date: TODAY,
      }),
    ],
    50000,
  );

  it("round-trips a ledger through storage", () => {
    const storage = memoryStorage();
    expect(saveLedger(storage, validData)).toBe(true);
    const loaded = loadLedger(storage);
    expect(loaded.warning).toBeNull();
    expect(loaded.data).toEqual(validData);
    expect(loaded.storageAvailable).toBe(true);
  });

  it("starts clean and silent when nothing is stored", () => {
    const loaded = loadLedger(memoryStorage());
    expect(loaded.data).toEqual(EMPTY_LEDGER);
    expect(loaded.warning).toBeNull();
  });

  it("recovers from corrupt JSON with a warning", () => {
    const loaded = loadLedger(memoryStorage("{not json"));
    expect(loaded.data).toEqual(EMPTY_LEDGER);
    expect(loaded.warning).toMatch(/couldn't be read/i);
  });

  it("rejects structurally invalid ledgers", () => {
    const invalidPayloads = [
      { version: 2, openingBalanceCents: 0, entries: [] },
      { version: 1, openingBalanceCents: 1.5, entries: [] },
      { version: 1, openingBalanceCents: 0, entries: "nope" },
      {
        version: 1,
        openingBalanceCents: 0,
        entries: [{ ...validData.entries[0], type: "transfer" }],
      },
      {
        version: 1,
        openingBalanceCents: 0,
        entries: [{ ...validData.entries[0], amountCents: 0 }],
      },
      {
        version: 1,
        openingBalanceCents: 0,
        entries: [{ ...validData.entries[0], date: "2026-02-30" }],
      },
      {
        version: 1,
        openingBalanceCents: 0,
        entries: [{ ...validData.entries[0], label: " " }],
      },
      {
        version: 1,
        openingBalanceCents: 0,
        entries: [{ ...validData.entries[0], createdAt: "not-a-date" }],
      },
    ];

    for (const payload of invalidPayloads) {
      expect(sanitizeLedgerData(payload)).toBeNull();
      const loaded = loadLedger(memoryStorage(JSON.stringify(payload)));
      expect(loaded.data).toEqual(EMPTY_LEDGER);
      expect(loaded.warning).toMatch(/couldn't be read/i);
    }
  });

  it("normalizes harmless label whitespace and drops unknown fields", () => {
    const sanitized = sanitizeLedgerData({
      ...validData,
      extra: "ignored",
      entries: [{ ...validData.entries[0], label: "  Paycheck  ", extra: true }],
    });

    expect(sanitized).toEqual(validData);
    expect(sanitized?.entries[0]).not.toHaveProperty("extra");
  });

  it("handles unavailable or throwing storage", () => {
    const unavailable = loadLedger(null);
    expect(unavailable.data).toEqual(EMPTY_LEDGER);
    expect(unavailable.storageAvailable).toBe(false);
    expect(unavailable.warning).toMatch(/unavailable/i);

    const throwingRead: StorageLike = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    const loaded = loadLedger(throwingRead);
    expect(loaded.warning).toMatch(/unavailable/i);
    expect(saveLedger(throwingRead, validData)).toBe(false);
    expect(saveLedger(null, validData)).toBe(false);
  });
});
