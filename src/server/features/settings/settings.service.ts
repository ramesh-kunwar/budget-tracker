import * as repo from "./settings.repository";
import type { UpdateSettingsInput } from "./settings.schema";

export interface SettingsDTO {
  weekStartsOn: 0 | 1;
  monthStartDay: number;
  currency: "NPR" | "USD";
  timezone: string;
}

function toDTO(row: repo.SettingsRow): SettingsDTO {
  return {
    weekStartsOn: row.weekStartsOn === 0 ? 0 : 1,
    monthStartDay: row.monthStartDay,
    currency: row.currency,
    timezone: row.timezone,
  };
}

const DEFAULTS: SettingsDTO = {
  weekStartsOn: 1,
  monthStartDay: 1,
  currency: "NPR",
  timezone: "Asia/Kathmandu",
};

/**
 * Settings are provisioned at signup; the defaults fallback only covers
 * users created before provisioning existed.
 */
export async function getSettings(userId: string): Promise<SettingsDTO> {
  const row = await repo.findSettings(userId);
  return row ? toDTO(row) : DEFAULTS;
}

export async function updateSettings(
  userId: string,
  input: UpdateSettingsInput,
): Promise<SettingsDTO> {
  const row = await repo.upsertSettings(userId, input);
  return toDTO(row);
}
