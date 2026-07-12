"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { TransactionList } from "@/features/transactions/components/transaction-list";
import {
  FiltersBar,
  filtersFromSearchParams,
} from "@/features/transactions/components/filters-bar";

function TransactionsScreen() {
  const searchParams = useSearchParams();
  const filters = useMemo(
    () => filtersFromSearchParams(new URLSearchParams(searchParams)),
    [searchParams],
  );

  return (
    <div className="flex flex-1 flex-col gap-4">
      <h1 className="text-lg font-bold">History</h1>
      <FiltersBar filters={filters} />
      <TransactionList filters={filters} />
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense>
      <TransactionsScreen />
    </Suspense>
  );
}
