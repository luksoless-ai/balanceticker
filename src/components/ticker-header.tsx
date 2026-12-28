import { SlidersHorizontal } from "lucide-react";

interface TickerHeaderProps {
  onOpenSettings: () => void;
  settingsDisabled?: boolean;
}

export function TickerHeader({
  onOpenSettings,
  settingsDisabled = false,
}: TickerHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-6 lg:px-8">
        <a
          href="#top"
          className="inline-flex items-center gap-3 rounded-xl"
          aria-label="Balance Ticker — back to top"
        >
          <span
            aria-hidden="true"
            className="grid size-9 flex-none place-items-center rounded-[11px] bg-accent text-accent-ink shadow-[0_0_30px_-6px_rgba(200,247,81,0.65)]"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 17.5 8.2 12l3.6 3.2L19.5 6.5" />
              <path d="M14.5 6.5h5v5" />
            </svg>
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-[15px] font-semibold uppercase tracking-[0.13em] text-ink">
              Balance<span className="text-accent">Ticker</span>
            </span>
            <span className="mt-1.5 hidden font-mono text-[9px] uppercase tracking-[0.28em] text-faint sm:block">
              Personal ledger
            </span>
          </span>
        </a>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted sm:inline-flex">
            <span className="relative flex size-1.5" aria-hidden="true">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-accent" />
            </span>
            Local only
          </span>
          <span className="hidden rounded-lg border border-line bg-surface/50 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-faint md:inline-block">
            USD
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            disabled={settingsDisabled}
            aria-label="Open settings"
            title="Settings"
            className="icon-button"
          >
            <SlidersHorizontal size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
