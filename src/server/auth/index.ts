import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/server/db";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
  }),
  emailAndPassword: {
    enabled: true,
  },
  // Social providers (e.g. Google) can be added here later as a config
  // addition — no schema migration needed, Better Auth's `account` table
  // already accommodates OAuth providers.
});
