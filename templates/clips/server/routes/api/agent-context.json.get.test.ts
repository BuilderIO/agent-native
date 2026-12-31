import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetQuery = vi.hoisted(() => vi.fn());
const mockSetResponseStatus = vi.hoisted(() => vi.fn());
const mockBuildPublicAgentContext = vi.hoisted(() => vi.fn());
const mockLoadPublicAgentAccess = vi.hoisted(() => vi.fn());
const mockLoadAgentTranscript = vi.hoisted(() => vi.fn());
const mockLoadAgentCtas = vi.hoisted(() => vi.fn());
const mockLoadAgentBrowserDiagnostics = vi.hoisted(() => vi.fn());
const mockLoadAgentBugReport = vi.hoisted(() => vi.fn());
const mockParseAgentChapters = vi.hoisted(() => vi.fn());
const mockGetDb = vi.hoisted(() => vi.fn());
const mockCanReadAppActivityEvents = vi.hoisted(() =>
  vi.fn(async (..._args: unknown[]) => false),
);
const mockListComments = vi.hoisted(() =>
  vi.fn(async (_recordingId: string, _viewer?: unknown) => [] as unknown[]),
);
const mockHydrateCommentAuthorNames = vi.hoisted(() =>
  vi.fn(async (rows: unknown[]) => rows),
);

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getQuery: (...args: unknown[]) => mockGetQuery(...args),
  setResponseStatus: (...args: unknown[]) => mockSetResponseStatus(...args),
}));

vi.mock("../../lib/public-agent-context.js", () => ({
  applyAgentJsonHeaders: vi.fn(),
  buildPublicAgentContext: (...args: unknown[]) =>
    mockBuildPublicAgentContext(...args),
  canReadAppActivityEvents: (access: unknown) =>
    mockCanReadAppActivityEvents(access),
  describeAgentAccessFailure: (failure: unknown) => failure,
  loadAgentBugReport: (...args: unknown[]) => mockLoadAgentBugReport(...args),
  loadAgentBrowserDiagnostics: (...args: unknown[]) =>
    mockLoadAgentBrowserDiagnostics(...args),
  loadAgentCtas: (...args: unknown[]) => mockLoadAgentCtas(...args),
  loadAgentTranscript: (...args: unknown[]) => mockLoadAgentTranscript(...args),
  loadPublicAgentAccess: (...args: unknown[]) =>
    mockLoadPublicAgentAccess(...args),
  MAX_PUBLIC_AGENT_HISTORY_ITEMS: 100,
  parseAgentChapters: (...args: unknown[]) => mockParseAgentChapters(...args),
  queryString: (value: unknown) => (typeof value === "string" ? value : ""),
  CLIPS_AGENT_ACCESS_PARAM: "agent_access",
}));

vi.mock("../../lib/recording-comments.js", () => ({
  listRecordingComments: (recordingId: string, viewer?: unknown) =>
    mockListComments(recordingId, viewer),
}));

vi.mock("../../lib/user-identities.js", () => ({
  hydrateCommentAuthorNames: (rows: unknown[]) =>
    mockHydrateCommentAuthorNames(rows),
}));

vi.mock("../../db/index.js", () => ({
  getDb: (...args: unknown[]) => mockGetDb(...args),
  schema: {
    recordingReactions: {
      id: "reactions.id",
      recordingId: "reactions.recordingId",
      emoji: "reactions.emoji",
      videoTimestampMs: "reactions.videoTimestampMs",
      viewerEmail: "reactions.viewerEmail",
      viewerName: "reactions.viewerName",
      createdAt: "reactions.createdAt",
    },
  },
}));

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();
  return {
    ...actual,
    asc: vi.fn((value) => value),
    count: vi.fn(() => "count"),
    eq: vi.fn((left, right) => ({ left, right })),
  };
});

import handler from "./agent-context.json.get";

type AgentContextPayloadArgs = {
  comments: Array<{ id: string; authorName: string | null }>;
  reactions: Array<{ id: string; viewerName: string | null }>;
};

type QueryBuilder = {
  from: () => QueryBuilder;
  where: () => QueryBuilder;
  orderBy: () => QueryBuilder;
  limit: (limit?: number) => Promise<unknown[]>;
  then: (resolve: (value: unknown[]) => unknown) => unknown;
};

function makeQueryBuilder(rows: unknown[]): QueryBuilder {
  const builder: QueryBuilder = {
    from: vi.fn(() => builder),
    where: vi.fn(() => builder),
    orderBy: vi.fn(() => builder),
    limit: vi.fn(async () => rows),
    then: (resolve) => Promise.resolve(rows).then(resolve),
  };
  return builder;
}

function pickPublicPayload(args: AgentContextPayloadArgs) {
  return {
    comments: args.comments.map((comment) => ({
      id: comment.id,
      authorName: comment.authorName,
    })),
    reactions: args.reactions.map((reaction) => ({
      id: reaction.id,
      viewerName: reaction.viewerName,
    })),
  };
}

describe("/api/agent-context route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetQuery.mockReturnValue({ id: "rec-1" });
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: {
        recording: {
          id: "rec-1",
          durationMs: 1234,
          ownerEmail: "owner@example.com",
          editsJson: "{}",
          status: "ready",
          visibility: "public",
          enableComments: true,
          enableReactions: true,
        },
        viewerIsOwner: false,
        viewerEmail: null,
        agentLinkCreatorEmail: null,
        apiToken: null,
      },
    });
    mockCanReadAppActivityEvents.mockResolvedValue(false);
    mockLoadAgentTranscript.mockResolvedValue({
      transcript: null,
      agentSegments: [],
    });
    mockLoadAgentCtas.mockResolvedValue([]);
    mockLoadAgentBrowserDiagnostics.mockResolvedValue(null);
    mockLoadAgentBugReport.mockResolvedValue(null);
    mockParseAgentChapters.mockReturnValue([]);
    mockBuildPublicAgentContext.mockReturnValue({ ok: true });
    mockListComments.mockResolvedValue([]);
    mockGetDb.mockReturnValue({
      select: vi.fn(() => {
        const builder: any = {
          from: vi.fn(() => builder),
          where: vi.fn(() => builder),
          orderBy: vi.fn(() => builder),
          limit: vi.fn(async () => []),
          then: (resolve: (value: unknown[]) => unknown) =>
            Promise.resolve([]).then(resolve),
        };
        return builder;
      }),
    });
  });

  it.each([true, false])(
    "applies comments-off visibility to agent history with viewerIsOwner=%s",
    async (viewerIsOwner) => {
      mockLoadPublicAgentAccess.mockResolvedValue({
        ok: true,
        access: {
          recording: {
            id: "rec-1",
            durationMs: 1234,
            ownerEmail: "owner@example.com",
            editsJson: "{}",
            status: "ready",
            enableComments: false,
            enableReactions: false,
          },
          viewerIsOwner,
          apiToken: null,
        },
      });
      const savedComment = {
        id: "comment-test",
        content: "Fake saved comment",
        videoTimestampMs: 0,
      };
      mockListComments.mockResolvedValue([savedComment]);
      await handler({} as unknown as Parameters<typeof handler>[0]);
      expect(mockBuildPublicAgentContext).toHaveBeenCalledWith(
        expect.objectContaining({
          comments: viewerIsOwner ? [savedComment] : [],
          commentCount: viewerIsOwner ? 1 : 0,
        }),
      );
    },
  );

  it("passes comments and reactions into the shared agent payload", async () => {
    const comments = Array.from({ length: 250 }, (_, index) => ({
      id: `c${index}`,
      videoTimestampMs: index,
      authorEmail: null,
      authorName: "Commenter",
    }));
    const reactions = Array.from({ length: 101 }, (_, index) => ({
      id: `r${index}`,
      viewerName: "Reactor",
    }));
    const limitValues: number[] = [];
    const makeBuilder = (rows: unknown[]) => {
      const builder: any = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        orderBy: vi.fn(() => builder),
        limit: vi.fn(async (limit: number) => {
          limitValues.push(limit);
          return rows;
        }),
        then: (resolve: (value: unknown[]) => unknown) =>
          Promise.resolve(rows).then(resolve),
      };
      return builder;
    };
    const db = {
      select: vi
        .fn()
        .mockReturnValueOnce(makeBuilder(reactions))
        .mockReturnValueOnce(makeBuilder([{ count: 120 }])),
    };
    mockGetDb.mockReturnValue(db as any);
    mockListComments.mockResolvedValue(comments);

    await handler({} as any);

    expect(mockBuildPublicAgentContext).toHaveBeenCalledWith(
      expect.objectContaining({
        comments: comments.slice(0, 100),
        reactions: reactions.slice(0, 100),
        commentCount: 250,
        commentsTruncated: true,
        reactionCount: 120,
        reactionsTruncated: true,
      }),
    );
    expect(mockListComments).toHaveBeenCalledWith("rec-1", {
      role: "viewer",
      visibility: "public",
      userEmail: null,
    });
    expect(limitValues).toEqual([101]);
    const calls = mockBuildPublicAgentContext.mock.calls;
    const passed = calls[calls.length - 1]?.[0] as {
      reactions: Array<Record<string, unknown>>;
    };
    expect(passed.reactions[0]).not.toHaveProperty("viewerEmail");
  });

  it("redacts public commenter and reactor identities from the anonymous response", async () => {
    mockBuildPublicAgentContext.mockImplementationOnce(pickPublicPayload);
    mockListComments.mockResolvedValueOnce([
      {
        id: "comment-1",
        recordingId: "rec-1",
        threadId: "comment-1",
        parentId: null,
        authorEmail: "pat.lee@example.com",
        authorName: "Pat Lee",
        content: "Public comment",
        attachments: [],
        mentions: [],
        videoTimestampMs: 1000,
        emojiReactionsJson: "{}",
        resolved: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "comment-2",
        recordingId: "rec-1",
        threadId: "comment-2",
        parentId: null,
        authorEmail: "alex@example.com",
        authorName: "Alexandra Rivera",
        content: "Named commenter",
        attachments: [],
        mentions: [],
        videoTimestampMs: 2000,
        emojiReactionsJson: "{}",
        resolved: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    mockGetDb.mockReturnValue({
      select: vi
        .fn()
        .mockReturnValueOnce(
          makeQueryBuilder([
            {
              id: "reaction-1",
              emoji: "👍",
              videoTimestampMs: 1500,
              viewerEmail: "jordan.kim@example.com",
              viewerName: "Jordan Kim",
              createdAt: "2026-01-01T00:00:01.000Z",
            },
          ]),
        )
        .mockReturnValueOnce(makeQueryBuilder([{ count: 1 }])),
    });

    const result = (await handler(
      {} as unknown as Parameters<typeof handler>[0],
    )) as {
      comments: Array<{ id: string; authorName: string | null }>;
      reactions: Array<{ id: string; viewerName: string | null }>;
    };

    expect(mockListComments).toHaveBeenCalledWith("rec-1", {
      role: "viewer",
      visibility: "public",
      userEmail: null,
    });
    expect(result.comments).toEqual([
      { id: "comment-1", authorName: null },
      { id: "comment-2", authorName: "Alexandra Rivera" },
    ]);
    expect(result.reactions).toEqual([{ id: "reaction-1", viewerName: null }]);
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("pat.lee@example.com");
    expect(serialized).not.toContain("Pat Lee");
    expect(serialized).not.toContain("alex@example.com");
    expect(serialized).not.toContain("jordan.kim@example.com");
    expect(serialized).not.toContain("Jordan Kim");
  });

  it("preserves owner identities in the owner's response", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: {
        recording: {
          id: "rec-1",
          durationMs: 1234,
          ownerEmail: "owner@example.com",
          editsJson: "{}",
          status: "ready",
          visibility: "public",
          enableComments: true,
          enableReactions: true,
        },
        viewerIsOwner: true,
        viewerEmail: "owner@example.com",
        agentLinkCreatorEmail: null,
        apiToken: null,
      },
    });
    mockBuildPublicAgentContext.mockImplementationOnce(pickPublicPayload);
    mockListComments.mockResolvedValueOnce([
      {
        id: "comment-1",
        recordingId: "rec-1",
        threadId: "comment-1",
        parentId: null,
        authorEmail: "owner@example.com",
        authorName: "Owner",
        content: "Owner comment",
        attachments: [],
        mentions: [],
        videoTimestampMs: 1000,
        emojiReactionsJson: "{}",
        resolved: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    mockGetDb.mockReturnValue({
      select: vi
        .fn()
        .mockReturnValueOnce(
          makeQueryBuilder([
            {
              id: "reaction-1",
              emoji: "👍",
              videoTimestampMs: 1500,
              viewerEmail: "owner@example.com",
              viewerName: "Owner",
              createdAt: "2026-01-01T00:00:01.000Z",
            },
          ]),
        )
        .mockReturnValueOnce(makeQueryBuilder([{ count: 1 }])),
    });

    const result = (await handler(
      {} as unknown as Parameters<typeof handler>[0],
    )) as {
      comments: Array<{ authorName: string | null }>;
      reactions: Array<{ viewerName: string | null }>;
    };

    expect(mockListComments).toHaveBeenCalledWith("rec-1", {
      role: "owner",
      visibility: "public",
      userEmail: "owner@example.com",
    });
    expect(result.comments[0]?.authorName).toBe("Owner");
    expect(result.reactions[0]?.viewerName).toBe("Owner");
  });

  it("preserves editor identities for a Share with agents link", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: {
        recording: {
          id: "rec-1",
          durationMs: 1234,
          ownerEmail: "owner@example.com",
          editsJson: "{}",
          status: "ready",
          visibility: "public",
          enableComments: true,
          enableReactions: true,
        },
        viewerIsOwner: false,
        viewerEmail: null,
        agentLinkCreatorEmail: "editor@example.com",
        apiToken: "agent-token",
      },
    });
    mockCanReadAppActivityEvents.mockResolvedValueOnce(true);
    mockBuildPublicAgentContext.mockImplementationOnce(
      (args: AgentContextPayloadArgs) =>
        pickPublicPayload({ ...args, reactions: [] }),
    );
    mockListComments.mockResolvedValueOnce([
      {
        id: "comment-1",
        recordingId: "rec-1",
        threadId: "comment-1",
        parentId: null,
        authorEmail: "editor@example.com",
        authorName: "Editor",
        content: "Editor comment",
        attachments: [],
        mentions: [],
        videoTimestampMs: 1000,
        emojiReactionsJson: "{}",
        resolved: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    const result = (await handler(
      {} as unknown as Parameters<typeof handler>[0],
    )) as {
      comments: Array<{ authorName: string | null }>;
    };

    expect(mockListComments).toHaveBeenCalledWith("rec-1", {
      role: "editor",
      visibility: "public",
      userEmail: "editor@example.com",
    });
    expect(result.comments[0]?.authorName).toBe("Editor");
  });
});
