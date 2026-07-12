import { NextResponse } from "next/server";
import { parseBody, requireUserId, withErrorHandling } from "@/server/lib/http";
import { updateSettingsSchema } from "@/server/features/settings/settings.schema";
import {
  getSettings,
  updateSettings,
} from "@/server/features/settings/settings.service";

export const GET = withErrorHandling(async () => {
  const userId = await requireUserId();
  return NextResponse.json(await getSettings(userId));
});

export const PATCH = withErrorHandling(async (request) => {
  const userId = await requireUserId();
  const input = parseBody(updateSettingsSchema, await request.json());
  return NextResponse.json(await updateSettings(userId, input));
});
