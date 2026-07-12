import type { CategoryType } from "@/server/features/categories/category.types";

export type PaymentMethod = "cash" | "bank";

export interface TransactionDTO {
  id: string;
  type: CategoryType;
  amountMinor: number;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  paymentMethod: PaymentMethod;
  /** Local calendar day the expense belongs to (never derived from UTC). */
  occurredOn: string;
  occurredAt: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionListPage {
  items: TransactionDTO[];
  nextCursor: string | null;
}

/** One-tap prefill: the user's frequent recent distinct transactions. */
export interface QuickAddSuggestion {
  type: CategoryType;
  amountMinor: number;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  paymentMethod: PaymentMethod;
  note: string | null;
  frequency: number;
}
