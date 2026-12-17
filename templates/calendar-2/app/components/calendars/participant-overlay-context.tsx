import { useT } from "@agent-native/core/client/i18n";
import type { CalendarEvent } from "@shared/types";
import { createContext, useContext } from "react";

import type { DirectoryPerson } from "@/lib/people-directory";

export interface ParticipantOverlayControls {
  isShowingAll: (event: CalendarEvent) => boolean;
  toggle: (event: CalendarEvent) => void;
  isShowingPerson: (email: string) => boolean;
  togglePerson: (person: DirectoryPerson) => void;
  showRequired: (event: CalendarEvent) => void;
}

const ParticipantOverlayContext = createContext<
  ParticipantOverlayControls | undefined
>(undefined);

export const ParticipantOverlayProvider = ParticipantOverlayContext.Provider;

export function useParticipantOverlayControls() {
  return useContext(ParticipantOverlayContext);
}

/** The attendees whose calendars an event can overlay: everyone but the signed-in person and rooms. */
export function overlayParticipantsOf(event: CalendarEvent): DirectoryPerson[] {
  const seen = new Set<string>();
  const people: DirectoryPerson[] = [];
  for (const attendee of event.attendees ?? []) {
    const email = attendee.email?.trim();
    if (attendee.self || attendee.resource || !email) continue;
    if (seen.has(email.toLowerCase())) continue;
    seen.add(email.toLowerCase());
    people.push({
      email,
      ...(attendee.displayName ? { displayName: attendee.displayName } : {}),
    });
  }
  return people;
}

export function requiredOverlayParticipantsOf(
  event: CalendarEvent,
): DirectoryPerson[] {
  return overlayParticipantsOf({
    ...event,
    attendees: (event.attendees ?? []).filter((attendee) => !attendee.optional),
  });
}

/** The "participant overlays" row's props for the event context menu; empty when the row does not apply. */
export function participantOverlayMenuProps(
  controls: ParticipantOverlayControls | undefined,
  t: ReturnType<typeof useT>,
  event: CalendarEvent,
) {
  const count = overlayParticipantsOf(event).length;
  if (!controls || count === 0) return {};
  const showing = controls.isShowingAll(event);
  return {
    onToggleParticipantOverlays: controls.toggle,
    participantOverlaysVisible: showing,
    participantOverlaysLabel: t(
      showing
        ? "calendarStudio.hideParticipantOverlays"
        : "calendarStudio.showParticipantOverlays",
      { count },
    ),
    participantOverlaysShortcut: t(
      "calendarStudio.overlayParticipantsShortcut",
    ),
  };
}
