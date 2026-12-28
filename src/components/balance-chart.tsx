"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ArrowRight, ChartLine } from "lucide-react";
import { computeYScale, pickTickIndices } from "@/lib/chart";
import {
  RANGES,
  RANGE_KEYS,
  formatCompactCurrency,
  formatCurrency,
  formatFullDate,
  formatSignedCurrency,
  formatSignedPercent,
  formatWindowRange,
  type BalancePoint,
  type RangeKey,
  type RangeMetrics,
} from "@/lib/ledger";

type Trend = "up" | "down" | "flat";

const LINE_COLOR: Record<Trend, string> = {
  up: "#c8f751",
  down: "#ff6675",
  flat: "#93a89f",
};

const DELTA_TONE: Record<Trend, string> = {
  up: "text-positive",
  down: "text-negative",
  flat: "text-muted",
};

function trendOf(delta: number): Trend {
  if (delta > 0) return "up";
  if (delta < 0) return "down";
  return "flat";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

interface BalanceChartProps {
  metrics: RangeMetrics;
  isPristine: boolean;
  onRangeChange: (range: RangeKey) => void;
}

export function BalanceChart({
  metrics,
  isPristine,
  onRangeChange,
}: BalanceChartProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { range } = metrics;

  function handleTabKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const currentIndex = RANGE_KEYS.indexOf(range);
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % RANGE_KEYS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + RANGE_KEYS.length) % RANGE_KEYS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = RANGE_KEYS.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    onRangeChange(RANGE_KEYS[nextIndex]);
    requestAnimationFrame(() => tabRefs.current[nextIndex]?.focus());
  }

  return (
    <section
      aria-labelledby="chart-heading"
      className="panel rise-in overflow-hidden"
      style={{ animationDelay: "180ms" }}
    >
      <div className="flex flex-col gap-4 px-5 pt-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6 sm:pt-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 id="chart-heading" className="eyebrow !text-ink">
              Balance history
            </h2>
            <span
              aria-hidden="true"
              className="hidden size-1 rounded-full bg-line-strong sm:block"
            />
            <span
              data-testid="chart-window"
              className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint"
            >
              {formatWindowRange(metrics.windowStart, metrics.windowEnd)}
            </span>
          </div>
          <p
            aria-hidden="true"
            className="mt-1.5 text-xs text-faint"
          >
            Hover, tap, or use arrow keys to inspect the tape.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Chart time range"
          onKeyDown={handleTabKeyDown}
          className="flex w-full flex-none items-center gap-1 rounded-xl border border-line bg-background/60 p-1 sm:w-auto"
        >
          {RANGE_KEYS.map((key, index) => {
            const selected = range === key;
            return (
              <button
                key={key}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                type="button"
                role="tab"
                id={`chart-tab-${key}`}
                aria-selected={selected}
                aria-controls="chart-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => onRangeChange(key)}
                className={`h-8 flex-1 rounded-lg px-3.5 text-xs font-semibold tracking-[0.01em] transition-[color,background-color,box-shadow] duration-200 sm:flex-none ${
                  selected
                    ? "bg-accent text-accent-ink shadow-[0_0_24px_-8px_rgba(200,247,81,0.7)]"
                    : "text-muted hover:bg-white/[0.04] hover:text-ink"
                }`}
              >
                {RANGES[key].label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="chart-panel"
        role="tabpanel"
        aria-labelledby={`chart-tab-${range}`}
        className="px-2 pb-3 pt-2 sm:px-3 sm:pb-4"
      >
        <ChartPlot key={range} metrics={metrics} isPristine={isPristine} />
      </div>
    </section>
  );
}

interface ChartPlotProps {
  metrics: RangeMetrics;
  isPristine: boolean;
}

function ChartPlot({ metrics, isPristine }: ChartPlotProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [focused, setFocused] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [pointerIndex, setPointerIndex] = useState<number | null>(null);
  const baseId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const instructionsId = `${baseId}-instructions`;
  const summaryId = `${baseId}-summary`;
  const gradientId = `${baseId}-area`;

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      setSize((previous) =>
        previous.width === width && previous.height === height
          ? previous
          : { width, height },
      );
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const { points, startBalanceCents, currentBalanceCents } = metrics;
  const hasSize = size.width > 0 && size.height > 0;

  const lastIndex = points.length - 1;
  const clampedSelected =
    selectedIndex === null ? null : clamp(selectedIndex, 0, lastIndex);
  const clampedPointer =
    pointerIndex === null ? null : clamp(pointerIndex, 0, lastIndex);
  const activeIndex =
    clampedPointer ?? (focused ? (clampedSelected ?? lastIndex) : null);
  const activePoint: BalancePoint | null =
    activeIndex === null ? null : (points[activeIndex] ?? null);
  const hasActivePoint = activePoint !== null;

  // A tap keeps its tooltip visible after the finger lifts, so dismiss it when
  // the person touches anywhere outside the scrubber.
  useEffect(() => {
    if (!hasActivePoint) return;

    function handleOutsidePointerDown(event: PointerEvent) {
      const scrubber = scrubberRef.current;
      if (
        scrubber &&
        event.target instanceof Node &&
        scrubber.contains(event.target)
      ) {
        return;
      }
      setPointerIndex(null);
      setSelectedIndex(null);
    }

    document.addEventListener("pointerdown", handleOutsidePointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", handleOutsidePointerDown, true);
  }, [hasActivePoint]);

  const changeCents = currentBalanceCents - startBalanceCents;
  const trend = trendOf(changeCents);
  const lineColor = LINE_COLOR[trend];

  const percentPhrase =
    metrics.percentChange === null
      ? ""
      : `, ${formatSignedPercent(metrics.percentChange)}`;
  const summary = `${RANGES[metrics.range].label} view, ${formatFullDate(metrics.windowStart)} to ${formatFullDate(metrics.windowEnd)}. Opened at ${formatCurrency(startBalanceCents)}, now ${formatCurrency(currentBalanceCents)}, a change of ${formatSignedCurrency(changeCents)}${percentPhrase}.`;

  function selectFromPointer(event: ReactPointerEvent<HTMLDivElement>) {
    if (points.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);

    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < points.length; index += 1) {
      const distance = Math.abs(points[index].x - ratio);
      if (distance <= bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    }

    setPointerIndex(bestIndex);
    setSelectedIndex(bestIndex);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    selectFromPointer(event);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    selectFromPointer(event);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const current = activeIndex ?? lastIndex;
    let next: number;

    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      next = Math.min(lastIndex, current + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      next = Math.max(0, current - 1);
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = lastIndex;
    } else {
      return;
    }

    event.preventDefault();
    setPointerIndex(null);
    setSelectedIndex(next);
  }

  // Layout uses the measured width; while unmeasured these placeholders are unused.
  const compact = size.width < 480;
  const plotLeft = compact ? 8 : 12;
  const plotRight = compact ? 52 : 68;
  const plotTop = 16;
  const plotBottom = 30;
  const plotWidth = Math.max(1, size.width - plotLeft - plotRight);
  const plotHeight = Math.max(1, size.height - plotTop - plotBottom);
  const floorY = plotTop + plotHeight;
  const yScale = computeYScale(points.map((point) => point.balanceCents));
  const ySpan = Math.max(1, yScale.maxCents - yScale.minCents);

  const xFor = (point: BalancePoint) => plotLeft + point.x * plotWidth;
  const yFor = (cents: number) =>
    plotTop + ((yScale.maxCents - cents) / ySpan) * plotHeight;

  const coordinates = points.map((point) => ({
    x: xFor(point),
    y: yFor(point.balanceCents),
  }));
  const linePath = coordinates
    .map(
      (coordinate, index) =>
        `${index === 0 ? "M" : "L"}${coordinate.x.toFixed(2)},${coordinate.y.toFixed(2)}`,
    )
    .join(" ");
  const areaPath =
    coordinates.length > 0
      ? `${linePath} L${coordinates[coordinates.length - 1].x.toFixed(2)},${floorY.toFixed(2)} L${coordinates[0].x.toFixed(2)},${floorY.toFixed(2)} Z`
      : "";

  const maxTicks = size.width < 480 ? 3 : size.width < 800 ? 4 : 5;
  const tickIndices = pickTickIndices(points, maxTicks);
  const baselineY = yFor(startBalanceCents);
  const lastCoordinate = coordinates[coordinates.length - 1];
  const activeCoordinate =
    activeIndex === null ? null : coordinates[activeIndex];

  const tooltipWidth = 196;
  let tooltipLeft = 0;
  let tooltipTop = 0;
  if (activeCoordinate) {
    const placeOnLeft = activeCoordinate.x > size.width * 0.58;
    const rawLeft = placeOnLeft
      ? activeCoordinate.x - tooltipWidth - 14
      : activeCoordinate.x + 14;
    tooltipLeft = clamp(rawLeft, 8, Math.max(8, size.width - tooltipWidth - 8));
    tooltipTop = clamp(activeCoordinate.y - 46, 6, Math.max(6, size.height - 118));
  }

  const activeDelta =
    activePoint && activePoint.balanceCents - startBalanceCents;
  const activeTrend = activeDelta === null ? "flat" : trendOf(activeDelta);
  const sliderValueText = activePoint
    ? `${activePoint.title}, ${activePoint.subtitle}: ${formatCurrency(activePoint.balanceCents)}`
    : `Latest balance: ${formatCurrency(currentBalanceCents)}`;

  return (
    <div
      ref={wrapperRef}
      data-testid="balance-chart"
      className="relative h-[292px] w-full touch-pan-y select-none sm:h-[348px] lg:h-[376px]"
    >
      <p id={instructionsId} className="sr-only">
        Use the left and right arrow keys to move through balance points. Home
        and End jump to the first and latest points.
      </p>
      <p id={summaryId} className="sr-only">
        {summary}
      </p>

      {hasSize ? (
        <>
          <svg
            width={size.width}
            height={size.height}
            viewBox={`0 0 ${size.width} ${size.height}`}
            className="block overflow-hidden"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <linearGradient
                id={gradientId}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1={plotTop}
                x2="0"
                y2={floorY}
              >
                <stop offset="0%" stopColor={lineColor} stopOpacity="0.26" />
                <stop offset="55%" stopColor={lineColor} stopOpacity="0.08" />
                <stop offset="100%" stopColor={lineColor} stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Horizontal grid + right-hand y labels */}
            <g>
              {yScale.ticks.map((tick) => {
                const y = yFor(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={plotLeft}
                      x2={plotLeft + plotWidth}
                      y1={y}
                      y2={y}
                      stroke={
                        tick === 0
                          ? "rgba(238, 244, 240, 0.12)"
                          : "rgba(238, 244, 240, 0.065)"
                      }
                      strokeWidth="1"
                    />
                    <text
                      x={plotLeft + plotWidth + (compact ? 8 : 12)}
                      y={y + 3.5}
                      textAnchor="start"
                      className="font-mono"
                      fontSize={compact ? 10 : 10.5}
                      fill="var(--color-faint)"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {formatCompactCurrency(tick)}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* Opening-balance reference */}
            <line
              x1={plotLeft}
              x2={plotLeft + plotWidth}
              y1={baselineY}
              y2={baselineY}
              stroke="rgba(149, 167, 159, 0.35)"
              strokeWidth="1"
              strokeDasharray="2 5"
            />

            {/* Area + line */}
            <path d={areaPath} fill={`url(#${gradientId})`} className="chart-area" />
            <path
              key={metrics.range}
              d={linePath}
              fill="none"
              stroke={lineColor}
              strokeWidth={compact ? 2 : 2.35}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className="chart-line"
            />

            {/* Pulsing end marker */}
            {lastCoordinate ? (
              <g>
                <circle
                  cx={lastCoordinate.x}
                  cy={lastCoordinate.y}
                  r="4.2"
                  fill={lineColor}
                  className="chart-dot-ring"
                />
                <circle
                  cx={lastCoordinate.x}
                  cy={lastCoordinate.y}
                  r="4"
                  fill={lineColor}
                  stroke="#0a110e"
                  strokeWidth="2.2"
                />
              </g>
            ) : null}

            {/* X-axis labels */}
            <g>
              {tickIndices.map((index, position) => {
                const point = points[index];
                const x = xFor(point);
                const anchor =
                  index === tickIndices[0] && tickIndices.length > 1
                    ? "start"
                    : index === tickIndices[tickIndices.length - 1] &&
                        tickIndices.length > 1
                      ? "end"
                      : "middle";
                return (
                  <text
                    key={`${point.id}-${position}`}
                    x={x}
                    y={size.height - 8}
                    textAnchor={anchor}
                    className="font-mono"
                    fontSize={compact ? 9.5 : 10.5}
                    fill="var(--color-faint)"
                  >
                    {point.axisLabel}
                  </text>
                );
              })}
            </g>

            {/* Crosshair + active dot */}
            {activeCoordinate ? (
              <g>
                <line
                  x1={activeCoordinate.x}
                  x2={activeCoordinate.x}
                  y1={plotTop}
                  y2={floorY}
                  stroke="rgba(238, 244, 240, 0.32)"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <circle
                  cx={activeCoordinate.x}
                  cy={activeCoordinate.y}
                  r="4.6"
                  fill={lineColor}
                  stroke="#0a110e"
                  strokeWidth="2.4"
                />
              </g>
            ) : null}
          </svg>

          {/* Interactive scrubber over the plot area */}
          <div
            role="slider"
            tabIndex={0}
            ref={scrubberRef}
            aria-label="Balance history scrubber"
            aria-orientation="horizontal"
            aria-valuemin={0}
            aria-valuemax={lastIndex}
            aria-valuenow={activeIndex ?? lastIndex}
            aria-valuetext={sliderValueText}
            aria-describedby={`${instructionsId} ${summaryId}`}
            data-testid="chart-scrubber"
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onPointerLeave={(event) => {
              // Touch pointers "leave" on lift even though the tap should keep
              // its tooltip open. pointercancel (scroll) and outside taps clear.
              if (event.pointerType !== "touch") setPointerIndex(null);
            }}
            onPointerCancel={() => setPointerIndex(null)}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              setSelectedIndex(null);
              setPointerIndex(null);
            }}
            className="absolute z-10 cursor-crosshair rounded-md outline-none"
            style={{
              left: plotLeft,
              top: plotTop,
              width: plotWidth,
              height: plotHeight,
            }}
          />
        </>
      ) : null}

      {/* Tooltip */}
      {activeCoordinate && activePoint ? (
        <div
          aria-hidden="true"
          data-testid="chart-tooltip"
          className="pointer-events-none absolute z-20 w-[196px]"
          style={{ left: tooltipLeft, top: tooltipTop }}
        >
          <div className="rounded-xl border border-line-strong/90 bg-[#0b1411]/95 px-3.5 py-3 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.95)] backdrop-blur-md">
            <p className="truncate text-xs font-medium text-ink">
              {activePoint.title}
            </p>
            <p className="mt-0.5 truncate font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
              {activePoint.subtitle}
            </p>
            <p
              data-testid="chart-tooltip-balance"
              className="mt-2 font-mono text-sm font-semibold tracking-[-0.02em] text-ink tabular"
            >
              {formatCurrency(activePoint.balanceCents)}
            </p>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-line/80 pt-2">
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                vs open
              </span>
              <span
                className={`font-mono text-[10px] tabular ${DELTA_TONE[activeTrend]}`}
              >
                {formatSignedCurrency(activeDelta ?? 0)}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {/* First-run empty overlay */}
      {isPristine ? (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-4">
          <div className="pointer-events-auto w-full max-w-[310px] rounded-2xl border border-line-strong/80 bg-surface/95 px-5 py-4 text-center shadow-[0_24px_70px_-20px_rgba(0,0,0,0.95)] backdrop-blur-md">
            <span
              aria-hidden="true"
              className="mx-auto grid size-10 place-items-center rounded-xl border border-accent/25 bg-accent/10 text-accent"
            >
              <ChartLine size={18} />
            </span>
            <p className="mt-3 text-sm font-medium text-ink">
              Your ticker is waiting
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Add your first income or expense to start plotting your balance.
            </p>
            <a
              href="#add-entry"
              className="mt-3 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:decoration-accent"
            >
              Add first entry
              <ArrowRight size={12} aria-hidden="true" />
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
