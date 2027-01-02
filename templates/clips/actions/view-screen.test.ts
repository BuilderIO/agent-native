import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.stubEnv("CLIPS_VIEWER_COPIES", "1");
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
  vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", "release-verified");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const context = vi.hoisted(() => ({
  navigation: {
    view: "library",
    recordingId: "rec-test",
    meetingId: undefined as string | undefined,
    search: undefined as string | undefined,
  },
  meeting: null as Record<string, unknown> | null,
  meetingSegmentsJson: "[]",
  recording: null as Record<string, unknown> | null,
  email: "viewer@example.com",
  role: null as "owner" | "editor" | null,
  childReads: vi.fn(),
  commentViewerArgs: [] as unknown[],
  accessFailure: null as Error | null,
  transcriptFailure: null as Error | null,
}));

const TABLES = vi.hoisted(() => ({
  recordings: {
    id: "recordings.id",
    title: "recordings.title",
    description: "recordings.description",
    ownerEmail: "recordings.ownerEmail",
    organizationId: "recordings.organizationId",
    archivedAt: "recordings.archivedAt",
    trashedAt: "recordings.trashedAt",
    folderId: "recordings.folderId",
    updatedAt: "recordings.updatedAt",
  },
  meetings: { recordingId: "meetings.recordingId" },
  recordingBugReports: { recordingId: "bugReports.recordingId" },
  folders: {
    ownerEmail: "folders.ownerEmail",
    spaceId: "folders.spaceId",
    position: "folders.position",
  },
}));

const mockRecordingsWhere = vi.hoisted(() =>
  vi.fn((condition: unknown) => ({
    orderBy: () => ({ limit: async () => [] }),
    __condition: condition,
  })),
);
const mockMeetingsWhere = vi.hoisted(() =>
  vi.fn((condition: unknown) => ({
    kind: "meetings-subquery",
    condition,
    resolvedDb: true,
  })),
);

const makeRealDb = vi.hoisted(() => () => ({
  select: (_projection?: unknown) => ({
    from: (table: any) => {
      if (context.meeting) {
        const rows = table === TABLES.meetings ? [context.meeting] : [];
        return {
          where: () =>
            Object.assign(Promise.resolve(rows), { limit: async () => rows }),
        };
      }
      if (context.recording) {
        if (table === TABLES.recordings) {
          return { where: async () => [context.recording] };
        }
        context.childReads(table);
        if (
          table &&
          typeof table === "object" &&
          table.recordingId === "transcripts.recordingId"
        ) {
          return {
            where: async () => {
              if (context.transcriptFailure) throw context.transcriptFailure;
              return [
                {
                  recordingId: "rec-test",
                  fullText: "Fake secret spoken words",
                  segmentsJson: "[]",
                  status: "ready",
                  language: "en",
                },
              ];
            },
          };
        }
        const rows =
          table === TABLES.recordingBugReports
            ? [
                {
                  projectId: "fake-project",
                  title: "Fake report",
                  severity: "low",
                },
              ]
            : [];
        return {
          where: () =>
            Object.assign(Promise.resolve(rows), {
              orderBy: async () => rows,
              limit: async () => rows,
            }),
        };
      }
      if (table && "recordingId" in table) return { where: mockMeetingsWhere };
      if (table && "position" in table) {
        return { where: () => ({ orderBy: async () => [] }) };
      }
      return { where: mockRecordingsWhere };
    },
  }),
}));

const makeLazyProxy = vi.hoisted(
  () =>
    function makeLazyProxy(
      realDb: any,
      chain: Array<{ prop: string | symbol; args?: any[] }> = [],
    ): any {
      return new Proxy(function () {} as any, {
        get(_target, prop) {
          if (prop === "then" || prop === "catch" || prop === "finally") {
            const promise = Promise.resolve().then(() => {
              let result: any = realDb;
              for (const step of chain) {
                const val = result[step.prop];
                result =
                  typeof val === "function"
                    ? val.apply(result, step.args)
                    : val;
              }
              return result;
            });
            return (promise as any)[prop].bind(promise);
          }
          if (prop === "getSQL" || prop === "shouldOmitSQLParens") {
            throw new Error(
              "getDb(): accessed an unresolved query chain synchronously " +
                `(reading '${String(prop)}'). This chain was embedded as a raw ` +
                "value instead of being awaited first.",
            );
          }
          return makeLazyProxy(realDb, [...chain, { prop }]);
        },
        apply(_target, _thisArg, args) {
          if (chain.length === 0) return makeLazyProxy(realDb, []);
          const last = chain[chain.length - 1];
          return makeLazyProxy(realDb, [
            ...chain.slice(0, -1),
            { prop: last.prop, args },
          ]);
        },
      });
    },
);

const mockNotInArray = vi.hoisted(() =>
  vi.fn((column: unknown, values: unknown) => {
    const probed =
      values !== null && values !== undefined
        ? typeof (values as any).getSQL
        : "undefined";
    return { kind: "not-in-array", column, values, probed };
  }),
);

vi.mock("@agent-native/core", () => ({
  defineAction: (options: unknown) => options,
}));

vi.mock("@agent-native/core/application-state", () => ({
  readAppState: async () => null,
  readAppStateForCurrentTab: async (key: string) =>
    key === "navigation" ? context.navigation : null,
}));

vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => context.email,
}));

vi.mock("@agent-native/core/sharing", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/sharing")>();
  return {
    ForbiddenError: actual.ForbiddenError,
    accessFilter: () => ({ kind: "access-filter" }),
    resolveAccess: async () => (context.role ? { role: context.role } : null),
    assertAccess: async () => {
      if (context.accessFailure) throw context.accessFailure;
      return {
        resource: context.recording,
        role:
          context.email.toLowerCase() ===
          String(context.recording?.ownerEmail).toLowerCase()
            ? "owner"
            : (context.role ?? "viewer"),
      };
    },
  };
});

vi.mock("drizzle-orm", () => ({
  and: (...conditions: unknown[]) => ({ kind: "and", conditions }),
  asc: (column: unknown) => ({ kind: "asc", column }),
  desc: (column: unknown) => ({ kind: "desc", column }),
  eq: (column: unknown, value: unknown) => ({ kind: "eq", column, value }),
  gte: vi.fn(),
  isNotNull: (column: unknown) => ({ kind: "is-not-null", column }),
  isNull: (column: unknown) => ({ kind: "is-null", column }),
  lte: vi.fn(),
  not: (value: unknown) => ({ kind: "not", value }),
  notInArray: (column: unknown, values: unknown) =>
    mockNotInArray(column, values),
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({
    kind: "sql",
    text: strings.join("?"),
    values,
  }),
}));

vi.mock("../server/db/index.js", () => ({
  getDb: () => makeLazyProxy(makeRealDb()),
  schema: {
    meetings: TABLES.meetings,
    meetingShares: "meetingShares",
    meetingParticipants: { meetingId: "participants.meetingId" },
    meetingActionItems: { meetingId: "actionItems.meetingId" },
    folders: TABLES.folders,
    recordings: TABLES.recordings,
    recordingShares: "recordingShares",
    recordingContentBindings: {
      recordingId: "bindings.recordingId",
      origin: "bindings.origin",
    },
    recordingViewers: "recordingViewers",
    recordingTranscripts: { recordingId: "transcripts.recordingId" },
    recordingBrowserDiagnostics: { recordingId: "diagnostics.recordingId" },
    recordingBugReports: TABLES.recordingBugReports,
  },
}));

vi.mock("../server/lib/recording-comments.js", () => ({
  listRecordingComments: async (_recordingId: string, viewer?: unknown) => {
    context.childReads("recordingComments");
    context.commentViewerArgs.push(viewer);
    return [
      {
        id: "comment-test",
        content: "Fake discussion",
        authorEmail: "author@example.com",
      },
    ];
  },
}));

vi.mock("../server/lib/agent-recording-access.js", () => ({
  agentRecordingAccessFilter: () => ({ kind: "agent-access-filter" }),
}));

vi.mock("../server/lib/meeting-recording-access.js", () => ({
  loadMeetingRecordingContent: async () => ({
    recording: null,
    transcript: {
      fullText: "Transcript",
      segmentsJson: context.meetingSegmentsJson,
    },
  }),
}));

vi.mock("../server/lib/recordings.js", () => ({
  getActiveOrganizationId: async () => "org_123",
  ownerEmailMatches: (column: unknown, email: string) => ({
    kind: "owner-email",
    column,
    email,
  }),
  parseSpaceIds: vi.fn(),
  sameOwnerEmail: (
    a: string | null | undefined,
    b: string | null | undefined,
  ) => a?.toLowerCase() === b?.toLowerCase(),
}));

vi.mock("../server/lib/user-identities.js", () => ({
  hydrateCommentAuthorNames: async (rows: unknown[]) => rows,
}));

vi.mock("../shared/browser-diagnostics.js", () => ({
  parseBrowserDiagnosticsRow: () => null,
}));

import action from "./view-screen";

describe("view-screen meeting", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    context.recording = null;
    context.navigation.view = "meeting";
    context.navigation.meetingId = "meeting-1";
    context.meeting = { id: "meeting-1", title: "Weekly sync" };
  });

  afterEach(() => {
    context.navigation.meetingId = undefined;
    context.meeting = null;
  });

  it("tells the agent how much earlier audio the notes hold", async () => {
    context.meetingSegmentsJson = JSON.stringify([
      { startMs: 0, endMs: 300_000, text: "Earlier", recovered: true },
      { startMs: 300_000, endMs: 301_000, text: "The meeting itself" },
    ]);

    const screen = JSON.parse(await action.run({}));

    expect(screen.meeting.earlierAudioMinutes).toBe(5);
  });

  it("says when the transcript can't be read instead of reporting none", async () => {
    context.meetingSegmentsJson = "not json";

    const screen = JSON.parse(await action.run({}));

    expect(screen.meeting.earlierAudioMinutes).toBeNull();
  });

  it("reports none for notes without it", async () => {
    context.meetingSegmentsJson = JSON.stringify([
      { startMs: 0, endMs: 1000, text: "The meeting itself" },
    ]);

    const screen = JSON.parse(await action.run({}));

    expect(screen.meeting.earlierAudioMinutes).toBe(0);
  });
});

describe("view-screen library view on a cold start", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    context.recording = null;
    context.role = null;
    context.navigation.view = "library";
  });

  it("builds the meeting-exclusion subquery off a resolved db, not the lazy proxy", async () => {
    await expect(action.run({})).resolves.toBeTypeOf("string");

    expect(mockNotInArray).toHaveBeenCalledTimes(1);
    const [column, values] = mockNotInArray.mock.calls[0]!;
    expect(column).toBe("recordings.id");
    expect((mockNotInArray.mock.results[0]!.value as any).probed).toBe(
      "undefined",
    );
    expect((values as any).resolvedDb).toBe(true);
  });

  it("excludes meeting recordings database-side rather than materializing ids", async () => {
    await action.run({});

    const [, values] = mockNotInArray.mock.calls[0]!;
    expect(Array.isArray(values)).toBe(false);
    expect((values as any).kind).toBe("meetings-subquery");
    expect((values as any).condition).toEqual({
      kind: "is-not-null",
      column: TABLES.meetings.recordingId,
    });
  });

  it("keeps the meeting exclusion in the recordings where-clause", async () => {
    await action.run({});

    expect(mockRecordingsWhere).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "and",
        conditions: expect.arrayContaining([
          mockNotInArray.mock.results[0]!.value,
        ]),
      }),
    );
  });

  it("filters library recordings when navigation.search is active", async () => {
    context.navigation.search = "Onboarding";
    try {
      const screen = JSON.parse(await action.run({}));
      expect(screen.library.search).toBe("Onboarding");
      const whereArg = mockRecordingsWhere.mock.calls[0]?.[0] as {
        conditions: Array<{ kind: string; text?: string; values?: unknown[] }>;
      };
      const searchCondition = whereArg.conditions.find(
        (c) => c.kind === "sql" && c.text?.includes("LIKE"),
      );
      expect(searchCondition).toBeDefined();
      expect(searchCondition?.text).toContain("lower(");
      expect(searchCondition?.values).toContain("%onboarding%");
    } finally {
      context.navigation.search = undefined;
    }
  });
});

describe("view-screen recording access", () => {
  let recording: Record<string, unknown>;

  beforeEach(() => {
    vi.clearAllMocks();
    context.navigation.view = "recording";
    context.email = "viewer@example.com";
    context.role = null;
    context.accessFailure = null;
    recording = {
      id: "rec-test",
      title: "Fake recording",
      editsJson: "{}",
      ownerEmail: "owner@example.com",
      status: "ready",
      enableComments: true,
      trashedAt: null,
      expiresAt: null,
    };
    context.recording = recording;
    context.transcriptFailure = null;
  });

  it.each([
    { role: "viewer", enableComments: true },
    { role: "viewer", enableComments: false },
    { role: "editor", enableComments: true },
    { role: "editor", enableComments: false },
  ] as const)(
    "withholds protected transcript and comments from a shared $role with comments enabled=$enableComments",
    async ({ role, enableComments }) => {
      context.role = role === "editor" ? role : null;
      recording.password = "fake-password-digest";
      recording.enableComments = enableComments;
      const screen = JSON.parse(await action.run({}));
      expect(screen.recording.id).toBe("rec-test");
      expect(screen.transcript).toBeUndefined();
      expect(screen.transcriptUnavailableReason).toBe("password_required");
      expect(screen.comments).toBeUndefined();
      expect(screen.commentsUnavailableReason).toBe("password_required");
      expect(context.childReads).not.toHaveBeenCalledWith("recordingComments");
      expect(
        context.childReads.mock.calls.some(
          ([table]) =>
            table &&
            typeof table === "object" &&
            table.recordingId === "transcripts.recordingId",
        ),
      ).toBe(false);
      expect(JSON.stringify(screen)).not.toContain("Fake secret spoken words");
      expect(JSON.stringify(screen)).not.toContain("Fake discussion");
    },
  );

  it.each([true, false])(
    "keeps protected owner history with comments enabled=%s",
    async (enableComments) => {
      context.email = "OWNER@example.com";
      recording.password = "fake-stored-password-hash";
      recording.enableComments = enableComments;
      const screen = JSON.parse(await action.run({}));
      expect(screen.comments[0].content).toBe("Fake discussion");
    },
  );

  it("preserves an unreadable comment-access failure", async () => {
    const cause = new Error("fake membership read failure");
    context.accessFailure = cause;
    await expect(action.run({})).rejects.toBe(cause);
    expect(context.childReads).not.toHaveBeenCalledWith("recordingComments");
  });

  it.each([
    { email: "OWNER@example.com", password: "fake-password-digest" },
    { email: "viewer@example.com", password: null },
    { email: "viewer@example.com", password: "" },
  ])(
    "keeps allowed transcript context for $email / $password",
    async ({ email, password }) => {
      context.email = email;
      recording.password = password;
      const screen = JSON.parse(await action.run({}));
      expect(screen.transcript.fullTextSnippet).toBe(
        "Fake secret spoken words",
      );
      expect(screen.transcriptUnavailableReason).toBeUndefined();
      expect(screen.comments[0].content).toBe("Fake discussion");
      expect(screen.commentsUnavailableReason).toBeUndefined();
    },
  );

  it("keeps untimed source words out of a trimmed viewer’s screen context", async () => {
    recording.editsJson = JSON.stringify({
      viewerCopyId: "new",
      trims: [{ startMs: 1000, endMs: 2000, excluded: true }],
    });
    expect(await action.run({})).not.toContain("Fake secret spoken words");
  });

  it("propagates transcript query failures instead of reporting an empty transcript", async () => {
    const failure = new Error("Fake transcript query failure");
    context.transcriptFailure = failure;
    await expect(action.run({})).rejects.toBe(failure);
  });

  it.each([
    { trashedAt: "2026-01-01T00:00:00Z" },
    { expiresAt: "2020-01-01T00:00:00Z" },
  ])("withholds recording context after access ends: %j", async (settings) => {
    Object.assign(recording, settings);
    const screen = JSON.parse(await action.run({}));
    expect(screen.recording).toBeUndefined();
    expect(screen.comments).toBeUndefined();
    expect(screen.transcript).toBeUndefined();
    expect(context.childReads).not.toHaveBeenCalled();
  });

  it.each(["viewer@example.com", "owner@example.com"])(
    "applies owner visibility to disabled comments for %s",
    async (email) => {
      context.email = email;
      recording.enableComments = false;
      const screen = JSON.parse(await action.run({}));
      expect(screen.recording.id).toBe("rec-test");
      expect(
        screen.comments.map((comment: { content: string }) => comment.content),
      ).toEqual(email === "owner@example.com" ? ["Fake discussion"] : []);
      if (email !== "owner@example.com") {
        expect(context.childReads).not.toHaveBeenCalledWith(
          "recordingComments",
        );
      }
    },
  );

  it.each([
    { trashedAt: "2026-01-01T00:00:00Z" },
    { expiresAt: "2020-01-01T00:00:00Z" },
  ])(
    "withholds completed bug-report context after access ends: %j",
    async (settings) => {
      context.navigation.view = "bug-report-done";
      context.role = "editor";
      Object.assign(recording, settings);

      const screen = JSON.parse(await action.run({}));

      expect(screen.recording).toBeUndefined();
      expect(screen.bugReport).toBeUndefined();
      expect(context.childReads).not.toHaveBeenCalled();
    },
  );

  it.each([
    {
      email: "owner@example.com",
      role: "owner" as const,
      trashedAt: "2026-01-01T00:00:00Z",
      expiresAt: null,
    },
    {
      email: "owner@example.com",
      role: "owner" as const,
      trashedAt: null,
      expiresAt: "2020-01-01T00:00:00Z",
    },
    {
      email: "viewer@example.com",
      role: "editor" as const,
      trashedAt: null,
      expiresAt: null,
    },
  ])(
    "keeps authorized completed bug-report context: %j",
    async ({ email, role, ...settings }) => {
      context.navigation.view = "bug-report-done";
      context.email = email;
      context.role = role;
      Object.assign(recording, settings);

      const screen = JSON.parse(await action.run({}));

      expect(screen.recording.id).toBe("rec-test");
      expect(screen.bugReport).toMatchObject({
        title: "Fake report",
        projectId: "fake-project",
      });
    },
  );

  it.each([
    {
      email: "owner@example.com",
      trashedAt: "2026-01-01T00:00:00Z",
      expiresAt: null,
    },
    {
      email: "owner@example.com",
      trashedAt: null,
      expiresAt: "2020-01-01T00:00:00Z",
    },
    { email: "viewer@example.com", trashedAt: null, expiresAt: null },
  ])(
    "keeps owner previews and restored viewer context: %j",
    async ({ email, ...settings }) => {
      context.email = email;
      Object.assign(recording, settings);
      const screen = JSON.parse(await action.run({}));
      expect(screen.recording.id).toBe("rec-test");
      expect(screen.comments[0].content).toBe("Fake discussion");
    },
  );

  it("passes resolved viewer context when listing comments on a public recording", async () => {
    context.commentViewerArgs = [];
    context.email = "viewer@example.com";
    context.role = "viewer" as never;
    Object.assign(recording, {
      visibility: "public",
      enableComments: true,
      trashedAt: null,
      expiresAt: null,
    });

    await action.run({});

    expect(context.commentViewerArgs).toEqual([
      {
        role: "viewer",
        visibility: "public",
        userEmail: "viewer@example.com",
      },
    ]);
  });
});
