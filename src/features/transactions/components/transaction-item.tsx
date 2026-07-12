"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, Trash2 } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/utils";
import { formatMoney, type Currency } from "@/lib/money";
import type { Transaction } from "../api";

const SWIPE_THRESHOLD = 72;

/**
 * Swipe left to reveal delete, tap to edit. Pointer-event based so it
 * works for both touch and mouse.
 */
export function TransactionItem({
  transaction,
  currency,
  pending,
  onDelete,
}: {
  transaction: Transaction;
  currency: Currency;
  pending: boolean;
  onDelete: (transaction: Transaction) => void;
}) {
  const router = useRouter();
  const [offset, setOffset] = useState(0);
  const drag = useRef<{ startX: number; startY: number; active: boolean }>({
    startX: 0,
    startY: 0,
    active: false,
  });

  function onPointerDown(e: React.PointerEvent) {
    drag.current = { startX: e.clientX, startY: e.clientY, active: true };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current.active) return;
    const dx = e.clientX - drag.current.startX;
    const dy = e.clientY - drag.current.startY;
    if (Math.abs(dx) > Math.abs(dy) && dx < 0) {
      setOffset(Math.max(dx, -SWIPE_THRESHOLD * 1.5));
    }
  }

  function onPointerEnd() {
    if (!drag.current.active) return;
    drag.current.active = false;
    setOffset(offset < -SWIPE_THRESHOLD ? -SWIPE_THRESHOLD : 0);
  }

  const signed =
    transaction.type === "expense"
      ? -transaction.amountMinor
      : transaction.amountMinor;

  return (
    <div className="relative overflow-hidden rounded-xl">
      {/* Revealed delete action */}
      <button
        aria-label="Delete transaction"
        onClick={() => {
          setOffset(0);
          onDelete(transaction);
        }}
        className="bg-destructive absolute inset-y-0 right-0 flex w-[72px] items-center justify-center text-white"
      >
        <Trash2 className="size-5" />
      </button>

      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClick={() => {
          if (offset === 0) router.push(`/transactions/${transaction.id}`);
          else setOffset(0);
        }}
        style={{ transform: `translateX(${offset}px)` }}
        className={cn(
          "bg-card relative flex min-h-16 w-full cursor-pointer touch-pan-y items-center gap-3 px-3 py-2.5 transition-transform select-none",
        )}
      >
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: `${transaction.categoryColor}20` }}
        >
          <CategoryIcon
            icon={transaction.categoryIcon}
            className="size-5"
            style={{ color: transaction.categoryColor }}
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            {transaction.note || transaction.categoryName}
          </p>
          <p className="text-muted-foreground text-xs">
            {transaction.categoryName} ·{" "}
            {transaction.paymentMethod === "cash" ? "Cash" : "Bank"}
            {pending && (
              <span className="ml-1 inline-flex items-center gap-0.5">
                <CloudOff className="size-3" /> pending
              </span>
            )}
          </p>
        </div>
        <span
          className={cn(
            "text-sm font-semibold tabular-nums",
            transaction.type === "income" ? "text-emerald-600" : "",
          )}
        >
          {formatMoney(signed, currency)}
        </span>
      </div>
    </div>
  );
}
