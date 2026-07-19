import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireUserId, withErrorHandling } from "@/server/lib/http";
import { getConnectUrl } from "@/server/features/google/google.service";

export const OAUTH_STATE_COOKIE = "google_oauth_state";

/**
 * Kicks off the OAuth flow: generates a random CSRF `state`, stashes it in a
 * short-lived httpOnly cookie, and redirects the user to Google's consent
 * screen. The callback verifies the state matches.
 */
export const GET = withErrorHandling(async () => {
  await requireUserId();

  const state = randomBytes(32).toString("base64url");
  const url = getConnectUrl(state);

  const store = await cookies();
  store.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600, // 10 minutes to complete consent
  });

  return NextResponse.redirect(url);
});
