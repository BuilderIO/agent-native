import type { CalendarEvent, CalendarEventAttendee } from "../shared/types.js";
import { listPendingCalendarEventWrites } from "./calendar-provider-writes.js";
import { decodeGoogleEventId } from "./google-calendar-contract.js";

type PendingWrite = Awaited<
  ReturnType<typeof listPendingCalendarEventWrites>
>["writes"][number];

function targetKey(id: string): string {
  const ref = decodeGoogleEventId(id);
  return ref
    ? JSON.stringify([ref.accountId, ref.calendarId, ref.eventId])
    : id;
}

function withConference(
  event: CalendarEvent,
  input: PendingWrite["input"],
): CalendarEvent {
  if (input.customConferenceUrl !== undefined) {
    const { hangoutLink: _hangoutLink, ...rest } = event;
    return {
      ...rest,
      conferenceData: {
        conferenceSolution: {
          name: input.customConferenceName?.trim() || "Custom conferencing",
        },
        entryPoints: [
          {
            entryPointType: "video",
            uri: input.customConferenceUrl,
            label: input.customConferenceUrl,
          },
        ],
      },
    };
  }
  if (input.conferenceAction === "create_google_meet")
    return {
      ...event,
      conferenceData: {
        conferenceSolution: { name: "Google Meet" },
        entryPoints: event.conferenceData?.entryPoints ?? [],
        createRequestStatus: "pending",
      },
    };
  if (input.conferenceAction === "remove") {
    const { hangoutLink: _hangoutLink, conferenceData: _data, ...rest } = event;
    return rest;
  }
  return event;
}

function withAttendees(
  event: CalendarEvent,
  attendees: NonNullable<PendingWrite["input"]["attendees"]>,
): CalendarEvent {
  const known = new Map(
    (event.attendees ?? []).map((a) => [a.email.toLowerCase(), a]),
  );
  return {
    ...event,
    attendees: attendees.map((next): CalendarEventAttendee => {
      const existing = known.get(next.email.toLowerCase());
      return {
        ...existing,
        email: next.email,
        responseStatus:
          next.responseStatus ?? existing?.responseStatus ?? "needsAction",
        ...(next.displayName === undefined
          ? {}
          : { displayName: next.displayName }),
        ...(next.optional === undefined ? {} : { optional: next.optional }),
      };
    }),
  };
}

export function overlayPendingCalendarWrites(
  events: CalendarEvent[],
  writes: PendingWrite[],
): CalendarEvent[] {
  const updates = new Map<string, PendingWrite[]>();
  for (const write of writes) {
    const { input } = write;
    if (input.operation !== "update" || !input.eventId || input.recurrenceScope)
      continue;
    const key = targetKey(input.eventId);
    updates.set(key, [...(updates.get(key) ?? []), write]);
  }
  if (!updates.size) return events;
  return events.map((event) => {
    const pending = updates.get(targetKey(event.id));
    if (!pending) return event;
    let next = event;
    for (const { input } of pending) {
      next = {
        ...next,
        ...(input.title === undefined ? {} : { title: input.title }),
        ...(input.location === undefined ? {} : { location: input.location }),
        ...(input.description === undefined
          ? {}
          : { description: input.description }),
        ...(input.startAt !== undefined && input.endAt !== undefined
          ? { startAt: input.startAt, endAt: input.endAt }
          : {}),
        ...(input.allDay === undefined ? {} : { allDay: input.allDay }),
      };
      if (input.attendees) next = withAttendees(next, input.attendees);
      next = withConference(next, input);
    }
    const last = pending[pending.length - 1];
    if (!last) return next;
    return {
      ...next,
      pendingWrite: { id: last.id, status: last.status },
    };
  });
}

export async function withPendingCalendarWrites(
  ownerEmail: string,
  events: CalendarEvent[],
): Promise<{ events: CalendarEvent[]; truncated: boolean }> {
  const { writes, truncated } =
    await listPendingCalendarEventWrites(ownerEmail);
  return { events: overlayPendingCalendarWrites(events, writes), truncated };
}

export async function withPendingCalendarWrite(
  ownerEmail: string,
  event: CalendarEvent,
): Promise<CalendarEvent> {
  const { writes } = await listPendingCalendarEventWrites(ownerEmail);
  const [overlaid = event] = overlayPendingCalendarWrites([event], writes);
  return overlaid;
}
