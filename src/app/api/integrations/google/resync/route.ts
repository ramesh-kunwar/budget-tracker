import { NextResponse } from "next/server";
import { requireUserId, withErrorHandling } from "@/server/lib/http";
import { getStatus, resync } from "@/server/features/google/google.service";

/** Manual full re-dump, then return the refreshed status. */
export const POST = withErrorHandling(async () => {
  const userId = await requireUserId();
  await resync(userId);
  return NextResponse.json(await getStatus(userId));
});
