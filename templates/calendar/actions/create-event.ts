import { defineAction } from "@agent-native/core/action";
import type { ActionRunContext } from "@agent-native/core/action";
import { emit } from "@agent-native/core/event-bus";
import {
  DEFAULT_LOCALE,
  type LocaleCode,
} from "@agent-native/core/localization";
import { resolveUserLocale } from "@agent-native/core/localization/user-locale";
import { buildDeepLink, getRequestUserEmail } from "@agent-native/core/server";
import { track } from "@agent-native/core/tracking";
import { z } from "zod";

import { getCalendarTimezone } from "../server/lib/calendar-settings.js";
import {
  prepareZoomMeetingPatch,
  shouldAutoAddGoogleMeet,
} from "../server/lib/event-video-conferencing.js";
import * as googleCalendar from "../server/lib/google-calendar.js";
import type { CalendarEvent } from "../shared/api.js";
import {
  addDaysToDateKey,
  dateKeyInTimezone,
  isCalendarTimezone,
  timezoneShortName,
} from "../shared/timezone.js";
import { zoomAddFailedMessages } from "../shared/zoom-add-failed-messages.js";
import {
  availabilityInput,
  autoDeclineModeInput,
  attachmentsInput,
  attendeesInput,
  buildReminderOverrides,
  buildStatusEventFields,
  cliBoolean,
  extractVideoLink,
  eventTypeInput,
  googleColorIdInput,
  ensureOrganizerInAttendees,
  normalizeAttendees,
  normalizeCreateEventInput,
  normalizeRecurrence,
  resolveOwnedAccountEmail,
  reminderMethodInput,
  reminderMinutesInput,
  remindersInput,
  validateStatusEventTiming,
  visibilityInput,
  workingLocationTypeInput,
} from "./event-action-helpers.js";

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ACTION_CHANGE_TITLE_LIMIT = 180;

function eventTimezone(
  value: string | undefined,
  input: string,
  fallback?: string,
): string | null {
  if (isCalendarTimezone(value)) return value;
  const inputOffset = input.match(/(?:Z|[+-]\d{2}:\d{2})$/i)?.[0];
  if (inputOffset) {
    return inputOffset.toUpperCase() === "Z" ? "UTC" : inputOffset;
  }
  return isCalendarTimezone(fallback) ? fallback : null;
}

function eventDate(value: string, timezone: string | null): string | undefined {
  if (DATE_ONLY_PATTERN.test(value)) return value;
  const instant = new Date(value);
  return timezone && !Number.isNaN(instant.getTime())
    ? dateKeyInTimezone(instant, timezone)
    : undefined;
}

function eventTime(
  value: string,
  timezone: string,
  locale: string,
): string | undefined {
  const instant = new Date(value);
  return Number.isNaN(instant.getTime())
    ? undefined
    : new Intl.DateTimeFormat(locale, {
        timeZone: timezone,
        hour: "numeric",
        minute: "2-digit",
      }).format(instant);
}

function eventTimezoneLabel(timezone: string, locale: string): string {
  return /^[+-]\d{2}:\d{2}$/.test(timezone)
    ? `UTC${timezone}`
    : timezoneShortName(timezone, locale);
}

function localizedDate(value: string, locale: string): string | undefined {
  if (!DATE_ONLY_PATTERN.test(value)) return undefined;
  const instant = new Date(`${value}T12:00:00.000Z`);
  return Number.isNaN(instant.getTime())
    ? undefined
    : new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(instant);
}

function getZoomFailureMessage(locale: LocaleCode): string {
  return (
    zoomAddFailedMessages[locale as keyof typeof zoomAddFailedMessages] ??
    zoomAddFailedMessages[DEFAULT_LOCALE]
  );
}

function eventChangeTitle(event: CalendarEvent): string {
  const location = event.workingLocationProperties;
  let fallback = "Event";
  if (location?.type === "homeOffice") fallback = "Home";
  if (location?.type === "officeLocation") {
    fallback = location.officeLocation?.label || "Office";
  }
  if (location?.type === "customLocation") {
    fallback = location.customLocation?.label || "Working location";
  }
  return (event.title.trim() || fallback.trim() || "Event").slice(
    0,
    ACTION_CHANGE_TITLE_LIMIT,
  );
}

function eventChangeDetail(
  event: CalendarEvent,
  args: { eventType?: string; fullDay?: boolean; start: string; end: string },
  locale: string,
  additions: Array<string | undefined> = [],
  timezoneFallback?: string,
): string | undefined {
  const startTimezone = eventTimezone(
    event.startTimeZone,
    args.start,
    timezoneFallback,
  );
  const endTimezone = eventTimezone(
    event.endTimeZone ?? event.startTimeZone,
    args.end,
    startTimezone ?? timezoneFallback,
  );
  const fullDayOutOfOffice =
    args.eventType === "outOfOffice" && args.fullDay === true;
  let when: string | undefined;

  if (
    fullDayOutOfOffice &&
    DATE_ONLY_PATTERN.test(args.start) &&
    DATE_ONLY_PATTERN.test(args.end)
  ) {
    const start = localizedDate(args.start, locale);
    const end = localizedDate(args.end, locale);
    if (start && end && startTimezone) {
      when = `${start}${start === end ? "" : `–${end}`} ${eventTimezoneLabel(startTimezone, locale)}`;
    }
  } else if (
    event.allDay ||
    (DATE_ONLY_PATTERN.test(event.start) && DATE_ONLY_PATTERN.test(event.end))
  ) {
    const start = eventDate(event.start, startTimezone);
    const endExclusive = eventDate(event.end, endTimezone);
    if (start && endExclusive) {
      const end = addDaysToDateKey(endExclusive, -1);
      const localizedStart = localizedDate(start, locale);
      const localizedEnd = localizedDate(end, locale);
      if (localizedStart && localizedEnd) {
        when =
          start === end ? localizedStart : `${localizedStart}–${localizedEnd}`;
      }
    }
  } else if (startTimezone && endTimezone) {
    const startDate = eventDate(event.start, startTimezone);
    const endDate = eventDate(event.end, endTimezone);
    const startTime = eventTime(event.start, startTimezone, locale);
    const endTime = eventTime(event.end, endTimezone, locale);
    if (startDate && endDate && startTime && endTime) {
      const localizedStart = localizedDate(startDate, locale);
      const localizedEnd = localizedDate(endDate, locale);
      if (localizedStart && localizedEnd) {
        when =
          startDate === endDate && startTimezone === endTimezone
            ? `${localizedStart} · ${startTime}–${endTime} ${eventTimezoneLabel(startTimezone, locale)}`
            : `${localizedStart} ${startTime} ${eventTimezoneLabel(startTimezone, locale)}–${localizedEnd} ${endTime} ${eventTimezoneLabel(endTimezone, locale)}`;
      }
    }
  }

  const detail = [when, ...additions, event.location?.trim()]
    .filter((value): value is string => Boolean(value))
    .join(" · ")
    .slice(0, 500);
  return detail || undefined;
}

function eventDeepLink(
  event: Pick<CalendarEvent, "id" | "start" | "startTimeZone">,
  timezoneFallback?: string | null,
): string | undefined {
  if (!event.id) return undefined;
  const timezone =
    timezoneFallback === undefined
      ? eventTimezone(event.startTimeZone, event.start)
      : timezoneFallback;
  return buildDeepLink({
    app: "calendar",
    view: "calendar",
    params: {
      eventId: event.id,
      date: eventDate(event.start, timezone),
    },
  });
}

export default defineAction({
  searchHints: ["new meeting", "book a meeting", "add to calendar"],
  nullPaddingSafeEmptyFields: ["attendees", "recurrence"],
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  description:
    "Create an event on an owned Google account's primary calendar. Supply start/end times and a title for ordinary events; pass accountEmail when multiple accounts are connected. Invitations and out-of-office auto-declines require approval. Returns the event id and accountEmail for later writes.",
  schema: z.object({
    title: z
      .string()
      .optional()
      .describe(
        "Event title. Defaults to 'Out of office' for OOO events. Working-location events use Google's generated display title and do not require one.",
      ),
    start: z
      .string()
      .describe(
        "Start time in ISO format, or the first inclusive YYYY-MM-DD date for a full-day OOO event.",
      ),
    end: z
      .string()
      .describe(
        "End time in ISO format, the last inclusive YYYY-MM-DD date for a full-day OOO event, or the exclusive YYYY-MM-DD date for an all-day working-location event.",
      ),
    startTimeZone: z
      .string()
      .optional()
      .describe("IANA timezone for the event start, e.g. America/New_York"),
    endTimeZone: z
      .string()
      .optional()
      .describe("IANA timezone for the event end, e.g. America/New_York"),
    description: z.string().optional().describe("Event description"),
    location: z.string().optional().describe("Event location"),
    allDay: cliBoolean.optional().describe("Whether the event is all-day"),
    fullDay: cliBoolean
      .optional()
      .describe(
        "For eventType=outOfOffice, cover the inclusive start/end dates while writing Google-compatible timed midnight bounds. Requires an IANA timezone.",
      ),
    eventType: eventTypeInput.describe(
      "Native Google Calendar event type. Use outOfOffice for OOO, focusTime for focus blocks, and workingLocation for working location. Task and appointment schedules are not Google Calendar event types.",
    ),
    transparency: availabilityInput.describe(
      "Google Calendar availability: opaque blocks time (Busy), transparent does not block time (Free).",
    ),
    visibility: visibilityInput.describe(
      "Google Calendar visibility: default, public, private, or confidential.",
    ),
    autoDeclineMode: autoDeclineModeInput.describe(
      "For eventType=outOfOffice: decline all conflicting invitations, only new conflicts, or none. Defaults to declineNone (no auto-decline). Only choose a decline mode after the user has seen the conflicting invitations and explicitly confirmed declining them.",
    ),
    declineMessage: z
      .string()
      .optional()
      .describe(
        "For eventType=outOfOffice: response sent with declined invitations.",
      ),
    remindersUseDefault: cliBoolean
      .optional()
      .describe(
        "Whether to use calendar default reminders. Set false with no reminders to create an event with no reminders.",
      ),
    reminders: remindersInput.describe(
      "Custom reminder overrides, max 5, such as [{method:'popup', minutes:10}].",
    ),
    attachments: attachmentsInput.describe(
      "Google Calendar attachments, max 25. Use Drive or https file URLs, e.g. [{fileUrl,title}].",
    ),
    colorId: googleColorIdInput.describe(
      "Google Calendar event color id, 1 through 11.",
    ),
    recurrence: z
      .union([z.string(), z.array(z.string())])
      .optional()
      .describe(
        "Google recurrence rules, such as RRULE:FREQ=DAILY. Pass an empty string or [] for a non-recurring event.",
      ),
    reminderMinutes: reminderMinutesInput.describe(
      "Convenience field for a single reminder in minutes before the event.",
    ),
    reminderMethod: reminderMethodInput.describe(
      "Reminder method for reminderMinutes. Defaults to popup.",
    ),
    workingLocationType: workingLocationTypeInput.describe(
      "For eventType=workingLocation: homeOffice, officeLocation, or customLocation.",
    ),
    workingLocationLabel: z
      .string()
      .optional()
      .describe(
        "For eventType=workingLocation: label shown in Google Calendar.",
      ),
    addGoogleMeet: cliBoolean
      .optional()
      .describe("Generate and attach a Google Meet link to the event"),
    addZoom: cliBoolean
      .optional()
      .describe(
        "Create and attach a Zoom meeting link to the event. Requires Zoom to be connected in Settings.",
      ),
    attendees: attendeesInput
      .optional()
      .describe(
        "Invitees — either an array of {email, displayName?, optional?} or a comma-separated string of emails. Set optional:true to mark a guest optional.",
      ),
    sendUpdates: z
      .enum(["all", "externalOnly", "none"])
      .optional()
      .describe(
        "Whether to email invitations to attendees. Defaults to 'all' when attendees are present.",
      ),
    accountEmail: z
      .string()
      .optional()
      .describe(
        "Connected Google account email whose primary calendar receives the event. Required when multiple accounts are connected.",
      ),
  }),
  // A start or end with no offset or zone is sent as a floating time, which
  // Google reads in the calendar's own time zone.
  zonelessTimes: "calendar",
  needsApproval: ({ sendUpdates, attendees, eventType, autoDeclineMode }) =>
    ((normalizeAttendees(attendees)?.length ?? 0) > 0 &&
      sendUpdates !== "none") ||
    (eventType === "outOfOffice" &&
      autoDeclineMode !== undefined &&
      autoDeclineMode !== "declineNone"),
  run: async (args, actionContext?: ActionRunContext) => {
    const email = getRequestUserEmail();
    if (!email) throw new Error("no authenticated user");

    if (args.addGoogleMeet && args.addZoom) {
      throw new Error("Choose either Google Meet or Zoom, not both.");
    }
    const needsDefaultTimezone =
      !args.startTimeZone?.trim() &&
      [args.start, args.end].some((value) =>
        /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(
          value.trim(),
        ),
      );
    const normalized = normalizeCreateEventInput(
      args,
      needsDefaultTimezone ? await getCalendarTimezone(email) : undefined,
    );
    validateStatusEventTiming({
      eventType: args.eventType,
      allDay: normalized.allDay,
      start: normalized.start,
      end: normalized.end,
    });

    if (!(await googleCalendar.isConnected(email))) {
      throw new Error(
        "Google Calendar not connected. Connect via Settings first.",
      );
    }

    const acctEmail = await resolveOwnedAccountEmail(args.accountEmail, email);

    const attendees = ensureOrganizerInAttendees(
      normalizeAttendees(args.attendees),
      acctEmail,
    );
    const locale = await resolveUserLocale(email);
    const reminderFields = buildReminderOverrides({
      reminders: args.reminders,
      reminderMinutes: args.reminderMinutes,
      reminderMethod: args.reminderMethod,
      useDefaultReminders: args.remindersUseDefault,
    });
    const recurrence = normalizeRecurrence(args.recurrence);
    const statusEventFields = buildStatusEventFields({
      eventType: args.eventType,
      title: normalized.title,
      location: args.location,
      autoDeclineMode: args.autoDeclineMode,
      declineMessage: args.declineMessage,
      workingLocationType: args.workingLocationType,
      workingLocationLabel: args.workingLocationLabel,
    });

    const calEvent: CalendarEvent = {
      id: "",
      title: normalized.title,
      description: args.description || "",
      location: args.location || "",
      start: normalized.start,
      end: normalized.end,
      startTimeZone: normalized.startTimeZone,
      endTimeZone: normalized.endTimeZone,
      allDay: normalized.allDay,
      source: "google",
      accountEmail: acctEmail,
      eventType: args.eventType ?? "default",
      transparency: args.transparency,
      visibility: args.visibility,
      attendees,
      attachments: args.attachments,
      colorId: args.colorId,
      ...(recurrence && recurrence.length > 0 ? { recurrence } : {}),
      ...reminderFields,
      ...statusEventFields,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    let zoomMeetingLink: string | undefined;
    let videoConferenceError: CalendarEvent["videoConferenceError"];
    let videoConferenceWarning: string | undefined;
    if (args.addZoom) {
      try {
        const zoom = await prepareZoomMeetingPatch(email, calEvent);
        zoomMeetingLink = zoom.meetingLink;
        Object.assign(calEvent, zoom.patch);
      } catch (error) {
        videoConferenceError = "zoom";
        videoConferenceWarning = getZoomFailureMessage(locale);
        console.error("[create-event] Zoom meeting provisioning failed", error);
      }
    }

    const result = await googleCalendar.createEvent(calEvent, {
      account: { ownerEmail: email, accountEmail: acctEmail },
      addGoogleMeet: shouldAutoAddGoogleMeet(calEvent, {
        addGoogleMeet: args.addGoogleMeet,
        addZoom: args.addZoom,
      }),
      sendUpdates: args.sendUpdates ?? (attendees?.length ? "all" : undefined),
    });
    if (result.id) {
      calEvent.id = `google-${result.id}`;
      calEvent.googleEventId = result.id;
    }
    if (result.htmlLink) calEvent.htmlLink = result.htmlLink;
    if (result.meetLink) calEvent.hangoutLink = result.meetLink;
    if (result.conferenceData) calEvent.conferenceData = result.conferenceData;
    if (zoomMeetingLink) calEvent.meetingLink = zoomMeetingLink;
    if (videoConferenceError)
      calEvent.videoConferenceError = videoConferenceError;

    let timezoneFallback: string | undefined;
    if (
      !calEvent.startTimeZone &&
      !/(?:Z|[+-]\d{2}:\d{2})$/i.test(args.start) &&
      !DATE_ONLY_PATTERN.test(args.start)
    ) {
      try {
        timezoneFallback = await getCalendarTimezone(email);
      } catch {
        // coercion-ok: this timezone only formats the result card after event creation.
      }
    }

    try {
      emit(
        "calendar.event.created",
        {
          eventId: calEvent.id,
          title: calEvent.title,
          startTime: calEvent.start,
          endTime: calEvent.end,
          attendees: attendees?.map((a) => a.email) ?? [],
          createdBy: email,
        },
        { owner: email },
      );
    } catch {
      // best-effort — never block the main write
    }

    track(
      "event_created",
      {
        app_name: "calendar",
        template_name: "calendar",
        output_id: calEvent.id,
        output_type: "calendar_event",
        via: actionContext?.caller === "frontend" ? "manual" : "agent",
        attendee_count: attendees?.length ?? 0,
        has_video_conference: Boolean(
          calEvent.hangoutLink ||
          calEvent.meetingLink ||
          calEvent.conferenceData,
        ),
      },
      actionContext,
    );

    const startTimezone = eventTimezone(
      calEvent.startTimeZone,
      args.start,
      timezoneFallback,
    );
    const url = eventDeepLink(calEvent, startTimezone);
    const conferenceLink = calEvent.meetingLink ?? extractVideoLink(calEvent);
    const detail = eventChangeDetail(
      calEvent,
      args,
      locale,
      [
        conferenceLink && !calEvent.location?.includes(conferenceLink)
          ? conferenceLink
          : undefined,
        videoConferenceWarning,
      ],
      timezoneFallback,
    );
    return {
      ...calEvent,
      change: {
        verb: "created",
        kind: "calendar-event",
        title: eventChangeTitle(calEvent),
        ...(detail ? { detail } : {}),
        ...(url ? { url } : {}),
      },
    };
  },
  link: ({ result }) => {
    if (!result || typeof result !== "object") return null;
    const evt = result as {
      id?: string;
      start?: string;
      startTimeZone?: string;
      change?: { url?: string };
    };
    if (!evt.id || !evt.start) return null;
    const url =
      evt.change?.url ??
      eventDeepLink({
        id: evt.id,
        start: evt.start,
        startTimeZone: evt.startTimeZone,
      });
    if (!url) return null;
    return {
      url,
      label: "Open event in Calendar",
      view: "calendar",
    };
  },
});
