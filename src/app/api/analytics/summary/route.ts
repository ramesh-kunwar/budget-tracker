import { NextResponse } from "next/server";
import {
  parseQuery,
  requireUserId,
  withErrorHandling,
} from "@/server/lib/http";
import { periodQuerySchema } from "@/server/features/analytics/analytics.schema";
import { getSummary } from "@/server/features/analytics/analytics.service";

export const GET = withErrorHandling(async (request) => {
  const userId = await requireUserId();
  const query = parseQuery(periodQuerySchema, request.url);
  return NextResponse.json(await getSummary(userId, query));
});
