import { ConflictError, NotFoundError } from "@/server/lib/errors";
import { addDays, monthPeriod, todayInTimezone } from "@/server/lib/period";
import { getSettings } from "@/server/features/settings/settings.service";
import * as repo from "./category.repository";
import type {
  CreateCategoryInput,
  ListCategoriesQuery,
  UpdateCategoryInput,
} from "./category.schema";
import type { CategoryDTO } from "./category.types";

function toDTO(row: repo.CategoryRow): CategoryDTO {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    color: row.color,
    icon: row.icon,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    usageCount: row.usageCount,
    recentCount: row.recentCount,
    periodTotalMinor: row.periodTotalMinor,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "23505"
  );
}

export async function listCategories(
  userId: string,
  query: ListCategoriesQuery,
): Promise<CategoryDTO[]> {
  const settings = await getSettings(userId);
  const today = todayInTimezone(settings.timezone);
  const period = monthPeriod(today, settings.monthStartDay);
  const rows = await repo.listCategories(userId, {
    type: query.type,
    includeArchived: query.includeArchived,
    recentSince: addDays(today, -30),
    periodStart: period.start,
    periodEnd: period.end,
  });
  return rows.map((row) => ({
    ...toDTO({ ...row }),
  }));
}

export async function createCategory(
  userId: string,
  input: CreateCategoryInput,
): Promise<CategoryDTO> {
  try {
    const row = await repo.insertCategory(userId, input);
    return toDTO({
      ...row,
      usageCount: 0,
      recentCount: 0,
      periodTotalMinor: 0,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError(
        `A ${input.type} category named "${input.name}" already exists`,
      );
    }
    throw error;
  }
}

export async function updateCategory(
  userId: string,
  id: string,
  input: UpdateCategoryInput,
): Promise<CategoryDTO> {
  const { archived, ...fields } = input;
  try {
    const row = await repo.updateCategory(userId, id, {
      ...fields,
      ...(archived === undefined
        ? {}
        : { archivedAt: archived ? new Date() : null }),
    });
    if (!row) throw new NotFoundError("Category not found");
    return toDTO({
      ...row,
      usageCount: 0,
      recentCount: 0,
      periodTotalMinor: 0,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError("A category with that name already exists");
    }
    throw error;
  }
}

/** Categories are archived, never hard-deleted (§3.6). */
export async function archiveCategory(
  userId: string,
  id: string,
): Promise<void> {
  const row = await repo.updateCategory(userId, id, {
    archivedAt: new Date(),
  });
  if (!row) throw new NotFoundError("Category not found");
}
