import { NotFoundError, ValidationError } from "@/server/lib/errors";
import { addDays, todayInTimezone } from "@/server/lib/period";
import { getSettings } from "@/server/features/settings/settings.service";
import { findCategory } from "@/server/features/categories/category.repository";
import {
  syncCreate,
  syncDelete,
  syncUpdate,
} from "@/server/features/google/google.sync";
import * as repo from "./transaction.repository";
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  UpdateTransactionInput,
} from "./transaction.schema";
import type {
  QuickAddSuggestion,
  TransactionDTO,
  TransactionListPage,
} from "./transaction.types";

/**
 * Fire the Google Sheets mirror without blocking the caller's response. The
 * sync functions already record their own failures; this extra .catch is a
 * safety net so a rejected promise can never surface as an unhandled rejection
 * or delay the user's write (see §5 of the system design).
 */
function dispatchSync(run: Promise<void>): void {
  void run.catch((error) => {
    console.error("[google-sync] dispatch failed", error);
  });
}

function toDTO(row: repo.TransactionRow): TransactionDTO {
  return {
    ...row,
    occurredAt: row.occurredAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function encodeCursor(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function decodeCursor(
  cursor: string | undefined,
  sort: "date" | "amount",
): repo.DateCursor | repo.AmountCursor | null {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    );
    if (sort === "date" && parsed.on && parsed.at && parsed.id) return parsed;
    if (sort === "amount" && typeof parsed.amount === "number" && parsed.id)
      return parsed;
  } catch {
    /* fall through */
  }
  throw new ValidationError("Invalid cursor");
}

/** Category must exist, belong to the user, be active, and match type. */
async function assertValidCategory(
  userId: string,
  categoryId: string,
  type: "income" | "expense",
): Promise<void> {
  const category = await findCategory(userId, categoryId);
  if (!category || category.archivedAt) {
    throw new ValidationError("Category not found or archived");
  }
  if (category.type !== type) {
    throw new ValidationError(
      `Category "${category.name}" is not a ${type} category`,
    );
  }
}

export async function listTransactions(
  userId: string,
  query: ListTransactionsQuery,
): Promise<TransactionListPage> {
  const cursor = decodeCursor(query.cursor, query.sort);
  const rows = await repo.listTransactions(userId, query, cursor);

  const hasMore = rows.length > query.limit;
  const items = hasMore ? rows.slice(0, query.limit) : rows;
  const last = items[items.length - 1];

  let nextCursor: string | null = null;
  if (hasMore && last) {
    nextCursor =
      query.sort === "date"
        ? encodeCursor({
            on: last.occurredOn,
            at: last.occurredAt.toISOString(),
            id: last.id,
          })
        : encodeCursor({ amount: last.amountMinor, id: last.id });
  }

  return { items: items.map(toDTO), nextCursor };
}

export async function getTransaction(
  userId: string,
  id: string,
): Promise<TransactionDTO> {
  const row = await repo.findTransaction(userId, id);
  if (!row) throw new NotFoundError("Transaction not found");
  return toDTO(row);
}

export async function createTransaction(
  userId: string,
  input: CreateTransactionInput,
): Promise<TransactionDTO> {
  await assertValidCategory(userId, input.categoryId, input.type);
  const { id, replayed } = await repo.insertTransaction(userId, {
    ...input,
    note: input.note || null,
    occurredAt: new Date(input.occurredAt),
  });
  // Skip sync on offline-replay of an already-saved create — it was already
  // mirrored the first time through.
  if (!replayed) dispatchSync(syncCreate(userId, id));
  return getTransaction(userId, id);
}

export async function updateTransaction(
  userId: string,
  id: string,
  input: UpdateTransactionInput,
): Promise<TransactionDTO> {
  const existing = await repo.findTransaction(userId, id);
  if (!existing) throw new NotFoundError("Transaction not found");

  const type = input.type ?? existing.type;
  const categoryId = input.categoryId ?? existing.categoryId;
  // Re-validate whenever the type/category pairing could change.
  if (input.type || input.categoryId) {
    await assertValidCategory(userId, categoryId, type);
  }

  const { occurredAt, ...rest } = input;
  const updated = await repo.updateTransaction(userId, id, {
    ...rest,
    ...(occurredAt ? { occurredAt: new Date(occurredAt) } : {}),
  });
  if (!updated) throw new NotFoundError("Transaction not found");
  dispatchSync(syncUpdate(userId, id));
  return getTransaction(userId, id);
}

export async function deleteTransaction(
  userId: string,
  id: string,
): Promise<void> {
  const deleted = await repo.softDeleteTransaction(userId, id);
  if (!deleted) throw new NotFoundError("Transaction not found");
  // A soft-deleted transaction disappears from the backup mirror.
  dispatchSync(syncDelete(userId, id));
}

export async function restoreTransaction(
  userId: string,
  id: string,
): Promise<TransactionDTO> {
  const restored = await repo.restoreTransaction(userId, id);
  if (!restored) throw new NotFoundError("Transaction not found");
  // Restore re-adds the row to the mirror (treated like a create).
  dispatchSync(syncCreate(userId, id));
  return getTransaction(userId, id);
}

export async function getQuickAddSuggestions(
  userId: string,
): Promise<QuickAddSuggestion[]> {
  const settings = await getSettings(userId);
  const today = todayInTimezone(settings.timezone);
  const rows = await repo.listQuickAddSuggestions(
    userId,
    addDays(today, -90),
    6,
  );
  return rows.map((row) => ({
    type: row.type,
    amountMinor: row.amountMinor,
    categoryId: row.categoryId,
    categoryName: row.categoryName,
    categoryColor: row.categoryColor,
    categoryIcon: row.categoryIcon,
    paymentMethod: row.paymentMethod,
    note: row.note,
    frequency: row.frequency,
  }));
}

export async function getEntryDefaults(userId: string) {
  const paymentMethod = await repo.findLastPaymentMethod(userId);
  return { paymentMethod: paymentMethod ?? "cash" };
}

function csvEscape(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** CSV of all transactions — the user's data is never hostage (§6.9). */
export async function exportCsv(userId: string): Promise<string> {
  const rows = await repo.listAllForExport(userId);
  const header = "date,time,type,amount,category,payment_method,note";
  const lines = rows.map((r) =>
    [
      r.occurredOn,
      r.occurredAt.toISOString(),
      r.type,
      // Major.minor decimal built from integer math only.
      `${Math.trunc(r.amountMinor / 100)}.${String(r.amountMinor % 100).padStart(2, "0")}`,
      csvEscape(r.categoryName),
      r.paymentMethod,
      csvEscape(r.note ?? ""),
    ].join(","),
  );
  return [header, ...lines].join("\n") + "\n";
}
