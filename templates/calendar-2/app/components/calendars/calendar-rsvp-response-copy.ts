import type { CalendarEvent } from "@shared/types";

/**
 * The organizer's readable name: the attendee flagged as organizer, named by display name when
 * there is one and by address otherwise. Undefined when nobody on the invite is the organizer.
 */
export function calendarRsvpOrganizerName(
  event: CalendarEvent,
): string | undefined {
  const organizer = event.attendees?.find((attendee) => attendee.organizer);
  if (!organizer) return undefined;
  const name = organizer.displayName?.trim() || organizer.email;
  return name.length > 0 ? name : undefined;
}

/**
 * Copy for the dialog that opens when an invitee saves a response. A repeat event's dialog has no
 * body sentence (its scope choices and note carry it); a one-off answer names the event and, when
 * the organizer is known, who is told.
 */
export function calendarRsvpResponseCopy({
  eventTitle,
  organizerName,
  recurring,
  t,
}: {
  eventTitle?: string | undefined;
  organizerName?: string | undefined;
  recurring: boolean;
  t: (key: string, options?: Record<string, unknown>) => string;
}): {
  title: string;
  description: string;
  confirmLabel: string;
  notePlaceholder: string;
} {
  const title = t("calendarStudio.saveResponseStatusTitle");
  const eventName = eventTitle ?? "";
  return {
    title,
    description: recurring
      ? ""
      : organizerName && eventName.length > 0
        ? t("calendarStudio.saveResponseStatusDescriptionWithName", {
            title: eventName,
            organizerName,
          })
        : t("calendarStudio.saveResponseStatusDescription", {
            title: eventName,
          }),
    confirmLabel: t("calendarStudio.saveResponse"),
    notePlaceholder: t("calendarStudio.responseNotePlaceholder"),
  };
}

export function calendarRsvpAnswerToast({
  status,
  organizerName,
  t,
}: {
  status: "accepted" | "declined" | "tentative";
  organizerName?: string | undefined;
  t: (key: string, options?: Record<string, unknown>) => string;
}): { title: string; description: string } {
  const titleKey = {
    accepted: "calendarStudio.rsvpToastAccepted",
    declined: "calendarStudio.rsvpToastDeclined",
    tentative: "calendarStudio.rsvpToastTentative",
  }[status];
  return {
    title: t(titleKey),
    description: organizerName
      ? t("calendarStudio.sentToParticipant", { name: organizerName })
      : t("calendarStudio.rsvpToastSentToOrganizer"),
  };
}
