"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { formatMoney, type Currency } from "@/lib/money";
import type { Comparison } from "../api";

/**
 * Compact, semantically-coloured delta pill: for expenses up is bad; for
 * income and net, up is good (§6.4). Pass `showLabel` for the fuller
 * "vs last period" phrasing where there's room.
 */
export function ComparisonDelta({
  comparison,
  kind,
  currency,
  showLabel = false,
}: {
  comparison: Comparison;
  kind: "income" | "expense" | "net";
  currency: Currency;
  showLabel?: boolean;
}) {
  const { deltaMinor, deltaPct } = comparison;

  if (deltaMinor === 0) {
    return (
      <span className="text-muted-foreground inline-flex items-center gap-1 text-xs font-medium">
        No change{showLabel && " vs last period"}
      </span>
    );
  }

  const up = deltaMinor > 0;
  const good = kind === "expense" ? !up : up;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  const color = good ? "var(--delta-good)" : "var(--delta-bad)";
  const magnitude =
    deltaPct !== null
      ? `${Math.abs(deltaPct)}%`
      : formatMoney(Math.abs(deltaMinor), currency);

  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium">
      <span
        className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tabular-nums"
        style={{
          color,
          backgroundColor: `color-mix(in oklch, ${color} 12%, transparent)`,
        }}
      >
        <Arrow className="size-3" aria-label={up ? "up" : "down"} />
        {magnitude}
      </span>
      {showLabel && (
        <span className="text-muted-foreground font-normal">
          vs last period
        </span>
      )}
    </span>
  );
}
