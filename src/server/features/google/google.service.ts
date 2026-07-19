import { ValidationError } from "@/server/lib/errors";
import { getGoogleConfig } from "./google.config";
import {
  buildAuthUrl,
  exchangeCode,
  fetchUserEmail,
  revokeToken,
} from "./google.oauth";
import * as repo from "./google.repository";
import { fullResync } from "./google.sync";

/** Shape returned to the settings UI. */
export interface GoogleSyncStatusDTO {
  configured: boolean;
  connected: boolean;
  email: string | null;
  status: "active" | "error" | "revoked" | null;
  lastSyncedAt: string | null;
  spreadsheetUrl: string | null;
}

function requireConfig() {
  const config = getGoogleConfig();
  if (!config) {
    throw new ValidationError("Google Sheets sync is not configured");
  }
  return config;
}

/** Builds the consent-screen URL for the given CSRF state. */
export function getConnectUrl(state: string): string {
  return buildAuthUrl(requireConfig(), state);
}

/**
 * Callback handler: exchange the code, read the account email, store the
 * connection, then kick off the initial full dump. Returns the email.
 */
export async function completeConnection(
  userId: string,
  code: string,
): Promise<void> {
  const config = requireConfig();
  const tokens = await exchangeCode(config, code);
  const email = await fetchUserEmail(tokens.accessToken);

  await repo.upsertConnection({
    userId,
    googleAccountEmail: email,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    accessTokenExpiresAt: tokens.expiresAt,
  });

  // Initial backup: create the sheet and dump existing transactions.
  await fullResync(userId);
}

export async function getStatus(userId: string): Promise<GoogleSyncStatusDTO> {
  const configured = getGoogleConfig() !== null;
  const connection = await repo.findConnection(userId);
  if (!connection) {
    return {
      configured,
      connected: false,
      email: null,
      status: null,
      lastSyncedAt: null,
      spreadsheetUrl: null,
    };
  }
  return {
    configured,
    connected: true,
    email: connection.googleAccountEmail,
    status: connection.status,
    lastSyncedAt: connection.lastSyncedAt?.toISOString() ?? null,
    spreadsheetUrl: connection.spreadsheetId
      ? `https://docs.google.com/spreadsheets/d/${connection.spreadsheetId}/edit`
      : null,
  };
}

/** Manual full re-dump triggered from settings. */
export async function resync(userId: string): Promise<void> {
  const connection = await repo.findConnection(userId);
  if (!connection) throw new ValidationError("Google sync is not connected");
  await fullResync(userId);
}

/** Revoke at Google (best-effort) and delete our connection row. */
export async function disconnect(userId: string): Promise<void> {
  const connection = await repo.findConnection(userId);
  if (!connection) return;
  await revokeToken(connection.refreshToken);
  await repo.deleteConnection(userId);
}
