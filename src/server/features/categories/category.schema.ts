import { z } from "zod";

export const categoryTypeSchema = z.enum(["income", "expense"]);

const name = z.string().trim().min(1).max(40);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex color");
const icon = z.string().trim().min(1).max(40);

export const createCategorySchema = z.object({
  name,
  type: categoryTypeSchema,
  color,
  icon,
});

export const updateCategorySchema = z
  .object({
    name,
    color,
    icon,
    archived: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "No fields to update");

export const listCategoriesQuerySchema = z.object({
  type: categoryTypeSchema.optional(),
  includeArchived: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
