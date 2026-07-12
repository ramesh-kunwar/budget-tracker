"use client";

import {
  useInfiniteQuery,
  useQuery,
  type InfiniteData,
} from "@tanstack/react-query";
import {
  fetchSuggestions,
  fetchTransaction,
  fetchTransactions,
  type Transaction,
  type TransactionFilters,
  type TransactionPage,
} from "../api";

export type TransactionListData = InfiniteData<TransactionPage>;

export function transactionListKey(filters: TransactionFilters) {
  return ["transactions", "list", filters] as const;
}

export function useTransactionList(filters: TransactionFilters) {
  return useInfiniteQuery({
    queryKey: transactionListKey(filters),
    queryFn: ({ pageParam }) =>
      fetchTransactions(filters, pageParam ?? undefined),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

export function useTransaction(id: string, initial?: Transaction) {
  return useQuery({
    queryKey: ["transactions", "detail", id],
    queryFn: () => fetchTransaction(id),
    initialData: initial,
  });
}

export function useQuickAddSuggestions() {
  return useQuery({
    queryKey: ["transactions", "suggestions"],
    queryFn: fetchSuggestions,
    staleTime: 60 * 1000,
  });
}
