import { NextResponse } from "next/server";
import {
  parseBody,
  parseQuery,
  requireUserId,
  withErrorHandling,
} from "@/server/lib/http";
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
} from "@/server/features/transactions/transaction.schema";
import {
  createTransaction,
  listTransactions,
} from "@/server/features/transactions/transaction.service";

export const GET = withErrorHandling(async (request) => {
  const userId = await requireUserId();
  const query = parseQuery(listTransactionsQuerySchema, request.url);
  return NextResponse.json(await listTransactions(userId, query));
});

export const POST = withErrorHandling(async (request) => {
  const userId = await requireUserId();
  const input = parseBody(createTransactionSchema, await request.json());
  const transaction = await createTransaction(userId, input);
  return NextResponse.json(transaction, { status: 201 });
});
