"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  loadLedger,
  saveLedger,
  type Entry,
  type EntryType,
  type LedgerData,
  type StorageLike,
} from "@/lib/ledger";

export interface NewEntryInput {
  type: EntryType;
  amountCents: number;
  label: string;
  date: string;
}

export interface UseLedgerResult {
  data: LedgerData | null;
  notice: string | null;
  addEntry(input: NewEntryInput): Entry | null;
  deleteEntry(id: string): Entry | null;
  restoreEntry(entry: Entry): boolean;
  setOpeningBalance(cents: number): void;
  clearAll(): void;
}

const SAVE_WARNING =
  "Couldn't save to this browser. Changes may be lost when you reload.";

function getStorage(): StorageLike | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function generateId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `entry-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

export function useLedger(): UseLedgerResult {
  const [data, setData] = useState<LedgerData | null>(null);
  const [loadWarning, setLoadWarning] = useState<string | null>(null);
  const [saveWarning, setSaveWarning] = useState<string | null>(null);
  const dataRef = useRef<LedgerData | null>(null);

  useEffect(() => {
    const result = loadLedger(getStorage());
    dataRef.current = result.data;
    // Loading from browser storage can only happen after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(result.data);
    setLoadWarning(result.warning);
  }, []);

  const commit = useCallback(
    (updater: (current: LedgerData) => LedgerData): boolean => {
      const current = dataRef.current;
      if (!current) return false;
      const next = updater(current);
      if (next === current) return true;

      dataRef.current = next;
      setData(next);

      const saved = saveLedger(getStorage(), next);
      if (saved) {
        setSaveWarning(null);
        setLoadWarning(null);
      } else {
        setSaveWarning(SAVE_WARNING);
      }
      return saved;
    },
    [],
  );

  const addEntry = useCallback(
    (input: NewEntryInput): Entry | null => {
      if (!dataRef.current) return null;
      const entry: Entry = {
        id: generateId(),
        type: input.type,
        amountCents: input.amountCents,
        label: input.label,
        date: input.date,
        createdAt: new Date().toISOString(),
      };

      commit((current) => ({
        ...current,
        entries: [...current.entries, entry],
      }));
      return entry;
    },
    [commit],
  );

  const deleteEntry = useCallback(
    (id: string): Entry | null => {
      const current = dataRef.current;
      if (!current) return null;
      const target = current.entries.find((entry) => entry.id === id);
      if (!target) return null;

      commit((previous) => ({
        ...previous,
        entries: previous.entries.filter((entry) => entry.id !== id),
      }));
      return target;
    },
    [commit],
  );

  const restoreEntry = useCallback(
    (entry: Entry): boolean => {
      const current = dataRef.current;
      if (!current || current.entries.some((item) => item.id === entry.id)) {
        return false;
      }

      commit((previous) => {
        if (previous.entries.some((item) => item.id === entry.id)) {
          return previous;
        }
        return { ...previous, entries: [...previous.entries, entry] };
      });
      return true;
    },
    [commit],
  );

  const setOpeningBalance = useCallback(
    (cents: number): void => {
      commit((current) => ({ ...current, openingBalanceCents: cents }));
    },
    [commit],
  );

  const clearAll = useCallback((): void => {
    commit(() => ({ version: 1, openingBalanceCents: 0, entries: [] }));
  }, [commit]);

  return {
    data,
    notice: saveWarning ?? loadWarning,
    addEntry,
    deleteEntry,
    restoreEntry,
    setOpeningBalance,
    clearAll,
  };
}
