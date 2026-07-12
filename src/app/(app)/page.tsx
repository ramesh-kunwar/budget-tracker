"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/money";
import { useCurrency } from "@/features/settings/hooks";
import { useDashboard } from "@/features/analytics/hooks";
import { ComparisonDelta } from "@/features/analytics/components/comparison-delta";
import { StatTile } from "@/features/analytics/components/stat-tile";
import { useTransactionList } from "@/features/transactions/hooks/use-transactions";
import { usePendingTxIds } from "@/features/transactions/hooks/use-offline-sync";

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("bg-muted animate-pulse rounded-xl", className)} />;
}

export default function DashboardPage() {
  const currency = useCurrency();
  const { data } = useDashboard();
  const recent = useTransactionList({});
  const pendingIds = usePendingTxIds();

  const lastFive = recent.data?.pages[0]?.items.slice(0, 5) ?? [];

  return (
    <div className="flex flex-col gap-5">
      {/* Today's spend — the number the user opens the app for */}
      {data ? (
        <section className="bg-primary text-primary-foreground flex flex-col items-center gap-1 rounded-2xl px-4 py-6">
          <span className="text-sm font-medium opacity-80">Spent today</span>
          <span className="text-4xl font-bold tabular-nums">
            {formatMoney(data.today.expense.currentMinor, currency)}
          </span>
          {data.today.income.currentMinor > 0 && (
            <span className="text-xs opacity-80">
              +{formatMoney(data.today.income.currentMinor, currency)} in
            </span>
          )}
        </section>
      ) : (
        <Skeleton className="h-32" />
      )}

      {/* Week & month, each with its period-comparison delta */}
      {data ? (
        <div className="grid grid-cols-2 gap-2">
          <StatTile
            label="This week"
            comparison={data.week.expense}
            kind="expense"
            currency={currency}
          />
          <StatTile
            label="This month"
            comparison={data.month.expense}
            kind="expense"
            currency={currency}
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      )}

      {/* Net for the month */}
      {data && (
        <div className="bg-card flex items-center justify-between rounded-xl border p-3.5">
          <div className="flex flex-col">
            <span className="text-muted-foreground text-xs font-medium">
              Net this month
            </span>
            <span className="text-lg font-bold tabular-nums">
              {formatMoney(data.month.net.currentMinor, currency)}
            </span>
          </div>
          <ComparisonDelta
            comparison={data.month.net}
            kind="net"
            currency={currency}
          />
        </div>
      )}

      {/* Compact category breakdown for the current month */}
      {data && data.monthByCategory.items.length > 0 && (
        <section className="bg-card flex flex-col gap-3 rounded-xl border p-4">
          <Link href="/analytics" className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">This month</h2>
            <ChevronRight className="text-muted-foreground size-4" />
          </Link>
          {/* Single stacked bar, 2px gaps between fills */}
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">
            {data.monthByCategory.items.slice(0, 6).map((item) => (
              <span
                key={item.categoryId}
                style={{
                  backgroundColor: item.color,
                  width: `${Math.max(item.pctOfTotal, 2)}%`,
                }}
              />
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            {data.monthByCategory.items.slice(0, 4).map((item) => (
              <div
                key={item.categoryId}
                className="flex items-center gap-2 text-sm"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                <span className="text-muted-foreground text-xs">
                  {item.pctOfTotal}%
                </span>
                <span className="font-medium tabular-nums">
                  {formatMoney(item.totalMinor, currency)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Last 5 transactions */}
      <section className="flex flex-col gap-2">
        <Link
          href="/transactions"
          className="flex items-center justify-between px-1"
        >
          <h2 className="text-sm font-semibold">Recent</h2>
          <ChevronRight className="text-muted-foreground size-4" />
        </Link>
        {recent.isPending ? (
          <div className="flex flex-col gap-1.5">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : lastFive.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">
            No transactions yet — tap + to log your first one
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {lastFive.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/transactions/${t.id}`}
                  className="bg-card flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 active:opacity-80"
                >
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: `${t.categoryColor}20` }}
                  >
                    <CategoryIcon
                      icon={t.categoryIcon}
                      className="size-4"
                      style={{ color: t.categoryColor }}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {t.note || t.categoryName}
                      {pendingIds.has(t.id) && (
                        <span className="text-muted-foreground text-xs">
                          {" "}
                          · pending
                        </span>
                      )}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "text-sm font-semibold tabular-nums",
                      t.type === "income" && "text-emerald-600",
                    )}
                  >
                    {formatMoney(
                      t.type === "expense" ? -t.amountMinor : t.amountMinor,
                      currency,
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
