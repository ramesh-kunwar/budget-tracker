import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
const isoDateTime = z.iso.datetime({ offset: true });
const amountMinor = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

export const createTransactionSchema = z.object({
  /**
   * Client-generated UUID: offline-created rows keep a stable identity so
   * queue replay is idempotent (repeat POST with the same id is a no-op).
   */
  id: z.uuid().optional(),
  type: z.enum(["income", "expense"]),
  amountMinor,
  categoryId: z.uuid(),
  paymentMethod: z.enum(["cash", "bank"]),
  occurredOn: isoDate,
  occurredAt: isoDateTime,
  note: z.string().trim().max(500).nullish(),
});

export const updateTransactionSchema = z
  .object({
    type: z.enum(["income", "expense"]),
    amountMinor,
    categoryId: z.uuid(),
    paymentMethod: z.enum(["cash", "bank"]),
    occurredOn: isoDate,
    occurredAt: isoDateTime,
    note: z.string().trim().max(500).nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "No fields to update");

export const listTransactionsQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  from: isoDate.optional(),
  to: isoDate.optional(),
  type: z.enum(["income", "expense"]).optional(),
  /** Comma-separated category ids (multi-select filter). */
  categoryIds: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(",") : undefined))
    .pipe(z.array(z.uuid()).min(1).optional()),
  paymentMethod: z.enum(["cash", "bank"]).optional(),
  minAmount: z.coerce.number().int().nonnegative().optional(),
  maxAmount: z.coerce.number().int().nonnegative().optional(),
  q: z.string().trim().min(1).max(100).optional(),
  sort: z.enum(["date", "amount"]).default("date"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
