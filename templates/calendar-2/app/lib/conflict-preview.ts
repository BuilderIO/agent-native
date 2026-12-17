import type { CalendarEvent, CalendarEventAttendee } from "@shared/types";
import {
  calendarWallTimeAt,
  formatWallDateKey,
  wallTimeToIso,
} from "@shared/zoned-wall-time";

import { addDays, dateKey, parseDateKey } from "@/lib/calendar-dates";

export interface ConflictOverlappingEvent {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  calendarName: string;
  organizerLabel: string | null;
}

export interface ConflictAffectedAttendee {
  email: string;
  displayName?: string | undefined;
  responseStatus: NonNullable<CalendarEventAttendee["responseStatus"]>;
  self: boolean;
  organizer: boolean;
}

export interface ConflictPreviewAlternative {
  id: "alt-1" | "alt-2";
  index: 1 | 2;
  startAt: string;
  endAt: string;
  dateKey: string;
  durationMinutes: number;
  dayOffset: number;
}

export interface EventConflictPreviewAnalysis {
  eventId: string;
  eventTitle: string;
  originalStartAt: string;
  originalEndAt: string;
  calendarName: string;
  accountLabel: string | null;
  organizerLabel: string | null;
  organizerSelf: boolean;
  canEdit: boolean;
  overlappingEvents: ConflictOverlappingEvent[];
  affectedAttendees: ConflictAffectedAttendee[];
  unknownAvailabilityCount: number;
  alternatives: ConflictPreviewAlternative[];
}

const DEFAULT_WORKDAY_START_MINUTE = 8 * 60;
const DEFAULT_WORKDAY_END_MINUTE = 18 * 60;
const STEP_MINUTES = 30;
const MAX_SEARCH_DAYS = 5;

function parseMs(iso: string): number | null {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function isViewerDeclined(
  event: CalendarEvent,
  viewerEmail?: string | null,
): boolean {
  if (event.responseStatus === "declined") return true;
  const normalizedViewer = viewerEmail?.trim().toLowerCase();
  return Boolean(
    event.attendees?.some((attendee) => {
      const isSelf =
        attendee.self === true ||
        (normalizedViewer
          ? attendee.email.trim().toLowerCase() === normalizedViewer
          : false);
      return isSelf && attendee.responseStatus === "declined";
    }),
  );
}

function isBusyTimedEvent(
  event: CalendarEvent,
  viewerEmail?: string | null,
): boolean {
  if (event.allDay) return false;
  if (event.endTimeUnspecified) return false;
  if (event.calendarVisible === false) return false;
  if (event.status === "cancelled") return false;
  if (event.transparency === "transparent") return false;
  if (event.holdGroupId) return false;
  if (isViewerDeclined(event, viewerEmail)) return false;
  const start = parseMs(event.startAt);
  const end = parseMs(event.endAt);
  return start !== null && end !== null && end > start;
}

function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function formatOrganizer(
  event: CalendarEvent,
  fallbackAccount?: string | null,
): string | null {
  if (event.organizerDisplayName && event.organizerEmail) {
    return `${event.organizerDisplayName} (${event.organizerEmail})`;
  }
  if (event.organizerDisplayName) return event.organizerDisplayName;
  if (event.organizerEmail) return event.organizerEmail;
  if (event.accountLabel) return event.accountLabel;
  const trimmed = fallbackAccount?.trim();
  return trimmed ? trimmed : null;
}

function collectKnownAttendees(
  event: CalendarEvent,
  viewerEmail?: string | null,
): {
  affectedAttendees: ConflictAffectedAttendee[];
  unknownAvailabilityCount: number;
} {
  const seen = new Set<string>();
  const affectedAttendees: ConflictAffectedAttendee[] = [];
  const normalizedViewer = viewerEmail?.trim().toLowerCase();

  for (const attendee of event.attendees ?? []) {
    const email = attendee.email.trim();
    if (!email) continue;
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    if (attendee.responseStatus === "declined") continue;
    seen.add(key);
    const isSelf =
      attendee.self === true ||
      (normalizedViewer ? key === normalizedViewer : false);
    affectedAttendees.push({
      email,
      ...(attendee.displayName?.trim()
        ? { displayName: attendee.displayName.trim() }
        : {}),
      responseStatus: attendee.responseStatus ?? "needsAction",
      self: isSelf,
      organizer: attendee.organizer === true,
    });
  }

  // On local calendars we never have remote free/busy data for other attendees;
  // every non-self attendee has unknown external availability.
  const unknownAvailabilityCount = affectedAttendees.filter(
    (attendee) => !attendee.self,
  ).length;

  return { affectedAttendees, unknownAvailabilityCount };
}

function slotInstantUtc(
  targetDateKey: string,
  minuteOfDay: number,
  timeZone: string,
): number | null {
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  try {
    const iso = wallTimeToIso(
      `${targetDateKey}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      timeZone,
    );
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? ms : null;
  } catch { // coercion-ok: skip candidate slot on invalid timezone or DST gap
    return null;
  }
}

/**
 * Pure, deterministic local conflict analyzer for a single timed event.
 * Uses only visible local events already loaded in Calendar, never performs
 * network or external model calls, and never guesses unknown attendee
 * availability.
 */
export function analyzeEventConflictPreview(input: {
  event: CalendarEvent;
  events: readonly CalendarEvent[];
  timeZone: string;
  viewerEmail?: string | null | undefined;
  readOnly?: boolean | undefined;
  maxAlternatives?: number | undefined;
}): EventConflictPreviewAnalysis | null {
  const { event, events, timeZone, viewerEmail } = input;
  if (!isBusyTimedEvent(event, viewerEmail)) return null;

  const eventStart = parseMs(event.startAt);
  const eventEnd = parseMs(event.endAt);
  if (eventStart === null || eventEnd === null || eventEnd <= eventStart) {
    return null;
  }
  const durationMs = eventEnd - eventStart;
  const durationMinutes = Math.max(15, Math.round(durationMs / 60_000));

  const otherBusyEvents: Array<{
    event: CalendarEvent;
    start: number;
    end: number;
  }> = [];
  for (const candidate of events) {
    if (candidate.id === event.id) continue;
    if (!isBusyTimedEvent(candidate, viewerEmail)) continue;
    const start = parseMs(candidate.startAt);
    const end = parseMs(candidate.endAt);
    if (start === null || end === null || end <= start) continue;
    otherBusyEvents.push({ event: candidate, start, end });
  }

  const overlapping = otherBusyEvents
    .filter(({ start, end }) =>
      intervalsOverlap(eventStart, eventEnd, start, end),
    )
    .sort((a, b) => a.start - b.start || a.event.id.localeCompare(b.event.id));

  if (overlapping.length === 0) return null;

  const overlappingEvents: ConflictOverlappingEvent[] = overlapping.map(
    ({ event: other }) => ({
      id: other.id,
      title: other.title.trim() || "(No title)",
      startAt: other.startAt,
      endAt: other.endAt,
      calendarName: other.calendarName,
      organizerLabel: formatOrganizer(other, null),
    }),
  );

  const isFree = (startMs: number, endMs: number): boolean => {
    if (startMs === eventStart && endMs === eventEnd) return false;
    for (const busy of otherBusyEvents) {
      if (intervalsOverlap(startMs, endMs, busy.start, busy.end)) return false;
    }
    return true;
  };

  const maxCount = Math.min(2, Math.max(1, input.maxAlternatives ?? 2));
  const baseDateKey = formatWallDateKey(
    calendarWallTimeAt(new Date(eventStart), timeZone),
  );
  const baseLocalDate = parseDateKey(baseDateKey);
  const chosen: Array<{
    startMs: number;
    endMs: number;
    dateKey: string;
    dayOffset: number;
  }> = [];

  const overlapsChosen = (startMs: number, endMs: number) =>
    chosen.some((existing) =>
      intervalsOverlap(startMs, endMs, existing.startMs, existing.endMs),
    );

  const tryAccept = (
    startMs: number,
    slotDateKey: string,
    dayOffset: number,
  ): boolean => {
    const endMs = startMs + durationMs;
    if (!isFree(startMs, endMs)) return false;
    if (overlapsChosen(startMs, endMs)) return false;
    chosen.push({ startMs, endMs, dateKey: slotDateKey, dayOffset });
    return true;
  };

  // 1. Same day: prefer nearest free slots AFTER the event/conflict first,
  // then earlier slots on the same day, keeping within 08:00-18:00 local time.
  const sameDayAfter: number[] = [];
  const sameDayBefore: number[] = [];
  for (
    let minute = DEFAULT_WORKDAY_START_MINUTE;
    minute + durationMinutes <= DEFAULT_WORKDAY_END_MINUTE;
    minute += STEP_MINUTES
  ) {
    const ms = slotInstantUtc(baseDateKey, minute, timeZone);
    if (ms === null) continue;
    if (ms > eventStart) sameDayAfter.push(ms);
    else if (ms < eventStart) sameDayBefore.push(ms);
  }
  sameDayBefore.reverse();

  for (const ms of [...sameDayAfter, ...sameDayBefore]) {
    if (chosen.length >= maxCount) break;
    tryAccept(ms, baseDateKey, 0);
  }

  // 2. Subsequent days if the same day did not yield enough non-overlapping options.
  for (let offset = 1; offset <= MAX_SEARCH_DAYS && chosen.length < maxCount; offset++) {
    if (!baseLocalDate) break;
    const nextDateKey = dateKey(addDays(baseLocalDate, offset));
    for (
      let minute = DEFAULT_WORKDAY_START_MINUTE + 60;
      minute + durationMinutes <= DEFAULT_WORKDAY_END_MINUTE;
      minute += STEP_MINUTES
    ) {
      if (chosen.length >= maxCount) break;
      const ms = slotInstantUtc(nextDateKey, minute, timeZone);
      if (ms === null) continue;
      tryAccept(ms, nextDateKey, offset);
    }
  }

  const alternatives: ConflictPreviewAlternative[] = chosen
    .slice(0, maxCount)
    .map((slot, idx) => ({
      id: idx === 0 ? "alt-1" : "alt-2",
      index: idx === 0 ? 1 : 2,
      startAt: new Date(slot.startMs).toISOString(),
      endAt: new Date(slot.endMs).toISOString(),
      dateKey: slot.dateKey,
      durationMinutes,
      dayOffset: slot.dayOffset,
    }));

  const { affectedAttendees, unknownAvailabilityCount } = collectKnownAttendees(
    event,
    viewerEmail,
  );
  const canEdit =
    input.readOnly !== true &&
    event.readOnly !== true &&
    event.accessRole !== "reader" &&
    event.accessRole !== "freeBusyReader";

  return {
    eventId: event.id,
    eventTitle: event.title.trim() || "(No title)",
    originalStartAt: event.startAt,
    originalEndAt: event.endAt,
    calendarName: event.calendarName,
    accountLabel: event.accountLabel ?? viewerEmail?.trim() ?? null,
    organizerLabel: formatOrganizer(event, viewerEmail),
    organizerSelf: event.organizerSelf !== false,
    canEdit,
    overlappingEvents,
    affectedAttendees,
    unknownAvailabilityCount,
    alternatives,
  };
}
