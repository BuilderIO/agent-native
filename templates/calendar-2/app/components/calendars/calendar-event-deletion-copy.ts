/**
 * Copy selection for the event-deletion undo toast, kept pure and free of runtime
 * imports so it can be exercised without a DOM or the toolkit. The controller picks
 * the strings; this module only decides which ones.
 */

import type { CalendarEventAttendee } from "@shared/types";

export type EventDeletionNotice = "all" | "externalOnly";

export type DeletionToastTranslate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

export interface DeletionToastInput {
  events: readonly {
    title?: string | undefined;
    organizerSelf?: boolean | undefined;
    attendees?: readonly CalendarEventAttendee[] | undefined;
  }[];
  sendUpdates?: EventDeletionNotice | undefined;
  recurrenceScope?: "all" | "following" | undefined;
  /** A cut removes the events after copying them; its toast says "cut". */
  verb?: "cut" | undefined;
}

/**
 * Whether the first removed event involves anyone besides its owner. Take the event's live
 * participants, drop resources, and check whether any remaining one is not the reader. That answer
 * alone decides the cut wording: a cut that reaches other people keeps the cancellation wording
 * instead of saying it was only cut. An owner-only event and a room-only event both reach nobody,
 * so both keep the cut wording.
 *
 * This is the same rule the save controller already applies for notifiable participants
 * (`eventHasNotifiableParticipants`); it is restated here because this module stays free of runtime
 * imports so it can be exercised without a DOM.
 */
function hasOtherParticipants(pending: DeletionToastInput): boolean {
  return Boolean(
    pending.events[0]?.attendees?.some(
      (attendee) => !attendee.self && !attendee.resource,
    ),
  );
}

/**
 * Whether this deletion reports itself as a cut. A cut renames the toast only when
 * nobody else is on the removed event; with other participants the cancellation
 * wording wins and the cut is silent about itself.
 */
function isRemovedAsParticipant(
  pending: Pick<DeletionToastInput, "events">,
): boolean {
  return (
    pending.events.length > 0 &&
    pending.events.every((event) => event.organizerSelf === false)
  );
}

function isSilentCut(pending: DeletionToastInput): boolean {
  return pending.verb === "cut" && !hasOtherParticipants(pending);
}

/**
 * Title for the undo toast. A series-wide delete, a delete of this and future events, a multi-event
 * batch, and a single event each read differently, and a cancellation with guest updates takes
 * precedence over the plain wording.
 */
export function calendarEventDeletionToastTitle(
  translate: DeletionToastTranslate,
  pending: DeletionToastInput,
): string {
  if (isSilentCut(pending)) {
    return pending.events.length > 1
      ? translate("calendarStudio.eventsCut", {
          count: pending.events.length,
        })
      : translate("calendarStudio.eventCut");
  }
  if (isRemovedAsParticipant(pending))
    return translate("calendarStudio.eventRemovedFromYourCalendar", {
      count: pending.events.length,
    });
  if (pending.sendUpdates === "all")
    return translate("calendarStudio.eventCancelationSent");
  if (pending.recurrenceScope === "all")
    return translate("calendarStudio.allEventsDeleted");
  if (pending.recurrenceScope === "following")
    return translate("calendarStudio.allFutureEventsDeleted");
  if (pending.events.length > 1)
    return translate("calendarStudio.eventsDeleted", {
      count: pending.events.length,
    });
  return translate("calendarStudio.eventDeleted");
}

/**
 * Body for the undo toast. A delete that sends a cancellation email counts the events that actually
 * had participants. A delete without email says so only when some of the deleted events had
 * participants; when nothing would be emailed anyway, the message is left empty.
 */
export function calendarEventDeletionToastBody(
  translate: DeletionToastTranslate,
  pending: Pick<DeletionToastInput, "sendUpdates" | "events" | "verb">,
): string | undefined {
  // The message line is dropped whenever the cut wording is used, so a cut that names itself never
  // also claims a cancellation was sent for it.
  if (isSilentCut(pending) || isRemovedAsParticipant(pending)) return undefined;
  const withParticipants = pending.events.filter((event) =>
    event.attendees?.some((attendee) => !attendee.self && !attendee.resource),
  ).length;
  if (pending.sendUpdates === "all")
    return translate("calendarStudio.cancelationSentForEvents", {
      count: withParticipants || pending.events.length,
    });
  if (withParticipants > 0)
    return translate(
      pending.events.length === 1
        ? "calendarStudio.eventDeletedWithoutEmailMessage"
        : "calendarStudio.eventsDeletedWithoutEmailMessage",
    );
  // With no guest message, a single titled event names itself, as the copy toast does
  // (reference stores).
  const title = pending.events.length === 1 ? pending.events[0]?.title : "";
  if (title) return translate("calendarStudio.copiedEventTitle", { title });
  return undefined;
}

export function effectiveEventDeletionNotice(
  events: readonly {
    attendees?: readonly CalendarEventAttendee[] | undefined;
  }[],
  sendUpdates: EventDeletionNotice | undefined,
): EventDeletionNotice | undefined {
  if (!sendUpdates) return undefined;
  const reachesOthers = events.some((event) =>
    event.attendees?.some((attendee) => !attendee.self && !attendee.resource),
  );
  return reachesOthers ? sendUpdates : undefined;
}
