import {
  bigint,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "./auth";

export const transactionType = pgEnum("transaction_type", [
  "income",
  "expense",
]);
export const paymentMethod = pgEnum("payment_method", ["cash", "bank"]);
export const currency = pgEnum("currency", ["NPR", "USD"]);

export const userSettings = pgTable("user_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  weekStartsOn: integer("week_starts_on").notNull().default(1),
  monthStartDay: integer("month_start_day").notNull().default(1),
  currency: currency("currency").notNull().default("NPR"),
  timezone: text("timezone").notNull().default("Asia/Kathmandu"),
});

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: transactionType("type").notNull(),
    color: text("color").notNull(),
    icon: text("icon").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("categories_user_name_type_active_uq")
      .on(t.userId, t.name, t.type)
      .where(sql`${t.archivedAt} IS NULL`),
    index("categories_user_idx").on(t.userId),
  ],
);

export const transactions = pgTable(
  "transactions",
  {
    // Client-supplied UUIDs give offline-created rows stable identity so
    // queue replay is idempotent (repeat insert = no-op).
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: transactionType("type").notNull(),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id),
    paymentMethod: paymentMethod("payment_method").notNull(),
    occurredOn: date("occurred_on").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    index("transactions_user_day_idx")
      .on(t.userId, t.occurredOn.desc())
      .where(sql`${t.deletedAt} IS NULL`),
    index("transactions_user_type_day_idx")
      .on(t.userId, t.type, t.occurredOn)
      .where(sql`${t.deletedAt} IS NULL`),
    index("transactions_user_category_day_idx")
      .on(t.userId, t.categoryId, t.occurredOn)
      .where(sql`${t.deletedAt} IS NULL`),
  ],
);
