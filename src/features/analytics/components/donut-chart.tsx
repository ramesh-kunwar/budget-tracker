"use client";

import { useState } from "react";
import { formatMoney, type Currency } from "@/lib/money";
import type { CategoryBreakdown } from "../api";

const SIZE = 200;
const RADIUS = 80;
const STROKE = 26;
const GAP_DEG = 2;

function arcPath(startDeg: number, endDeg: number): string {
  const toXY = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [
      SIZE / 2 + RADIUS * Math.cos(rad),
      SIZE / 2 + RADIUS * Math.sin(rad),
    ];
  };
  const [sx, sy] = toXY(startDeg);
  const [ex, ey] = toXY(endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${sx} ${sy} A ${RADIUS} ${RADIUS} 0 ${large} 1 ${ex} ${ey}`;
}

/**
 * Donut of the period's category split. Colors follow the category
 * entity; identity is carried by the ranked list below, never by color
 * alone. Tap a segment to inspect it in the center.
 */
export function DonutChart({
  data,
  currency,
}: {
  data: CategoryBreakdown;
  currency: Currency;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const items = data.items.filter((i) => i.totalMinor > 0);

  if (items.length === 0 || data.totalMinor === 0) {
    return (
      <p className="text-muted-foreground py-10 text-center text-sm">
        Nothing in this period
      </p>
    );
  }

  // 2px-equivalent gap between fills, skipped for a single full circle.
  const gap = items.length > 1 ? GAP_DEG / 2 : 0;
  const sweeps = items.map((i) => (i.totalMinor / data.totalMinor) * 360);
  const starts = sweeps.map((_, i) =>
    sweeps.slice(0, i).reduce((sum, s) => sum + s, 0),
  );
  const segments = items.map((item, index) => ({
    item,
    index,
    start: starts[index] + gap,
    end: starts[index] + sweeps[index] - gap,
  }));

  const active = selected !== null ? items[selected] : null;

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="size-52"
          role="img"
          aria-label="Spending by category"
        >
          {segments.map(({ item, index, start, end }) => (
            <path
              key={item.categoryId}
              d={arcPath(start, Math.max(end, start + 0.5))}
              fill="none"
              stroke={item.color}
              strokeWidth={selected === index ? STROKE + 6 : STROKE}
              strokeLinecap="butt"
              className="cursor-pointer transition-all"
              opacity={selected === null || selected === index ? 1 : 0.35}
              onClick={() => setSelected(selected === index ? null : index)}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-muted-foreground max-w-24 truncate text-xs">
            {active ? active.name : "Total"}
          </span>
          <span className="text-lg font-bold tabular-nums">
            {formatMoney(
              active ? active.totalMinor : data.totalMinor,
              currency,
            )}
          </span>
          {active && (
            <span className="text-muted-foreground text-xs">
              {active.pctOfTotal}% · {active.count}×
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
