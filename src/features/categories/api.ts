import { apiFetch } from "@/lib/api-client";

export interface Category {
  id: string;
  name: string;
  type: "income" | "expense";
  color: string;
  icon: string;
  archivedAt: string | null;
  createdAt: string;
  usageCount: number;
  recentCount: number;
  periodTotalMinor: number;
}

export interface CategoryInput {
  name: string;
  type: "income" | "expense";
  color: string;
  icon: string;
}

export function fetchCategories(options?: {
  type?: "income" | "expense";
  includeArchived?: boolean;
}): Promise<{ items: Category[] }> {
  const params = new URLSearchParams();
  if (options?.type) params.set("type", options.type);
  if (options?.includeArchived) params.set("includeArchived", "true");
  const qs = params.toString();
  return apiFetch(`/api/categories${qs ? `?${qs}` : ""}`);
}

export function postCategory(input: CategoryInput): Promise<Category> {
  return apiFetch("/api/categories", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function patchCategory(
  id: string,
  input: Partial<CategoryInput> & { archived?: boolean },
): Promise<Category> {
  return apiFetch(`/api/categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function archiveCategoryApi(id: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/categories/${id}`, { method: "DELETE" });
}
