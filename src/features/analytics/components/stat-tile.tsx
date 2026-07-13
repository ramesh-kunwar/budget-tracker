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
    <div className="bg-card shadow-card flex flex-col gap-1.5 rounded-2xl p-4">
      <span className="text-muted-foreground text-[13px] font-medium">
        {label}
      </span>
      <span className="text-[1.4rem] leading-none font-bold tracking-tight tabular-nums">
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
