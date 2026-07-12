import { eq } from "drizzle-orm";
import { db } from "@/server/db";
import { userSettings } from "@/server/db/schema";

export type SettingsRow = typeof userSettings.$inferSelect;

export async function findSettings(
  userId: string,
): Promise<SettingsRow | null> {
  const [row] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId));
  return row ?? null;
}

export async function upsertSettings(
  userId: string,
  values: Partial<Omit<SettingsRow, "userId">>,
): Promise<SettingsRow> {
  const [row] = await db
    .insert(userSettings)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: userSettings.userId, set: values })
    .returning();
  return row;
}
