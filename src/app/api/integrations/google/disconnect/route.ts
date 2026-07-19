import { NextResponse } from "next/server";
import { requireUserId, withErrorHandling } from "@/server/lib/http";
import { disconnect } from "@/server/features/google/google.service";

/** Revoke at Google and delete our stored connection. */
export const POST = withErrorHandling(async () => {
  const userId = await requireUserId();
  await disconnect(userId);
  return NextResponse.json({ ok: true });
});
