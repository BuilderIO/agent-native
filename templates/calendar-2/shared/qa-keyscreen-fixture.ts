export const QA_KEYSCREEN_EMAIL = "qa-fleet@builder.io";

export const QA_KEYSCREEN_TIME_ZONE = "America/Los_Angeles";

export const QA_KEYSCREEN_ROUTE = "/?date=2026-11-18&view=week";

export const QA_KEYSCREEN_WAIT_SELECTOR = "[data-event-chip-key]";

export function isQaKeyscreenEmail(
  email: string | null | undefined,
  allowLocalDevelopment = false,
): boolean {
  const value = email?.trim().toLowerCase();
  return (
    value === QA_KEYSCREEN_EMAIL ||
    /^qa-fleet-\d+@[a-z0-9.-]+\.mailosaur\.net$/.test(value ?? "") ||
    (allowLocalDevelopment && value === "dev@local.test")
  );
}

export type KeyscreenReferenceEvent =
  | { kind: "timed"; title: string; day: number; start: string; end: string }
  | { kind: "allDay"; title: string; day: number; days: number };

export type KeyscreenFakeEvent = {
  id: string;
  summary: string;
  start: { dateTime: string; timeZone: string } | { date: string };
  end: { dateTime: string; timeZone: string } | { date: string };
};

const PACIFIC_OFFSET_MS = 8 * 3_600_000;
const utcDay = (day: number, monthOffset = 0) =>
  new Date(Date.UTC(2026, 10 + monthOffset, day)).toISOString().slice(0, 10);
const wallClock = (day: number, time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(Date.UTC(2026, 10, day, hours, minutes) + PACIFIC_OFFSET_MS)
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z");
};

export function keyscreenFakeEvents(
  reference: readonly KeyscreenReferenceEvent[],
): KeyscreenFakeEvent[] {
  return reference.map((event, index) => {
    const id = `qa-keyscreen-${index}`;
    if (event.kind === "allDay")
      return {
        id,
        summary: event.title,
        start: { date: utcDay(event.day) },
        end: { date: utcDay(event.day + event.days) },
      };
    return {
      id,
      summary: event.title,
      start: {
        dateTime: wallClock(event.day, event.start),
        timeZone: QA_KEYSCREEN_TIME_ZONE,
      },
      end: {
        dateTime: wallClock(event.day, event.end),
        timeZone: QA_KEYSCREEN_TIME_ZONE,
      },
    };
  });
}

export const QA_KEYSCREEN_PTO_CALENDAR_ID = "qa-cal-shared-pto";
export const QA_KEYSCREEN_HOLIDAY_CALENDAR_ID = "qa-cal-holidays";

export type KeyscreenEventPlacement = {
  calendar: "primary" | "pto" | "holidays";
  extra?: Record<string, unknown>;
};

const PTO_EVENT = /^QA PTO fixture/;

type InviteResponseStatus =
  | "accepted"
  | "declined"
  | "tentative"
  | "needsAction";

const SELF_DISPLAY_NAME = "Agent-Native QA Fleet Test";
const INVITE_ORGANIZER = {
  email: "qa-shared-pto@builder.io",
  displayName: "QA Shared PTO",
};

type EventDetails = {
  location?: string;
  description?: string;
  attachments?: Array<{ fileUrl: string; title: string }>;
  transparency?: "transparent" | "opaque";
  visibility?: "default" | "public" | "private" | "confidential";
};

const EVENT_DETAILS: Record<string, EventDetails> = {
  "Thanksgiving Day": {
    description: "Public holiday",
    transparency: "transparent",
    visibility: "public",
  },
  "Black Friday": {
    description: "Observance",
    transparency: "transparent",
    visibility: "public",
  },
  "QA unanswered invite fixture": {
    location: "https://meet.google.com/qa-invite-fix",
  },
  "CSWAT S2a organizer address": {
    location: "1 Market St, San Francisco, CA 94105",
  },
  "CSWAT S2b organizer agenda file": {
    description: "Agenda for the review",
    attachments: [
      {
        fileUrl: "https://docs.google.com/document/d/cswat-agenda-doc",
        title: "CSWAT agenda doc",
      },
    ],
  },
  "CSWAT organizer meet guests": {
    location: "https://meet.google.com/yws-kxgs-vqn",
  },
  "SWATFIX invite files": {
    location: "1 Market St, San Francisco, CA 94105",
    description: "Agenda attached.",
    attachments: [
      {
        fileUrl: "https://docs.google.com/document/d/swatfix-agenda",
        title: "SWATFIX agenda",
      },
    ],
  },
  "CSWAT S2l past event": { location: "Conference room 4" },
};

function invitedParticipants(
  selfEmail: string,
  responseStatus: InviteResponseStatus,
  extraGuests: Array<{
    email: string;
    displayName?: string;
    responseStatus?: InviteResponseStatus;
  }> = [],
): Record<string, unknown> {
  return {
    attendees: [
      { ...INVITE_ORGANIZER, organizer: true, responseStatus: "accepted" },
      ...extraGuests,
      {
        email: selfEmail,
        displayName: SELF_DISPLAY_NAME,
        self: true,
        responseStatus,
      },
    ],
    organizer: { ...INVITE_ORGANIZER },
  };
}

function participantExtra(
  title: string,
  selfEmail: string,
): Record<string, unknown> {
  switch (title) {
    case "QA unanswered invite fixture":
      return invitedParticipants(selfEmail, "needsAction");
    case "CSWAT S2e invited accepted":
      return invitedParticipants(selfEmail, "accepted");
    case "SWATFIX invite files":
      return invitedParticipants(selfEmail, "declined", [
        { email: "sewell.steve@gmail.com", responseStatus: "needsAction" },
      ]);
    case "CSWAT S2g invited maybe":
      return invitedParticipants(selfEmail, "tentative");
    case "SWATFIX invite recurring":
      return invitedParticipants(selfEmail, "needsAction");
    case "CSWAT organizer meet guests":
      return {
        attendees: [
          { email: "sewell.steve@gmail.com", responseStatus: "needsAction" },
          {
            email: "steve@builder.io",
            displayName: "Steve Sewell",
            responseStatus: "needsAction",
          },
        ],
        organizer: { email: selfEmail, displayName: SELF_DISPLAY_NAME },
      };
    default:
      return {};
  }
}

export function keyscreenEventPlacement(
  title: string,
  selfEmail: string = QA_KEYSCREEN_EMAIL,
): KeyscreenEventPlacement {
  const extra = {
    ...EVENT_DETAILS[title],
    ...participantExtra(title, selfEmail),
  };
  const calendar =
    title === "Thanksgiving Day" || title === "Black Friday"
      ? "holidays"
      : PTO_EVENT.test(title) || title === "QA accepted fixture"
        ? "pto"
        : "primary";
  return Object.keys(extra).length ? { calendar, extra } : { calendar };
}
