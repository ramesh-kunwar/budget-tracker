import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

/** Week/month respect user settings; custom takes an explicit range. */
export const periodQuerySchema = z
  .object({
    period: z.enum(["week", "month", "custom"]).default("month"),
    from: isoDate.optional(),
    to: isoDate.optional(),
  })
  .refine(
    (v) => v.period !== "custom" || (v.from && v.to && v.from <= v.to),
    "Custom period requires from <= to",
  );

export const byCategoryQuerySchema = periodQuerySchema.safeExtend({
  type: z.enum(["income", "expense"]).default("expense"),
});

export type PeriodQuery = z.infer<typeof periodQuerySchema>;
export type ByCategoryQuery = z.infer<typeof byCategoryQuerySchema>;
