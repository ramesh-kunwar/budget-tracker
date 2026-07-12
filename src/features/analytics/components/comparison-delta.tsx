"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { formatMoney, type Currency } from "@/lib/money";
import type { Comparison } from "../api";

/**
 * "↑ रू2,100 (12%) vs last period" — colored semantically: for expenses
 * up is bad; for income and net, up is good (§6.4).
 */
export function ComparisonDelta({
  comparison,
  kind,
  currency,
}: {
  comparison: Comparison;
  kind: "income" | "expense" | "net";
  currency: Currency;
}) {
  const { deltaMinor, deltaPct } = comparison;
  if (deltaMinor === 0) {
    return (
      <span className="text-muted-foreground text-xs">same as last period</span>
    );
  }
  const up = deltaMinor > 0;
  const good = kind === "expense" ? !up : up;
  const Arrow = up ? ArrowUp : ArrowDown;

  return (
    <span
      className="inline-flex items-center gap-0.5 text-xs font-medium"
      style={{ color: good ? "var(--delta-good)" : "var(--delta-bad)" }}
    >
      <Arrow className="size-3" aria-label={up ? "up" : "down"} />
      {formatMoney(Math.abs(deltaMinor), currency)}
      {deltaPct !== null && ` (${Math.abs(deltaPct)}%)`}
      <span className="text-muted-foreground font-normal"> vs last period</span>
    </span>
  );
}
