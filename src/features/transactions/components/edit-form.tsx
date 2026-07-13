"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CategoryIcon } from "@/components/category-icon";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import { useHaptics } from "@/lib/haptics";
import { currencySymbol, parseAmountToMinor } from "@/lib/money";
import { useCurrency } from "@/features/settings/hooks";
import { useCategories } from "@/features/categories/hooks";
import { useTransaction } from "../hooks/use-transactions";
import {
  useDeleteTransaction,
  useUpdateTransaction,
} from "../hooks/use-transaction-mutations";
import type { Transaction, TransactionType } from "../api";

function toLocalTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function EditFields({ transaction }: { transaction: Transaction }) {
  const router = useRouter();
  const haptic = useHaptics();
  const currency = useCurrency();
  const update = useUpdateTransaction();
  const remove = useDeleteTransaction();

  const [type, setType] = useState<TransactionType>(transaction.type);
  const [amountText, setAmountText] = useState(
    transaction.amountMinor % 100 === 0
      ? String(transaction.amountMinor / 100)
      : (transaction.amountMinor / 100).toFixed(2),
  );
  const [categoryId, setCategoryId] = useState(transaction.categoryId);
  const [paymentMethod, setPaymentMethod] = useState(transaction.paymentMethod);
  const [dateText, setDateText] = useState(transaction.occurredOn);
  const [timeText, setTimeText] = useState(toLocalTime(transaction.occurredAt));
  const [note, setNote] = useState(transaction.note ?? "");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const { data: categories } = useCategories({ type });
  const amountMinor = useMemo(
    () => parseAmountToMinor(amountText),
    [amountText],
  );

  // Edit saves immediately — no confirmation modal (§6.3).
  function save() {
    const category = categories?.find((c) => c.id === categoryId);
    if (!amountMinor || !category) return;

    const occurredAt = new Date(`${dateText}T${timeText}:00`).toISOString();
    const input = {
      type,
      amountMinor,
      categoryId,
      paymentMethod,
      occurredOn: dateText,
      occurredAt,
      note: note.trim() || null,
    };
    update.mutate({
      id: transaction.id,
      input,
      optimistic: {
        ...transaction,
        ...input,
        categoryName: category.name,
        categoryColor: category.color,
        categoryIcon: category.icon,
        updatedAt: new Date().toISOString(),
      },
    });
    haptic("success");
    router.back();
  }

  function confirmDelete() {
    setConfirmingDelete(false);
    remove.mutate(transaction.id);
    haptic("warning");
    router.back();
  }

  return (
    <div className="flex flex-col gap-5">
      <div
        className="bg-muted grid grid-cols-2 gap-1 rounded-2xl p-1"
        role="tablist"
      >
        {(["expense", "income"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={type === t}
            onClick={() => {
              setType(t);
              if (t !== transaction.type) setCategoryId("");
              else setCategoryId(transaction.categoryId);
            }}
            className={cn(
              "h-11 rounded-xl text-sm font-semibold capitalize transition-all",
              type === t
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex items-start justify-center gap-1.5 py-2">
        <span className="text-muted-foreground mt-2 text-2xl font-semibold">
          {currencySymbol(currency)}
        </span>
        <input
          type="text"
          inputMode="decimal"
          value={amountText}
          onChange={(e) => {
            if (/^\d*\.?\d{0,2}$/.test(e.target.value))
              setAmountText(e.target.value);
          }}
          className="w-48 bg-transparent text-center text-5xl font-extrabold tracking-tight tabular-nums outline-none"
          aria-label="Amount"
        />
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(categories ?? []).map((c) => (
          <button
            key={c.id}
            onClick={() => setCategoryId(c.id)}
            aria-pressed={categoryId === c.id}
            className={cn(
              "flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-all active:scale-95",
              categoryId === c.id
                ? "border-transparent text-white shadow-sm"
                : "bg-card",
            )}
            style={
              categoryId === c.id ? { backgroundColor: c.color } : undefined
            }
          >
            <CategoryIcon
              icon={c.icon}
              className="size-4"
              style={categoryId === c.id ? undefined : { color: c.color }}
            />
            {c.name}
          </button>
        ))}
      </div>

      <div className="bg-muted grid grid-cols-2 gap-1 rounded-2xl p-1">
        {(["cash", "bank"] as const).map((m) => (
          <button
            key={m}
            aria-pressed={paymentMethod === m}
            onClick={() => setPaymentMethod(m)}
            className={cn(
              "h-11 rounded-xl text-sm font-semibold capitalize transition-all",
              paymentMethod === m
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground",
            )}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Input
          type="date"
          value={dateText}
          onChange={(e) => setDateText(e.target.value)}
          aria-label="Date"
        />
        <Input
          type="time"
          value={timeText}
          onChange={(e) => setTimeText(e.target.value)}
          aria-label="Time"
        />
      </div>
      <Input
        type="text"
        placeholder="Note (optional)"
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
      />

      <Button
        size="lg"
        className="enabled:shadow-primary h-13 rounded-2xl text-base font-bold"
        onClick={save}
        disabled={!amountMinor || !categoryId}
      >
        Save changes
      </Button>
      <Button
        variant="ghost"
        size="lg"
        className="text-destructive h-12"
        onClick={() => setConfirmingDelete(true)}
      >
        Delete transaction
      </Button>

      <ConfirmDialog
        open={confirmingDelete}
        title="Delete transaction?"
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    </div>
  );
}

export function EditForm({ id }: { id: string }) {
  const { data: transaction, isPending } = useTransaction(id);

  if (isPending) {
    return <div className="bg-muted h-96 animate-pulse rounded-2xl" />;
  }
  if (!transaction) {
    return (
      <p className="text-muted-foreground py-16 text-center text-sm">
        Transaction not found
      </p>
    );
  }
  return <EditFields transaction={transaction} />;
}
