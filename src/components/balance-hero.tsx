import { Plus } from "lucide-react";
import { formatCurrency, formatCurrencyParts } from "@/lib/ledger";

interface BalanceHeroProps {
  currentBalanceCents: number;
  openingBalanceCents: number;
  entryCount: number;
}

export function BalanceHero({
  currentBalanceCents,
  openingBalanceCents,
  entryCount,
}: BalanceHeroProps) {
  const parts = formatCurrencyParts(currentBalanceCents);
  const valueTone = parts.negative ? "text-negative" : "text-ink";
  const digitCount = parts.whole.replace(/\D/g, "").length;
  // Step the display size down for very large balances so they never clip.
  const valueSize =
    digitCount <= 8
      ? "text-[clamp(2.5rem,10.5vw,5.35rem)]"
      : digitCount <= 10
        ? "text-[clamp(2rem,8.6vw,4.5rem)]"
        : digitCount <= 12
          ? "text-[clamp(1.75rem,7vw,3.8rem)]"
          : "text-[clamp(1.45rem,5.6vw,3.2rem)]";

  return (
    <section
      aria-labelledby="balance-heading"
      className="panel rise-in overflow-hidden p-5 sm:p-7 lg:p-8"
    >
      <div
        aria-hidden="true"
        className="hero-grid pointer-events-none absolute inset-0 opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-32 size-[22rem] rounded-full bg-accent/[0.09] blur-3xl"
      />

      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <h1
            id="balance-heading"
            className="eyebrow flex items-center gap-2.5 !text-muted"
          >
            <span
              aria-hidden="true"
              className="block h-3.5 w-1 rounded-full bg-accent shadow-[0_0_14px_rgba(200,247,81,0.8)]"
            />
            Current balance
          </h1>
          <span className="chip">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-accent"
            />
            All time
          </span>
        </div>

        <div className="mt-5 sm:mt-6" data-testid="current-balance">
          <span className="sr-only">
            Current balance: {formatCurrency(currentBalanceCents)}
          </span>
          <p
            aria-hidden="true"
            data-testid="current-balance-value"
            data-cents={currentBalanceCents}
            className={`flex items-baseline whitespace-nowrap font-medium leading-none tracking-[-0.055em] tabular ${valueSize} ${valueTone}`}
          >
            <span className="mr-[0.05em] text-[0.5em] font-normal tracking-[-0.02em] text-muted">
              {parts.negative ? "−" : ""}
              {parts.symbol}
            </span>
            <span>{parts.whole}</span>
            <span className="text-[0.48em] font-normal tracking-[-0.02em] text-muted">
              .{parts.fraction}
            </span>
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line/80 pt-4 sm:mt-7">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-faint sm:text-[11px]">
            <span>
              Opening{" "}
              <span className="text-muted tabular">
                {formatCurrency(openingBalanceCents)}
              </span>
            </span>
            <span
              aria-hidden="true"
              className="size-1 rounded-full bg-line-strong"
            />
            <span>
              <span className="text-muted tabular">{entryCount}</span>{" "}
              {entryCount === 1 ? "entry" : "entries"} on file
            </span>
          </div>

          <a
            href="#add-entry"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-accent/25 bg-accent/[0.08] px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent transition-colors hover:border-accent/50 hover:bg-accent/15"
          >
            <Plus size={14} aria-hidden="true" />
            Add entry
          </a>
        </div>
      </div>
    </section>
  );
}
