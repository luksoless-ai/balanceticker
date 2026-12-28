"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  CircleAlert,
  LockKeyhole,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  centsToInput,
  formatCurrency,
  parseOpeningBalance,
} from "@/lib/ledger";

interface SettingsDialogProps {
  openingBalanceCents: number;
  entryCount: number;
  onClose: () => void;
  onSaveOpeningBalance: (cents: number) => void;
  onClearAll: () => void;
}

export function SettingsDialog({
  openingBalanceCents,
  entryCount,
  onClose,
  onSaveOpeningBalance,
  onClearAll,
}: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openingInputRef = useRef<HTMLInputElement>(null);
  const clearButtonRef = useRef<HTMLButtonElement>(null);
  const cancelClearRef = useRef<HTMLButtonElement>(null);

  const [openingInput, setOpeningInput] = useState(() =>
    centsToInput(openingBalanceCents),
  );
  const [openingError, setOpeningError] = useState<string | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();

    const frame = requestAnimationFrame(() => {
      openingInputRef.current?.focus();
      openingInputRef.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (confirmingClear) cancelClearRef.current?.focus();
  }, [confirmingClear]);

  function requestClose() {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    else onClose();
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseOpeningBalance(openingInput);
    if (!parsed.ok) {
      setOpeningError(parsed.error);
      openingInputRef.current?.focus();
      return;
    }
    onSaveOpeningBalance(parsed.cents);
    requestClose();
  }

  function handleClearAll() {
    onClearAll();
    requestClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-title"
      className="settings-dialog"
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div className="max-h-[min(88vh,760px)] w-[min(92vw,30rem)] overflow-y-auto rounded-[1.25rem] border border-line-strong/80 bg-surface p-5 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.95)] sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Preferences</p>
            <h2
              id="settings-title"
              className="mt-1.5 text-xl font-medium tracking-[-0.025em] text-ink"
            >
              Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close settings"
            className="icon-button -mr-1 -mt-1"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <form noValidate onSubmit={handleSave} className="mt-6">
          <label htmlFor="opening-balance" className="field-label">
            Starting balance
          </label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-base text-faint"
            >
              $
            </span>
            <input
              ref={openingInputRef}
              id="opening-balance"
              name="opening-balance"
              data-testid="opening-balance-input"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={openingInput}
              onChange={(event) => {
                setOpeningInput(event.target.value);
                if (openingError) setOpeningError(null);
              }}
              aria-invalid={openingError ? true : undefined}
              aria-describedby={
                openingError
                  ? "opening-balance-help opening-balance-error"
                  : "opening-balance-help"
              }
              className="field tabular h-12 pl-9 pr-14 font-mono text-lg font-medium"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-[10px] uppercase tracking-[0.16em] text-faint"
            >
              USD
            </span>
          </div>
          <p
            id="opening-balance-help"
            className="mt-2.5 text-xs leading-relaxed text-muted"
          >
            Your baseline before any tracked entries. It can be negative or
            zero. Current balance starts here, and percentage change uses it as
            the opening position.
          </p>
          {openingError ? (
            <p
              id="opening-balance-error"
              className="field-error"
              role="alert"
            >
              <CircleAlert size={13} className="flex-none" aria-hidden="true" />
              {openingError}
            </p>
          ) : null}

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={requestClose}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-line px-4 text-sm font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="save-settings"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-[0_12px_34px_-16px_rgba(200,247,81,0.75)] transition-colors hover:bg-accent-strong"
            >
              Save changes
            </button>
          </div>
        </form>

        <div className="mt-6 border-t border-line/80 pt-6">
          <div className="rounded-2xl border border-negative/20 bg-negative/[0.045] p-4">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="grid size-9 flex-none place-items-center rounded-xl border border-negative/20 bg-negative/10 text-negative"
              >
                <TriangleAlert size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-medium text-ink">Clear all data</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Erases {entryCount} {entryCount === 1 ? "entry" : "entries"}{" "}
                  and resets your starting balance to{" "}
                  {formatCurrency(0)}. This can&apos;t be undone.
                </p>

                {!confirmingClear ? (
                  <button
                    ref={clearButtonRef}
                    type="button"
                    data-testid="clear-data"
                    onClick={() => setConfirmingClear(true)}
                    className="mt-3 inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-negative/30 bg-negative/10 px-3 text-xs font-semibold text-negative transition-colors hover:bg-negative/15"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Clear all data
                  </button>
                ) : (
                  <div
                    role="group"
                    aria-label="Confirm clearing all data"
                    className="mt-3 rounded-xl border border-negative/25 bg-background/60 p-3"
                  >
                    <p className="text-xs font-medium leading-relaxed text-ink">
                      Are you sure? This removes everything on this device.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        ref={cancelClearRef}
                        type="button"
                        onClick={() => {
                          setConfirmingClear(false);
                          requestAnimationFrame(() =>
                            clearButtonRef.current?.focus(),
                          );
                        }}
                        className="inline-flex h-9 items-center justify-center rounded-lg border border-line px-3 text-xs font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
                      >
                        Keep my data
                      </button>
                      <button
                        type="button"
                        data-testid="confirm-clear-data"
                        onClick={handleClearAll}
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-negative px-3 text-xs font-semibold text-[#1c0508] transition-colors hover:bg-[#ff7b87]"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        Yes, clear everything
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-faint">
          <LockKeyhole size={11} aria-hidden="true" />
          Stored locally · never synced
        </p>
      </div>
    </dialog>
  );
}
