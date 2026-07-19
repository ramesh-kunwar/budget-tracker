/**
 * Google OAuth configuration, read from env (see .env.example and §11 of
 * system-design/google-sheets-sync.md). We run our own Authorization Code
 * flow rather than "log in with Google" — the connection is a capability the
 * user opts into, separate from app login.
 */

export const GOOGLE_SCOPES = [
  // Create + write ONLY files our app created — the narrow, easy-to-verify
  // scope. We never gain access to the user's other Drive files.
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/spreadsheets",
  "openid",
  "email",
] as const;

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/**
 * Returns the OAuth config, or null when Google sync is not configured for
 * this deployment. Callers treat null as "the feature is disabled" rather
 * than crashing — the rest of the app must work without Google set up.
 */
export function getGoogleConfig(): GoogleOAuthConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri };
}

export function isGoogleSyncConfigured(): boolean {
  return getGoogleConfig() !== null;
}
