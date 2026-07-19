import { eq } from "drizzle-orm";
import { db } from "@/server/db";
import { googleSyncConnections } from "@/server/db/schema";

export type ConnectionRow = typeof googleSyncConnections.$inferSelect;

export async function findConnection(
  userId: string,
): Promise<ConnectionRow | null> {
  const [row] = await db
    .select()
    .from(googleSyncConnections)
    .where(eq(googleSyncConnections.userId, userId));
  return row ?? null;
}

export async function upsertConnection(values: {
  userId: string;
  googleAccountEmail: string;
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: Date;
}): Promise<ConnectionRow> {
  const [row] = await db
    .insert(googleSyncConnections)
    .values({ ...values, status: "active", lastError: null })
    .onConflictDoUpdate({
      target: googleSyncConnections.userId,
      set: {
        googleAccountEmail: values.googleAccountEmail,
        accessToken: values.accessToken,
        refreshToken: values.refreshToken,
        accessTokenExpiresAt: values.accessTokenExpiresAt,
        status: "active",
        lastError: null,
      },
    })
    .returning();
  return row;
}

/** Persists a refreshed access token without touching the refresh token. */
export async function updateAccessToken(
  userId: string,
  accessToken: string,
  accessTokenExpiresAt: Date,
): Promise<void> {
  await db
    .update(googleSyncConnections)
    .set({ accessToken, accessTokenExpiresAt })
    .where(eq(googleSyncConnections.userId, userId));
}

export async function updateSpreadsheet(
  userId: string,
  spreadsheetId: string,
  sheetRowMap: Record<string, number>,
): Promise<void> {
  await db
    .update(googleSyncConnections)
    .set({
      spreadsheetId,
      sheetRowMap,
      status: "active",
      lastError: null,
      lastSyncedAt: new Date(),
    })
    .where(eq(googleSyncConnections.userId, userId));
}

export async function updateRowMap(
  userId: string,
  sheetRowMap: Record<string, number>,
): Promise<void> {
  await db
    .update(googleSyncConnections)
    .set({ sheetRowMap, lastSyncedAt: new Date(), status: "active" })
    .where(eq(googleSyncConnections.userId, userId));
}

export async function markStatus(
  userId: string,
  status: "active" | "error" | "revoked",
  lastError?: string | null,
): Promise<void> {
  await db
    .update(googleSyncConnections)
    .set({ status, lastError: lastError ?? null })
    .where(eq(googleSyncConnections.userId, userId));
}

export async function deleteConnection(userId: string): Promise<void> {
  await db
    .delete(googleSyncConnections)
    .where(eq(googleSyncConnections.userId, userId));
}
