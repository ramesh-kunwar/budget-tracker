import { z } from "zod";

function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const updateSettingsSchema = z
  .object({
    weekStartsOn: z.union([z.literal(0), z.literal(1)]),
    monthStartDay: z.number().int().min(1).max(28),
    currency: z.enum(["NPR", "USD"]),
    timezone: z.string().refine(isValidTimezone, "Invalid IANA timezone"),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "No fields to update");

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
