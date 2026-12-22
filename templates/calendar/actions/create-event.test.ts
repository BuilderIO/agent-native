import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  createEventMock,
  getAuthStatusMock,
  getUserSettingMock,
  resolveUserLocaleMock,
  isConnectedMock,
  prepareZoomMeetingPatchMock,
} = vi.hoisted(() => ({
  createEventMock: vi.fn(),
  getAuthStatusMock: vi.fn(),
  getUserSettingMock: vi.fn(),
  resolveUserLocaleMock: vi.fn(),
  isConnectedMock: vi.fn(),
  prepareZoomMeetingPatchMock: vi.fn(),
}));

vi.mock("@agent-native/core/event-bus", () => ({
  emit: vi.fn(),
  registerEvent: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  buildDeepLink: vi.fn(
    ({ params }: { params?: Record<string, unknown> }) =>
      `https://calendar.example.test/event?date=${String(params?.date ?? "")}`,
  ),
  getRequestOrgId: vi.fn(() => undefined),
  getRequestUserEmail: vi.fn(() => "owner@example.com"),
  getRequestTimezone: vi.fn(() => undefined),
}));

vi.mock("@agent-native/core/localization/user-locale", () => ({
  resolveUserLocale: resolveUserLocaleMock,
}));

vi.mock("@agent-native/core/settings", () => ({
  getUserSetting: getUserSettingMock,
}));

vi.mock("../server/lib/event-video-conferencing.js", () => ({
  prepareZoomMeetingPatch: prepareZoomMeetingPatchMock,
  shouldAutoAddGoogleMeet: vi.fn(() => false),
}));

vi.mock("../server/lib/google-calendar.js", () => ({
  createEvent: createEventMock,
  getAuthStatus: getAuthStatusMock,
  isConnected: isConnectedMock,
}));

import {
  actionCallIntent,
  preparedCallArguments,
} from "@agent-native/core/action";
import { buildDeepLink } from "@agent-native/core/server";

import createEventAction from "./create-event";

describe("create-event placeholder repair", () => {
  const input = {
    title: "Planning",
    start: "2026-10-21T16:00:00.000Z",
    end: "2026-10-21T17:00:00.000Z",
    location: null,
    attendees: [],
    recurrence: [],
  };

  it("preserves safe empty fields alongside optional null padding", async () => {
    const intent = await actionCallIntent(createEventAction, input);
    if (!intent.valid) throw intent.error;
    expect(preparedCallArguments(intent)).toMatchObject({
      attendees: [],
      recurrence: [],
    });
    expect(preparedCallArguments(intent)).not.toHaveProperty("location");
  });

  it("refuses empty reminders alongside optional null padding", async () => {
    const intent = await actionCallIntent(createEventAction, {
      ...input,
      reminders: [],
    });
    expect(intent.valid).toBe(false);
  });
});

describe("create-event approval gate", () => {
  async function gate(args: Record<string, unknown>) {
    const needsApproval = createEventAction.needsApproval;
    if (typeof needsApproval !== "function")
      throw new Error("expected a predicate");
    const intent = await actionCallIntent(createEventAction, {
      title: "Focus time",
      start: "2026-10-21T16:00:00.000Z",
      end: "2026-10-21T17:00:00.000Z",
      ...args,
    });
    if (!intent.valid) throw intent.error;
    return needsApproval(preparedCallArguments(intent) as never);
  }

  it.each([undefined, "all", "externalOnly", "none"])(
    "does not request approval with no attendees and sendUpdates=%s",
    async (sendUpdates) => {
      for (const attendees of [undefined, [], "", "not-an-address"]) {
        expect(await gate({ attendees, sendUpdates })).toBe(false);
      }
    },
  );

  it.each([undefined, "all", "externalOnly", "none"])(
    "requires approval only when guests may be notified with sendUpdates=%s",
    async (sendUpdates) => {
      for (const attendees of [
        "guest@example.com",
        [{ email: "guest@example.com" }],
      ]) {
        expect(await gate({ attendees, sendUpdates })).toBe(
          sendUpdates !== "none",
        );
      }
    },
  );

  it("does not gate out-of-office with an omitted or declineNone mode", async () => {
    expect(await gate({ eventType: "outOfOffice", sendUpdates: "none" })).toBe(
      false,
    );
    expect(
      await gate({ eventType: "outOfOffice", autoDeclineMode: "declineNone" }),
    ).toBe(false);
  });

  it.each([
    "declineAllConflictingInvitations",
    "declineOnlyNewConflictingInvitations",
  ])("gates explicit out-of-office auto-decline mode %s", async (mode) => {
    expect(
      await gate({
        eventType: "outOfOffice",
        sendUpdates: "none",
        autoDeclineMode: mode,
      }),
    ).toBe(true);
  });
});

describe("create-event recurrence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isConnectedMock.mockResolvedValue(true);
    getAuthStatusMock.mockResolvedValue({ accounts: [] });
    getUserSettingMock.mockResolvedValue(undefined);
    resolveUserLocaleMock.mockResolvedValue("en-US");
    createEventMock.mockResolvedValue({ id: "event-123" });
  });

  it("returns a caller-readable error for a blank event title", async () => {
    await expect(
      createEventAction.run({
        title: "   ",
        start: "2026-08-17T16:00:00.000Z",
        end: "2026-08-17T16:30:00.000Z",
      }),
    ).rejects.toMatchObject({
      actionContractError: true,
      statusCode: 400,
      message: "Event title is required.",
    });
    expect(createEventMock).not.toHaveBeenCalled();
  });

  it("passes normalized recurrence rules to Google Calendar on create", async () => {
    await createEventAction.run({
      title: "Daily standup",
      start: "2026-08-17T16:00:00.000Z",
      end: "2026-08-17T16:30:00.000Z",
      recurrence: "  RRULE:FREQ=DAILY  \n",
    });

    expect(createEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        recurrence: ["RRULE:FREQ=DAILY"],
      }),
      expect.objectContaining({
        account: {
          ownerEmail: "owner@example.com",
          accountEmail: "owner@example.com",
        },
      }),
    );
  });

  it("localizes the Zoom warning without loading the client catalog", async () => {
    resolveUserLocaleMock.mockResolvedValue("de-DE");
    prepareZoomMeetingPatchMock.mockRejectedValue(
      new Error("Zoom unavailable"),
    );
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const result = await createEventAction.run({
        title: "Planning",
        start: "2026-10-03T06:30:00.000Z",
        end: "2026-10-03T06:50:00.000Z",
        startTimeZone: "America/Los_Angeles",
        addZoom: true,
      });

      expect(result.change?.detail).toContain(
        "Zoom konnte nicht hinzugefügt werden",
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("fails before creating the event when the saved locale cannot be read", async () => {
    resolveUserLocaleMock.mockRejectedValueOnce(
      new Error("Settings unavailable"),
    );

    await expect(
      createEventAction.run({
        title: "Planning",
        start: "2026-10-03T06:30:00.000Z",
        end: "2026-10-03T06:50:00.000Z",
      }),
    ).rejects.toThrow("Settings unavailable");
    expect(createEventMock).not.toHaveBeenCalled();
  });

  it("returns a record change with event-local timing and a Calendar deep link", async () => {
    const result = await createEventAction.run({
      title: "Late planning",
      start: "2026-10-03T06:30:00.000Z",
      end: "2026-10-03T06:50:00.000Z",
      startTimeZone: "America/Los_Angeles",
      location: "Conference room",
    });

    expect(result).toMatchObject({
      id: "google-event-123",
      title: "Late planning",
      change: {
        verb: "created",
        kind: "calendar-event",
        title: "Late planning",
        detail: "Oct 2, 2026 · 11:30 PM–11:50 PM PT · Conference room",
        url: "https://calendar.example.test/event?date=2026-10-02",
      },
    });
    expect(buildDeepLink).toHaveBeenCalledWith({
      app: "calendar",
      view: "calendar",
      params: { eventId: "google-event-123", date: "2026-10-02" },
    });
  });

  it("uses the exclusive end date for an all-day working location", async () => {
    const result = await createEventAction.run({
      eventType: "workingLocation",
      workingLocationType: "homeOffice",
      allDay: true,
      start: "2026-10-31",
      end: "2026-11-03",
    });

    expect(result.change).toMatchObject({
      verb: "created",
      kind: "calendar-event",
      title: "Home",
      detail: "Oct 31, 2026–Nov 2, 2026",
      url: "https://calendar.example.test/event?date=2026-10-31",
    });
  });

  it("uses the offset in timezone-less event inputs for the result card", async () => {
    const result = await createEventAction.run({
      title: "Late planning",
      start: "2026-10-03T06:30:00.000-07:00",
      end: "2026-10-03T06:50:00.000-07:00",
    });

    expect(result.change).toMatchObject({
      detail: expect.stringContaining(
        "Oct 3, 2026 · 6:30 AM–6:50 AM UTC-07:00",
      ),
      url: "https://calendar.example.test/event?date=2026-10-03",
    });
  });

  it("uses the saved Calendar timezone when an event input has no zone", async () => {
    getUserSettingMock.mockImplementation((_email: string, key: string) =>
      key === "calendar-settings"
        ? { timezone: "America/Los_Angeles" }
        : undefined,
    );

    const result = await createEventAction.run({
      title: "Planning",
      start: "2026-10-03T06:30:00.000",
      end: "2026-10-03T06:50:00.000",
    });
    expect(result.change.detail).toContain("PT");
    expect(result.change.url).toBe(
      "https://calendar.example.test/event?date=2026-10-03",
    );
  });

  it.each(["explicit", "saved"])(
    "preserves all-day calendar dates with a %s positive-offset timezone",
    async (source) => {
      getUserSettingMock.mockImplementation((_email: string, key: string) =>
        key === "calendar-settings" ? { timezone: "Asia/Kolkata" } : undefined,
      );

      const result = await createEventAction.run({
        title: "Holiday",
        allDay: true,
        start: "2026-11-04T00:00:00",
        end: "2026-11-06T00:00:00",
        ...(source === "explicit" ? { startTimeZone: "Asia/Kolkata" } : {}),
      });

      expect(createEventMock).toHaveBeenCalledWith(
        expect.objectContaining({
          allDay: true,
          start: "2026-11-04",
          end: "2026-11-06",
        }),
        expect.anything(),
      );
      expect(result.change.detail).toBe("Nov 4, 2026–Nov 5, 2026");
    },
  );

  it("rejects an all-day range without a later exclusive end date", async () => {
    await expect(
      createEventAction.run({
        title: "Holiday",
        allDay: true,
        start: "2026-11-04",
        end: "2026-11-04T23:00:00",
        startTimeZone: "Asia/Kolkata",
      }),
    ).rejects.toThrow("Event end must be after its start.");
    expect(createEventMock).not.toHaveBeenCalled();
  });

  it("saves a zoneless wall-clock time at that time in the saved Calendar timezone", async () => {
    getUserSettingMock.mockImplementation((_email: string, key: string) =>
      key === "calendar-settings" ? { timezone: "Asia/Kolkata" } : undefined,
    );

    await createEventAction.run({
      title: "QA team meeting",
      start: "2026-11-04T10:00:00",
      end: "2026-11-04T11:00:00",
    });
    await createEventAction.run({
      title: "Weekly sync",
      start: "2026-11-09T09:30:00",
      end: "2026-11-09T10:00:00",
      recurrence: "RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=13",
    });

    expect(createEventMock.mock.calls[0][0]).toMatchObject({
      start: "2026-11-04T04:30:00.000Z",
      end: "2026-11-04T05:30:00.000Z",
      startTimeZone: "Asia/Kolkata",
      endTimeZone: "Asia/Kolkata",
    });
    expect(createEventMock.mock.calls[1][0]).toMatchObject({
      start: "2026-11-09T04:00:00.000Z",
      startTimeZone: "Asia/Kolkata",
      recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=13"],
    });
  });

  it.each(["", "   "])(
    "uses the saved timezone when startTimeZone is blank: %j",
    async (timezone) => {
      getUserSettingMock.mockImplementation((_email: string, key: string) =>
        key === "calendar-settings" ? { timezone: "Asia/Kolkata" } : undefined,
      );
      await createEventAction.run({
        title: "Meeting",
        start: "2026-11-04T10:00:00",
        end: "2026-11-04T11:00:00",
        startTimeZone: timezone,
        endTimeZone: timezone,
      });
      expect(createEventMock.mock.calls[0][0]).toMatchObject({
        start: "2026-11-04T04:30:00.000Z",
        end: "2026-11-04T05:30:00.000Z",
        startTimeZone: "Asia/Kolkata",
        endTimeZone: "Asia/Kolkata",
      });
    },
  );

  it("formats event timing using the saved interface locale", async () => {
    resolveUserLocaleMock.mockResolvedValue("de-DE");
    const result = await createEventAction.run({
      title: "Lokales Meeting",
      start: "2026-10-03T06:30:00.000Z",
      end: "2026-10-03T06:50:00.000Z",
      startTimeZone: "America/Los_Angeles",
    });

    const date = new Intl.DateTimeFormat("de-DE", {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(new Date("2026-10-02T12:00:00.000Z"));
    const time = new Intl.DateTimeFormat("de-DE", {
      timeZone: "America/Los_Angeles",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date("2026-10-03T06:30:00.000Z"));

    expect(result.change.detail).toContain(`${date} · ${time}`);
    expect(result.change.detail).not.toContain("2026-10-02");
    expect(result.change.detail).not.toContain("11:30 PM");
  });

  it("keeps a Google Meet join link in the card and event result", async () => {
    const meetLink = "https://meet.google.com/abc-defg-hij";
    const conferenceData = {
      entryPoints: [{ entryPointType: "video", uri: meetLink }],
    };
    createEventMock.mockResolvedValue({
      id: "event-123",
      meetLink,
      conferenceData,
    });

    const result = await createEventAction.run({
      title: "Meet call",
      start: "2026-08-17T16:00:00.000Z",
      end: "2026-08-17T16:30:00.000Z",
      addGoogleMeet: true,
    });

    expect(result.hangoutLink).toBe(meetLink);
    expect(result.conferenceData).toEqual(conferenceData);
    expect(result.change.detail).toContain(meetLink);
  });

  it("keeps a Zoom join link in the card and event result", async () => {
    const meetingLink = "https://zoom.us/j/123456789";
    prepareZoomMeetingPatchMock.mockResolvedValue({
      meetingLink,
      patch: { location: meetingLink },
    });

    const result = await createEventAction.run({
      title: "Zoom call",
      start: "2026-08-17T16:00:00.000Z",
      end: "2026-08-17T16:30:00.000Z",
      addZoom: true,
    });

    expect(result.meetingLink).toBe(meetingLink);
    expect(result.change.detail).toContain(meetingLink);
  });

  it("persists the event when Zoom provisioning fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    prepareZoomMeetingPatchMock.mockRejectedValue(new Error("Zoom 401"));
    resolveUserLocaleMock.mockResolvedValue("es-ES");

    try {
      const result = await createEventAction.run({
        title: "Customer call",
        start: "2026-08-17T16:00:00.000Z",
        end: "2026-08-17T16:30:00.000Z",
        addZoom: true,
      });

      expect(createEventMock).toHaveBeenCalled();
      expect(result).toMatchObject({
        id: "google-event-123",
        title: "Customer call",
        videoConferenceError: "zoom",
      });
      expect(result.meetingLink).toBeUndefined();
      expect(result.change.detail).toContain("No se pudo agregar Zoom");
    } finally {
      consoleError.mockRestore();
    }
  });

  it.each(["officeLocation", "customLocation"] as const)(
    "bounds %s working-location card titles to the shared limit",
    async (workingLocationType) => {
      const label = "L".repeat(181);
      const result = await createEventAction.run({
        eventType: "workingLocation",
        workingLocationType,
        workingLocationLabel: label,
        allDay: true,
        start: "2026-10-31",
        end: "2026-11-01",
      });

      expect(result.change.title).toBe(label.slice(0, 180));
    },
  );
});
