import {
  getUserSetting,
  mutateUserSetting,
  publishUserSettingChange,
} from "@agent-native/core/settings";
import { z } from "zod";

import {
  CALENDAR_COLORS,
  type CalendarColor,
  type CalendarSource,
} from "../shared/types.js";
import { decodeGoogleCalendarId } from "./google-calendar-contract.js";
import { listAvailableGoogleCalendarSources } from "./google-calendar.js";

const COLOR_KEY = "calendar-2-calendar-colors";
const MAX_ENTRIES = 500;

const colorEntrySchema = z
  .object({
    calendarId: z.string().min(1),
    color: z.enum(CALENDAR_COLORS),
  })
  .strict();

function settingsOwner(ownerEmail: string) {
  return ownerEmail.trim().toLowerCase();
}

function parseColorEntries(
  value: Record<string, unknown> | null,
): Map<string, CalendarColor> {
  if (value === null) return new Map();
  const rawEntries = Array.isArray(value.entries) ? value.entries : [];
  const colors = new Map<string, CalendarColor>();
  for (const raw of rawEntries.slice(-MAX_ENTRIES)) {
    const entry = colorEntrySchema.safeParse(raw);
    if (entry.success) colors.set(entry.data.calendarId, entry.data.color);
  }
  return colors;
}

export async function getCalendarColors(
  ownerEmail: string,
): Promise<Map<string, CalendarColor>> {
  const setting = await getUserSetting(settingsOwner(ownerEmail), COLOR_KEY, {
    bypassCache: true,
  });
  return parseColorEntries(setting);
}

export async function setCalendarColorPreference(
  ownerEmail: string,
  calendarId: string,
  color: CalendarColor,
): Promise<CalendarSource> {
  const ref = decodeGoogleCalendarId(calendarId);
  if (!ref) throw new Error("Choose a valid Google Calendar.");
  const calendars = await listAvailableGoogleCalendarSources([
    ref.connectionId,
  ]);
  const calendar = calendars.find((item) => item.id === calendarId);
  if (!calendar) {
    throw new Error("Calendar not found.");
  }
  const owner = settingsOwner(ownerEmail);
  await mutateUserSetting(owner, COLOR_KEY, (current) => {
    const entries = parseColorEntries(current);
    entries.set(calendarId, color);
    const list = Array.from(entries, ([id, value]) => ({
      calendarId: id,
      color: value,
    })).slice(-MAX_ENTRIES);
    return { entries: list };
  });
  publishUserSettingChange(owner, COLOR_KEY);
  return { ...calendar, color };
}

export async function clearCalendarColorPreference(
  ownerEmail: string,
  calendarId: string,
): Promise<void> {
  const owner = settingsOwner(ownerEmail);
  let removed = false;
  await mutateUserSetting(owner, COLOR_KEY, (current) => {
    const entries = parseColorEntries(current);
    if (!entries.has(calendarId)) return current ?? { entries: [] };
    entries.delete(calendarId);
    removed = true;
    return {
      entries: Array.from(entries, ([id, value]) => ({
        calendarId: id,
        color: value,
      })),
    };
  });
  if (removed) {
    publishUserSettingChange(owner, COLOR_KEY);
  }
}
