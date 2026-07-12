import { apiFetch } from "@/lib/api-client";

export type TransactionType = "income" | "expense";
export type PaymentMethod = "cash" | "bank";

export interface Transaction {
  id: string;
  type: TransactionType;
  amountMinor: number;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  paymentMethod: PaymentMethod;
  occurredOn: string;
  occurredAt: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionPage {
  items: Transaction[];
  nextCursor: string | null;
}

export interface QuickAddSuggestion {
  type: TransactionType;
  amountMinor: number;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  paymentMethod: PaymentMethod;
  note: string | null;
  frequency: number;
}

export interface TransactionFilters {
  from?: string;
  to?: string;
  type?: TransactionType;
  categoryIds?: string[];
  paymentMethod?: PaymentMethod;
  minAmount?: number;
  maxAmount?: number;
  q?: string;
  sort?: "date" | "amount";
  dir?: "asc" | "desc";
}

export interface CreateTransactionInput {
  id: string;
  type: TransactionType;
  amountMinor: number;
  categoryId: string;
  paymentMethod: PaymentMethod;
  occurredOn: string;
  occurredAt: string;
  note?: string | null;
}

export type UpdateTransactionInput = Partial<
  Omit<CreateTransactionInput, "id">
>;

export function filtersToSearchParams(
  filters: TransactionFilters,
  cursor?: string,
): string {
  const params = new URLSearchParams();
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.type) params.set("type", filters.type);
  if (filters.categoryIds?.length)
    params.set("categoryIds", filters.categoryIds.join(","));
  if (filters.paymentMethod) params.set("paymentMethod", filters.paymentMethod);
  if (filters.minAmount !== undefined)
    params.set("minAmount", String(filters.minAmount));
  if (filters.maxAmount !== undefined)
    params.set("maxAmount", String(filters.maxAmount));
  if (filters.q) params.set("q", filters.q);
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.dir) params.set("dir", filters.dir);
  if (cursor) params.set("cursor", cursor);
  return params.toString();
}

export function fetchTransactions(
  filters: TransactionFilters,
  cursor?: string,
): Promise<TransactionPage> {
  const qs = filtersToSearchParams(filters, cursor);
  return apiFetch(`/api/transactions${qs ? `?${qs}` : ""}`);
}

export function fetchTransaction(id: string): Promise<Transaction> {
  return apiFetch(`/api/transactions/${id}`);
}

export function postTransaction(
  input: CreateTransactionInput,
): Promise<Transaction> {
  return apiFetch("/api/transactions", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function patchTransaction(
  id: string,
  input: UpdateTransactionInput,
): Promise<Transaction> {
  return apiFetch(`/api/transactions/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteTransactionApi(id: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/transactions/${id}`, { method: "DELETE" });
}

export function restoreTransactionApi(id: string): Promise<Transaction> {
  return apiFetch(`/api/transactions/${id}/restore`, { method: "POST" });
}

export function fetchSuggestions(): Promise<{
  suggestions: QuickAddSuggestion[];
  defaults: { paymentMethod: PaymentMethod };
}> {
  return apiFetch("/api/transactions/suggestions");
}

/** fetch() rejects with TypeError only on network failure — offline. */
export function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError;
}
