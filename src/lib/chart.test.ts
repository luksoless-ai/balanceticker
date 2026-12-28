import { describe, expect, it } from "vitest";
import { computeYScale, pickTickIndices } from "./chart";
import type { BalancePoint } from "./ledger";

function point(
  x: number,
  axisLabel: string,
  kind: BalancePoint["kind"] = "event",
): BalancePoint {
  return {
    id: `${x}-${axisLabel}`,
    axisLabel,
    title: axisLabel,
    subtitle: "",
    balanceCents: Math.round(x * 100000),
    x,
    kind,
  };
}

describe("computeYScale", () => {
  it("gives an all-zero series a 0..$100 frame", () => {
    const scale = computeYScale([0, 0]);
    expect(scale.ticks).toEqual([0, 2000, 4000, 6000, 8000, 10000]);
    expect(scale.minCents).toBe(0);
    expect(scale.maxCents).toBe(10000);
  });

  it("centers a flat positive series inside a padded frame", () => {
    const scale = computeYScale([100000, 100000]);
    expect(scale.ticks).toEqual([90000, 95000, 100000, 105000, 110000]);
    expect(scale.minCents).toBeLessThan(100000);
    expect(scale.maxCents).toBeGreaterThan(100000);
  });

  it("anchors a growing positive series at zero without negative ticks", () => {
    const scale = computeYScale([0, 100000]);
    expect(scale.minCents).toBe(0);
    expect(scale.maxCents).toBeGreaterThanOrEqual(100000);
    expect(scale.ticks.every((tick) => tick >= 0)).toBe(true);
    expect(scale.ticks).toHaveLength(6);
  });

  it("keeps a negative series at or below zero", () => {
    const scale = computeYScale([-150000, -20000]);
    expect(scale.maxCents).toBe(0);
    expect(scale.minCents).toBeLessThanOrEqual(-150000);
    expect(scale.ticks.every((tick) => tick <= 0)).toBe(true);
  });

  it("contains the data and produces ascending, finite ticks", () => {
    const samples = [
      [12345, 98765],
      [-50000, 75000],
      [1, 2],
      [777, 778, 779],
      [-999999999, 999999999],
      [],
    ];

    for (const values of samples) {
      const scale = computeYScale(values);
      expect(scale.ticks.length).toBeGreaterThanOrEqual(2);
      expect(scale.ticks.length).toBeLessThanOrEqual(10);
      expect(scale.ticks.every(Number.isFinite)).toBe(true);
      expect(scale.ticks[0]).toBe(scale.minCents);
      expect(scale.ticks[scale.ticks.length - 1]).toBe(scale.maxCents);

      for (let index = 1; index < scale.ticks.length; index += 1) {
        expect(scale.ticks[index]).toBeGreaterThan(scale.ticks[index - 1]);
      }
      for (const value of values) {
        expect(value).toBeGreaterThanOrEqual(scale.minCents);
        expect(value).toBeLessThanOrEqual(scale.maxCents);
      }
    }
  });
});

describe("pickTickIndices", () => {
  it("returns every labeled point when there is room", () => {
    const points = [
      point(0, "Open", "baseline"),
      point(0.5, "12:00 PM"),
      point(1, "Now", "now"),
    ];
    expect(pickTickIndices(points, 4)).toEqual([0, 1, 2]);
  });

  it("ignores points without axis labels", () => {
    const points = Array.from({ length: 8 }, (_, index) =>
      point(index / 7, index === 0 ? "" : `D${index}`, index === 0 ? "baseline" : "day"),
    );
    const ticks = pickTickIndices(points, 4);
    expect(ticks).toEqual([1, 3, 5, 7]);
  });

  it("avoids crowding event labels near the right edge", () => {
    const points = [
      point(0, "Open", "baseline"),
      point(0.5, "10:00 AM"),
      point(0.9, "2:00 PM"),
      point(0.92, "2:05 PM"),
      point(1, "Now", "now"),
    ];
    expect(pickTickIndices(points, 4)).toEqual([0, 1, 4]);
  });

  it("drops labels that crowd the edges even when candidates fit maxTicks", () => {
    const points = [
      point(0, "Open", "baseline"),
      point(0.999, "6:03 PM"),
      point(0.9994, "6:03 PM"),
      point(0.9997, "6:03 PM"),
      point(1, "Now", "now"),
    ];
    expect(pickTickIndices(points, 4)).toEqual([0, 4]);
  });

  it("keeps first and last labels for a dense 30-day series", () => {
    const points = Array.from({ length: 31 }, (_, index) =>
      point(index / 30, index === 0 ? "" : `D${index}`, index === 0 ? "baseline" : "day"),
    );
    const ticks = pickTickIndices(points, 5);
    expect(ticks).toHaveLength(5);
    expect(ticks[0]).toBe(1);
    expect(ticks[ticks.length - 1]).toBe(30);
    expect([...ticks].sort((a, b) => a - b)).toEqual(ticks);
  });
});
