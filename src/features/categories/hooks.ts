"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  archiveCategoryApi,
  fetchCategories,
  patchCategory,
  postCategory,
  type CategoryInput,
} from "./api";

export function useCategories(options?: {
  type?: "income" | "expense";
  includeArchived?: boolean;
}) {
  return useQuery({
    queryKey: ["categories", options ?? {}],
    queryFn: () => fetchCategories(options),
    staleTime: 60 * 1000,
    select: (data) => data.items,
  });
}

function useInvalidateCategories() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      queryKey: ["categories"],
      refetchType: "all",
    });
}

export function useCreateCategory() {
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: (input: CategoryInput) => postCategory(input),
    onSuccess: invalidate,
  });
}

export function useUpdateCategory() {
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: (vars: {
      id: string;
      input: Partial<CategoryInput> & { archived?: boolean };
    }) => patchCategory(vars.id, vars.input),
    onSuccess: invalidate,
  });
}

export function useArchiveCategory() {
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: (id: string) => archiveCategoryApi(id),
    onSuccess: invalidate,
  });
}
