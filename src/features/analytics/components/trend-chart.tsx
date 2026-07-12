"use client";

import { useState } from "react";
import { formatMoney, type Currency } from "@/lib/money";
import type { Trend } from "../api";

const W = 360;
const H = 170;
const PAD_X = 4;
const PAD_TOP = 8;
const PAD_BOTTOM = 22;

function bucketLabel(iso: string, bucket: Trend["bucket"]): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (bucket === "month")
    return date.toLocaleDateString(undefined, { month: "short" });
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/**
 * Income vs expense bars per bucket. Two-series max, fixed hue order
 * (income sky, expense orange — CVD-validated), 2px gaps, rounded data
 * ends, tap a bucket for its values.
 */
export function TrendChart({
  data,
  currency,
}: {
  data: Trend;
  currency: Currency;
}) {
  const [active, setActive] = useState<number | null>(null);
  const points = data.points;
  const max = Math.max(
    1,
    ...points.map((p) => Math.max(p.incomeMinor, p.expenseMinor)),
  );

  if (points.length === 0 || max === 1) {
    return (
      <p className="text-muted-foreground py-10 text-center text-sm">
        Nothing in this period
      </p>
    );
  }

  const plotH = H - PAD_TOP - PAD_BOTTOM;
  const groupW = (W - PAD_X * 2) / points.length;
  const barW = Math.max(2, Math.min(14, groupW / 2 - 2));
  const scale = (v: number) => (v / max) * plotH;

  const activePoint = active !== null ? points[active] : null;
  const hasIncome = points.some((p) => p.incomeMinor > 0);
  const hasExpense = points.some((p) => p.expenseMinor > 0);

  const tickIndexes =
    points.length <= 4
      ? points.map((_, i) => i)
      : [0, Math.floor(points.length / 2), points.length - 1];

  return (
    <div className="flex flex-col gap-2">
      {/* Legend — identity never by color alone; text wears text tokens */}
      <div className="text-muted-foreground flex gap-4 text-xs font-medium">
        <span className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: "var(--chart-income)" }}
          />
          Income
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: "var(--chart-expense)" }}
          />
          Expense
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Income and expense over time"
      >
        {/* Recessive gridlines */}
        {[0.5, 1].map((f) => (
          <line
            key={f}
            x1={PAD_X}
            x2={W - PAD_X}
            y1={PAD_TOP + plotH - plotH * f}
            y2={PAD_TOP + plotH - plotH * f}
            stroke="currentColor"
            className="text-border"
            strokeWidth={1}
          />
        ))}

        {points.map((p, i) => {
          const gx = PAD_X + i * groupW;
          const cx = gx + groupW / 2;
          const incomeH = scale(p.incomeMinor);
          const expenseH = scale(p.expenseMinor);
          const dim = active !== null && active !== i;
          return (
            <g
              key={p.start}
              opacity={dim ? 0.4 : 1}
              onClick={() => setActive(active === i ? null : i)}
              className="cursor-pointer"
            >
              {/* Oversized hit target */}
              <rect x={gx} y={0} width={groupW} height={H} fill="transparent" />
              {p.incomeMinor > 0 && (
                <rect
                  x={cx - barW - 1}
                  y={PAD_TOP + plotH - incomeH}
                  width={barW}
                  height={incomeH}
                  rx={Math.min(3, barW / 2)}
                  fill="var(--chart-income)"
                />
              )}
              {p.expenseMinor > 0 && (
                <rect
                  x={cx + 1}
                  y={PAD_TOP + plotH - expenseH}
                  width={barW}
                  height={expenseH}
                  rx={Math.min(3, barW / 2)}
                  fill="var(--chart-expense)"
                />
              )}
            </g>
          );
        })}

        {/* Sparse x ticks */}
        {tickIndexes.map((i) => (
          <text
            key={i}
            x={PAD_X + i * groupW + groupW / 2}
            y={H - 6}
            textAnchor="middle"
            className="fill-muted-foreground text-[10px]"
          >
            {bucketLabel(points[i].start, data.bucket)}
          </text>
        ))}
      </svg>

      {/* Tap-to-inspect readout (mobile-friendly tooltip) */}
      <div className="text-muted-foreground min-h-5 text-center text-xs">
        {activePoint ? (
          <>
            <span className="text-foreground font-medium">
              {bucketLabel(activePoint.start, data.bucket)}:
            </span>
            {hasIncome &&
              ` in ${formatMoney(activePoint.incomeMinor, currency)}`}
            {hasIncome && hasExpense && " · "}
            {hasExpense &&
              `out ${formatMoney(activePoint.expenseMinor, currency)}`}
          </>
        ) : (
          "Tap a bar for details"
        )}
      </div>
    </div>
  );
}
