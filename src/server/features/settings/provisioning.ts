import { db } from "@/server/db";
import { categories, userSettings } from "@/server/db/schema";

const DEFAULT_CATEGORIES: Array<{
  name: string;
  type: "income" | "expense";
  color: string;
  icon: string;
}> = [
  { name: "Food", type: "expense", color: "#f59e0b", icon: "utensils" },
  {
    name: "Groceries",
    type: "expense",
    color: "#84cc16",
    icon: "shopping-basket",
  },
  { name: "Transport", type: "expense", color: "#3b82f6", icon: "bus" },
  { name: "Rent", type: "expense", color: "#8b5cf6", icon: "home" },
  { name: "Bills", type: "expense", color: "#ef4444", icon: "receipt" },
  { name: "Shopping", type: "expense", color: "#ec4899", icon: "shopping-bag" },
  { name: "Health", type: "expense", color: "#14b8a6", icon: "heart-pulse" },
  {
    name: "Entertainment",
    type: "expense",
    color: "#f97316",
    icon: "clapperboard",
  },
  { name: "Salary", type: "income", color: "#22c55e", icon: "banknote" },
  { name: "Other", type: "income", color: "#64748b", icon: "coins" },
];

/**
 * Runs once per signup, in a single transaction: settings row with
 * defaults plus seed categories, so the entry dropdown is never empty.
 */
export async function provisionNewUser(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(userSettings).values({ userId }).onConflictDoNothing();
    await tx
      .insert(categories)
      .values(DEFAULT_CATEGORIES.map((c) => ({ ...c, userId })))
      .onConflictDoNothing();
  });
}
