import { apiFetch } from "@/lib/api-client";

export interface Settings {
  weekStartsOn: 0 | 1;
  monthStartDay: number;
  currency: "NPR" | "USD";
  timezone: string;
}

export function fetchSettings(): Promise<Settings> {
  return apiFetch("/api/settings");
}

export function patchSettings(input: Partial<Settings>): Promise<Settings> {
  return apiFetch("/api/settings", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
