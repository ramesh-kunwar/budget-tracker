import { NextResponse } from "next/server";
import { requireUserId, withErrorHandling } from "@/server/lib/http";
import { getBalance } from "@/server/features/analytics/analytics.service";

/** All-time running balance (income − expense), unscoped by period. */
export const GET = withErrorHandling(async () => {
  const userId = await requireUserId();
  return NextResponse.json(await getBalance(userId));
});
