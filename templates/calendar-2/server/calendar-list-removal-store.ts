import { getDbExec } from "@agent-native/core/db";
import {
  getUserSetting,
  mutateUserSetting,
  publishUserSettingChange,
} from "@agent-native/core/settings";
import { z } from "zod";

/**
 * Per-user "removed from the calendar list" preference.
 *
 * A calendar row's own visibility (the eye icon) is a different thing: it keeps
 * the row and hides its events. Removing a calendar from the list drops the row
 * and its events while the provider keeps the calendar, so the choice is stored
 * as a preference rather than applied to the calendar itself. Any later explicit
 * visibility change re-adds the calendar, which keeps the removal reversible from
 * the calendar account's settings page.
 *
 * The same record keeps the calendars the last list read showed. That is what
 * makes the last-calendar rule answerable inside the write: the sidebar refuses
 * to remove the last calendar, and so must the operation behind it, including
 * two removals that are in flight at once.
 */
const REMOVALS_KEY = "calendar-2-calendar-list-removals";

/**
 * Removal disables the item instead of hiding it, and the write does the same.
 */
const LAST_LISTED_CALENDAR_MESSAGE =
  "The last calendar in the list cannot be removed.";

const LISTED_LIMIT = 500;

const removalsSettingSchema = z
  .object({
    calendarIds: z.array(z.string().min(1)).max(LISTED_LIMIT),
    /** The calendars the last list read showed, in list order. */
    listedCalendarIds: z.array(z.string().min(1)).max(LISTED_LIMIT).optional(),
  })
  .strict();

interface RemovalsSetting {
  calendarIds: string[];
  listedCalendarIds: string[];
}

function settingsOwner(ownerEmail: string) {
  return ownerEmail.trim().toLowerCase();
}

function removedEntries(
  value: Record<string, unknown> | null,
): RemovalsSetting {
  const parsed = removalsSettingSchema.safeParse(value);
  return parsed.success
    ? {
        calendarIds: parsed.data.calendarIds,
        listedCalendarIds: parsed.data.listedCalendarIds ?? [],
      }
    : { calendarIds: [], listedCalendarIds: [] };
}

function storedValue(removals: RemovalsSetting): Record<string, unknown> {
  return removals.listedCalendarIds.length > 0
    ? {
        calendarIds: removals.calendarIds,
        listedCalendarIds: removals.listedCalendarIds,
      }
    : { calendarIds: removals.calendarIds };
}

export async function getRemovedCalendarIds(
  ownerEmail: string,
): Promise<string[]> {
  const setting = await getUserSetting(
    settingsOwner(ownerEmail),
    REMOVALS_KEY,
    {
      bypassCache: true,
    },
  );
  return removedEntries(setting).calendarIds;
}

/**
 * Apply a change to the stored preference inside the setting write itself, so
 * the value it is applied to is the one the write sees. Two removals (or a
 * removal and a restore) in flight each see the other's write, and the settings
 * store's compare-and-set retries this update instead of losing one of them.
 * A refusal throws out of the update, so it is decided on the value that would
 * have been written.
 */
async function updateRemovals(
  ownerEmail: string,
  change: (current: RemovalsSetting) => RemovalsSetting,
): Promise<RemovalsSetting> {
  const owner = settingsOwner(ownerEmail);
  let next: RemovalsSetting = { calendarIds: [], listedCalendarIds: [] };
  let changed = false;
  await mutateUserSetting(
    owner,
    REMOVALS_KEY,
    (current) => {
      const currentRemovals = removedEntries(current);
      next = change(currentRemovals);
      // An oversized preference would be read back as empty, so the write keeps
      // the newest entries rather than storing a value it cannot read.
      if (next.calendarIds.length > LISTED_LIMIT)
        next = {
          ...next,
          calendarIds: next.calendarIds.slice(-LISTED_LIMIT),
        };
      changed =
        sameIds(currentRemovals.calendarIds, next.calendarIds) === false;
      return changed ? storedValue(next) : (current ?? storedValue(next));
    },
    { transaction: getDbExec() },
  );
  if (changed) publishUserSettingChange(owner, REMOVALS_KEY);
  return next;
}

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  return (
    left.length === right.length &&
    left.every((calendarId, index) => calendarId === right[index])
  );
}

/**
 * Record the calendars the calendar list read showed. It is a record of that
 * read, not a copy of the calendars: the removal write uses it only to answer
 * whether one calendar would be left in the list.
 */
export async function rememberListedCalendars(
  ownerEmail: string,
  calendarIds: readonly string[],
  options?: { requestSource?: string },
): Promise<void> {
  const owner = settingsOwner(ownerEmail);
  const listed = [...new Set(calendarIds)].slice(0, LISTED_LIMIT);
  let changed = false;
  await mutateUserSetting(
    owner,
    REMOVALS_KEY,
    (current) => {
      const currentRemovals = removedEntries(current);
      if (sameIds(currentRemovals.listedCalendarIds, listed)) {
        changed = false;
        return (
          current ??
          storedValue({ ...currentRemovals, listedCalendarIds: listed })
        );
      }
      changed = true;
      return storedValue({ ...currentRemovals, listedCalendarIds: listed });
    },
    { transaction: getDbExec() },
  );
  if (changed)
    publishUserSettingChange(
      owner,
      REMOVALS_KEY,
      options?.requestSource
        ? { requestSource: options.requestSource }
        : undefined,
    );
}

/** Re-add calendars to the list, used when a calendar is made visible again. */
export async function restoreCalendarsToList(
  ownerEmail: string,
  calendarIds: readonly string[],
): Promise<string[]> {
  if (calendarIds.length === 0) return getRemovedCalendarIds(ownerEmail);
  const restoring = new Set(calendarIds);
  const next = await updateRemovals(ownerEmail, (current) => ({
    ...current,
    calendarIds: current.calendarIds.filter(
      (calendarId) => !restoring.has(calendarId),
    ),
  }));
  return next.calendarIds;
}

export interface CalendarRemovalTarget {
  calendarId: string;
  /**
 * The account's primary calendar keeps its row and is never removed from the list.
 */
  primary: boolean;
}

export async function removeCalendarFromList(
  ownerEmail: string,
  target: CalendarRemovalTarget,
): Promise<string[]> {
  if (target.primary)
    throw new Error(
      "The primary calendar cannot be removed from the calendar list.",
    );
  const next = await updateRemovals(ownerEmail, (current) => {
    const calendarIds = current.calendarIds.includes(target.calendarId)
      ? [...current.calendarIds]
      : [...current.calendarIds, target.calendarId];
    // The list the last read showed, minus what this write leaves in it. When
    // two removals race, the retry sees the other one's write and refuses.
    const keptCalendars = current.listedCalendarIds.filter(
      (calendarId) => !calendarIds.includes(calendarId),
    );
    if (current.listedCalendarIds.length > 0 && keptCalendars.length === 0)
      throw new Error(LAST_LISTED_CALENDAR_MESSAGE);
    return { calendarIds, listedCalendarIds: current.listedCalendarIds };
  });
  return next.calendarIds;
}
