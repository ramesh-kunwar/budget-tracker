import { NextResponse } from "next/server";
import {
  parseQuery,
  requireUserId,
  withErrorHandling,
} from "@/server/lib/http";
import { byCategoryQuerySchema } from "@/server/features/analytics/analytics.schema";
import { getByCategory } from "@/server/features/analytics/analytics.service";

export const GET = withErrorHandling(async (request) => {
  const userId = await requireUserId();
  const query = parseQuery(byCategoryQuerySchema, request.url);
  return NextResponse.json(await getByCategory(userId, query));
});
