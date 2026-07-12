export type CategoryType = "income" | "expense";

export interface CategoryDTO {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  archivedAt: string | null;
  createdAt: string;
  /** All-time transaction count (non-deleted). */
  usageCount: number;
  /** Count in the last 30 days — the entry-screen chip ranking key. */
  recentCount: number;
  /** Total amount (minor units) within the requested period. */
  periodTotalMinor: number;
}
