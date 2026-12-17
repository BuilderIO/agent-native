import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  CALENDAR_CONFLICT_PREVIEW,
  CALENDAR_FOCUS_BLOCKS,
  CALENDAR_PRE_MEETING_BRIEFS,
} from "../shared/feature-flags.js";

export const STARTER_SETUP_FLAGS_KEY = "starter-setup-flags";

const CALENDAR_STARTER_FLAG_KEYS = [
  CALENDAR_CONFLICT_PREVIEW.key,
  CALENDAR_FOCUS_BLOCKS.key,
  CALENDAR_PRE_MEETING_BRIEFS.key,
] as const;

export type CalendarStarterSetupFlagKey =
  (typeof CALENDAR_STARTER_FLAG_KEYS)[number];

export async function getCalendarStarterSetupFlagPreferences(
  email?: string | null,
): Promise<Partial<Record<CalendarStarterSetupFlagKey, boolean>>> {
  const trimmed = email?.trim();
  if (!trimmed) return {};
  const preferences = await getUserSetting(trimmed, STARTER_SETUP_FLAGS_KEY);
  const overrides: Partial<Record<CalendarStarterSetupFlagKey, boolean>> = {};
  for (const key of CALENDAR_STARTER_FLAG_KEYS) {
    const value = preferences?.[key];
    if (typeof value === "boolean") overrides[key] = value;
  }
  return overrides;
}

export async function setCalendarStarterSetupFlagPreference(
  email: string,
  key: CalendarStarterSetupFlagKey,
  enabled: boolean,
): Promise<boolean> {
  const preferences = await mutateUserSetting(
    email.trim(),
    STARTER_SETUP_FLAGS_KEY,
    (current) => ({ ...current, [key]: enabled }),
  );
  return z.boolean().parse(preferences[key]);
}
