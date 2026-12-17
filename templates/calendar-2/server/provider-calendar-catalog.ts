import { getDbExec } from "@agent-native/core/db";
import {
  getUserSetting,
  mutateUserSetting,
  publishUserSettingChange,
} from "@agent-native/core/settings";
import { z } from "zod";

import { decodeGoogleCalendarId } from "./google-calendar-contract.js";

/**
 * The provider calendar list as the last calendar read saw it: which calendars
 * this user can see, and which one is the account's primary calendar.
 *
 * It is written by the read that paints the calendar list, so a calendar write
 * that only needs to know those two facts (removing a calendar from the list)
 * answers from here instead of paying for its own provider read. Nothing else
 * may rely on it: it is a record of a read, not a copy of the provider.
 *
 * The entries are grouped by the connection their calendar belongs to, derived
 * from the provider calendar id, and a read only replaces the connections it
 * actually returned. A read scoped to one account, or a read where another
 * granted account was unavailable, therefore leaves the other accounts' entries
 * in place instead of taking their calendars' primary flag away with it.
 */
const CATALOG_KEY = "calendar-2-provider-calendar-catalog";

export interface ProviderCalendarEntry {
  calendarId: string;
  primary: boolean;
}

const entrySchema = z
  .object({ calendarId: z.string().min(1), primary: z.boolean() })
  .strict();

const catalogSettingSchema = z
  .object({ calendars: z.array(entrySchema) })
  .strict();

function settingsOwner(ownerEmail: string) {
  return ownerEmail.trim().toLowerCase();
}

function catalogEntries(
  value: Record<string, unknown> | null,
): ProviderCalendarEntry[] {
  const parsed = catalogSettingSchema.safeParse(value);
  return parsed.success ? parsed.data.calendars : [];
}

/** The connection a provider calendar id belongs to; null if it carries none. */
function connectionOf(calendarId: string): string | null {
  return decodeGoogleCalendarId(calendarId)?.connectionId ?? null;
}

function sameEntries(
  left: readonly ProviderCalendarEntry[],
  right: readonly ProviderCalendarEntry[],
): boolean {
  if (left.length !== right.length) return false;
  const byId = (entries: readonly ProviderCalendarEntry[]) =>
    [...entries].sort((a, b) => a.calendarId.localeCompare(b.calendarId));
  const sortedLeft = byId(left);
  const sortedRight = byId(right);
  return sortedLeft.every(
    (entry, index) =>
      entry.calendarId === sortedRight[index]?.calendarId &&
      entry.primary === sortedRight[index]?.primary,
  );
}

export async function getProviderCalendarCatalog(
  ownerEmail: string,
): Promise<ProviderCalendarEntry[]> {
  const setting = await getUserSetting(settingsOwner(ownerEmail), CATALOG_KEY, {
    bypassCache: true,
  });
  return catalogEntries(setting);
}

export interface ProviderCalendarRead {
  /** Every provider connection this user still has, whether or not it was read. */
  knownConnectionIds: readonly string[];
  /** The connections whose calendar list this read actually returned in full. */
  readConnectionIds: readonly string[];
  calendars: readonly { id: string; primary?: boolean | undefined }[];
}

/**
 * Record the provider calendars a read just returned, for the connections it
 * covered. A read that covered no connection is not recorded at all: a
 * disconnected provider reads as "no calendars", and forgetting the last good
 * list there would take the primary calendar's protection away with it. The
 * entries of a connection the user no longer has are dropped. An unchanged
 * record is not written at all.
 */
export async function rememberProviderCalendars(
  ownerEmail: string,
  read: ProviderCalendarRead,
  options?: { requestSource?: string },
): Promise<void> {
  if (read.readConnectionIds.length === 0) return;
  const owner = settingsOwner(ownerEmail);
  const readConnections = new Set(read.readConnectionIds);
  const knownConnections = new Set(read.knownConnectionIds);
  let changed = false;
  await mutateUserSetting(
    owner,
    CATALOG_KEY,
    (current) => {
      const kept = catalogEntries(current).filter((entry) => {
        const connectionId = connectionOf(entry.calendarId);
        // A calendar id without a connection cannot be re-read; keep it rather
        // than silently losing the only record of it.
        if (connectionId === null) return true;
        if (readConnections.has(connectionId)) return false;
        return (
          knownConnections.size === 0 || knownConnections.has(connectionId)
        );
      });
      const next: ProviderCalendarEntry[] = [
        ...kept,
        ...read.calendars.map(({ id, primary }) => ({
          calendarId: id,
          primary: primary === true,
        })),
      ];
      if (sameEntries(catalogEntries(current), next)) {
        changed = false;
        return current ?? { calendars: next };
      }
      changed = true;
      return { calendars: next };
    },
    { transaction: getDbExec() },
  );
  if (changed)
    publishUserSettingChange(
      owner,
      CATALOG_KEY,
      options?.requestSource
        ? { requestSource: options.requestSource }
        : undefined,
    );
}
