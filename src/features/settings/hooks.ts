"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchSettings, patchSettings, type Settings } from "./api";

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: fetchSettings,
    staleTime: 5 * 60 * 1000,
  });
}

/** Currency for formatting — safe default while settings load. */
export function useCurrency(): "NPR" | "USD" {
  const { data } = useSettings();
  return data?.currency ?? "NPR";
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<Settings>) => patchSettings(input),
    onSuccess: (settings) => {
      queryClient.setQueryData(["settings"], settings);
      // Periods may shift (week start, month start, timezone) — refetch
      // everything derived from them.
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}
