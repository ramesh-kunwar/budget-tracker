import { apiFetch } from "@/lib/api-client";

export interface GoogleSyncStatus {
  configured: boolean;
  connected: boolean;
  email: string | null;
  status: "active" | "error" | "revoked" | null;
  lastSyncedAt: string | null;
  spreadsheetUrl: string | null;
}

export function fetchGoogleSyncStatus(): Promise<GoogleSyncStatus> {
  return apiFetch("/api/integrations/google/status");
}

export function resyncGoogleSheet(): Promise<GoogleSyncStatus> {
  return apiFetch("/api/integrations/google/resync", { method: "POST" });
}

export function disconnectGoogleSync(): Promise<{ ok: boolean }> {
  return apiFetch("/api/integrations/google/disconnect", { method: "POST" });
}
