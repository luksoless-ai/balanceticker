"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CircleAlert,
  LockKeyhole,
  Plus,
} from "lucide-react";
import type { NewEntryInput } from "@/hooks/use-ledger";
import {
  MIN_DATE_KEY,
  formatCurrency,
  parseAmountToCents,
  validateEntryDate,
  validateLabel,
  type EntryType,
} from "@/lib/ledger";

interface AddEntryFormProps {
  todayKey: string;
  onAdd: (input: NewEntryInput) => boolean;
}

interface FieldErrors {
  amount?: string;
  label?: string;
  date?: string;
}

export function AddEntryForm({ todayKey, onAdd }: AddEntryFormProps) {
  const [type, setType] = useState<EntryType>("expense");
  const [amount, setAmount] = useState("");
  const [label, setLabel] = useState("");
  const [date, setDate] = useState(todayKey);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState("");
  const amountRef = useRef<HTMLInputElement>(null);
  const labelRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);

  const isIncome = type === "income";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const amountResult = parseAmountToCents(amount);
    const labelResult = validateLabel(label);
    const dateResult = validateEntryDate(date, todayKey);

    const nextErrors: FieldErrors = {};
    if (!amountResult.ok) nextErrors.amount = amountResult.error;
    if (!labelResult.ok) nextErrors.label = labelResult.error;
    if (!dateResult.ok) nextErrors.date = dateResult.error;

    if (
      !amountResult.ok ||
      !labelResult.ok ||
      !dateResult.ok ||
      Object.keys(nextErrors).length > 0
    ) {
      setErrors(nextErrors);
      requestAnimationFrame(() => {
        if (nextErrors.amount) amountRef.current?.focus();
        else if (nextErrors.label) labelRef.current?.focus();
        else if (nextErrors.date) dateRef.current?.focus();
      });
      return;
    }

    const added = onAdd({
      type,
      amountCents: amountResult.cents,
      label: labelResult.value,
      date: dateResult.value,
    });

    if (!added) return;

    setErrors({});
    setAmount("");
    setLabel("");
    setDate(todayKey);
    setStatus(
      `${isIncome ? "Income" : "Expense"} of ${formatCurrency(amountResult.cents)} added.`,
    );
    amountRef.current?.focus();
  }

  return (
    <section
      id="add-entry"
      aria-labelledby="add-entry-title"
      className="panel scroll-mt-24 p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">New entry</p>
          <h2
            id="add-entry-title"
            className="mt-1.5 text-lg font-medium tracking-[-0.02em] text-ink"
          >
            Add to ledger
          </h2>
        </div>
        <span className="grid size-9 flex-none place-items-center rounded-xl border border-line bg-white/[0.025] text-muted">
          <Plus size={17} aria-hidden="true" />
        </span>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="mt-5 flex flex-col gap-4"
        aria-labelledby="add-entry-title"
      >
        <fieldset className="min-w-0 border-0 p-0">
          <legend className="sr-only">Entry type</legend>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="entry-type-income"
              aria-pressed={isIncome}
              onClick={() => setType("income")}
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-[color,background-color,border-color,box-shadow] duration-200 ${
                isIncome
                  ? "border-positive/35 bg-positive/[0.12] text-positive shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                  : "border-line bg-background/40 text-muted hover:border-line-strong hover:text-ink"
              }`}
            >
              <ArrowDownLeft size={15} aria-hidden="true" />
              Income
            </button>
            <button
              type="button"
              data-testid="entry-type-expense"
              aria-pressed={!isIncome}
              onClick={() => setType("expense")}
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-[color,background-color,border-color,box-shadow] duration-200 ${
                !isIncome
                  ? "border-negative/35 bg-negative/[0.12] text-negative shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                  : "border-line bg-background/40 text-muted hover:border-line-strong hover:text-ink"
              }`}
            >
              <ArrowUpRight size={15} aria-hidden="true" />
              Expense
            </button>
          </div>
        </fieldset>

        <div>
          <label htmlFor="entry-amount" className="field-label">
            Amount
          </label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-lg text-faint"
            >
              $
            </span>
            <input
              ref={amountRef}
              id="entry-amount"
              name="amount"
              data-testid="amount-input"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                if (errors.amount) {
                  setErrors((previous) => ({ ...previous, amount: undefined }));
                }
              }}
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={errors.amount ? "entry-amount-error" : undefined}
              className="field tabular h-14 pl-9 pr-14 font-mono text-[26px] font-medium tracking-[-0.03em]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-[10px] uppercase tracking-[0.16em] text-faint"
            >
              USD
            </span>
          </div>
          {errors.amount ? (
            <p id="entry-amount-error" className="field-error" role="alert">
              <CircleAlert size={13} className="flex-none" aria-hidden="true" />
              {errors.amount}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="entry-label" className="field-label">
            Label
          </label>
          <input
            ref={labelRef}
            id="entry-label"
            name="label"
            data-testid="label-input"
            type="text"
            autoComplete="off"
            maxLength={50}
            placeholder="Salary, rent, coffee…"
            value={label}
            onChange={(event) => {
              setLabel(event.target.value);
              if (errors.label) {
                setErrors((previous) => ({ ...previous, label: undefined }));
              }
            }}
            aria-invalid={errors.label ? true : undefined}
            aria-describedby={errors.label ? "entry-label-error" : undefined}
            className="field"
          />
          {errors.label ? (
            <p id="entry-label-error" className="field-error" role="alert">
              <CircleAlert size={13} className="flex-none" aria-hidden="true" />
              {errors.label}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="entry-date" className="field-label">
            Date
          </label>
          <input
            ref={dateRef}
            id="entry-date"
            name="date"
            data-testid="date-input"
            type="date"
            min={MIN_DATE_KEY}
            max={todayKey}
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              if (errors.date) {
                setErrors((previous) => ({ ...previous, date: undefined }));
              }
            }}
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={errors.date ? "entry-date-error" : undefined}
            className="field tabular"
          />
          {errors.date ? (
            <p id="entry-date-error" className="field-error" role="alert">
              <CircleAlert size={13} className="flex-none" aria-hidden="true" />
              {errors.date}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          data-testid="add-entry-submit"
          className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold tracking-[-0.01em] transition-[background-color,transform,box-shadow] duration-200 active:scale-[0.99] ${
            isIncome
              ? "bg-positive text-accent-ink shadow-[0_14px_36px_-16px_rgba(200,247,81,0.7)] hover:bg-accent-strong"
              : "bg-negative text-[#1c0508] shadow-[0_14px_36px_-16px_rgba(255,102,117,0.65)] hover:bg-[#ff7b87]"
          }`}
        >
          <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
          {isIncome ? "Add income" : "Add expense"}
        </button>

        <p className="flex items-center justify-center gap-1.5 pb-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-faint">
          <LockKeyhole size={11} aria-hidden="true" />
          Saved in this browser only
        </p>

        <p className="sr-only" role="status" aria-live="polite">
          {status}
        </p>
      </form>
    </section>
  );
}
