import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { categories, transactions } from "@/server/db/schema";
import type { CategoryType } from "./category.types";

export interface CategoryRow {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  archivedAt: Date | null;
  createdAt: Date;
  usageCount: number;
  recentCount: number;
  periodTotalMinor: number;
}

interface ListOptions {
  type?: CategoryType;
  includeArchived: boolean;
  /** Ranking window start (last 30 days) — ISO date. */
  recentSince: string;
  /** Period-total window — ISO dates, [start, end). */
  periodStart: string;
  periodEnd: string;
}

/**
 * Single query: categories joined with usage/recency/period aggregates.
 * Every aggregate is a FILTER over one LEFT JOIN — no per-category queries.
 */
export async function listCategories(
  userId: string,
  opts: ListOptions,
): Promise<CategoryRow[]> {
  const usageCount = sql<number>`count(${transactions.id}) filter (where ${transactions.deletedAt} is null)`;
  const recentCount = sql<number>`count(${transactions.id}) filter (where ${transactions.deletedAt} is null and ${transactions.occurredOn} >= ${opts.recentSince})`;
  const periodTotal = sql<number>`coalesce(sum(${transactions.amountMinor}) filter (where ${transactions.deletedAt} is null and ${transactions.occurredOn} >= ${opts.periodStart} and ${transactions.occurredOn} < ${opts.periodEnd}), 0)`;

  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      type: categories.type,
      color: categories.color,
      icon: categories.icon,
      archivedAt: categories.archivedAt,
      createdAt: categories.createdAt,
      usageCount: usageCount.mapWith(Number),
      recentCount: recentCount.mapWith(Number),
      periodTotalMinor: periodTotal.mapWith(Number),
    })
    .from(categories)
    .leftJoin(
      transactions,
      and(
        eq(transactions.categoryId, categories.id),
        eq(transactions.userId, userId),
      ),
    )
    .where(
      and(
        eq(categories.userId, userId),
        opts.type ? eq(categories.type, opts.type) : undefined,
        opts.includeArchived ? undefined : isNull(categories.archivedAt),
      ),
    )
    .groupBy(categories.id)
    .orderBy(desc(recentCount), asc(categories.name));

  return rows;
}

export async function findCategory(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.id, id)));
  return row ?? null;
}

export async function insertCategory(
  userId: string,
  values: { name: string; type: CategoryType; color: string; icon: string },
) {
  const [row] = await db
    .insert(categories)
    .values({ ...values, userId })
    .returning();
  return row;
}

export async function updateCategory(
  userId: string,
  id: string,
  values: Partial<{
    name: string;
    color: string;
    icon: string;
    archivedAt: Date | null;
  }>,
) {
  const [row] = await db
    .update(categories)
    .set(values)
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .returning();
  return row ?? null;
}
