import { sql } from "drizzle-orm";
import { db } from "@/server/db";

/**
 * Every function here is exactly ONE SQL statement. Current and previous
 * periods are computed in a single pass over the widened range
 * [prevStart, currEnd) using FILTER splits on occurred_on — never two
 * round trips, never aggregation in JS.
 */

/**
 * All-time running balance: total income minus total expense, unbounded
 * by any period. One SUM over the (user_id, type) index — deleted rows
 * excluded, same convention as every other aggregate in the app.
 */
export async function fetchBalance(userId: string): Promise<number> {
  const result = await db.execute<{ balance: string }>(sql`
    SELECT
      coalesce(sum(amount_minor) FILTER (WHERE type = 'income'), 0)::bigint
      - coalesce(sum(amount_minor) FILTER (WHERE type = 'expense'), 0)::bigint
      AS balance
    FROM transactions
    WHERE user_id = ${userId}
      AND deleted_at IS NULL
  `);
  return Number(result.rows[0].balance);
}

export interface SummaryTotals {
  currentIncome: number;
  currentExpense: number;
  previousIncome: number;
  previousExpense: number;
}

export async function fetchSummary(
  userId: string,
  prevStart: string,
  currStart: string,
  currEnd: string,
): Promise<SummaryTotals> {
  const result = await db.execute<{
    current_income: string;
    current_expense: string;
    previous_income: string;
    previous_expense: string;
  }>(sql`
    SELECT
      coalesce(sum(amount_minor) FILTER (WHERE type = 'income'  AND occurred_on >= ${currStart}), 0)::bigint AS current_income,
      coalesce(sum(amount_minor) FILTER (WHERE type = 'expense' AND occurred_on >= ${currStart}), 0)::bigint AS current_expense,
      coalesce(sum(amount_minor) FILTER (WHERE type = 'income'  AND occurred_on < ${currStart}), 0)::bigint AS previous_income,
      coalesce(sum(amount_minor) FILTER (WHERE type = 'expense' AND occurred_on < ${currStart}), 0)::bigint AS previous_expense
    FROM transactions
    WHERE user_id = ${userId}
      AND deleted_at IS NULL
      AND occurred_on >= ${prevStart}
      AND occurred_on < ${currEnd}
  `);
  const row = result.rows[0];
  return {
    currentIncome: Number(row.current_income),
    currentExpense: Number(row.current_expense),
    previousIncome: Number(row.previous_income),
    previousExpense: Number(row.previous_expense),
  };
}

export interface CategoryBreakdownRow {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  totalMinor: number;
  count: number;
  previousTotalMinor: number;
}

/** Includes archived categories — history must not rewrite (§3.6). */
export async function fetchByCategory(
  userId: string,
  type: "income" | "expense",
  prevStart: string,
  currStart: string,
  currEnd: string,
): Promise<CategoryBreakdownRow[]> {
  const result = await db.execute<{
    category_id: string;
    name: string;
    color: string;
    icon: string;
    total: string;
    count: string;
    previous_total: string;
  }>(sql`
    SELECT
      c.id AS category_id,
      c.name, c.color, c.icon,
      coalesce(sum(t.amount_minor) FILTER (WHERE t.occurred_on >= ${currStart}), 0)::bigint AS total,
      count(t.id) FILTER (WHERE t.occurred_on >= ${currStart}) AS count,
      coalesce(sum(t.amount_minor) FILTER (WHERE t.occurred_on < ${currStart}), 0)::bigint AS previous_total
    FROM transactions t
    JOIN categories c ON c.id = t.category_id
    WHERE t.user_id = ${userId}
      AND t.deleted_at IS NULL
      AND t.type = ${type}
      AND t.occurred_on >= ${prevStart}
      AND t.occurred_on < ${currEnd}
    GROUP BY c.id, c.name, c.color, c.icon
    HAVING count(t.id) FILTER (WHERE t.occurred_on >= ${currStart}) > 0
        OR count(t.id) FILTER (WHERE t.occurred_on < ${currStart}) > 0
    ORDER BY total DESC
  `);
  return result.rows.map((r) => ({
    categoryId: r.category_id,
    name: r.name,
    color: r.color,
    icon: r.icon,
    totalMinor: Number(r.total),
    count: Number(r.count),
    previousTotalMinor: Number(r.previous_total),
  }));
}

export interface TrendRow {
  bucketStart: string;
  incomeMinor: number;
  expenseMinor: number;
}

/**
 * Bucketing happens in SQL. Weeks respect week_starts_on; "months" are the
 * user's salary-cycle months (month_start_day ≤ 28, so make_date is always
 * valid — no clamping needed).
 */
export async function fetchTrend(
  userId: string,
  start: string,
  end: string,
  bucket: "day" | "week" | "month",
  weekStartsOn: 0 | 1,
  monthStartDay: number,
): Promise<TrendRow[]> {
  const bucketExpr =
    bucket === "day"
      ? sql`occurred_on`
      : bucket === "week"
        ? sql`occurred_on - (((extract(dow FROM occurred_on)::int - ${weekStartsOn} + 7) % 7) || ' days')::interval`
        : sql`
            CASE WHEN extract(day FROM occurred_on)::int >= ${monthStartDay}
              THEN make_date(extract(year FROM occurred_on)::int, extract(month FROM occurred_on)::int, ${monthStartDay})
              ELSE make_date(
                extract(year FROM (occurred_on - interval '1 month'))::int,
                extract(month FROM (occurred_on - interval '1 month'))::int,
                ${monthStartDay})
            END`;

  const result = await db.execute<{
    bucket_start: string;
    income: string;
    expense: string;
  }>(sql`
    SELECT
      (${bucketExpr})::date::text AS bucket_start,
      coalesce(sum(amount_minor) FILTER (WHERE type = 'income'), 0)::bigint AS income,
      coalesce(sum(amount_minor) FILTER (WHERE type = 'expense'), 0)::bigint AS expense
    FROM transactions
    WHERE user_id = ${userId}
      AND deleted_at IS NULL
      AND occurred_on >= ${start}
      AND occurred_on < ${end}
    GROUP BY bucket_start
    ORDER BY bucket_start
  `);
  return result.rows.map((r) => ({
    bucketStart: r.bucket_start,
    incomeMinor: Number(r.income),
    expenseMinor: Number(r.expense),
  }));
}
