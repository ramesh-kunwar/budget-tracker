import {
  addDays,
  dayPeriod,
  daysBetween,
  monthPeriod,
  previousPeriod,
  todayInTimezone,
  trendBucket,
  weekPeriod,
  type Period,
} from "@/server/lib/period";
import { getSettings } from "@/server/features/settings/settings.service";
import * as repo from "./analytics.repository";
import type { ByCategoryQuery, PeriodQuery } from "./analytics.schema";

/** Every headline number ships with its previous-period figure (§6.4). */
export interface Comparison {
  currentMinor: number;
  previousMinor: number;
  deltaMinor: number;
  /** null when the previous period had no data to compare against. */
  deltaPct: number | null;
}

function compare(current: number, previous: number): Comparison {
  return {
    currentMinor: current,
    previousMinor: previous,
    deltaMinor: current - previous,
    deltaPct:
      previous !== 0
        ? Math.round(((current - previous) / previous) * 100)
        : null,
  };
}

async function resolvePeriod(
  userId: string,
  query: PeriodQuery,
): Promise<{ period: Period; previous: Period; timezone: string }> {
  const settings = await getSettings(userId);
  const today = todayInTimezone(settings.timezone);
  const period =
    query.period === "week"
      ? weekPeriod(today, settings.weekStartsOn)
      : query.period === "month"
        ? monthPeriod(today, settings.monthStartDay)
        : { start: query.from!, end: addDays(query.to!, 1) };
  return {
    period,
    previous: previousPeriod(period),
    timezone: settings.timezone,
  };
}

export interface SummaryDTO {
  period: Period;
  previousPeriod: Period;
  income: Comparison;
  expense: Comparison;
  net: Comparison;
  avgDailySpendMinor: number;
}

export async function getSummary(
  userId: string,
  query: PeriodQuery,
): Promise<SummaryDTO> {
  const { period, previous, timezone } = await resolvePeriod(userId, query);
  const totals = await repo.fetchSummary(
    userId,
    previous.start,
    period.start,
    period.end,
  );

  // Average daily spend divides by elapsed days (in-progress periods),
  // never by the full period length.
  const today = todayInTimezone(timezone);
  const elapsed = Math.max(
    1,
    Math.min(
      daysBetween(period.start, addDays(today, 1)),
      daysBetween(period.start, period.end),
    ),
  );

  return {
    period,
    previousPeriod: previous,
    income: compare(totals.currentIncome, totals.previousIncome),
    expense: compare(totals.currentExpense, totals.previousExpense),
    net: compare(
      totals.currentIncome - totals.currentExpense,
      totals.previousIncome - totals.previousExpense,
    ),
    avgDailySpendMinor: Math.round(totals.currentExpense / elapsed),
  };
}

export interface CategoryBreakdownDTO {
  period: Period;
  totalMinor: number;
  items: Array<{
    categoryId: string;
    name: string;
    color: string;
    icon: string;
    totalMinor: number;
    count: number;
    pctOfTotal: number;
    previousTotalMinor: number;
    deltaMinor: number;
  }>;
}

export async function getByCategory(
  userId: string,
  query: ByCategoryQuery,
): Promise<CategoryBreakdownDTO> {
  const { period, previous } = await resolvePeriod(userId, query);
  const rows = await repo.fetchByCategory(
    userId,
    query.type,
    previous.start,
    period.start,
    period.end,
  );
  const totalMinor = rows.reduce((sum, r) => sum + r.totalMinor, 0);
  return {
    period,
    totalMinor,
    items: rows.map((r) => ({
      categoryId: r.categoryId,
      name: r.name,
      color: r.color,
      icon: r.icon,
      totalMinor: r.totalMinor,
      count: r.count,
      pctOfTotal:
        totalMinor > 0 ? Math.round((r.totalMinor / totalMinor) * 100) : 0,
      previousTotalMinor: r.previousTotalMinor,
      deltaMinor: r.totalMinor - r.previousTotalMinor,
    })),
  };
}

export interface TrendDTO {
  period: Period;
  bucket: "day" | "week" | "month";
  points: Array<{ start: string; incomeMinor: number; expenseMinor: number }>;
}

export async function getTrend(
  userId: string,
  query: PeriodQuery,
): Promise<TrendDTO> {
  const settings = await getSettings(userId);
  const { period } = await resolvePeriod(userId, query);
  const bucket = trendBucket(period);
  const rows = await repo.fetchTrend(
    userId,
    period.start,
    period.end,
    bucket,
    settings.weekStartsOn,
    settings.monthStartDay,
  );

  // Zero-fill gaps so charts don't skip empty days (calendar math, no SQL).
  const byStart = new Map(rows.map((r) => [r.bucketStart, r]));
  const points: TrendDTO["points"] = [];
  if (bucket === "day") {
    for (let d = period.start; d < period.end; d = addDays(d, 1)) {
      const row = byStart.get(d);
      points.push({
        start: d,
        incomeMinor: row?.incomeMinor ?? 0,
        expenseMinor: row?.expenseMinor ?? 0,
      });
    }
  } else {
    // Weekly/monthly buckets: emit SQL rows as-is (already ordered).
    for (const r of rows) {
      points.push({
        start: r.bucketStart,
        incomeMinor: r.incomeMinor,
        expenseMinor: r.expenseMinor,
      });
    }
  }
  return { period, bucket, points };
}

export interface BalanceDTO {
  balanceMinor: number;
}

/** All-time running balance — income minus expense, unscoped by period. */
export async function getBalance(userId: string): Promise<BalanceDTO> {
  const balanceMinor = await repo.fetchBalance(userId);
  return { balanceMinor };
}

export interface DashboardDTO {
  balanceMinor: number;
  today: SummaryDTO;
  week: SummaryDTO;
  month: SummaryDTO;
  monthByCategory: CategoryBreakdownDTO;
}

/** Composition for the home screen — constant number of queries. */
export async function getDashboard(userId: string): Promise<DashboardDTO> {
  const settings = await getSettings(userId);
  const today = todayInTimezone(settings.timezone);
  const period = dayPeriod(today);
  const previous = previousPeriod(period);

  const [balance, todayTotals, week, month, monthByCategory] =
    await Promise.all([
      repo.fetchBalance(userId),
      repo.fetchSummary(userId, previous.start, period.start, period.end),
      getSummary(userId, { period: "week" }),
      getSummary(userId, { period: "month" }),
      getByCategory(userId, { period: "month", type: "expense" }),
    ]);

  return {
    balanceMinor: balance,
    today: {
      period,
      previousPeriod: previous,
      income: compare(todayTotals.currentIncome, todayTotals.previousIncome),
      expense: compare(todayTotals.currentExpense, todayTotals.previousExpense),
      net: compare(
        todayTotals.currentIncome - todayTotals.currentExpense,
        todayTotals.previousIncome - todayTotals.previousExpense,
      ),
      avgDailySpendMinor: todayTotals.currentExpense,
    },
    week,
    month,
    monthByCategory,
  };
}
