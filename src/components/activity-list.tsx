import {
  ArrowDownLeft,
  ArrowUpRight,
  ReceiptText,
  Trash2,
} from "lucide-react";
import {
  formatEntryDate,
  formatSignedCurrency,
  signedCents,
  type Entry,
} from "@/lib/ledger";

interface ActivityListProps {
  entries: Entry[];
  todayKey: string;
  onDelete: (id: string) => void;
}

export function ActivityList({
  entries,
  todayKey,
  onDelete,
}: ActivityListProps) {
  return (
    <section
      aria-labelledby="activity-heading"
      className="panel overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div>
          <h2 id="activity-heading" className="eyebrow !text-ink">
            Activity
          </h2>
          <p className="mt-1.5 text-xs text-faint">
            Every entry, newest first.
          </p>
        </div>
        <span className="chip" data-testid="activity-count">
          {entries.length} {entries.length === 1 ? "entry" : "entries"}
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="border-t border-line/80 px-6 py-10">
          <div className="mx-auto flex max-w-[240px] flex-col items-center text-center">
            <span
              aria-hidden="true"
              className="grid size-11 place-items-center rounded-2xl border border-dashed border-line-strong bg-white/[0.02] text-faint"
            >
              <ReceiptText size={19} />
            </span>
            <p className="mt-3.5 text-sm font-medium text-ink">
              No entries yet
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Add your first income or expense and the tape starts moving.
            </p>
          </div>
        </div>
      ) : (
        <ul
          aria-label="Ledger entries"
          className="max-h-[420px] divide-y divide-line/70 overflow-y-auto overscroll-contain border-t border-line/80"
        >
          {entries.map((entry) => {
            const isIncome = entry.type === "income";
            return (
              <li
                key={entry.id}
                data-testid={`entry-${entry.id}`}
                className="entry-row flex items-center gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-white/[0.022] sm:px-5"
              >
                <span
                  aria-hidden="true"
                  className={`grid size-9 flex-none place-items-center rounded-xl border ${
                    isIncome
                      ? "border-positive/20 bg-positive/10 text-positive"
                      : "border-negative/20 bg-negative/10 text-negative"
                  }`}
                >
                  {isIncome ? (
                    <ArrowDownLeft size={16} strokeWidth={2.1} />
                  ) : (
                    <ArrowUpRight size={16} strokeWidth={2.1} />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <p
                    title={entry.label}
                    className="truncate text-sm font-medium tracking-[-0.01em] text-ink"
                  >
                    {entry.label}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                    <time dateTime={entry.date}>
                      {formatEntryDate(entry.date, todayKey)}
                    </time>
                    <span aria-hidden="true"> · </span>
                    {isIncome ? "Income" : "Expense"}
                  </p>
                </div>

                <p
                  className={`flex-none font-mono text-[13px] font-medium tracking-[-0.02em] tabular ${
                    isIncome ? "text-positive" : "text-negative"
                  }`}
                >
                  {formatSignedCurrency(signedCents(entry))}
                </p>

                <button
                  type="button"
                  onClick={() => onDelete(entry.id)}
                  aria-label={`Delete ${entry.label}`}
                  title="Delete entry"
                  data-testid={`delete-${entry.id}`}
                  className="ml-0.5 inline-flex size-9 flex-none items-center justify-center rounded-lg text-faint transition-colors duration-150 hover:bg-negative/10 hover:text-negative focus-visible:bg-negative/10 focus-visible:text-negative"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
