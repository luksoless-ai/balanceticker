"use client";

import { useEffect, useMemo, useState } from "react";
import { LockKeyhole, TriangleAlert } from "lucide-react";
import { ActivityList } from "@/components/activity-list";
import { AddEntryForm } from "@/components/add-entry-form";
import { BalanceChart } from "@/components/balance-chart";
import { BalanceHero } from "@/components/balance-hero";
import { MetricCards } from "@/components/metric-cards";
import { SettingsDialog } from "@/components/settings-dialog";
import { TickerHeader } from "@/components/ticker-header";
import { UndoToast } from "@/components/undo-toast";
import { useLedger, type NewEntryInput } from "@/hooks/use-ledger";
import {
  computeRangeMetrics,
  formatCurrency,
  getTodayKey,
  sortEntriesForDisplay,
  type Entry,
  type RangeKey,
} from "@/lib/ledger";

export function Dashboard() {
  const {
    data,
    notice,
    addEntry,
    deleteEntry,
    restoreEntry,
    setOpeningBalance,
    clearAll,
  } = useLedger();

  const [range, setRange] = useState<RangeKey>("month");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingUndo, setPendingUndo] = useState<Entry | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const interval = window.setInterval(tick, 60_000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  useEffect(() => {
    if (!pendingUndo) return;
    const timer = window.setTimeout(() => setPendingUndo(null), 6000);
    return () => window.clearTimeout(timer);
  }, [pendingUndo]);

  const todayKey = getTodayKey(now);

  const metrics = useMemo(
    () => (data ? computeRangeMetrics(data, range, now) : null),
    [data, range, now],
  );

  const sortedEntries = useMemo(
    () => (data ? sortEntriesForDisplay(data.entries) : []),
    [data],
  );

  function handleAdd(input: NewEntryInput): boolean {
    return addEntry(input) !== null;
  }

  function handleDelete(id: string) {
    const removed = deleteEntry(id);
    if (!removed) return;
    setPendingUndo(removed);
  }

  function handleUndo() {
    if (!pendingUndo) return;
    const label = pendingUndo.label;
    if (restoreEntry(pendingUndo)) {
      setAnnouncement(`Entry “${label}” restored.`);
    }
    setPendingUndo(null);
  }

  function handleSaveOpeningBalance(cents: number) {
    setOpeningBalance(cents);
    setAnnouncement(`Starting balance set to ${formatCurrency(cents)}.`);
  }

  function handleClearAll() {
    clearAll();
    setPendingUndo(null);
    setRange("month");
    setAnnouncement("All ledger data cleared.");
  }

  if (!data || !metrics) {
    return (
      <div id="top" className="relative flex min-h-screen flex-col">
        <div
          aria-hidden="true"
          className="terminal-grid pointer-events-none fixed inset-0 -z-10"
        />
        <TickerHeader onOpenSettings={() => undefined} settingsDisabled />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <DashboardSkeleton />
        </main>
        <SiteFooter />
      </div>
    );
  }

  const isPristine =
    data.openingBalanceCents === 0 && data.entries.length === 0;

  return (
    <div id="top" className="relative flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3.5 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink"
      >
        Skip to dashboard
      </a>

      <div
        aria-hidden="true"
        className="terminal-grid pointer-events-none fixed inset-0 -z-10"
      />

      <TickerHeader onOpenSettings={() => setSettingsOpen(true)} />

      <main
        id="main"
        className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-10 pt-5 sm:px-6 sm:pb-14 sm:pt-7 lg:px-8"
      >
        {notice ? (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning/[0.07] px-4 py-3 text-sm text-warning"
          >
            <TriangleAlert
              size={16}
              className="mt-0.5 flex-none"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{notice}</p>
          </div>
        ) : null}

        <div className="grid gap-5 xl:grid-cols-12 xl:gap-6">
          <div className="flex min-w-0 flex-col gap-5 xl:col-span-8">
            <BalanceHero
              currentBalanceCents={metrics.currentBalanceCents}
              openingBalanceCents={data.openingBalanceCents}
              entryCount={data.entries.length}
            />
            <MetricCards metrics={metrics} />
            <BalanceChart
              metrics={metrics}
              isPristine={isPristine}
              onRangeChange={setRange}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-5 xl:col-span-4">
            <div className="rise-in" style={{ animationDelay: "150ms" }}>
              <AddEntryForm todayKey={todayKey} onAdd={handleAdd} />
            </div>
            <div className="rise-in" style={{ animationDelay: "230ms" }}>
              <ActivityList
                entries={sortedEntries}
                todayKey={todayKey}
                onDelete={handleDelete}
              />
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />

      {pendingUndo ? (
        <UndoToast
          key={pendingUndo.id}
          entry={pendingUndo}
          onUndo={handleUndo}
          onDismiss={() => setPendingUndo(null)}
        />
      ) : null}

      {settingsOpen ? (
        <SettingsDialog
          openingBalanceCents={data.openingBalanceCents}
          entryCount={data.entries.length}
          onClose={() => setSettingsOpen(false)}
          onSaveOpeningBalance={handleSaveOpeningBalance}
          onClearAll={handleClearAll}
        />
      ) : null}

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-line/60">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-2.5 px-4 py-6 font-mono text-[10px] uppercase tracking-[0.15em] text-faint sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 lg:px-8">
        <p className="flex items-center gap-2">
          <LockKeyhole
            size={12}
            className="flex-none text-accent/80"
            aria-hidden="true"
          />
          Local-first. Your ledger stays in this browser.
        </p>
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span>No account</span>
          <span aria-hidden="true" className="size-1 rounded-full bg-line-strong" />
          <span>No cloud</span>
          <span aria-hidden="true" className="size-1 rounded-full bg-line-strong" />
          <span>USD</span>
          <span aria-hidden="true" className="size-1 rounded-full bg-line-strong" />
          <span>v1.0</span>
        </p>
      </div>
    </footer>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading your ledger">
      <div className="grid animate-pulse gap-5 xl:grid-cols-12 xl:gap-6">
        <div className="flex flex-col gap-5 xl:col-span-8">
          <div className="panel h-[264px] p-6 sm:h-[292px] sm:p-8">
            <div className="h-2.5 w-32 rounded-full bg-white/[0.06]" />
            <div className="mt-8 h-16 w-[min(80%,420px)] rounded-xl bg-white/[0.055] sm:h-20" />
            <div className="mt-10 h-2.5 w-64 max-w-full rounded-full bg-white/[0.04]" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
            <div className="panel h-[166px] p-6">
              <div className="h-2.5 w-20 rounded-full bg-white/[0.06]" />
              <div className="mt-7 h-9 w-40 rounded-lg bg-white/[0.055]" />
              <div className="mt-5 h-2.5 w-44 rounded-full bg-white/[0.04]" />
            </div>
            <div className="panel h-[166px] p-6">
              <div className="h-2.5 w-20 rounded-full bg-white/[0.06]" />
              <div className="mt-7 h-9 w-32 rounded-lg bg-white/[0.055]" />
              <div className="mt-5 h-2.5 w-48 rounded-full bg-white/[0.04]" />
            </div>
          </div>
          <div className="panel h-[438px] p-6 sm:h-[476px]">
            <div className="flex items-center justify-between">
              <div className="h-2.5 w-32 rounded-full bg-white/[0.06]" />
              <div className="h-9 w-52 rounded-xl bg-white/[0.05]" />
            </div>
            <div className="mt-12 h-[calc(100%-6rem)] rounded-xl bg-gradient-to-t from-white/[0.045] via-white/[0.02] to-transparent" />
          </div>
        </div>
        <div className="flex flex-col gap-5 xl:col-span-4">
          <div className="panel h-[474px] p-6">
            <div className="h-2.5 w-20 rounded-full bg-white/[0.06]" />
            <div className="mt-4 h-5 w-36 rounded-md bg-white/[0.055]" />
            <div className="mt-7 h-12 rounded-xl bg-white/[0.045]" />
            <div className="mt-5 h-14 rounded-xl bg-white/[0.045]" />
            <div className="mt-5 h-12 rounded-xl bg-white/[0.045]" />
            <div className="mt-5 h-12 rounded-xl bg-white/[0.045]" />
            <div className="mt-6 h-12 rounded-xl bg-white/[0.075]" />
          </div>
          <div className="panel h-[248px] p-6">
            <div className="h-2.5 w-24 rounded-full bg-white/[0.06]" />
            <div className="mt-7 h-11 w-40 rounded-lg bg-white/[0.045]" />
            <div className="mt-4 h-2.5 w-48 rounded-full bg-white/[0.04]" />
          </div>
        </div>
      </div>
      <span className="sr-only">Loading your ledger…</span>
    </div>
  );
}
