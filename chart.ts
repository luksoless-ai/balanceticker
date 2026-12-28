import type { BalancePoint } from "./ledger";

export interface YScale {
  minCents: number;
  maxCents: number;
  ticks: number[];
}

function niceStep(rawStep: number): number {
  if (!Number.isFinite(rawStep) || rawStep <= 0) return 1;
  const exponent = Math.floor(Math.log10(rawStep));
  const magnitude = 10 ** exponent;
  const fraction = rawStep / magnitude;
  let niceFraction: number;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 2.5) niceFraction = 2.5;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  return niceFraction * magnitude;
}

/**
 * Builds a clean, padded y-axis in cents with roughly 4–7 evenly spaced ticks.
 * An all-zero series gets a 0..$100 frame so the flat line sits on the floor.
 */
export function computeYScale(values: number[]): YScale {
  if (values.length === 0) {
    return computeYScale([0]);
  }

  const dataMin = Math.min(...values);
  const dataMax = Math.max(...values);
  let targetMin: number;
  let targetMax: number;

  if (dataMin === dataMax) {
    if (dataMin === 0) {
      targetMin = 0;
      targetMax = 10_000;
    } else {
      const pad = Math.max(Math.abs(dataMin) * 0.08, 100);
      targetMin = dataMin - pad;
      targetMax = dataMax + pad;
    }
  } else {
    const pad = (dataMax - dataMin) * 0.12;
    targetMin = dataMin - pad;
    targetMax = dataMax + pad;
  }

  const step = niceStep((targetMax - targetMin) / 5);
  let niceMin = Math.floor(targetMin / step) * step;
  let niceMax = Math.ceil(targetMax / step) * step;

  // Anchor all-positive series at zero rather than showing a negative axis.
  if (dataMin >= 0 && niceMin < 0) niceMin = 0;
  if (dataMin < 0 && dataMax <= 0 && niceMax > 0) niceMax = 0;

  const count = Math.round((niceMax - niceMin) / step);
  const ticks: number[] = [];

  for (let index = 0; index <= count; index += 1) {
    ticks.push(Number((niceMin + step * index).toFixed(6)));
  }

  return {
    minCents: ticks[0],
    maxCents: ticks[ticks.length - 1],
    ticks,
  };
}

/**
 * Picks at most maxTicks labeled points. The first and last labeled points are
 * always kept; interior labels are placed near even x positions. A minimum-gap
 * rule drops labels that would crowd each other, even when there are fewer
 * candidates than maxTicks (for example, several entries added in one minute).
 */
export function pickTickIndices(
  points: BalancePoint[],
  maxTicks = 5,
): number[] {
  const candidates: number[] = [];
  points.forEach((point, index) => {
    if (point.axisLabel.trim()) candidates.push(index);
  });

  if (candidates.length === 0) return [];

  const limit = Math.max(2, maxTicks);
  const first = candidates[0];
  const last = candidates[candidates.length - 1];
  if (first === last) return [first];

  const firstX = points[first].x;
  const lastX = points[last].x;
  const span = lastX - firstX;
  if (span <= 0) return [first];

  const chosen = new Set<number>([first, last]);
  const minGap = (span / Math.max(1, limit - 1)) * 0.6;
  const interior = candidates.filter(
    (index) => index !== first && index !== last,
  );
  const slots = limit - 2;

  for (let slot = 1; slot <= slots; slot += 1) {
    const targetX = firstX + (span * slot) / (slots + 1);
    const ordered = [...interior].sort(
      (a, b) =>
        Math.abs(points[a].x - targetX) - Math.abs(points[b].x - targetX),
    );

    for (const index of ordered) {
      if (chosen.has(index)) continue;
      const isFarEnough = Array.from(chosen).every(
        (chosenIndex) =>
          Math.abs(points[chosenIndex].x - points[index].x) >= minGap,
      );
      if (isFarEnough) {
        chosen.add(index);
        break;
      }
    }
  }

  return Array.from(chosen).sort((a, b) => a - b);
}
