import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireUserId, withErrorHandling } from "@/server/lib/http";
import { completeConnection } from "@/server/features/google/google.service";
import { OAUTH_STATE_COOKIE } from "../connect/route";

/** Where to send the user back to after the OAuth round-trip. */
function settingsRedirect(request: Request, result: string): URL {
  const url = new URL("/settings", request.url);
  url.searchParams.set("google", result);
  return url;
}

/**
 * OAuth redirect target. Verifies the CSRF state cookie, exchanges the code
 * for tokens, provisions the sheet, then bounces back to settings with a
 * `?google=` result flag the settings page can surface as a toast.
 */
export const GET = withErrorHandling(async (request) => {
  const userId = await requireUserId();
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const state = requestUrl.searchParams.get("state");
  const error = requestUrl.searchParams.get("error");

  const store = await cookies();
  const expectedState = store.get(OAUTH_STATE_COOKIE)?.value;
  store.delete(OAUTH_STATE_COOKIE);

  // User denied consent, or Google returned an error.
  if (error) {
    return NextResponse.redirect(settingsRedirect(request, "denied"));
  }

  // CSRF check: the state must match the one we set before redirecting.
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(settingsRedirect(request, "invalid"));
  }

  try {
    await completeConnection(userId, code);
    return NextResponse.redirect(settingsRedirect(request, "connected"));
  } catch (err) {
    console.error("[google-sync] callback failed", err);
    return NextResponse.redirect(settingsRedirect(request, "error"));
  }
});
