import type { CalendarEvent } from "@shared/types";

export interface RecurringScopeInput {
  /** The change moves the event onto another calendar day. */
  dayChange: boolean;
  isHold: boolean;
  /** The reader organizes the series. */
  ownedBySelf: boolean;
  /** A reader answering an invite or removing themselves never rewrites the rest of the series. */
  asParticipant?: boolean;
  /** The series can be addressed by the provider: a timed event in a single time zone. */
  seriesAddressable?: boolean;
  /** The change moves the event onto another calendar, which only the whole series can do. */
  calendarChange?: boolean;
  /** The change rewrites the repeat rule, which a single occurrence cannot carry. */
  recurrenceChange?: boolean;
  /** The event is the first occurrence of its series, whose tail is the whole series. */
  firstInstance?: boolean;
  noEmailOnly?: boolean;
  birthday?: boolean;
}

export interface RecurringScopeOptions {
  single: boolean;
  all: boolean;
  following: boolean;
}

/**
 * The scope radios a repeat-event confirmation offers. A change of day reaches only the selected
 * event, except for a hold; any other change reaches the whole series, and its tail when the
 * reader owns the series. A move onto another calendar reaches only the whole series, and a
 * repeat-rule change never reaches only the selected event. The first occurrence offers no
 * This and following: its tail is the whole series. An option that is not available is left
 * out, never shown disabled.
 */
export function recurringScopeOptions({
  dayChange,
  isHold,
  ownedBySelf,
  asParticipant = false,
  seriesAddressable = true,
  calendarChange = false,
  recurrenceChange = false,
  firstInstance = false,
  noEmailOnly = false,
  birthday = false,
}: RecurringScopeInput): RecurringScopeOptions {
  const all =
    (dayChange && !calendarChange ? isHold : true) && seriesAddressable;
  const followingBase =
    ownedBySelf &&
    !asParticipant &&
    !calendarChange &&
    !noEmailOnly &&
    seriesAddressable;
  if (birthday)
    return { single: false, all: seriesAddressable, following: false };
  return {
    single: !calendarChange && !recurrenceChange,
    all,
    following: followingBase && (!all || !firstInstance),
  };
}

export function recurringDeleteScopes(
  event: CalendarEvent,
  firstInstance: boolean,
): Pick<RecurringScopeOptions, "single" | "following"> {
  return {
    single: Boolean(event.recurringEventId) && event.eventType !== "birthday",
    following: Boolean(
      event.recurringEventId &&
      (event.originalStartAt || event.allDay) &&
      event.organizerSelf &&
      !event.attendees?.some(
        (attendee) => !attendee.self && !attendee.resource,
      ) &&
      (!event.eventType || event.eventType === "default") &&
      !firstInstance,
    ),
  };
}

/**
 * Whether the occurrence is its series' first: its original start is the series start. Unknown
 * (no series start read yet) is not first, so This and following stays offered.
 */
export function isFirstSeriesInstance(
  event: Pick<
    CalendarEvent,
    "recurringEventId" | "originalStartAt" | "startAt"
  >,
  seriesStartAt: string | undefined,
): boolean {
  if (!event.recurringEventId || !seriesStartAt) return false;
  const instance = Date.parse(event.originalStartAt ?? event.startAt);
  const series = Date.parse(seriesStartAt);
  return Number.isFinite(instance) && instance === series;
}

/** The scope a repeat-event confirmation selects when it opens: the first option it offers. */
export function defaultRecurringScope(
  options: RecurringScopeOptions,
): "single" | "all" | "following" {
  if (options.single) return "single";
  if (options.all) return "all";
  return "following";
}

/**
 * Whether the provider can address the rest of the series from this event: a timed event in one
 * time zone. A feed that names the zone on the start only is the same zone, not a mismatch.
 */
export function isSingleZoneTimedEvent(event: CalendarEvent): boolean {
  return Boolean(
    !event.allDay &&
    event.startTimeZone &&
    (event.endTimeZone ?? event.startTimeZone) === event.startTimeZone,
  );
}

export function isRecurringSeriesAddressable(event: CalendarEvent): boolean {
  return Boolean(event.allDay || isSingleZoneTimedEvent(event));
}
