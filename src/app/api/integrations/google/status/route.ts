import { NextResponse } from "next/server";
import { requireUserId, withErrorHandling } from "@/server/lib/http";
import { getStatus } from "@/server/features/google/google.service";

/** Connection state for the settings UI. */
export const GET = withErrorHandling(async () => {
  const userId = await requireUserId();
  return NextResponse.json(await getStatus(userId));
});
