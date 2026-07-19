import { getGoogleConfig } from "./google.config";
import { InvalidGrantError, refreshAccessToken } from "./google.oauth";
import * as repo from "./google.repository";
import type { ConnectionRow } from "./google.repository";

/** Refresh a bit early so a token doesn't expire mid-request. */
const EXPIRY_SKEW_MS = 60_000;

/** Raised when the connection can no longer be used and needs reconnecting. */
export class ConnectionRevokedError extends Error {
  constructor() {
    super("Google connection revoked — user must reconnect");
    this.name = "ConnectionRevokedError";
  }
}

/**
 * Returns a valid access token for the user, refreshing it first if it is
 * expired or about to expire. If Google reports the refresh token is revoked,
 * the connection is marked `revoked` and ConnectionRevokedError is thrown.
 */
export async function getValidAccessToken(
  connection: ConnectionRow,
): Promise<string> {
  const config = getGoogleConfig();
  if (!config) throw new Error("Google sync is not configured");

  const stillValid =
    connection.accessTokenExpiresAt.getTime() - EXPIRY_SKEW_MS > Date.now();
  if (stillValid) return connection.accessToken;

  try {
    const { accessToken, expiresAt } = await refreshAccessToken(
      config,
      connection.refreshToken,
    );
    await repo.updateAccessToken(connection.userId, accessToken, expiresAt);
    return accessToken;
  } catch (error) {
    if (error instanceof InvalidGrantError) {
      await repo.markStatus(connection.userId, "revoked", "Access revoked");
      throw new ConnectionRevokedError();
    }
    throw error;
  }
}
