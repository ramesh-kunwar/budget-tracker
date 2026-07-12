"use client";

import { Suspense, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/money";
import { useCurrency } from "@/features/settings/hooks";
import type { PeriodParams } from "@/features/analytics/api";
import {
  useByCategory,
  useSummary,
  useTrend,
} from "@/features/analytics/hooks";
import { ComparisonDelta } from "@/features/analytics/components/comparison-delta";
import { DonutChart } from "@/features/analytics/components/donut-chart";
import { PeriodSelector } from "@/features/analytics/components/period-selector";
import { StatTile } from "@/features/analytics/components/stat-tile";
import { TrendChart } from "@/features/analytics/components/trend-chart";

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("bg-muted animate-pulse rounded-xl", className)} />;
}

function AnalyticsScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currency = useCurrency();
  const [breakdownType, setBreakdownType] = useState<"expense" | "income">(
    "expense",
  );

  // Period state lives in the URL — shareable, back-button-safe.
  const params: PeriodParams = useMemo(() => {
    const period = searchParams.get("period");
    return {
      period: period === "week" || period === "custom" ? period : "month",
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
    };
  }, [searchParams]);

  function setParams(next: PeriodParams) {
    const qs = new URLSearchParams({ period: next.period });
    if (next.from) qs.set("from", next.from);
    if (next.to) qs.set("to", next.to);
    router.replace(`${pathname}?${qs}`);
  }

  const customIncomplete =
    params.period === "custom" && (!params.from || !params.to);
  const enabled = !customIncomplete;

  const summary = useSummary(params);
  const trend = useTrend(params);
  const byCategory = useByCategory({ ...params, type: breakdownType });

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-lg font-bold">Analytics</h1>
      <PeriodSelector value={params} onChange={setParams} />

      {customIncomplete ? (
        <p className="text-muted-foreground py-10 text-center text-sm">
          Pick a date range
        </p>
      ) : (
        <>
          {/* Summary — every headline number carries its comparison */}
          {summary.data && enabled ? (
            <div className="grid grid-cols-2 gap-2">
              <StatTile
                label="Income"
                comparison={summary.data.income}
                kind="income"
                currency={currency}
              />
              <StatTile
                label="Expense"
                comparison={summary.data.expense}
                kind="expense"
                currency={currency}
              />
              <StatTile
                label="Net savings"
                comparison={summary.data.net}
                kind="net"
                currency={currency}
              />
              <div className="bg-card flex flex-col gap-1 rounded-xl border p-3.5">
                <span className="text-muted-foreground text-xs font-medium">
                  Avg daily spend
                </span>
                <span className="text-xl font-bold tabular-nums">
                  {formatMoney(summary.data.avgDailySpendMinor, currency)}
                </span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          )}

          {/* Trend */}
          <section className="bg-card rounded-xl border p-4">
            <h2 className="pb-3 text-sm font-semibold">Trend</h2>
            {trend.data ? (
              <TrendChart data={trend.data} currency={currency} />
            ) : (
              <Skeleton className="h-44" />
            )}
          </section>

          {/* By category: donut + ranked list, filterable by type */}
          <section className="bg-card flex flex-col gap-3 rounded-xl border p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">By category</h2>
              <div className="bg-muted grid grid-cols-2 rounded-lg p-0.5">
                {(["expense", "income"] as const).map((t) => (
                  <button
                    key={t}
                    aria-pressed={breakdownType === t}
                    onClick={() => setBreakdownType(t)}
                    className={cn(
                      "h-8 rounded-md px-3 text-xs font-semibold capitalize",
                      breakdownType === t
                        ? "bg-background shadow-sm"
                        : "text-muted-foreground",
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {byCategory.data ? (
              <>
                <DonutChart data={byCategory.data} currency={currency} />
                <ul className="flex flex-col">
                  {byCategory.data.items.map((item) => (
                    <li
                      key={item.categoryId}
                      className="flex min-h-12 items-center gap-3 border-b py-2 last:border-b-0"
                    >
                      <span
                        className="flex size-8 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: `${item.color}20` }}
                      >
                        <CategoryIcon
                          icon={item.icon}
                          className="size-4"
                          style={{ color: item.color }}
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {item.name}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {item.pctOfTotal}% · {item.count} transaction
                          {item.count === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className="text-sm font-semibold tabular-nums">
                          {formatMoney(item.totalMinor, currency)}
                        </span>
                        <ComparisonDelta
                          comparison={{
                            currentMinor: item.totalMinor,
                            previousMinor: item.previousTotalMinor,
                            deltaMinor: item.deltaMinor,
                            deltaPct: null,
                          }}
                          kind={breakdownType}
                          currency={currency}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <Skeleton className="h-64" />
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense>
      <AnalyticsScreen />
    </Suspense>
  );
}
