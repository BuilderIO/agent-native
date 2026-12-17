import type { CalendarEvent } from "@shared/types";
import { useEffect, useState } from "react";

/**
 * Meeting-aware placeholder for the calendar agent composer. It chooses one prompt from the
 * selected, ongoing or next upcoming meeting, and falls back to a three-prompt rotation when no
 * meeting qualifies. This module keeps that decision pure so it can be covered by unit tests; the
 * React hook only supplies the current time and the focus-driven rotation index.
 */

export type AgentComposerPlaceholderKey =
  | "manageMeeting"
  | "draftAgendaForMeeting"
  | "prepForMeeting"
  | "summarizeMeeting"
  | "actionFindTimeToMeet"
  | "actionSearchCalendar"
  | "actionSummarizeDay";

export interface AgentComposerPlaceholder {
  key: AgentComposerPlaceholderKey;
  meetingName?: string;
}

/** Order and count of the default prompts the composer rotates through. */
export const AGENT_COMPOSER_DEFAULT_KEYS: readonly AgentComposerPlaceholderKey[] =
  ["actionFindTimeToMeet", "actionSearchCalendar", "actionSummarizeDay"];

export const AGENT_COMPOSER_PAST_WINDOW_MS = 24 * 60 * 60_000;
export const AGENT_COMPOSER_UPCOMING_WINDOW_MS = 4 * 60 * 60_000;
export const AGENT_COMPOSER_NEAR_WINDOW_MS = 2 * 60 * 60_000;

function startMs(event: CalendarEvent): number {
  return Date.parse(event.startAt);
}

function endMs(event: CalendarEvent): number {
  return Date.parse(event.endAt);
}

export function isEventOrganizer(event: CalendarEvent): boolean {
  if (event.organizerSelf === true) return true;
  return (
    event.attendees?.some(
      (attendee) => attendee.self === true && attendee.organizer === true,
    ) ?? false
  );
}

export function nonSelfNonResourceAttendees(
  event: CalendarEvent,
): NonNullable<CalendarEvent["attendees"]> {
  return (event.attendees ?? []).filter(
    (attendee) => attendee.self !== true && attendee.resource !== true,
  );
}

/** The eligibility filter shared by the selected event and the candidate list. */
export function isAgentComposerCandidate(event: CalendarEvent): boolean {
  return (
    !event.allDay &&
    event.title.trim() !== "" &&
    nonSelfNonResourceAttendees(event).length > 0
  );
}

function withMeetingName(
  key: AgentComposerPlaceholderKey,
  event: CalendarEvent,
): AgentComposerPlaceholder {
  return { key, meetingName: event.title };
}

export interface SelectAgentComposerPlaceholderInput {
  events: readonly CalendarEvent[];
  selectedEvent?: CalendarEvent | undefined;
  now: Date;
  rotationIndex: number;
}

export function selectAgentComposerPlaceholder({
  events,
  selectedEvent,
  now,
  rotationIndex,
}: SelectAgentComposerPlaceholderInput): AgentComposerPlaceholder {
  const nowMs = now.getTime();
  const defaultKeys = AGENT_COMPOSER_DEFAULT_KEYS;
  const rotation =
    defaultKeys[
      ((rotationIndex % defaultKeys.length) + defaultKeys.length) %
        defaultKeys.length
    ]!;

  const candidates = events.filter(
    (event) =>
      event.calendarVisible !== false &&
      isAgentComposerCandidate(event) &&
      Number.isFinite(startMs(event)) &&
      Number.isFinite(endMs(event)) &&
      startMs(event) <= nowMs + AGENT_COMPOSER_UPCOMING_WINDOW_MS &&
      endMs(event) > nowMs - AGENT_COMPOSER_PAST_WINDOW_MS,
  );

  const selected =
    selectedEvent && isAgentComposerCandidate(selectedEvent)
      ? selectedEvent
      : undefined;

  if (selected) {
    if (endMs(selected) <= nowMs) {
      return withMeetingName("summarizeMeeting", selected);
    }
    if (startMs(selected) <= nowMs && isEventOrganizer(selected)) {
      return withMeetingName("manageMeeting", selected);
    }
    if (
      isEventOrganizer(selected) ||
      nonSelfNonResourceAttendees(selected).length === 1
    ) {
      return withMeetingName("draftAgendaForMeeting", selected);
    }
    return withMeetingName("prepForMeeting", selected);
  }

  let ongoingOrganizer: CalendarEvent | undefined;
  let earliestUpcoming: CalendarEvent | undefined;
  let earliestUpcomingOrganizer: CalendarEvent | undefined;

  for (const event of candidates) {
    const start = startMs(event);
    if (start <= nowMs) {
      if (
        isEventOrganizer(event) &&
        endMs(event) > nowMs &&
        (ongoingOrganizer === undefined || start > startMs(ongoingOrganizer))
      ) {
        ongoingOrganizer = event;
      }
      continue;
    }
    if (earliestUpcoming === undefined || start < startMs(earliestUpcoming)) {
      earliestUpcoming = event;
    }
    if (
      (isEventOrganizer(event) ||
        nonSelfNonResourceAttendees(event).length === 1) &&
      (earliestUpcomingOrganizer === undefined ||
        start < startMs(earliestUpcomingOrganizer))
    ) {
      earliestUpcomingOrganizer = event;
    }
  }

  if (ongoingOrganizer) {
    return withMeetingName("manageMeeting", ongoingOrganizer);
  }
  if (
    earliestUpcomingOrganizer &&
    startMs(earliestUpcomingOrganizer) - nowMs <=
      AGENT_COMPOSER_UPCOMING_WINDOW_MS
  ) {
    return withMeetingName("draftAgendaForMeeting", earliestUpcomingOrganizer);
  }
  if (
    earliestUpcoming &&
    startMs(earliestUpcoming) - nowMs <= AGENT_COMPOSER_NEAR_WINDOW_MS
  ) {
    return withMeetingName("prepForMeeting", earliestUpcoming);
  }
  return { key: rotation };
}

export type AgentComposerTranslate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

export function agentComposerPlaceholderText(
  placeholder: AgentComposerPlaceholder,
  translate: AgentComposerTranslate,
): string {
  const key = `calendarStudio.agentComposer.${placeholder.key}`;
  return placeholder.meetingName === undefined
    ? translate(key)
    : translate(key, { meetingName: placeholder.meetingName });
}

function useMinuteNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      setNow(new Date());
      const ms = Date.now();
      timer = setTimeout(refresh, 60_000 - (ms % 60_000));
    };
    timer = setTimeout(refresh, 60_000 - (Date.now() % 60_000));
    return () => clearTimeout(timer);
  }, []);
  return now;
}

/**
 * The default-prompt rotation advances when the window regains focus. On the web, `window` focus is
 * the equivalent signal.
 */
function useAgentComposerRotationIndex(): number {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const onFocus = () =>
      setIndex((value) => (value + 1) % AGENT_COMPOSER_DEFAULT_KEYS.length);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);
  return index;
}

export function useAgentComposerPlaceholder(input: {
  events: readonly CalendarEvent[];
  selectedEvent?: CalendarEvent | undefined;
}): AgentComposerPlaceholder {
  const now = useMinuteNow();
  const rotationIndex = useAgentComposerRotationIndex();
  return selectAgentComposerPlaceholder({
    events: input.events,
    selectedEvent: input.selectedEvent,
    now,
    rotationIndex,
  });
}
