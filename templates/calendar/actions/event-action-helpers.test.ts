import { describe, expect, it, vi } from "vitest";

const getAuthStatusMock = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/server", () => ({
  getRequestOrgId: () => undefined,
  getRequestUserEmail: () => "test@example.com",
}));

vi.mock("../server/lib/google-calendar.js", () => ({
  getAuthStatus: getAuthStatusMock,
}));

import { createGoogleAccountEventId } from "../shared/google-calendar-sources";
import {
  buildStatusEventFields,
  googleEventResultId,
  ensureOrganizerInAttendees,
  normalizeAttendees,
  normalizeGoogleEventId,
  normalizeCreateEventInput,
  resolveBulkGoogleEventAccountEmail,
  resolveGoogleEventAccountEmail,
  validateEventTimeOrder,
  validateStatusEventTiming,
  resolveOwnedAccountEmail,
} from "./event-action-helpers";

describe("normalizeGoogleEventId", () => {
  it("unwraps a multi-account event identity for provider mutations", () => {
    const id = createGoogleAccountEventId({
      accountEmail: "owner@example.com",
      googleEventId: "provider-event-id",
    });

    expect(normalizeGoogleEventId(id)).toBe("provider-event-id");
    expect(resolveGoogleEventAccountEmail(id, undefined)).toBe(
      "owner@example.com",
    );
    expect(() =>
      resolveGoogleEventAccountEmail(id, "different@example.com"),
    ).toThrow("does not match");

    const otherId = createGoogleAccountEventId({
      accountEmail: "other@example.com",
      googleEventId: "provider-event-id",
    });
    expect(() =>
      resolveBulkGoogleEventAccountEmail([id, otherId], undefined),
    ).toThrow("one Google account");
    expect(() =>
      resolveBulkGoogleEventAccountEmail(
        [id, "google-other"],
        "owner@example.com",
      ),
    ).toThrow("cannot mix");
    expect(googleEventResultId(id, "replacement-id", "other@example.com")).toBe(
      createGoogleAccountEventId({
        accountEmail: "other@example.com",
        googleEventId: "replacement-id",
      }),
    );
  });
});

describe("resolveOwnedAccountEmail", () => {
  it("accepts a connected secondary account beneath the signed-in owner", async () => {
    getAuthStatusMock.mockResolvedValue({
      accounts: [
        { email: "owner@example.com" },
        { email: "secondary@example.com" },
      ],
    });

    await expect(
      resolveOwnedAccountEmail("secondary@example.com", "owner@example.com"),
    ).resolves.toBe("secondary@example.com");
  });

  it("rejects missing or ambiguous account choices", async () => {
    getAuthStatusMock.mockResolvedValue({
      accounts: [
        { email: "owner@example.com" },
        { email: "secondary@example.com" },
      ],
    });

    await expect(
      resolveOwnedAccountEmail(undefined, "owner@example.com"),
    ).rejects.toThrow("Multiple Google Calendar accounts are connected");
    await expect(
      resolveOwnedAccountEmail("missing@example.com", "owner@example.com"),
    ).rejects.toThrow("Account not owned by current user");
  });
});

describe("normalizeAttendees", () => {
  it("reads comma, space and semicolon separated emails", () => {
    expect(
      normalizeAttendees("a@example.com, b@example.com;c@example.com d"),
    ).toEqual([
      { email: "a@example.com" },
      { email: "b@example.com" },
      { email: "c@example.com" },
    ]);
  });

  it("reads a JSON array of attendee objects sent as a string", () => {
    expect(
      normalizeAttendees(
        '[{"email":"guest@example.com","displayName":"Agent Two"}]',
      ),
    ).toEqual([{ email: "guest@example.com", displayName: "Agent Two" }]);
  });

  it("reads a JSON array of emails and a single JSON object", () => {
    expect(normalizeAttendees(' ["a@example.com", "b@example.com"] ')).toEqual([
      { email: "a@example.com" },
      { email: "b@example.com" },
    ]);
    expect(
      normalizeAttendees('{"email":"a@example.com","optional":true}'),
    ).toEqual([{ email: "a@example.com", optional: true }]);
  });

  it("splits text that only looks like JSON", () => {
    expect(normalizeAttendees("{not json} a@example.com")).toEqual([
      { email: "a@example.com" },
    ]);
  });

  it("drops JSON entries without an email", () => {
    expect(
      normalizeAttendees('[{"displayName":"No email"},"a@example.com",3]'),
    ).toEqual([{ email: "a@example.com" }]);
  });
});

describe("ensureOrganizerInAttendees", () => {
  it("leaves empty or solo events unchanged", () => {
    expect(ensureOrganizerInAttendees(undefined, "host@example.com")).toBe(
      undefined,
    );
    expect(ensureOrganizerInAttendees([], "host@example.com")).toEqual([]);
  });

  it("prepends the organizer when guests are invited without them", () => {
    expect(
      ensureOrganizerInAttendees(
        [{ email: "guest@example.com" }],
        "host@example.com",
      ),
    ).toEqual([
      {
        email: "host@example.com",
        organizer: true,
        self: true,
        responseStatus: "accepted",
      },
      { email: "guest@example.com" },
    ]);
  });

  it("marks an existing organizer entry as self/accepted", () => {
    expect(
      ensureOrganizerInAttendees(
        [
          { email: "HOST@example.com", displayName: "Host" },
          { email: "guest@example.com" },
        ],
        "host@example.com",
      ),
    ).toEqual([
      {
        email: "HOST@example.com",
        displayName: "Host",
        organizer: true,
        self: true,
        responseStatus: "accepted",
      },
      { email: "guest@example.com" },
    ]);
  });
});
describe("buildStatusEventFields", () => {
  it("creates native out-of-office fields", () => {
    expect(buildStatusEventFields({ eventType: "outOfOffice" })).toEqual({
      eventType: "outOfOffice",
      transparency: "opaque",
      outOfOfficeProperties: {
        autoDeclineMode: "declineNone",
        declineMessage: undefined,
      },
    });
  });

  it("preserves an explicit decline-all mode and its default message", () => {
    expect(
      buildStatusEventFields({
        eventType: "outOfOffice",
        autoDeclineMode: "declineAllConflictingInvitations",
      }),
    ).toMatchObject({
      outOfOfficeProperties: {
        autoDeclineMode: "declineAllConflictingInvitations",
        declineMessage: "Declined because I am out of office",
      },
    });
  });

  it("preserves explicit out-of-office decline settings", () => {
    expect(
      buildStatusEventFields({
        eventType: "outOfOffice",
        autoDeclineMode: "declineOnlyNewConflictingInvitations",
        declineMessage: "I will reply when I return.",
      }),
    ).toMatchObject({
      outOfOfficeProperties: {
        autoDeclineMode: "declineOnlyNewConflictingInvitations",
        declineMessage: "I will reply when I return.",
      },
    });
  });

  it("omits a decline message when invitations will not be declined", () => {
    expect(
      buildStatusEventFields({
        eventType: "outOfOffice",
        autoDeclineMode: "declineNone",
        declineMessage: "This should not be sent.",
      }),
    ).toMatchObject({
      outOfOfficeProperties: {
        autoDeclineMode: "declineNone",
        declineMessage: undefined,
      },
    });
  });

  it("creates native focus-time fields", () => {
    expect(buildStatusEventFields({ eventType: "focusTime" })).toEqual({
      eventType: "focusTime",
      transparency: "opaque",
      focusTimeProperties: {
        autoDeclineMode: "declineNone",
        chatStatus: "doNotDisturb",
      },
    });
  });

  it("creates native working-location fields", () => {
    expect(
      buildStatusEventFields({
        eventType: "workingLocation",
        workingLocationType: "homeOffice",
        title: "WFH",
      }),
    ).toEqual({
      eventType: "workingLocation",
      transparency: "transparent",
      visibility: "public",
      workingLocationProperties: {
        type: "homeOffice",
        homeOffice: {},
      },
    });
  });

  it("creates labeled office working-location fields", () => {
    expect(
      buildStatusEventFields({
        eventType: "workingLocation",
        workingLocationType: "officeLocation",
        workingLocationLabel: "Pier 57",
      }),
    ).toMatchObject({
      transparency: "transparent",
      visibility: "public",
      workingLocationProperties: {
        type: "officeLocation",
        officeLocation: { label: "Pier 57" },
      },
    });
  });

  it("creates unlabeled office working-location fields without a placeholder name", () => {
    expect(
      buildStatusEventFields({
        eventType: "workingLocation",
        workingLocationType: "officeLocation",
      }),
    ).toMatchObject({
      workingLocationProperties: {
        type: "officeLocation",
        officeLocation: {},
      },
    });
  });

  it("creates Other working-location fields from workingLocationLabel", () => {
    expect(
      buildStatusEventFields({
        eventType: "workingLocation",
        workingLocationType: "customLocation",
        workingLocationLabel: "Church",
        location: "",
        title: "",
      }),
    ).toMatchObject({
      workingLocationProperties: {
        type: "customLocation",
        customLocation: { label: "Church" },
      },
    });
  });

  it("rejects Other working locations without a name", () => {
    expect(() =>
      buildStatusEventFields({
        eventType: "workingLocation",
        workingLocationType: "customLocation",
        location: "",
        title: "",
      }),
    ).toThrow("Other working locations require a name");
  });
});

describe("normalizeCreateEventInput", () => {
  it.each(["", "   "])("treats blank timezone %j as absent", (timezone) => {
    expect(
      normalizeCreateEventInput(
        {
          title: "Meeting",
          start: "2026-11-04T10:00:00",
          end: "2026-11-04T11:00:00",
          startTimeZone: timezone,
          endTimeZone: timezone,
        },
        "Asia/Kolkata",
      ),
    ).toMatchObject({
      start: "2026-11-04T04:30:00.000Z",
      end: "2026-11-04T05:30:00.000Z",
      startTimeZone: "Asia/Kolkata",
      endTimeZone: "Asia/Kolkata",
    });
  });

  it("preserves seconds and milliseconds in each event timezone", () => {
    expect(
      normalizeCreateEventInput({
        title: "Precise event",
        start: "2026-08-19T09:00:05.123",
        end: "2026-08-19 16:00:06.9",
        startTimeZone: "America/New_York",
        endTimeZone: "Europe/Warsaw",
      }),
    ).toMatchObject({
      start: "2026-08-19T13:00:05.123Z",
      end: "2026-08-19T14:00:06.900Z",
    });
  });

  it("orders events using their full millisecond precision", () => {
    expect(
      normalizeCreateEventInput(
        {
          title: "Short event",
          start: "2026-08-19T09:00:05.123",
          end: "2026-08-19T09:00:05.124",
        },
        "America/New_York",
      ),
    ).toMatchObject({
      start: "2026-08-19T13:00:05.123Z",
      end: "2026-08-19T13:00:05.124Z",
    });
  });

  it.each([
    ["2026-02-30T09:00:00", "calendar date"],
    ["2026-13-01T09:00:00", "month"],
    ["2026-01-01T24:00:00", "hour"],
    ["2026-01-01T09:60:00", "minute"],
    ["2026-01-01T09:00:60", "second"],
    ["2026-01-01T09:00:00.1234", "sub-millisecond precision"],
    ["2026-01-01 9:00", "malformed clock"],
    ["2026-01-01T09:00:00.", "empty fraction"],
  ])("rejects invalid zoneless %s (%s)", (start) => {
    expect(() =>
      normalizeCreateEventInput(
        { title: "Invalid", start, end: "2027-01-01T00:00:00Z" },
        "America/New_York",
      ),
    ).toThrow(/Invalid event start/);
  });

  it.each([
    ["2026-03-08T02:30:15.321", "2026-03-08T07:30:15.321Z"],
    ["2026-11-01T01:30:15.321", "2026-11-01T05:30:15.321Z"],
    ["1969-01-01T09:30:15.321", "1969-01-01T14:30:15.321Z"],
  ])("keeps fractional precision through DST for %s", (start, expected) => {
    expect(
      normalizeCreateEventInput({
        title: "DST event",
        start,
        end: "2026-12-01T00:00:00Z",
        startTimeZone: "America/New_York",
      }).start,
    ).toBe(expected);
  });

  it("validates zoneless inputs even without an event timezone", () => {
    expect(() =>
      normalizeCreateEventInput({
        title: "Invalid",
        start: "2026-02-30T09:00:00",
        end: "2026-03-01T10:00:00Z",
      }),
    ).toThrow(/Invalid event start/);
    expect(() =>
      normalizeCreateEventInput({
        title: "Invalid",
        start: "2026-01-01T09:00:00Z",
        end: "2026-01-01 9:00",
      }),
    ).toThrow(/Invalid event end/);
  });

  it("preserves leap-day seconds and explicit offset timestamps", () => {
    expect(
      normalizeCreateEventInput({
        title: "Leap day",
        start: "2024-02-29T09:00:59",
        end: "2024-02-29T10:00:05.450-05:00",
        startTimeZone: "America/New_York",
      }),
    ).toMatchObject({
      start: "2024-02-29T14:00:59.000Z",
      end: "2024-02-29T15:00:05.450Z",
    });
  });

  it("rejects a timed event that ends at or before its start", () => {
    expect(() =>
      normalizeCreateEventInput({
        title: "Standup",
        start: "2026-07-06T13:30:00.000Z",
        end: "2026-07-06T09:30:00.000Z",
      }),
    ).toThrow("Event end must be after its start.");
    expect(() =>
      normalizeCreateEventInput({
        title: "Standup",
        start: "2026-07-06T13:30:00.000Z",
        end: "2026-07-06T13:30:00.000Z",
      }),
    ).toThrow("Event end must be after its start.");
  });

  it("defaults the OOO title and translates one inclusive date into timed bounds", () => {
    expect(
      normalizeCreateEventInput({
        eventType: "outOfOffice",
        start: "2026-07-31",
        end: "2026-07-31",
        startTimeZone: "America/Indiana/Indianapolis",
        fullDay: true,
      }),
    ).toEqual({
      title: "Out of office",
      start: "2026-07-31T04:00:00.000Z",
      end: "2026-08-01T04:00:00.000Z",
      startTimeZone: "America/Indiana/Indianapolis",
      endTimeZone: "America/Indiana/Indianapolis",
      allDay: false,
    });
  });

  it("uses the inclusive end date and preserves local midnight across DST", () => {
    expect(
      normalizeCreateEventInput({
        title: "Winter break",
        eventType: "outOfOffice",
        start: "2026-10-31",
        end: "2026-11-01",
        startTimeZone: "America/New_York",
        fullDay: true,
      }),
    ).toMatchObject({
      title: "Winter break",
      start: "2026-10-31T04:00:00.000Z",
      end: "2026-11-02T05:00:00.000Z",
      allDay: false,
    });
  });

  it("normalizes full-day OOO across a skipped local midnight", () => {
    expect(
      normalizeCreateEventInput({
        eventType: "outOfOffice",
        start: "2026-09-06",
        end: "2026-09-06",
        startTimeZone: "America/Santiago",
        fullDay: true,
      }),
    ).toMatchObject({
      start: "2026-09-06T04:00:00.000Z",
      end: "2026-09-07T03:00:00.000Z",
      allDay: false,
    });
  });

  it("requires dates in order and an explicit timezone for full-day OOO", () => {
    expect(() =>
      normalizeCreateEventInput({
        eventType: "outOfOffice",
        start: "2026-08-02",
        end: "2026-08-01",
        startTimeZone: "America/New_York",
        fullDay: true,
      }),
    ).toThrow("end date must be on or after");
    expect(() =>
      normalizeCreateEventInput({
        eventType: "outOfOffice",
        start: "2026-08-01",
        end: "2026-08-01",
        fullDay: true,
      }),
    ).toThrow("require an IANA timezone");
    expect(() =>
      normalizeCreateEventInput({
        eventType: "outOfOffice",
        start: "2026-02-30",
        end: "2026-02-30",
        startTimeZone: "America/New_York",
        fullDay: true,
      }),
    ).toThrow("valid YYYY-MM-DD dates");
  });

  it("rejects timed values masquerading as full-day semantics", () => {
    expect(() =>
      normalizeCreateEventInput({
        eventType: "outOfOffice",
        start: "2026-08-01T09:00:00-04:00",
        end: "2026-08-01T17:00:00-04:00",
        startTimeZone: "America/New_York",
        fullDay: true,
      }),
    ).toThrow("require valid YYYY-MM-DD dates");
  });

  it("rejects fullDay for non-OOO events", () => {
    expect(() =>
      normalizeCreateEventInput({
        title: "Ordinary event",
        eventType: "default",
        start: "2026-08-01T09:00:00-04:00",
        end: "2026-08-01T17:00:00-04:00",
        fullDay: true,
      }),
    ).toThrow("only supported for out-of-office events");
  });

  it("rejects a civil date skipped entirely by its timezone", () => {
    expect(() =>
      normalizeCreateEventInput({
        eventType: "outOfOffice",
        start: "2011-12-30",
        end: "2011-12-30",
        startTimeZone: "Pacific/Apia",
        fullDay: true,
      }),
    ).toThrow("at least one valid local instant");
  });

  it("continues to require a title for ordinary events", () => {
    expect(() =>
      normalizeCreateEventInput({
        eventType: "default",
        start: "2026-08-01T13:00:00.000Z",
        end: "2026-08-01T14:00:00.000Z",
      }),
    ).toThrow("Event title is required");
  });

  it("allows titleless all-day working locations with exclusive date bounds", () => {
    expect(
      normalizeCreateEventInput({
        eventType: "workingLocation",
        start: "2026-08-10",
        end: "2026-08-15",
        allDay: true,
      }),
    ).toEqual({
      title: "",
      start: "2026-08-10",
      end: "2026-08-15",
      startTimeZone: undefined,
      endTimeZone: undefined,
      allDay: true,
    });
  });
});

describe("validateStatusEventTiming", () => {
  it("rejects all-day out-of-office and focus-time events", () => {
    const args = {
      allDay: true,
      start: "2026-07-06",
      end: "2026-07-07",
    };

    expect(() =>
      validateStatusEventTiming({ ...args, eventType: "outOfOffice" }),
    ).toThrow("Out of office and focus time events must be timed.");
    expect(() =>
      validateStatusEventTiming({ ...args, eventType: "focusTime" }),
    ).toThrow("Out of office and focus time events must be timed.");
  });

  it("allows single-day all-day working locations", () => {
    expect(() =>
      validateStatusEventTiming({
        eventType: "workingLocation",
        allDay: true,
        start: "2026-07-06",
        end: "2026-07-07",
      }),
    ).not.toThrow();
  });

  it("allows single-day all-day working locations from ISO datetimes", () => {
    expect(() =>
      validateStatusEventTiming({
        eventType: "workingLocation",
        allDay: true,
        start: "2026-07-06T04:00:00.000Z",
        end: "2026-07-07T04:00:00.000Z",
      }),
    ).not.toThrow();
  });

  it("allows multi-day all-day working locations", () => {
    expect(() =>
      validateStatusEventTiming({
        eventType: "workingLocation",
        allDay: true,
        start: "2026-07-06",
        end: "2026-07-11",
      }),
    ).not.toThrow();
  });

  it("rejects empty all-day working-location ranges", () => {
    expect(() =>
      validateStatusEventTiming({
        eventType: "workingLocation",
        allDay: true,
        start: "2026-07-06",
        end: "2026-07-06",
      }),
    ).toThrow("end date must be after");
  });
});

describe("validateEventTimeOrder", () => {
  it("rejects a timed event that ends before it starts", () => {
    expect(() =>
      validateEventTimeOrder({
        start: "2026-07-06T13:30:00.000Z",
        end: "2026-07-06T09:30:00.000Z",
      }),
    ).toThrow("Event end must be after its start");
  });

  it("rejects a zero-length timed event", () => {
    expect(() =>
      validateEventTimeOrder({
        start: "2026-07-06T13:30:00.000Z",
        end: "2026-07-06T13:30:00.000Z",
      }),
    ).toThrow("Event end must be after its start");
  });

  it("allows a normal timed event", () => {
    expect(() =>
      validateEventTimeOrder({
        start: "2026-07-06T13:30:00.000Z",
        end: "2026-07-06T14:00:00.000Z",
      }),
    ).not.toThrow();
  });

  it("allows a timed event that crosses midnight", () => {
    expect(() =>
      validateEventTimeOrder({
        start: "2026-07-06T23:30:00.000Z",
        end: "2026-07-07T00:30:00.000Z",
      }),
    ).not.toThrow();
  });

  it("leaves explicit all-day spans to the status-event rules", () => {
    expect(() =>
      validateEventTimeOrder({
        allDay: true,
        start: "2026-07-06",
        end: "2026-07-06",
      }),
    ).not.toThrow();
  });

  it("orders date-only bounds instead of waving them through", () => {
    expect(() =>
      validateEventTimeOrder({ start: "2026-07-08", end: "2026-07-06" }),
    ).toThrow("Event end must be after its start");
    expect(() =>
      validateEventTimeOrder({ start: "2026-07-06", end: "2026-07-06" }),
    ).toThrow("Event end must be after its start");
    expect(() =>
      validateEventTimeOrder({ start: "2026-07-06", end: "2026-07-07" }),
    ).not.toThrow();
  });

  it("orders a date-only bound against an instant bound", () => {
    expect(() =>
      validateEventTimeOrder({
        allDay: false,
        start: "2026-07-08",
        end: "2026-07-06T10:00:00.000Z",
      }),
    ).toThrow("Event end must be after its start");
  });

  it("fails loudly on an unparseable bound instead of passing it through", () => {
    expect(() =>
      validateEventTimeOrder({ start: "not-a-time", end: "also-not-a-time" }),
    ).toThrow("must be valid timestamps");
  });
});
