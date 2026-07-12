import { NextResponse } from "next/server";
import {
  parseBody,
  parseQuery,
  requireUserId,
  withErrorHandling,
} from "@/server/lib/http";
import {
  createCategorySchema,
  listCategoriesQuerySchema,
} from "@/server/features/categories/category.schema";
import {
  createCategory,
  listCategories,
} from "@/server/features/categories/category.service";

export const GET = withErrorHandling(async (request) => {
  const userId = await requireUserId();
  const query = parseQuery(listCategoriesQuerySchema, request.url);
  const items = await listCategories(userId, query);
  return NextResponse.json({ items });
});

export const POST = withErrorHandling(async (request) => {
  const userId = await requireUserId();
  const input = parseBody(createCategorySchema, await request.json());
  const category = await createCategory(userId, input);
  return NextResponse.json(category, { status: 201 });
});
