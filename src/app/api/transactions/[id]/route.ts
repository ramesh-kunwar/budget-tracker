import { NextResponse } from "next/server";
import { parseBody, requireUserId, withErrorHandling } from "@/server/lib/http";
import { updateTransactionSchema } from "@/server/features/transactions/transaction.schema";
import {
  deleteTransaction,
  getTransaction,
  updateTransaction,
} from "@/server/features/transactions/transaction.service";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withErrorHandling<Ctx>(async (_request, { params }) => {
  const userId = await requireUserId();
  const { id } = await params;
  return NextResponse.json(await getTransaction(userId, id));
});

export const PATCH = withErrorHandling<Ctx>(async (request, { params }) => {
  const userId = await requireUserId();
  const { id } = await params;
  const input = parseBody(updateTransactionSchema, await request.json());
  return NextResponse.json(await updateTransaction(userId, id, input));
});

/** Soft delete — undo is POST /api/transactions/[id]/restore. */
export const DELETE = withErrorHandling<Ctx>(async (_request, { params }) => {
  const userId = await requireUserId();
  const { id } = await params;
  await deleteTransaction(userId, id);
  return NextResponse.json({ ok: true });
});
