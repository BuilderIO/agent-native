import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetQuery = vi.hoisted(() => vi.fn());
const mockSetResponseHeader = vi.hoisted(() => vi.fn());
const mockSetResponseStatus = vi.hoisted(() => vi.fn());
const mockGetSession = vi.hoisted(() => vi.fn());
const mockRunWithRequestContext = vi.hoisted(() => vi.fn());
const mockVerifyScopedAgentAccessToken = vi.hoisted(() => vi.fn());
const mockResolveAccess = vi.hoisted(() => vi.fn());
const mockGetDb = vi.hoisted(() => vi.fn());
const recording = vi.hoisted(() => ({
  editsJson: "{}",
  ownerEmail: "owner@example.com",
  expiresAt: null as string | null,
}));

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getQuery: (...args: unknown[]) => mockGetQuery(...args),
  setResponseHeader: (...args: unknown[]) => mockSetResponseHeader(...args),
  setResponseStatus: (...args: unknown[]) => mockSetResponseStatus(...args),
}));

vi.mock("drizzle-orm", async (original) => ({
  ...(await original<typeof import("drizzle-orm")>()),
  eq: vi.fn((column, value) => ({ column, value })),
}));

vi.mock("@agent-native/core/server", () => ({
  getSession: (...args: unknown[]) => mockGetSession(...args),
  runWithRequestContext: (...args: unknown[]) =>
    mockRunWithRequestContext(...args),
  verifyScopedAgentAccessToken: (...args: unknown[]) =>
    mockVerifyScopedAgentAccessToken(...args),
}));

vi.mock("@agent-native/core/sharing", () => ({
  resolveAccess: (...args: unknown[]) => mockResolveAccess(...args),
}));

vi.mock("../../db/index.js", () => ({
  getDb: (...args: unknown[]) => mockGetDb(...args),
  schema: {
    recordings: {
      id: "recordings.id",
      editsJson: "recordings.editsJson",
      ownerEmail: "recordings.ownerEmail",
      expiresAt: "recordings.expiresAt",
    },
    meetings: {
      id: "meetings.id",
    },
    meetingParticipants: {
      email: "participants.email",
      name: "participants.name",
      isOrganizer: "participants.isOrganizer",
      meetingId: "participants.meetingId",
    },
    meetingActionItems: {
      id: "actionItems.id",
      text: "actionItems.text",
      assigneeEmail: "actionItems.assigneeEmail",
      completedAt: "actionItems.completedAt",
      meetingId: "actionItems.meetingId",
    },
    recordingTranscripts: {
      status: "transcripts.status",
      language: "transcripts.language",
      fullText: "transcripts.fullText",
      failureReason: "transcripts.failureReason",
      segmentsJson: "transcripts.segmentsJson",
      updatedAt: "transcripts.updatedAt",
      recordingId: "transcripts.recordingId",
    },
  },
}));

import handler from "./public-meeting.get";

function createDbWithSelectResults(results: unknown[][]) {
  let index = 0;
  return {
    select: vi.fn(() => {
      let rows: unknown[] = [];
      const builder = {
        from: vi.fn((table) => {
          rows =
            table.id === "recordings.id"
              ? [recording]
              : (results[index++] ?? []);
          return builder;
        }),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => rows),
        then: (
          resolve: (value: unknown[]) => unknown,
          reject?: (reason: unknown) => unknown,
        ) => Promise.resolve(rows).then(resolve, reject),
      };
      return builder;
    }),
  };
}

function makeMeeting(overrides: Record<string, unknown> = {}) {
  return {
    id: "meeting-1",
    title: "Weekly sync",
    scheduledStart: "2026-07-20T17:00:00.000Z",
    actualStart: "2026-07-20T17:01:00.000Z",
    actualEnd: "2026-07-20T17:30:00.000Z",
    transcriptStatus: "ready",
    summaryMd: "The team agreed on the launch plan.",
    bulletsJson: JSON.stringify([{ text: "Ship on Tuesday" }]),
    ownerEmail: "owner@example.com",
    recordingId: "recording-1",
    shareTranscript: false,
    trashedAt: null,
    ...overrides,
  };
}

describe("/api/public-meeting route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    recording.expiresAt = null;
    mockGetQuery.mockReturnValue({ id: "meeting-1" });
    mockGetSession.mockResolvedValue(null);
    mockRunWithRequestContext.mockImplementation(
      (_context: unknown, callback: () => unknown) => callback(),
    );
    mockVerifyScopedAgentAccessToken.mockReturnValue({
      ok: false,
      reason: "missing",
    });
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: makeMeeting(),
    });
  });

  it.each([
    { email: null, token: false, allowed: false },
    { email: null, token: true, allowed: false },
    { email: "meeting-owner@example.com", token: false, allowed: false },
    { email: "OWNER@example.com", token: false, allowed: true },
  ])(
    "uses recording ownership for expired meeting transcripts ($email, token=$token)",
    async ({ email, token, allowed }) => {
      const meeting = makeMeeting({
        shareTranscript: true,
        ownerEmail: "meeting-owner@example.com",
      });
      recording.expiresAt = "2000-01-01T00:00:00Z";
      mockGetSession.mockResolvedValue(email ? { email } : null);
      mockResolveAccess.mockResolvedValue({ role: "owner", resource: meeting });
      if (token) {
        mockGetQuery.mockReturnValue({
          id: "meeting-1",
          agent_access: "fake-token",
        });
        mockVerifyScopedAgentAccessToken.mockReturnValue({
          ok: true,
          viewerEmail: "owner@example.com",
        });
      }
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([
          ...(token ? [[meeting]] : []),
          [],
          [],
          [
            {
              status: "ready",
              fullText: "Fake recording transcript",
              segmentsJson: "[]",
            },
          ],
        ]),
      );
      expect(await handler({} as Parameters<typeof handler>[0])).toMatchObject({
        meeting: {
          transcript: allowed
            ? { fullText: "Fake recording transcript" }
            : null,
        },
      });
    },
  );

  it("rejects requests without a meeting id", async () => {
    mockGetQuery.mockReturnValue({});

    await expect(handler({} as any)).resolves.toEqual({
      error: "id is required",
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 400);
    expect(mockResolveAccess).not.toHaveBeenCalled();
  });

  it("returns not found before loading child data when access is denied", async () => {
    mockResolveAccess.mockResolvedValue(null);

    await expect(handler({} as any)).resolves.toEqual({ error: "Not found" });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 404);
    expect(mockGetDb).not.toHaveBeenCalled();
  });

  it("uses a valid meeting-scoped agent token without requiring a browser session", async () => {
    const meeting = makeMeeting({
      visibility: "private",
      shareTranscript: true,
    });
    const db = createDbWithSelectResults([[meeting], [], []]);
    mockGetQuery.mockReturnValue({
      id: "meeting-1",
      agent_access: "meeting-token",
    });
    mockVerifyScopedAgentAccessToken.mockReturnValue({
      ok: true,
      viewerEmail: "owner@example.com",
    });
    mockGetDb.mockReturnValue(db);

    const result = await handler({} as any);

    expect(mockVerifyScopedAgentAccessToken).toHaveBeenCalledWith(
      "meeting-token",
      { resourceKind: "clips:meeting", resourceId: "meeting-1" },
    );
    expect(mockResolveAccess).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      meeting: { id: "meeting-1", title: "Weekly sync" },
      viewer: null,
    });
    expect(db.select).toHaveBeenCalledTimes(5);
  });

  it("does not treat an invalid agent token as anonymous meeting access", async () => {
    mockGetQuery.mockReturnValue({
      id: "meeting-1",
      agent_access: "wrong-meeting-token",
    });
    mockVerifyScopedAgentAccessToken.mockReturnValue({
      ok: false,
      reason: "signature_mismatch",
    });
    mockResolveAccess.mockResolvedValue(null);

    await expect(handler({} as any)).resolves.toEqual({ error: "Not found" });

    expect(mockResolveAccess).toHaveBeenCalledWith("meeting", "meeting-1", {
      userEmail: undefined,
      orgId: undefined,
    });
    expect(mockGetDb).not.toHaveBeenCalled();
  });

  it("returns a null transcript when no transcript row exists", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: makeMeeting({ shareTranscript: true }),
    });
    const db = createDbWithSelectResults([
      [{ email: "OWNER@example.com", name: "Owner", isOrganizer: true }],
      [
        {
          id: "item-1",
          text: "Prepare launch",
          assigneeEmail: null,
          completedAt: null,
        },
      ],
      [],
    ]);
    mockGetDb.mockReturnValue(db);

    const result = await handler({} as any);

    expect(result).toMatchObject({
      meeting: {
        id: "meeting-1",
        summaryMd: "The team agreed on the launch plan.",
        bullets: [{ text: "Ship on Tuesday" }],
        participants: [
          { email: "OWNER@example.com", name: "Owner", isOrganizer: true },
        ],
        actionItems: [
          {
            id: "item-1",
            text: "Prepare launch",
            assigneeEmail: null,
            completedAt: null,
          },
        ],
        ownerEmail: "owner@example.com",
        transcript: null,
      },
      viewer: null,
    });
    expect(db.select).toHaveBeenCalledTimes(4);
    expect(mockSetResponseHeader).toHaveBeenCalledWith(
      {},
      "Cache-Control",
      "private, max-age=0, no-store",
    );
  });

  it("does not expose the owner's email when they aren't a public participant", async () => {
    const db = createDbWithSelectResults([
      [{ email: "guest@example.com", name: "Guest", isOrganizer: false }],
      [],
    ]);
    mockGetDb.mockReturnValue(db);

    const result = await handler({} as any);

    expect(result).toMatchObject({
      meeting: { ownerEmail: null },
    });
  });

  it("includes a normalized transcript when shareTranscript is enabled", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: makeMeeting({ shareTranscript: true }),
    });
    const db = createDbWithSelectResults([
      [],
      [],
      [
        {
          status: "ready",
          language: "en",
          fullText: "Hello team. We are ready.",
          failureReason: null,
          segmentsJson: JSON.stringify([
            {
              startMs: 0,
              endMs: 1_200,
              text: "Hello team.",
              source: "mic",
            },
          ]),
          updatedAt: "2026-07-20T17:31:00.000Z",
        },
      ],
    ]);
    mockGetDb.mockReturnValue(db);

    const result = await handler({} as any);

    expect(result).toMatchObject({
      meeting: {
        transcript: {
          status: "ready",
          language: "en",
          fullText: "Hello team. We are ready.",
          segments: [
            {
              startMs: 0,
              endMs: 1_200,
              text: "Hello team.",
              source: "mic",
            },
          ],
        },
      },
    });
    expect(db.select).toHaveBeenCalledTimes(4);
  });

  it.each([
    { fullText: "Me: Hello team.\n\nThem: We are ready." },
    { fullText: null },
  ])(
    "says saved lines can't be read instead of building them from the text ($fullText)",
    async ({ fullText }) => {
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: makeMeeting({ shareTranscript: true }),
      });
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([
          [],
          [],
          [{ status: "ready", language: "en", fullText, segmentsJson: "[{" }],
        ]),
      );

      const result = await handler({} as Parameters<typeof handler>[0]);

      expect(result).toMatchObject({
        meeting: {
          transcript: { fullText, segments: [], segmentsUnreadable: true },
        },
      });
    },
  );

  it("does not call a transcript without saved lines unreadable", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: makeMeeting({ shareTranscript: true }),
    });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [],
        [],
        [{ status: "ready", fullText: "Hello team.", segmentsJson: null }],
      ]),
    );

    const result = (await handler({} as Parameters<typeof handler>[0])) as {
      meeting: { transcript: Record<string, unknown> };
    };

    expect(result.meeting.transcript).not.toHaveProperty("segmentsUnreadable");
    expect(result.meeting.transcript.segments).toMatchObject([
      { text: "Hello team." },
    ]);
  });

  // Meetings created before transcripts defaulted on must not start showing them.
  it.each([false, null, undefined])(
    "omits the transcript when shareTranscript is %s",
    async (shareTranscript) => {
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: makeMeeting({ shareTranscript }),
      });
      const db = createDbWithSelectResults([[], []]);
      mockGetDb.mockReturnValue(db);

      const result = await handler({} as any);

      expect(result).toMatchObject({ meeting: { id: "meeting-1" } });
      expect(result).toHaveProperty("meeting");
      expect(
        (result as { meeting: Record<string, unknown> }).meeting,
      ).not.toHaveProperty("transcript");
      expect(db.select).toHaveBeenCalledTimes(2);
    },
  );

  it("passes the signed-in viewer context to meeting access resolution", async () => {
    mockGetSession.mockResolvedValue({
      email: "shared@example.com",
      orgId: "org-1",
    });
    mockResolveAccess.mockResolvedValue({
      role: "editor",
      resource: makeMeeting(),
    });
    mockGetDb.mockReturnValue(createDbWithSelectResults([[], []]));

    const result = await handler({} as any);

    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      { userEmail: "shared@example.com", orgId: "org-1" },
      expect.any(Function),
    );
    expect(mockResolveAccess).toHaveBeenCalledWith("meeting", "meeting-1", {
      userEmail: "shared@example.com",
      orgId: "org-1",
    });
    expect(result).toMatchObject({
      viewer: { role: "editor", canEdit: true, isOwner: false },
    });
  });

  it("returns not found for trashed meetings", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: makeMeeting({ trashedAt: "2026-07-20T18:00:00.000Z" }),
    });

    await expect(handler({} as any)).resolves.toEqual({ error: "Not found" });

    expect(mockGetDb).not.toHaveBeenCalled();
  });
});
