import { NextResponse } from "next/server";
import { requireUserId, withErrorHandling } from "@/server/lib/http";
import { restoreTransaction } from "@/server/features/transactions/transaction.service";

type Ctx = { params: Promise<{ id: string }> };

/** Undo for the delete toast: clears deleted_at. */
export const POST = withErrorHandling<Ctx>(async (_request, { params }) => {
  const userId = await requireUserId();
  const { id } = await params;
  return NextResponse.json(await restoreTransaction(userId, id));
});
