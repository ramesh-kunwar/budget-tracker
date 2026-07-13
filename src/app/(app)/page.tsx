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
  return (
    <div className={cn("bg-muted animate-pulse rounded-2xl", className)} />
  );
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const currency = useCurrency();
  const { data } = useDashboard();
  const recent = useTransactionList({});
  const pendingIds = usePendingTxIds();

  const lastFive = recent.data?.pages[0]?.items.slice(0, 5) ?? [];
  const monthLabel = new Date().toLocaleDateString(undefined, {
    month: "long",
  });

  return (
    <div className="flex flex-col gap-5">
      {/* Greeting header */}
      <header className="flex items-baseline justify-between px-1">
        <div className="flex flex-col">
          <span
            className="text-muted-foreground text-[13px] font-medium"
            suppressHydrationWarning
          >
            {greeting()}
          </span>
          <h1 className="text-xl font-bold tracking-tight">Overview</h1>
        </div>
        <span
          className="text-muted-foreground text-[13px] font-medium"
          suppressHydrationWarning
        >
          {monthLabel}
        </span>
      </header>

      {/* Today's spend — the number the user opens the app for */}
      {data ? (
        <section className="hero-gradient shadow-primary relative overflow-hidden rounded-3xl px-6 py-7 text-white">
          <div className="pointer-events-none absolute -top-10 -right-8 size-44 rounded-full bg-white/15 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-14 -left-10 size-40 rounded-full bg-black/10 blur-2xl" />
          <div className="relative flex flex-col gap-1.5">
            <span className="text-sm font-medium text-white/75">
              Spent today
            </span>
            <span className="text-[2.9rem] leading-none font-extrabold tracking-tight tabular-nums">
              {formatMoney(data.today.expense.currentMinor, currency)}
            </span>
            {data.today.income.currentMinor > 0 && (
              <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                +{formatMoney(data.today.income.currentMinor, currency)}{" "}
                received today
              </span>
            )}
          </div>
        </section>
      ) : (
        <Skeleton className="h-40 rounded-3xl" />
      )}

      {/* Week & month, each with its period-comparison delta */}
      {data ? (
        <div className="grid grid-cols-2 gap-3">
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
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      )}

      {/* Net for the month */}
      {data && (
        <div className="bg-card shadow-card flex items-center justify-between rounded-2xl p-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground text-[13px] font-medium">
              Net this month
            </span>
            <span
              className={cn(
                "text-xl font-bold tracking-tight tabular-nums",
                data.month.net.currentMinor >= 0
                  ? "text-success"
                  : "text-foreground",
              )}
            >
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
        <section className="bg-card shadow-card flex flex-col gap-4 rounded-2xl p-5">
          <Link
            href="/analytics"
            className="flex items-center justify-between active:opacity-70"
          >
            <h2 className="text-[15px] font-bold tracking-tight">
              Where it went
            </h2>
            <span className="text-primary flex items-center gap-0.5 text-xs font-semibold">
              Stats <ChevronRight className="size-3.5" />
            </span>
          </Link>
          {/* Single stacked bar, small gaps between fills */}
          <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full">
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
          <div className="flex flex-col gap-3">
            {data.monthByCategory.items.slice(0, 4).map((item) => (
              <div
                key={item.categoryId}
                className="flex items-center gap-3 text-sm"
              >
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${item.color}1f` }}
                >
                  <CategoryIcon
                    icon={item.icon}
                    className="size-4"
                    style={{ color: item.color }}
                  />
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">
                  {item.name}
                </span>
                <span className="text-muted-foreground text-xs font-medium tabular-nums">
                  {item.pctOfTotal}%
                </span>
                <span className="w-20 text-right font-semibold tabular-nums">
                  {formatMoney(item.totalMinor, currency)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Last 5 transactions */}
      <section className="flex flex-col gap-3">
        <Link
          href="/transactions"
          className="flex items-center justify-between px-1 active:opacity-70"
        >
          <h2 className="text-[15px] font-bold tracking-tight">Recent</h2>
          <span className="text-primary flex items-center gap-0.5 text-xs font-semibold">
            See all <ChevronRight className="size-3.5" />
          </span>
        </Link>
        {recent.isPending ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : lastFive.length === 0 ? (
          <div className="bg-card shadow-card text-muted-foreground rounded-2xl px-4 py-10 text-center text-sm">
            No transactions yet — tap + to log your first one
          </div>
        ) : (
          <ul className="bg-card shadow-card flex flex-col rounded-2xl px-1.5">
            {lastFive.map((t, i) => (
              <li key={t.id}>
                <Link
                  href={`/transactions/${t.id}`}
                  className={cn(
                    "flex min-h-16 items-center gap-3 px-3 py-2.5 active:opacity-70",
                    i > 0 && "border-border/60 border-t",
                  )}
                >
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${t.categoryColor}1f` }}
                  >
                    <CategoryIcon
                      icon={t.categoryIcon}
                      className="size-5"
                      style={{ color: t.categoryColor }}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {t.note || t.categoryName}
                    </p>
                    <p className="text-muted-foreground truncate text-xs font-medium">
                      {t.categoryName}
                      {pendingIds.has(t.id) && " · pending"}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "text-sm font-bold tabular-nums",
                      t.type === "income" ? "text-success" : "text-foreground",
                    )}
                  >
                    {t.type === "income" ? "+" : "−"}
                    {formatMoney(t.amountMinor, currency)}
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
