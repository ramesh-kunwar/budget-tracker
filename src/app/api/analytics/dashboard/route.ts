import { NextResponse } from "next/server";
import { requireUserId, withErrorHandling } from "@/server/lib/http";
import { getDashboard } from "@/server/features/analytics/analytics.service";

export const GET = withErrorHandling(async () => {
  const userId = await requireUserId();
  return NextResponse.json(await getDashboard(userId));
});
