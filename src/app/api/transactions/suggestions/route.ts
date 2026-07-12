import { NextResponse } from "next/server";
import { requireUserId, withErrorHandling } from "@/server/lib/http";
import {
  getEntryDefaults,
  getQuickAddSuggestions,
} from "@/server/features/transactions/transaction.service";

/** Quick-add chips + entry defaults for the fast-entry screen. */
export const GET = withErrorHandling(async () => {
  const userId = await requireUserId();
  const [suggestions, defaults] = await Promise.all([
    getQuickAddSuggestions(userId),
    getEntryDefaults(userId),
  ]);
  return NextResponse.json({ suggestions, defaults });
});
