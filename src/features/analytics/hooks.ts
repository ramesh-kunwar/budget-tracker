"use client";

import { useQuery } from "@tanstack/react-query";
import {
  fetchBalance,
  fetchByCategory,
  fetchDashboard,
  fetchSummary,
  fetchTrend,
  type PeriodParams,
} from "./api";

export function useSummary(params: PeriodParams) {
  return useQuery({
    queryKey: ["analytics", "summary", params],
    queryFn: () => fetchSummary(params),
  });
}

export function useByCategory(
  params: PeriodParams & { type: "income" | "expense" },
) {
  return useQuery({
    queryKey: ["analytics", "by-category", params],
    queryFn: () => fetchByCategory(params),
  });
}

export function useTrend(params: PeriodParams) {
  return useQuery({
    queryKey: ["analytics", "trend", params],
    queryFn: () => fetchTrend(params),
  });
}

export function useDashboard() {
  return useQuery({
    queryKey: ["analytics", "dashboard"],
    queryFn: fetchDashboard,
  });
}

export function useBalance() {
  return useQuery({
    queryKey: ["analytics", "balance"],
    queryFn: fetchBalance,
  });
}
