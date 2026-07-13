import { apiFetch } from "@/lib/api-client";

export interface Period {
  start: string;
  end: string;
}

export interface Comparison {
  currentMinor: number;
  previousMinor: number;
  deltaMinor: number;
  deltaPct: number | null;
}

export interface Summary {
  period: Period;
  previousPeriod: Period;
  income: Comparison;
  expense: Comparison;
  net: Comparison;
  avgDailySpendMinor: number;
}

export interface CategoryBreakdown {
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

export interface Trend {
  period: Period;
  bucket: "day" | "week" | "month";
  points: Array<{ start: string; incomeMinor: number; expenseMinor: number }>;
}

export interface Balance {
  balanceMinor: number;
}

export interface Dashboard {
  balanceMinor: number;
  today: Summary;
  week: Summary;
  month: Summary;
  monthByCategory: CategoryBreakdown;
}

export interface PeriodParams {
  period: "week" | "month" | "custom";
  from?: string;
  to?: string;
}

function periodQs(params: PeriodParams): string {
  const qs = new URLSearchParams({ period: params.period });
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  return qs.toString();
}

export function fetchSummary(params: PeriodParams): Promise<Summary> {
  return apiFetch(`/api/analytics/summary?${periodQs(params)}`);
}

export function fetchByCategory(
  params: PeriodParams & { type: "income" | "expense" },
): Promise<CategoryBreakdown> {
  return apiFetch(
    `/api/analytics/by-category?${periodQs(params)}&type=${params.type}`,
  );
}

export function fetchTrend(params: PeriodParams): Promise<Trend> {
  return apiFetch(`/api/analytics/trend?${periodQs(params)}`);
}

export function fetchDashboard(): Promise<Dashboard> {
  return apiFetch("/api/analytics/dashboard");
}

export function fetchBalance(): Promise<Balance> {
  return apiFetch("/api/analytics/balance");
}
