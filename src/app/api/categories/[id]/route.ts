import { NextResponse } from "next/server";
import { parseBody, requireUserId, withErrorHandling } from "@/server/lib/http";
import { updateCategorySchema } from "@/server/features/categories/category.schema";
import {
  archiveCategory,
  updateCategory,
} from "@/server/features/categories/category.service";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withErrorHandling<Ctx>(async (request, { params }) => {
  const userId = await requireUserId();
  const { id } = await params;
  const input = parseBody(updateCategorySchema, await request.json());
  const category = await updateCategory(userId, id, input);
  return NextResponse.json(category);
});

/** DELETE archives — categories are never hard-deleted. */
export const DELETE = withErrorHandling<Ctx>(async (_request, { params }) => {
  const userId = await requireUserId();
  const { id } = await params;
  await archiveCategory(userId, id);
  return NextResponse.json({ ok: true });
});
