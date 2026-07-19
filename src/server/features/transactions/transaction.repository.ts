import {
  and,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  sql,
} from "drizzle-orm";
import { db } from "@/server/db";
import { categories, transactions } from "@/server/db/schema";
import type { ListTransactionsQuery } from "./transaction.schema";

const withCategory = {
  id: transactions.id,
  type: transactions.type,
  amountMinor: transactions.amountMinor,
  categoryId: transactions.categoryId,
  categoryName: categories.name,
  categoryColor: categories.color,
  categoryIcon: categories.icon,
  paymentMethod: transactions.paymentMethod,
  occurredOn: transactions.occurredOn,
  occurredAt: transactions.occurredAt,
  note: transactions.note,
  createdAt: transactions.createdAt,
  updatedAt: transactions.updatedAt,
};

export type TransactionRow = {
  id: string;
  type: "income" | "expense";
  amountMinor: number;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  paymentMethod: "cash" | "bank";
  occurredOn: string;
  occurredAt: Date;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export interface DateCursor {
  on: string;
  at: string;
  id: string;
}
export interface AmountCursor {
  amount: number;
  id: string;
}

/**
 * Keyset-paginated list with the category joined in the same query —
 * one SQL statement per page, no N+1, no OFFSET.
 */
export async function listTransactions(
  userId: string,
  query: ListTransactionsQuery,
  cursor: DateCursor | AmountCursor | null,
): Promise<TransactionRow[]> {
  const filters = and(
    eq(transactions.userId, userId),
    isNull(transactions.deletedAt),
    query.from ? gte(transactions.occurredOn, query.from) : undefined,
    query.to ? lte(transactions.occurredOn, query.to) : undefined,
    query.type ? eq(transactions.type, query.type) : undefined,
    query.categoryIds
      ? inArray(transactions.categoryId, query.categoryIds)
      : undefined,
    query.paymentMethod
      ? eq(transactions.paymentMethod, query.paymentMethod)
      : undefined,
    query.minAmount !== undefined
      ? gte(transactions.amountMinor, query.minAmount)
      : undefined,
    query.maxAmount !== undefined
      ? lte(transactions.amountMinor, query.maxAmount)
      : undefined,
    query.q ? ilike(transactions.note, `%${query.q}%`) : undefined,
  );

  const cmp = query.dir === "desc" ? "<" : ">";
  let cursorClause;
  if (cursor && "on" in cursor) {
    cursorClause = sql`(${transactions.occurredOn}, ${transactions.occurredAt}, ${transactions.id}) ${sql.raw(cmp)} (${cursor.on}, ${cursor.at}::timestamptz, ${cursor.id}::uuid)`;
  } else if (cursor) {
    cursorClause = sql`(${transactions.amountMinor}, ${transactions.id}) ${sql.raw(cmp)} (${cursor.amount}, ${cursor.id}::uuid)`;
  }

  const orderCols =
    query.sort === "date"
      ? [transactions.occurredOn, transactions.occurredAt, transactions.id]
      : [transactions.amountMinor, transactions.id];
  const order = orderCols.map((c) => (query.dir === "desc" ? desc(c) : c));

  return db
    .select(withCategory)
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(filters, cursorClause))
    .orderBy(...order)
    .limit(query.limit + 1);
}

export async function findTransaction(
  userId: string,
  id: string,
): Promise<TransactionRow | null> {
  const [row] = await db
    .select(withCategory)
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.id, id),
        isNull(transactions.deletedAt),
      ),
    );
  return row ?? null;
}

export async function insertTransaction(
  userId: string,
  values: {
    id?: string;
    type: "income" | "expense";
    amountMinor: number;
    categoryId: string;
    paymentMethod: "cash" | "bank";
    occurredOn: string;
    occurredAt: Date;
    note?: string | null;
  },
): Promise<{ id: string; replayed: boolean }> {
  const inserted = await db
    .insert(transactions)
    .values({ ...values, userId })
    .onConflictDoNothing({ target: transactions.id })
    .returning({ id: transactions.id });
  if (inserted.length > 0) return { id: inserted[0].id, replayed: false };

  // Conflict on a client-supplied id → offline replay of an already-saved
  // create. Treat as a no-op, but only if the row is really this user's.
  const [existing] = await db
    .select({ id: transactions.id })
    .from(transactions)
    .where(
      and(eq(transactions.userId, userId), eq(transactions.id, values.id!)),
    );
  if (!existing) throw new Error("Transaction id conflict across users");
  return { id: existing.id, replayed: true };
}

export async function updateTransaction(
  userId: string,
  id: string,
  values: Partial<{
    type: "income" | "expense";
    amountMinor: number;
    categoryId: string;
    paymentMethod: "cash" | "bank";
    occurredOn: string;
    occurredAt: Date;
    note: string | null;
  }>,
): Promise<boolean> {
  const rows = await db
    .update(transactions)
    .set({ ...values, updatedAt: new Date() })
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.id, id),
        isNull(transactions.deletedAt),
      ),
    )
    .returning({ id: transactions.id });
  return rows.length > 0;
}

export async function softDeleteTransaction(
  userId: string,
  id: string,
): Promise<boolean> {
  const rows = await db
    .update(transactions)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.id, id),
        isNull(transactions.deletedAt),
      ),
    )
    .returning({ id: transactions.id });
  return rows.length > 0;
}

/** Undo of a soft delete. */
export async function restoreTransaction(
  userId: string,
  id: string,
): Promise<boolean> {
  const rows = await db
    .update(transactions)
    .set({ deletedAt: null, updatedAt: new Date() })
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .returning({ id: transactions.id });
  return rows.length > 0;
}

/**
 * Most frequent distinct recent transactions (one GROUP BY over the last
 * 90 days) for one-tap quick-add prefills.
 */
export async function listQuickAddSuggestions(
  userId: string,
  since: string,
  limit: number,
) {
  const frequency = sql<number>`count(*)`;
  return db
    .select({
      type: transactions.type,
      amountMinor: transactions.amountMinor,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      categoryColor: categories.color,
      categoryIcon: categories.icon,
      paymentMethod: transactions.paymentMethod,
      note: sql<string | null>`nullif(coalesce(${transactions.note}, ''), '')`,
      frequency: frequency.mapWith(Number),
      lastUsed: sql<string>`max(${transactions.occurredAt})`,
    })
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(
      and(
        eq(transactions.userId, userId),
        isNull(transactions.deletedAt),
        gte(transactions.occurredOn, since),
        isNull(categories.archivedAt),
      ),
    )
    .groupBy(
      transactions.type,
      transactions.amountMinor,
      transactions.categoryId,
      categories.name,
      categories.color,
      categories.icon,
      transactions.paymentMethod,
      sql`nullif(coalesce(${transactions.note}, ''), '')`,
    )
    .orderBy(desc(frequency), desc(sql`max(${transactions.occurredAt})`))
    .limit(limit);
}

/** Full export for CSV — deliberately unpaginated, ordered oldest-first. */
export async function listAllForExport(userId: string) {
  return db
    .select(withCategory)
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(eq(transactions.userId, userId), isNull(transactions.deletedAt)))
    .orderBy(transactions.occurredOn, transactions.occurredAt);
}

/**
 * Single transaction with its category joined, ignoring soft-delete state.
 * Used by Google Sheets sync, which needs to read a row even right after it
 * was soft-deleted.
 */
export async function findAnyForSync(
  userId: string,
  id: string,
): Promise<TransactionRow | null> {
  const [row] = await db
    .select(withCategory)
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)));
  return row ?? null;
}

/** Payment method of the user's most recent transaction (entry default). */
export async function findLastPaymentMethod(
  userId: string,
): Promise<"cash" | "bank" | null> {
  const [row] = await db
    .select({ paymentMethod: transactions.paymentMethod })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), isNull(transactions.deletedAt)))
    .orderBy(desc(transactions.createdAt))
    .limit(1);
  return row?.paymentMethod ?? null;
}
