import { defineConfig } from "drizzle-kit";

// drizzle-kit, unlike `next dev`, doesn't auto-load .env.local — load it
// ourselves so `db:generate`/`db:migrate`/`db:studio` work directly.
// Skipped when DATABASE_URL is already set (e.g. production migrations,
// where we source .env.production.local before invoking drizzle-kit).
if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // no .env.local present — DATABASE_URL must come from the environment
  }
}

export default defineConfig({
  out: "./drizzle",
  schema: "./src/server/db/schema",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
