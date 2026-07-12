"use client";

import { formatMoney, type Currency } from "@/lib/money";
import type { Comparison } from "../api";
import { ComparisonDelta } from "./comparison-delta";

export function StatTile({
  label,
  comparison,
  kind,
  currency,
}: {
  label: string;
  comparison: Comparison;
  kind: "income" | "expense" | "net";
  currency: Currency;
}) {
  return (
    <div className="bg-card flex flex-col gap-1 rounded-xl border p-3.5">
      <span className="text-muted-foreground text-xs font-medium">{label}</span>
      <span className="text-xl font-bold tabular-nums">
        {formatMoney(comparison.currentMinor, currency)}
      </span>
      <ComparisonDelta
        comparison={comparison}
        kind={kind}
        currency={currency}
      />
    </div>
  );
}
