"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/utils";
import { useHaptics } from "@/lib/haptics";
import { currencySymbol, parseAmountToMinor, formatMoney } from "@/lib/money";
import { useCurrency } from "@/features/settings/hooks";
import { useCategories } from "@/features/categories/hooks";
import { useQuickAddSuggestions } from "@/features/transactions/hooks/use-transactions";
import { useCreateTransaction } from "@/features/transactions/hooks/use-transaction-mutations";
import type {
  QuickAddSuggestion,
  Transaction,
  TransactionType,
} from "@/features/transactions/api";

function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function localTimeNow(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export function EntryForm() {
  const router = useRouter();
  const haptic = useHaptics();
  const currency = useCurrency();
  const create = useCreateTransaction();

  const [type, setType] = useState<TransactionType>("expense");
  const [amountText, setAmountText] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "bank" | null>(
    null,
  );
  const [showDetails, setShowDetails] = useState(false);
  // Date defaults to today, time captured silently — both editable in
  // the collapsed Details section, never on the happy path.
  const [dateText, setDateText] = useState(localToday);
  const [timeText, setTimeText] = useState(localTimeNow);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  const { data: categories } = useCategories({ type });
  const { data: suggestionsData } = useQuickAddSuggestions();

  // Last-used payment method as the default (spec §6.1).
  const effectivePayment =
    paymentMethod ?? suggestionsData?.defaults.paymentMethod ?? "cash";

  const amountMinor = useMemo(
    () => parseAmountToMinor(amountText),
    [amountText],
  );

  function applySuggestion(s: QuickAddSuggestion) {
    haptic("light");
    setType(s.type);
    setAmountText(
      s.amountMinor % 100 === 0
        ? String(s.amountMinor / 100)
        : (s.amountMinor / 100).toFixed(2),
    );
    setCategoryId(s.categoryId);
    setPaymentMethod(s.paymentMethod);
    setNote(s.note ?? "");
  }

  function save() {
    const category = categories?.find((c) => c.id === categoryId);
    if (!amountMinor) {
      setError("Enter an amount");
      amountRef.current?.focus();
      return;
    }
    if (!category) {
      setError("Pick a category");
      return;
    }
    setError(null);

    const id = crypto.randomUUID();
    const occurredAt = new Date(`${dateText}T${timeText}:00`);
    const nowIso = new Date().toISOString();
    const input = {
      id,
      type,
      amountMinor,
      categoryId: category.id,
      paymentMethod: effectivePayment,
      occurredOn: dateText,
      occurredAt: occurredAt.toISOString(),
      note: note.trim() || null,
    };
    const optimistic: Transaction = {
      ...input,
      note: input.note,
      categoryName: category.name,
      categoryColor: category.color,
      categoryIcon: category.icon,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // Optimistic save: appears instantly, network resolves behind it.
    create.mutate({ input, optimistic }, { onError: () => haptic("warning") });
    haptic("success");
    router.push("/");
  }

  const suggestions = suggestionsData?.suggestions ?? [];

  return (
    <div className="flex flex-col gap-6">
      {/* Income / expense toggle swaps the category set */}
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
              setCategoryId(null);
              haptic("light");
            }}
            className={cn(
              "h-11 rounded-xl text-sm font-semibold capitalize transition-all",
              type === t
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground active:opacity-70",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Big amount field: autofocused, numeric keypad */}
      <div className="flex flex-col items-center gap-1 py-4">
        <span className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          {type === "income" ? "Income" : "Expense"} amount
        </span>
        <div className="flex items-start justify-center gap-1.5">
          <span className="text-muted-foreground mt-2 text-3xl font-semibold">
            {currencySymbol(currency)}
          </span>
          <input
            ref={amountRef}
            autoFocus
            type="text"
            inputMode="decimal"
            placeholder="0"
            value={amountText}
            onChange={(e) => {
              if (/^\d*\.?\d{0,2}$/.test(e.target.value)) {
                setAmountText(e.target.value);
              }
            }}
            className="placeholder:text-muted-foreground/30 w-52 bg-transparent text-center text-6xl font-extrabold tracking-tight tabular-nums outline-none"
            aria-label="Amount"
          />
        </div>
      </div>

      {/* Quick-add: most frequent recent transactions, one-tap prefill */}
      {suggestions.length > 0 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [-webkit-overflow-scrolling:touch]">
          {suggestions.map((s, i) => (
            <button
              key={i}
              onClick={() => applySuggestion(s)}
              className="bg-card flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-sm active:scale-95"
            >
              <CategoryIcon
                icon={s.categoryIcon}
                className="size-3.5"
                style={{ color: s.categoryColor }}
              />
              {s.note ? `${s.note} · ` : ""}
              {formatMoney(s.amountMinor, currency)} ·{" "}
              {s.paymentMethod === "cash" ? "Cash" : "Bank"}
            </button>
          ))}
        </div>
      )}

      {/* Category chips, ranked by 30-day frequency (server-ordered) */}
      <div className="flex flex-col gap-2.5">
        <span className="text-muted-foreground px-1 text-xs font-semibold tracking-wide uppercase">
          Category
        </span>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [-webkit-overflow-scrolling:touch]">
          {(categories ?? []).map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setCategoryId(c.id);
                haptic("light");
              }}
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
      </div>

      {/* Payment method: two-option toggle, defaults to last used */}
      <div className="flex flex-col gap-2.5">
        <span className="text-muted-foreground px-1 text-xs font-semibold tracking-wide uppercase">
          Paid with
        </span>
        <div className="bg-muted grid grid-cols-2 gap-1 rounded-2xl p-1">
          {(["cash", "bank"] as const).map((m) => (
            <button
              key={m}
              aria-pressed={effectivePayment === m}
              onClick={() => {
                setPaymentMethod(m);
                haptic("light");
              }}
              className={cn(
                "h-11 rounded-xl text-sm font-semibold capitalize transition-all",
                effectivePayment === m
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground active:opacity-70",
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Date, time & note stay collapsed — never on the happy path */}
      <button
        onClick={() => setShowDetails((v) => !v)}
        className="text-muted-foreground flex h-11 items-center justify-center gap-1 text-sm font-semibold active:opacity-70"
        aria-expanded={showDetails}
      >
        Add date, time or note
        <ChevronDown
          className={cn(
            "size-4 transition-transform",
            showDetails && "rotate-180",
          )}
        />
      </button>
      {showDetails && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              type="date"
              value={dateText}
              max={localToday()}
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
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="text-destructive text-center text-sm font-medium"
        >
          {error}
        </p>
      )}

      <Button
        size="lg"
        className="enabled:shadow-primary h-14 rounded-2xl text-base font-bold"
        onClick={save}
        disabled={!amountMinor || !categoryId}
      >
        Save {type}
      </Button>
    </div>
  );
}
