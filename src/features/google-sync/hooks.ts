"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  disconnectGoogleSync,
  fetchGoogleSyncStatus,
  resyncGoogleSheet,
} from "./api";

const KEY = ["google-sync", "status"];

export function useGoogleSyncStatus() {
  return useQuery({
    queryKey: KEY,
    queryFn: fetchGoogleSyncStatus,
    staleTime: 60 * 1000,
  });
}

export function useResyncGoogleSheet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resyncGoogleSheet,
    onSuccess: (status) => queryClient.setQueryData(KEY, status),
  });
}

export function useDisconnectGoogleSync() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: disconnectGoogleSync,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
