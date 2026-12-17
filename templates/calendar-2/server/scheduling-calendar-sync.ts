import { withCallerOrgContext } from "./caller-org-context.js";
import {
  decodeGoogleCalendarId,
  decodeGoogleEventId,
  makeGoogleCalendarId,
} from "./google-calendar-contract.js";
import {
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  getGoogleBusyIntervals,
  getSchedulingGoogleBusyIntervals,
  updateGoogleCalendarEvent,
} from "./google-calendar.js";
import { clearInventorySnapshots } from "./list-events-inventory-cache.js";
import { getProviderCalendarCatalog } from "./provider-calendar-catalog.js";

export interface BookingCalendarInterval {
  startAt: string;
  endAt: string;
}

export interface BookingCalendarEventInput {
  title: string;
  startAt: string;
  endAt: string;
  timeZone: string;
  location: string;
  description: string;
  guestName: string;
  guestEmail: string;
}

export interface BookingCalendarSync {
  /** Busy blocks on the host's Google calendars; [] when the host has none. */
  busy(
    ownerEmail: string,
    range: BookingCalendarInterval,
    options: { fresh: boolean; excludedEventRef?: string },
  ): Promise<BookingCalendarInterval[]>;
  /** The created event's reference, or null when the host has no Google calendar. */
  create(
    ownerEmail: string,
    input: BookingCalendarEventInput,
  ): Promise<string | null>;
  move(
    ownerEmail: string,
    ref: string,
    input: { startAt: string; endAt: string; timeZone: string },
  ): Promise<void>;
  remove(ownerEmail: string, ref: string): Promise<void>;
}

interface HostGoogleCalendars {
  primary: string;
}

async function hostGoogleCalendars(
  ownerEmail: string,
): Promise<HostGoogleCalendars | null> {
  const entries = (await getProviderCalendarCatalog(ownerEmail)).filter(
    (entry) => decodeGoogleCalendarId(entry.calendarId) !== null,
  );
  // A calendar list can flag more than one calendar primary (a second account's calendar shared in). The
  // booking calendar is the one that belongs to the connected account itself.
  const own = entries.find((entry) => {
    const ref = decodeGoogleCalendarId(entry.calendarId);
    return (
      entry.primary &&
      ref !== null &&
      ref.calendarId.toLowerCase() === ref.accountId.toLowerCase()
    );
  });
  const primary = own ?? entries.find((entry) => entry.primary);
  return primary ? { primary: primary.calendarId } : null;
}

const BUSY_CACHE_TTL_MS = 30_000;
const BUSY_CACHE_MAX = 200;
const busyCache = new Map<
  string,
  { at: number; value: Promise<BookingCalendarInterval[]> }
>();

export function clearBookingBusyCache() {
  busyCache.clear();
}

/** Google answers for an event that is already gone; cancelling again is fine. */
function isAlreadyGone(error: unknown): boolean {
  const text =
    error instanceof Error
      ? `${error.message} ${(error as { statusCode?: number }).statusCode ?? ""}`
      : String(error);
  return /\b(404|410)\b|not found|has been deleted|already (been )?deleted/i.test(
    text,
  );
}

/**
 * A booking write changes the host's calendar, so what this instance remembered about it (busy time for
 * the booking page, the paged event inventory) is dropped, whether or not the write succeeded.
 */
async function afterWrite<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } finally {
    busyCache.clear();
    clearInventorySnapshots();
  }
}

export const googleBookingCalendarSync: BookingCalendarSync = {
  async busy(ownerEmail, range, options) {
    const key = `${ownerEmail.toLowerCase()}|${range.startAt}|${range.endAt}`;
    const cached = busyCache.get(key);
    const now = Date.now();
    if (
      !options.excludedEventRef &&
      !options.fresh &&
      cached &&
      now - cached.at < BUSY_CACHE_TTL_MS
    ) {
      return cached.value;
    }
    const value = withCallerOrgContext(ownerEmail, async () => {
      const calendars = await hostGoogleCalendars(ownerEmail);
      if (!calendars) return [];
      if (options.excludedEventRef) {
        const ref = decodeGoogleEventId(options.excludedEventRef);
        if (!ref)
          throw new Error("Calendar event binding could not be verified.");
        const own = makeGoogleCalendarId({
          connectionId: ref.connectionId,
          accountId: ref.accountId,
          calendarId: ref.calendarId,
        });
        return getSchedulingGoogleBusyIntervals({
          ownerEmail,
          calendarIds: [calendars.primary],
          from: range.startAt,
          to: range.endAt,
          ...(own === calendars.primary
            ? { excludeEvent: { calendarId: own, eventId: ref.eventId } }
            : {}),
        });
      }
      return getGoogleBusyIntervals({
        calendarIds: [calendars.primary],
        primaryCalendarId: calendars.primary,
        from: range.startAt,
        to: range.endAt,
      });
    });
    if (busyCache.size >= BUSY_CACHE_MAX) busyCache.clear();
    if (!options.excludedEventRef) busyCache.set(key, { at: now, value });
    // A failed read is never remembered: the next request asks Google again.
    value.catch(() => {
      if (busyCache.get(key)?.value === value) busyCache.delete(key);
    });
    return value;
  },

  async create(ownerEmail, input) {
    return afterWrite(() =>
      withCallerOrgContext(ownerEmail, async () => {
        const calendars = await hostGoogleCalendars(ownerEmail);
        if (!calendars) return null;
        const created = await createGoogleCalendarEvent({
          calendarId: calendars.primary,
          title: input.title,
          startAt: input.startAt,
          endAt: input.endAt,
          timeZone: input.timeZone,
          location: input.location,
          description: input.description,
          attendees: [
            {
              email: input.guestEmail,
              ...(input.guestName ? { displayName: input.guestName } : {}),
            },
          ],
          // The booking page states that no invitation email is sent.
          sendUpdates: "none",
        });
        return created.id;
      }),
    );
  },

  async move(ownerEmail, ref, input) {
    await afterWrite(() =>
      withCallerOrgContext(ownerEmail, async () => {
        await updateGoogleCalendarEvent({
          eventId: ref,
          startAt: input.startAt,
          endAt: input.endAt,
          timeZone: input.timeZone,
          sendUpdates: "none",
        });
      }),
    );
  },

  async remove(ownerEmail, ref) {
    await afterWrite(() =>
      withCallerOrgContext(ownerEmail, async () => {
        try {
          await deleteGoogleCalendarEvent({
            eventId: ref,
            sendUpdates: "none",
          });
        } catch (error) {
          if (!isAlreadyGone(error)) throw error;
        }
      }),
    );
  },
};

let activeSync: BookingCalendarSync = googleBookingCalendarSync;

export function getBookingCalendarSync(): BookingCalendarSync {
  return activeSync;
}

/** Tests swap the Google-backed sync for a recording one. */
export function setBookingCalendarSync(sync: BookingCalendarSync | null) {
  activeSync = sync ?? googleBookingCalendarSync;
}
