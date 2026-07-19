/**
 * Thin wrapper over Google's OAuth 2.0 token endpoints. No SDK — plain fetch
 * against the documented REST endpoints keeps the dependency surface small.
 */
import { GOOGLE_SCOPES, type GoogleOAuthConfig } from "./google.config";

const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const REVOKE_ENDPOINT = "https://oauth2.googleapis.com/revoke";
const USERINFO_ENDPOINT = "https://openidconnect.googleapis.com/v1/userinfo";

/** Builds the consent-screen URL. `state` is our CSRF token (see routes). */
export function buildAuthUrl(config: GoogleOAuthConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    // offline + consent so Google returns a refresh token we can use to sync
    // in the background after the access token expires.
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `${AUTH_ENDPOINT}?${params.toString()}`;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

/** Thrown when Google reports the refresh token is no longer valid. */
export class InvalidGrantError extends Error {
  constructor() {
    super("Google refresh token is invalid or revoked");
    this.name = "InvalidGrantError";
  }
}

function expiresAtFrom(expiresInSeconds: number): Date {
  return new Date(Date.now() + expiresInSeconds * 1000);
}

/** Exchanges the authorization code (from the callback) for tokens. */
export async function exchangeCode(
  config: GoogleOAuthConfig,
  code: string,
): Promise<TokenResponse> {
  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      `Google token exchange failed: ${data.error ?? res.status} ${
        data.error_description ?? ""
      }`,
    );
  }
  if (!data.refresh_token) {
    // Google only returns a refresh token on the first consent unless we force
    // prompt=consent (which we do). If it's still missing, we can't sync.
    throw new Error("Google did not return a refresh token");
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: expiresAtFrom(data.expires_in),
  };
}

/**
 * Mints a fresh access token from a refresh token. Google does not return a
 * new refresh token here, so the caller keeps the existing one.
 */
export async function refreshAccessToken(
  config: GoogleOAuthConfig,
  refreshToken: string,
): Promise<{ accessToken: string; expiresAt: Date }> {
  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    if (data.error === "invalid_grant") throw new InvalidGrantError();
    throw new Error(`Google token refresh failed: ${data.error ?? res.status}`);
  }
  return {
    accessToken: data.access_token,
    expiresAt: expiresAtFrom(data.expires_in),
  };
}

/** Reads the connected account's email (for display in settings). */
export async function fetchUserEmail(accessToken: string): Promise<string> {
  const res = await fetch(USERINFO_ENDPOINT, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Google userinfo failed: ${res.status}`);
  const data = await res.json();
  return data.email;
}

/** Best-effort revoke on disconnect. Failure here is non-fatal. */
export async function revokeToken(token: string): Promise<void> {
  await fetch(REVOKE_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
  }).catch(() => {
    // Revocation is best-effort; we delete our side regardless.
  });
}
