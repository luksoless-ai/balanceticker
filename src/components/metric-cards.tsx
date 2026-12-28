import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import {
  RANGES,
  formatCurrency,
  formatSignedCurrency,
  formatSignedPercent,
  type RangeMetrics,
} from "@/lib/ledger";

type Direction = "positive" | "negative" | "neutral";

function directionOf(value: number): Direction {
  if (value > 0) return "positive";
  if (value < 0) return "negative";
  return "neutral";
}

const TONE: Record<Direction, string> = {
  positive: "text-positive",
  negative: "text-negative",
  neutral: "text-ink",
};

const ICON_WRAP: Record<Direction, string> = {
  positive: "border-positive/20 bg-positive/10 text-positive",
  negative: "border-negative/20 bg-negative/10 text-negative",
  neutral: "border-line bg-white/[0.03] text-muted",
};

/**
 * Picks a size step for a metric value based on its formatted length. The
 * middle steps exist so narrow two-column cards (around 640px wide) still fit
 * large balances without clipping.
 */
function valueSizeClass(text: string): string {
  if (text.length <= 11) {
    return "text-[1.9rem] sm:text-[1.6rem] md:text-[1.95rem] lg:text-[2.1rem]";
  }
  if (text.length <= 16) {
    return "text-[1.45rem] sm:text-[1.3rem] md:text-[1.7rem] lg:text-[1.9rem]";
  }
  return "text-[1.2rem] sm:text-[1rem] md:text-[1.35rem] lg:text-[1.65rem]";
}

function TrendIcon({ direction }: { direction: Direction }) {
  const Icon =
    direction === "positive"
      ? TrendingUp
      : direction === "negative"
        ? TrendingDown
        : Minus;
  return (
    <span
      aria-hidden="true"
      className={`grid size-10 flex-none place-items-center rounded-xl border ${ICON_WRAP[direction]}`}
    >
      <Icon size={18} strokeWidth={2} />
    </span>
  );
}

interface MetricCardsProps {
  metrics: RangeMetrics;
}

export function MetricCards({ metrics }: MetricCardsProps) {
  const netDirection = directionOf(metrics.netKeptCents);
  const percentDirection =
    metrics.percentChange === null
      ? "neutral"
      : directionOf(metrics.percentChange);
  const caption = RANGES[metrics.range].caption;
  const netText = formatSignedCurrency(metrics.netKeptCents);
  const percentText = formatSignedPercent(metrics.percentChange);

  let netDetail: string;
  if (metrics.entryCount === 0) {
    netDetail = "No entries in this window yet.";
  } else if (metrics.incomeCents === 0 && metrics.expenseCents === 0) {
    netDetail = "Income and expenses cancel out.";
  } else {
    netDetail = `In ${formatSignedCurrency(metrics.incomeCents)} · Out ${formatSignedCurrency(-metrics.expenseCents)}`;
  }

  const percentDetail =
    metrics.percentChange === null
      ? `Window opened at ${formatCurrency(metrics.startBalanceCents)} — no percentage baseline.`
      : `From ${formatCurrency(metrics.startBalanceCents)} at window open.`;

  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
      <article
        aria-labelledby="net-kept-label"
        className="panel rise-in p-5 sm:p-6"
        style={{ animationDelay: "60ms" }}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="net-kept-label" className="eyebrow">
            Net kept
          </h2>
          <span className="chip">{caption}</span>
        </div>
        <div className="mt-5 flex items-center gap-3.5">
          <TrendIcon direction={netDirection} />
          <p
            data-testid="net-kept"
            data-cents={metrics.netKeptCents}
            className={`min-w-0 font-medium leading-none tracking-[-0.045em] tabular ${valueSizeClass(netText)} ${TONE[netDirection]}`}
          >
            {netText}
          </p>
        </div>
        <p className="mt-4 font-mono text-[11px] leading-relaxed tracking-[0.02em] text-faint">
          {netDetail}
        </p>
      </article>

      <article
        aria-labelledby="percent-change-label"
        className="panel rise-in p-5 sm:p-6"
        style={{ animationDelay: "120ms" }}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="percent-change-label" className="eyebrow">
            % Change
          </h2>
          <span className="chip">{caption}</span>
        </div>
        <div className="mt-5 flex items-center gap-3.5">
          <TrendIcon direction={percentDirection} />
          <p
            data-testid="percent-change"
            className={`min-w-0 font-medium leading-none tracking-[-0.045em] tabular ${valueSizeClass(percentText)} ${TONE[percentDirection]}`}
          >
            {percentText}
          </p>
        </div>
        <p className="mt-4 font-mono text-[11px] leading-relaxed tracking-[0.02em] text-faint">
          {percentDetail}
        </p>
      </article>
    </div>
  );
}
