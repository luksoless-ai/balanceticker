import { Trash2, Undo2, X } from "lucide-react";
import type { Entry } from "@/lib/ledger";

interface UndoToastProps {
  entry: Entry;
  onUndo: () => void;
  onDismiss: () => void;
}

export function UndoToast({ entry, onUndo, onDismiss }: UndoToastProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4 sm:bottom-7">
      <div
        role="status"
        data-testid="undo-toast"
        className="toast-in pointer-events-auto relative flex max-w-[calc(100vw-2rem)] items-center gap-2.5 overflow-hidden rounded-2xl border border-line-strong bg-[#0c1612]/95 py-2.5 pl-3.5 pr-2 shadow-[0_24px_70px_-16px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:gap-3"
      >
        <span
          aria-hidden="true"
          className="grid size-8 flex-none place-items-center rounded-lg border border-line bg-white/[0.03] text-faint"
        >
          <Trash2 size={14} />
        </span>
        <p className="min-w-0 max-w-[210px] truncate text-sm text-muted sm:max-w-[280px]">
          Deleted <span className="font-medium text-ink">“{entry.label}”</span>
        </p>
        <button
          type="button"
          data-testid="undo-button"
          onClick={onUndo}
          className="inline-flex h-9 flex-none items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-accent transition-colors hover:border-accent/50 hover:bg-accent/15"
        >
          <Undo2 size={14} aria-hidden="true" />
          Undo
        </button>
        <button
          type="button"
          data-testid="dismiss-toast"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="inline-flex size-9 flex-none items-center justify-center rounded-lg text-faint transition-colors hover:bg-white/[0.05] hover:text-ink"
        >
          <X size={15} aria-hidden="true" />
        </button>
        <span
          aria-hidden="true"
          className="toast-progress absolute inset-x-0 bottom-0 h-[2px] bg-accent/70"
        />
      </div>
    </div>
  );
}
