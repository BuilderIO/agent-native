import { fail } from "@agent-native/core/action";
import { getDbExec } from "@agent-native/core/db";
import {
  getUserSetting,
  mutateUserSetting,
  publishUserSettingChange,
} from "@agent-native/core/settings";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import {
  calendarVisibilityUpdateSchema,
  type CalendarVisibilityUpdate,
} from "../shared/calendar-visibility.js";
import type { CalendarColor } from "../shared/types.js";
import { recordCalendarEventWrite } from "./calendar-event-write-stamp.js";
import { restoreCalendarsToList } from "./calendar-list-removal-store.js";
import { listCalendars, throwCalendarNameTaken } from "./calendar-store.js";
import { ensureCalendarStudioDatabase, getDb, schema } from "./db/index.js";
import { decodeGoogleCalendarId } from "./google-calendar-contract.js";
import { listAvailableGoogleCalendarSources } from "./google-calendar.js";
import { isReadOnlyLocalCalendarName } from "./local-calendar-read-only.js";

const VISIBILITY_KEY = "calendar-2-calendar-visibility";
const visibilitySettingSchema = z
  .object({
    entries: z.array(calendarVisibilityUpdateSchema),
  })
  .strict();

function visibilityEntries(value: Record<string, unknown> | null) {
  return value === null ? [] : visibilitySettingSchema.parse(value).entries;
}

export async function getCalendarVisibility(
  ownerEmail: string,
  calendarIds: string[],
): Promise<CalendarVisibilityUpdate[]> {
  if (!calendarIds.length) return [];
  const ids = new Set(calendarIds);
  const setting = await getUserSetting(
    ownerEmail.trim().toLowerCase(),
    VISIBILITY_KEY,
    { bypassCache: true },
  );
  return visibilityEntries(setting).filter(({ calendarId }) =>
    ids.has(calendarId),
  );
}

const CALENDAR_NOT_FOUND = {
  errorCode: "calendar_not_found",
  statusCode: 404,
} as const;

export async function setCalendarVisibility(
  ownerEmail: string,
  updates: CalendarVisibilityUpdate[],
  localChanges?: { calendarId: string; name?: string; color?: CalendarColor },
) {
  const googleIds = updates
    .filter(({ calendarId }) => calendarId.startsWith("gcal_calendar_"))
    .map(({ calendarId }) => {
      const ref = decodeGoogleCalendarId(calendarId);
      if (!ref)
        fail("Choose a valid Google Calendar.", {
          errorCode: "google_calendar_id_invalid",
          statusCode: 400,
        });
      return ref.connectionId;
    });
  const [local, google] = await Promise.all([
    listCalendars(ownerEmail),
    googleIds.length
      ? listAvailableGoogleCalendarSources([...new Set(googleIds)])
      : Promise.resolve([]),
  ]);
  const calendars = [...local, ...google];
  const available = new Set(calendars.map((calendar) => calendar.id));
  if (updates.some(({ calendarId }) => !available.has(calendarId)))
    fail("One or more calendars are unavailable to the current user.", {
      errorCode: "calendar_unavailable",
      statusCode: 404,
    });
  const localChangeCalendar = localChanges
    ? local.find(({ id }) => id === localChanges.calendarId)
    : undefined;
  if (localChanges && !localChangeCalendar)
    fail("Calendar not found.", CALENDAR_NOT_FOUND);
  if (
    localChanges?.name !== undefined &&
    localChangeCalendar &&
    isReadOnlyLocalCalendarName(localChangeCalendar.name)
  )
    fail("This calendar is read-only.", {
      errorCode: "calendar_read_only",
      statusCode: 403,
    });
  const newName = localChanges?.name?.trim();
  if (
    newName &&
    local.some(
      ({ id, name }) => name === newName && id !== localChanges?.calendarId,
    )
  )
    throwCalendarNameTaken();
  await ensureCalendarStudioDatabase();
  const settingsOwner = ownerEmail.trim().toLowerCase();
  await getUserSetting(settingsOwner, VISIBILITY_KEY, { bypassCache: true });
  const db = getDb();
  await db.transaction(async (tx) => {
    const localIds = new Set(local.map(({ id }) => id));
    const localVisibilityById = new Map<string, boolean>();
    for (const { calendarId, visible } of updates) {
      if (localIds.has(calendarId)) {
        localVisibilityById.set(calendarId, visible);
      }
    }
    const updatedAt = new Date().toISOString();
    const showIds: string[] = [];
    const hideIds: string[] = [];
    let changedLocalUpdate: { calendarId: string; visible: boolean } | null =
      null;
    for (const [calendarId, visible] of [...localVisibilityById.entries()].sort(
      ([a], [b]) => a.localeCompare(b),
    )) {
      if (localChanges?.calendarId === calendarId) {
        changedLocalUpdate = { calendarId, visible };
      } else if (visible) {
        showIds.push(calendarId);
      } else {
        hideIds.push(calendarId);
      }
    }
    if (changedLocalUpdate) {
      const updated = await tx
        .update(schema.calendars)
        .set({
          visible: changedLocalUpdate.visible,
          ...(localChanges?.name !== undefined
            ? { name: localChanges.name }
            : {}),
          ...(localChanges?.color !== undefined
            ? { color: localChanges.color }
            : {}),
          updatedAt,
        })
        .where(
          and(
            eq(schema.calendars.ownerEmail, ownerEmail),
            eq(schema.calendars.id, changedLocalUpdate.calendarId),
          ),
        )
        .returning({ id: schema.calendars.id });
      if (updated.length !== 1) fail("Calendar not found.", CALENDAR_NOT_FOUND);
    }
    if (showIds.length > 0) {
      const updated = await tx
        .update(schema.calendars)
        .set({ visible: true, updatedAt })
        .where(
          and(
            eq(schema.calendars.ownerEmail, ownerEmail),
            inArray(schema.calendars.id, showIds),
          ),
        )
        .returning({ id: schema.calendars.id });
      if (updated.length !== showIds.length)
        fail("Calendar not found.", CALENDAR_NOT_FOUND);
    }
    if (hideIds.length > 0) {
      const updated = await tx
        .update(schema.calendars)
        .set({ visible: false, updatedAt })
        .where(
          and(
            eq(schema.calendars.ownerEmail, ownerEmail),
            inArray(schema.calendars.id, hideIds),
          ),
        )
        .returning({ id: schema.calendars.id });
      if (updated.length !== hideIds.length)
        fail("Calendar not found.", CALENDAR_NOT_FOUND);
    }
    await mutateUserSetting(
      settingsOwner,
      VISIBILITY_KEY,
      (current) => {
        const entries = new Map(
          visibilityEntries(current).map((entry) => [
            entry.calendarId,
            entry.visible,
          ]),
        );
        for (const { calendarId, visible } of updates)
          entries.set(calendarId, visible);
        return {
          entries: Array.from(entries, ([calendarId, visible]) => ({
            calendarId,
            visible,
          })),
        };
      },
      { transaction: getDbExec() },
    );
  });
  publishUserSettingChange(settingsOwner, VISIBILITY_KEY);
  // Showing a calendar from the account's settings page also returns it to the
  // calendar list, so a removed calendar always has a way back. Hiding one, or
  // the "show only this calendar" batch, must not resurrect a removed row.
  await restoreCalendarsToList(
    ownerEmail,
    updates
      .filter(({ visible }) => visible)
      .map(({ calendarId }) => calendarId),
  );
  await Promise.all(
    updates.map(({ calendarId }) =>
      recordCalendarEventWrite(ownerEmail, calendarId),
    ),
  );
  return calendars;
}
