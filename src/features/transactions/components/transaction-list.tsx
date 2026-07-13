"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { UndoToast } from "@/components/ui/undo-toast";
import { formatMoney, type Currency } from "@/lib/money";
import { useHaptics } from "@/lib/haptics";
import { useCurrency } from "@/features/settings/hooks";
import type { Transaction, TransactionFilters } from "../api";
import { useTransactionList } from "../hooks/use-transactions";
import {
  useDeleteTransaction,
  useRestoreTransaction,
} from "../hooks/use-transaction-mutations";
import { usePendingTxIds } from "../hooks/use-offline-sync";
import { TransactionItem } from "./transaction-item";

function dayLabel(iso: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const y = new Date(now.getTime() - 86_400_000);
  const yesterday = `${y.getFullYear()}-${pad(y.getMonth() + 1)}-${pad(y.getDate())}`;
  if (iso === today) return "Today";
  if (iso === yesterday) return "Yesterday";
  const [yy, mm, dd] = iso.split("-").map(Number);
  return new Date(yy, mm - 1, dd).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

interface DayGroup {
  day: string;
  items: Transaction[];
  netMinor: number;
}

function groupByDay(items: Transaction[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    const signed =
      item.type === "expense" ? -item.amountMinor : item.amountMinor;
    if (last && last.day === item.occurredOn) {
      last.items.push(item);
      last.netMinor += signed;
    } else {
      groups.push({ day: item.occurredOn, items: [item], netMinor: signed });
    }
  }
  return groups;
}

export function TransactionList({ filters }: { filters: TransactionFilters }) {
  const currency: Currency = useCurrency();
  const haptic = useHaptics();
  const pendingIds = usePendingTxIds();
  const remove = useDeleteTransaction();
  const restore = useRestoreTransaction();

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isPending } =
    useTransactionList(filters);

  const [confirming, setConfirming] = useState<Transaction | null>(null);
  const [undoTarget, setUndoTarget] = useState<Transaction | null>(null);

  // Infinite scroll sentinel — cursor pagination, never offsets.
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
        fetchNextPage();
      }
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const items = useMemo(
    () => data?.pages.flatMap((p) => p.items) ?? [],
    [data],
  );
  const groups = useMemo(() => groupByDay(items), [items]);

  function confirmDelete() {
    if (!confirming) return;
    const target = confirming;
    setConfirming(null);
    remove.mutate(target.id);
    haptic("warning");
    setUndoTarget(target);
  }

  if (isPending) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="bg-muted h-[4.25rem] animate-pulse rounded-2xl"
          />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-3 py-20 text-center">
        <span className="bg-muted flex size-16 items-center justify-center rounded-2xl">
          <CategoryIcon icon="receipt" className="size-7 opacity-50" />
        </span>
        <p className="text-sm font-medium">No transactions found</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        <section key={group.day} className="flex flex-col gap-2">
          <header className="flex items-baseline justify-between px-1.5 text-xs font-semibold">
            <span className="text-muted-foreground tracking-wide uppercase">
              {dayLabel(group.day)}
            </span>
            <span
              className={cn(
                "tabular-nums",
                group.netMinor > 0 ? "text-success" : "text-muted-foreground",
              )}
            >
              {group.netMinor > 0 ? "+" : ""}
              {formatMoney(group.netMinor, currency)}
            </span>
          </header>
          <div className="bg-card shadow-card overflow-hidden rounded-2xl">
            {group.items.map((t, i) => (
              <TransactionItem
                key={t.id}
                transaction={t}
                currency={currency}
                pending={pendingIds.has(t.id)}
                isFirst={i === 0}
                onDelete={setConfirming}
              />
            ))}
          </div>
        </section>
      ))}

      <div ref={sentinelRef} className="h-8">
        {isFetchingNextPage && (
          <div className="bg-muted h-[4.25rem] animate-pulse rounded-2xl" />
        )}
      </div>

      <ConfirmDialog
        open={confirming !== null}
        title="Delete transaction?"
        description={
          confirming
            ? `${confirming.note || confirming.categoryName} · ${formatMoney(confirming.amountMinor, currency)}`
            : undefined
        }
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setConfirming(null)}
      />

      {undoTarget && (
        <UndoToast
          message="Transaction deleted"
          onUndo={() => {
            restore.mutate(undoTarget.id);
            haptic("success");
            setUndoTarget(null);
          }}
          onExpire={() => setUndoTarget(null)}
        />
      )}
    </div>
  );
}
