import type { ParticipantPhoto } from "./participant-photo.js";
export const CALENDAR_VIEW_MODES = [
  "day",
  "week",
  "month",
  "days-1",
  "days-2",
  "days-3",
  "days-4",
  "days-5",
  "days-6",
  "days-7",
  "days-8",
  "days-9",
  "days-10",
  "days-11",
  "days-12",
  "days-13",
  "days-14",
  "days-15",
  "days-16",
  "days-17",
  "days-18",
  "days-19",
  "days-20",
  "days-21",
  "days-22",
  "days-23",
  "days-24",
  "days-25",
  "days-26",
  "days-27",
  "days-28",
  "days-29",
  "days-30",
  "days-31",
] as const;

export type CalendarStandardViewMode = "day" | "week" | "month";
export type CalendarDayCount =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18
  | 19
  | 20
  | 21
  | 22
  | 23
  | 24
  | 25
  | 26
  | 27
  | 28
  | 29
  | 30
  | 31;
export type CalendarDayCountViewMode = `days-${CalendarDayCount}`;
export type CalendarViewMode = (typeof CALENDAR_VIEW_MODES)[number];

export const CALENDAR_COLORS = [
  "red",
  "coral",
  "orange",
  "yellow",
  "lime",
  "grass",
  "green",
  "mint",
  "blue",
  "sapphire",
  "indigo",
  "violet",
  "purple",
  "pink",
  "blush",
  "brown",
  "gray",
] as const;

export type CalendarColor = (typeof CALENDAR_COLORS)[number];

export type { GoogleEventColorId } from "./event-colors.js";

export type CalendarProvider = "local" | "google_calendar";

export type CalendarConnectionState =
  | "connected"
  | "not_connected"
  | "needs_grant"
  | "needs_reauth"
  | "error"
  | "disabled"
  | "checking";

export interface CalendarSource {
  id: string;
  name: string;
  color: CalendarColor;
  providerCalendarColor?: string | undefined;
  visible: boolean;
  visibilityGroup?: "regular" | "participant";
  provider?: CalendarProvider;
  connectionId?: string;
  accountLabel?: string | null;
  connectionStatus?: CalendarConnectionState;
  providerCalendarId?: string;
  providerBackgroundColor?: string;
  accessRole?: "owner" | "writer" | "reader" | "freeBusyReader";
  readOnly?: boolean;
  timeZone?: string;
  primary?: boolean;
  referenceFixture?: true;
  /**
 * The account this calendar belongs to, when it is address-shaped. Google's own primary calendar id IS
 * the account address, so a machine consumer (a QA guard, a sync job) can answer "is this the user's own
 * primary?" from the response instead of inferring it from a composite id.
 */
  email?: string;
  hidden?: boolean;
  /** Removed from the calendar list; the provider calendar still exists. */
  removedFromList?: boolean;
  mergedCalendarIds?: string[];
  defaultReminders?: CalendarEventReminder[];
}

export type CalendarEventResponseStatus =
  | "accepted"
  | "declined"
  | "tentative"
  | "needsAction";

export interface CalendarEventAttendeeInput {
  email: string;
  displayName?: string;
  optional?: boolean;
  responseStatus?: CalendarEventResponseStatus;
}

export interface CalendarEventAttendee extends CalendarEventAttendeeInput {
  readonly participantPhoto?: ParticipantPhoto;
  comment?: string;
  organizer?: boolean;
  self?: boolean;
  resource?: boolean;
}

export interface CalendarEventReminder {
  method: "popup" | "email";
  minutes: number;
}

export type CalendarEventConferenceAction = "create_google_meet" | "remove";

export type CalendarConferenceProvider =
  | "doxy_me"
  | "google_meet"
  | "zoom"
  | "microsoft_teams"
  | "webex"
  | "whereby";

export interface CalendarEventConferenceLink {
  provider: CalendarConferenceProvider;
  url: string;
}

export type CalendarEventGuestUpdateMode = "all" | "externalOnly" | "none";

export type CalendarEventCreateType = "birthday" | "focusTime" | "outOfOffice";

/**
 * A type change on an EXISTING event: the same status types plus "default", which turns a focus-time
 * or out-of-office event back into a normal one. A birthday is built by the create path only, so it
 * is deliberately absent here.
 */
export type CalendarEventUpdateType = CalendarEventCreateType | "default";
export type CalendarEventAutoDeclineMode =
  | "declineNone"
  | "declineAllConflictingInvitations"
  | "declineOnlyNewConflictingInvitations";

export type CalendarEventBlockDetails = "include-details" | "busy-only";

export interface CalendarEventBlock {
  calendarId: string;
  details: CalendarEventBlockDetails;
}

export interface CalendarEvent {
  id: string;
  providerEventId?: string;
  calendarId: string;
  title: string;
  titleMissing?: boolean;
  startAt: string;
  endAt: string;
  endTimeUnspecified?: boolean;
  allDay: boolean;
  location: string;
  description: string;
  calendarName: string;
  calendarColor: CalendarColor;
  providerCalendarColor?: string;
  calendarVisible: boolean;
  blockedOnCalendars?: CalendarEventBlock[];
  provider?: CalendarProvider;
  connectionId?: string;
  accountLabel?: string | null;
  connectionStatus?: CalendarConnectionState;
  accessRole?: "owner" | "writer" | "reader" | "freeBusyReader";
  readOnly?: boolean;
  startDate?: string | undefined;
  endDate?: string | undefined;
  startTimeZone?: string;
  endTimeZone?: string;
  htmlLink?: string;
  organizerSelf?: boolean;
  organizerPresent?: boolean;
  organizerEmail?: string;
  organizerDisplayName?: string;
  createdBy?: string;
  calendarEventUid?: string | null;
  status?: "confirmed" | "tentative" | "cancelled";
  visibility?: "default" | "public" | "private" | "confidential";
  transparency?: "opaque" | "transparent";
  eventType?:
    | "default"
    | "birthday"
    | "focusTime"
    | "fromGmail"
    | "outOfOffice"
    | "workingLocation";
  autoDeclineMode?: CalendarEventAutoDeclineMode;
  colorId?: string | null;
  /**
 * Set on the synthetic chip drawn for an availability hold. Holds live in the hold-group store,
 * not in a calendar provider, so a consumer that writes events must skip anything carrying this.
 */
  holdGroupId?: string | null;
  /** The hold's group title, so the chip and its menu can name the availability. */
  holdGroupTitle?: string | null;
  hangoutLink?: string;
  conferenceData?: {
    entryPoints?: Array<{
      entryPointType: string;
      uri: string;
      label?: string;
      meetingCode?: string;
      password?: string;
      passcode?: string;
      pin?: string;
    }>;
    conferenceSolution?: { name: string; iconUri?: string };
    createRequestStatus?: "pending" | "success" | "failure";
  };
  conferenceLinks?: CalendarEventConferenceLink[];
  pendingWrite?: {
    id: string;
    status: "queued" | "running" | "uncertain";
  };
  remindersUseDefault?: boolean;
  reminders?: CalendarEventReminder[];
  recurrence?: string[];
  recurringEventId?: string;
  originalStartAt?: string;
  responseStatus?: CalendarEventResponseStatus | undefined;
  /** True when the returned guest list is incomplete. */
  attendeesOmitted?: boolean;
  attendees?: CalendarEventAttendee[] | undefined;
  attachments?: Array<{ url: string; title: string }> | undefined;
  guestsCanModify?: boolean;
  guestsCanInviteOthers?: boolean;
  guestsCanSeeOtherGuests?: boolean;
}

export const DEFAULT_CALENDAR_EVENT_LIMIT = 500;

export interface CalendarPayload {
  providerPaused?:
    | { storedAt: string; retryAfterMs?: number }
    | { storedAt?: never; retryAfterMs: number };
  calendars: CalendarSource[];
  events: CalendarEvent[];
  eventReadIssues?: {
    unreadableEvents?: number;
    unreadableConferenceLinks?: number;
    unreadableAttachments?: number;
    pendingWritesTruncated?: true;
  };
  range: { from: string | null; to: string | null };
  coverage?: { complete: boolean };
  awaitingRead?: boolean;
  googleCalendar?: {
    status: CalendarConnectionState;
    connected: boolean;
  };
}

export type CalendarDeletedSeries = {
  calendarId: string;
  recurringEventId: string;
  eventId: string;
};

export type CalendarTruncatedSeries = CalendarDeletedSeries & {
  fromOriginalStartAt: string;
  recurrence: string[];
};
export type CalendarEventDeletionResult =
  | { alreadyDeleted: true }
  | { deletedSeries: CalendarDeletedSeries }
  | { truncatedSeries: CalendarTruncatedSeries };
