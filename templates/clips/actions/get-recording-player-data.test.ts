const mockViewerCopy = vi.hoisted(() => vi.fn());
vi.mock("../server/lib/viewer-copy.js", () => ({
  resolveViewerCopy: mockViewerCopy,
}));
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.stubEnv("CLIPS_VIEWER_COPIES", "1");
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
  vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", "release-verified");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const { MockForbiddenError } = vi.hoisted(() => {
  class MockForbiddenError extends Error {}
  return { MockForbiddenError };
});

const mockResolveAccess = vi.hoisted(() => vi.fn());
const mockGetRequestUserEmail = vi.hoisted(() => vi.fn());
const mockGetRequestOrgId = vi.hoisted(() => vi.fn());
const mockIsAgentRecordingCaller = vi.hoisted(() => vi.fn());
const mockShareLimit = vi.hoisted(() => vi.fn(async () => []));
const mockShareQuery = vi.hoisted(() => {
  const query = {
    from: vi.fn(),
    where: vi.fn(),
    limit: mockShareLimit,
  };
  query.from.mockReturnValue(query);
  query.where.mockReturnValue(query);
  return query;
});
const mockTagRows = vi.hoisted(() =>
  vi.fn(async () => [] as { tag: string }[]),
);
const mockTagsQuery = vi.hoisted(() => {
  const query = {
    from: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
  };
  query.from.mockReturnValue(query);
  query.where.mockReturnValue(query);
  query.orderBy.mockImplementation(() => mockTagRows());
  return query;
});
const mockMarkerLimit = vi.hoisted(() => vi.fn(async () => []));
const mockMarkerQuery = vi.hoisted(() => {
  const query = {
    from: vi.fn(),
    innerJoin: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: mockMarkerLimit,
  };
  query.from.mockReturnValue(query);
  query.innerJoin.mockReturnValue(query);
  query.where.mockReturnValue(query);
  query.orderBy.mockReturnValue(query);
  return query;
});
const mockPlayerQuery = vi.hoisted(() => ({
  build: null as null | (() => unknown),
}));
const mockComments = vi.hoisted(() =>
  vi.fn(async (_recordingId: string) => [] as unknown[]),
);
const mockDb = vi.hoisted(() => ({
  select: vi.fn((selection?: unknown) => {
    if (
      selection &&
      typeof selection === "object" &&
      "id" in selection &&
      selection.id === "captureMarkers.id"
    ) {
      return mockMarkerQuery;
    }
    if (!selection) {
      if (!mockPlayerQuery.build) {
        throw new Error("player data query reached before share verification");
      }
      return mockPlayerQuery.build();
    }
    if (
      typeof selection === "object" &&
      selection !== null &&
      "tag" in selection
    ) {
      return mockTagsQuery;
    }
    return mockShareQuery;
  }),
  selectDistinct: vi.fn(() => mockTagsQuery),
}));
const mockCountRecordingViews = vi.hoisted(() =>
  vi.fn(async (_recordingId: string) => 0),
);
const mockResolvePlayerVideoUrl = vi.hoisted(() =>
  vi.fn(() => "/api/video/rec-1"),
);
const mockResolvePlayerThumbnailUrl = vi.hoisted(() =>
  vi.fn(
    (
      recording: {
        thumbnailUrl?: string | null;
        animatedThumbnailUrl?: string | null;
      },
      options?: { animated?: boolean },
    ) => {
      if (!recording.thumbnailUrl && !recording.animatedThumbnailUrl) {
        return null;
      }
      return options?.animated
        ? "/api/thumbnail/rec-1?animated=1"
        : "/api/thumbnail/rec-1";
    },
  ),
);
const mockIsSeekableRepairPending = vi.hoisted(() => vi.fn());
const mockListTranscriptVersions = vi.hoisted(() => vi.fn(async () => []));

vi.mock("@agent-native/core", () => ({
  defineAction: (options: unknown) => options,
  embedApp: (options: unknown) => options,
}));

vi.mock("@agent-native/core/application-state", () => ({
  readAppState: vi.fn(async () => null),
}));

vi.mock("@agent-native/core/server", () => ({
  buildDeepLink: vi.fn(),
}));

vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestOrgId: (...args: unknown[]) => mockGetRequestOrgId(...args),
  getRequestUserEmail: (...args: unknown[]) => mockGetRequestUserEmail(...args),
}));

vi.mock("@agent-native/core/sharing", () => ({
  ForbiddenError: MockForbiddenError,
  resolveAccess: (...args: unknown[]) => mockResolveAccess(...args),
}));

vi.mock("drizzle-orm", () => ({
  and: (...conditions: unknown[]) => ({ kind: "and", conditions }),
  asc: vi.fn(),
  eq: (column: unknown, value: unknown) => ({ kind: "eq", column, value }),
  or: (...conditions: unknown[]) => ({ kind: "or", conditions }),
  sql: vi.fn(),
}));

vi.mock("../server/db/index.js", () => ({
  getDb: () => mockDb,
  schema: {
    recordingShares: {
      id: "recordingShares.id",
      principalType: "recordingShares.principalType",
      principalId: "recordingShares.principalId",
      resourceId: "recordingShares.resourceId",
    },
    recordingViewers: {
      id: "recordingViewers.id",
      recordingId: "recordingViewers.recordingId",
      viewerEmail: "recordingViewers.viewerEmail",
    },
    recordingTranscripts: { recordingId: "recordingTranscripts.recordingId" },
    recordingReactions: {
      recordingId: "recordingReactions.recordingId",
      createdAt: "recordingReactions.createdAt",
    },
    recordingCtas: {
      recordingId: "recordingCtas.recordingId",
      createdAt: "recordingCtas.createdAt",
    },
    recordingTags: {
      recordingId: "recordingTags.recordingId",
      tag: "recordingTags.tag",
    },
    recordingBrowserDiagnostics: {
      recordingId: "recordingBrowserDiagnostics.recordingId",
    },
    recordingBugReports: { recordingId: "recordingBugReports.recordingId" },
    meetings: {
      id: "meetings.id",
      title: "meetings.title",
      recordingId: "meetings.recordingId",
    },
    captureSessions: {
      id: "captureSessions.id",
      recordingId: "captureSessions.recordingId",
      ownerEmail: "captureSessions.ownerEmail",
    },
    captureMarkers: {
      id: "captureMarkers.id",
      sessionId: "captureMarkers.sessionId",
      label: "captureMarkers.label",
      kind: "captureMarkers.kind",
      requestedAt: "captureMarkers.requestedAt",
      mediaTimeMs: "captureMarkers.mediaTimeMs",
      uncertaintyMs: "captureMarkers.uncertaintyMs",
    },
  },
}));

vi.mock("../server/lib/agent-recording-access.js", () => ({
  isAgentRecordingCaller: (...args: unknown[]) =>
    mockIsAgentRecordingCaller(...args),
}));

vi.mock("../server/lib/player-video-url.js", () => ({
  resolvePlayerVideoUrl: (...args: unknown[]) =>
    mockResolvePlayerVideoUrl(...args),
}));

vi.mock("../server/lib/player-thumbnail-url.js", () => ({
  resolvePlayerThumbnailUrl: (...args: unknown[]) =>
    mockResolvePlayerThumbnailUrl(...args),
}));

vi.mock("../server/lib/media-verification-state.js", () => ({
  isMediaVerificationPending: vi.fn(() => false),
}));

vi.mock("../server/lib/seekable-media-state.js", () => ({
  isSeekableRepairPending: (...args: unknown[]) =>
    mockIsSeekableRepairPending(...args),
}));

vi.mock("../server/lib/transcript-versions.js", () => ({
  listTranscriptVersions: (...args: unknown[]) =>
    mockListTranscriptVersions(...args),
}));

vi.mock("../server/lib/recordings.js", () => ({
  parseSpaceIds: vi.fn(() => []),
  countRecordingViews: (recordingId: string) =>
    mockCountRecordingViews(recordingId),
}));

vi.mock("../server/lib/recording-comments.js", () => ({
  listRecordingComments: (recordingId: string) => mockComments(recordingId),
}));

vi.mock("../server/lib/user-identities.js", () => ({
  hydrateCommentAuthorNames: async (comments: unknown[]) => comments,
}));
vi.mock("../shared/browser-diagnostics.js", () => ({
  parseBrowserDiagnosticsRow: vi.fn(() => null),
}));

vi.mock("../shared/builder-credits.js", () => ({
  CLIPS_BUILDER_CREDITS_STATE_KEY: "clips-builder-credits",
  normalizeBuilderCreditsStatus: vi.fn(() => null),
}));

vi.mock("../shared/transcript-segments.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../shared/transcript-segments.js")
  >()),
  normalizeTranscriptSegments: vi.fn(() => []),
  parseTranscriptSegments: vi.fn(() => []),
}));

vi.mock("../shared/transcript-status.js", () => ({
  resolveTranscriptPresentation: vi.fn(() => ({
    status: "pending",
    failureReason: null,
  })),
}));

import { normalizeTranscriptSegments } from "../shared/transcript-segments.js";
import action from "./get-recording-player-data";

it("reads without opening an app view in chat", () => {
  expect((action as { mcpApp?: unknown }).mcpApp).toEqual({
    compactCatalog: true,
  });
});

describe("get-recording-player-data direct public access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetRequestUserEmail.mockReturnValue("viewer@example.com");
    mockGetRequestOrgId.mockReturnValue("org-1");
    mockIsAgentRecordingCaller.mockImplementation(
      (caller: string | undefined) => caller === "tool",
    );
    mockIsSeekableRepairPending.mockResolvedValue(false);
    mockShareLimit.mockResolvedValue([]);
    mockMarkerLimit.mockResolvedValue([]);
  });

  it("does not query capture markers before recording access resolves", async () => {
    mockResolveAccess.mockResolvedValue(null);

    await expect(action.run({ recordingId: "rec-1" })).rejects.toThrow(
      "No access to recording rec-1",
    );

    expect(mockMarkerQuery.from).not.toHaveBeenCalled();
  });

  it.each(["admin", "editor", "viewer"] as const)(
    "withholds a trashed recording's direct player payload from %s callers",
    async (role) => {
      mockResolveAccess.mockResolvedValue({
        role,
        resource: {
          id: "rec-1",
          visibility: "org",
          password: null,
          expiresAt: null,
          trashedAt: "2026-10-22T12:00:00.000Z",
        },
      });
      await expect(action.run({ recordingId: "rec-1" })).rejects.toThrow(
        "No access to recording rec-1",
      );
      expect(mockDb.select).not.toHaveBeenCalled();
    },
  );

  it.each(["admin", "editor", "viewer"] as const)(
    "requires an explicit recording share for %s callers",
    async (role) => {
      mockResolveAccess.mockResolvedValue({
        role,
        resource: {
          id: "rec-1",
          visibility: "public",
          password: null,
          expiresAt: null,
        },
      });

      await expect(action.run({ recordingId: "rec-1" })).rejects.toThrow(
        "Open this recording from its share link instead of the direct recording URL",
      );

      expect(mockDb.select).toHaveBeenCalledWith({
        id: "recordingShares.id",
      });
      expect(mockShareLimit).toHaveBeenCalledTimes(1);
    },
  );

  it("keeps password-protected public recordings on the share flow for agents", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        id: "rec-1",
        visibility: "public",
        password: "protected",
        expiresAt: null,
      },
    });

    await expect(
      action.run({ recordingId: "rec-1" }, { caller: "tool" } as never),
    ).rejects.toThrow(
      "Open this recording from its share link instead of the direct recording URL",
    );
  });
});

function emptyPlayerQuery() {
  const query: Record<string, unknown> = {};
  query.from = () => query;
  query.where = () => query;
  query.orderBy = async () => [];
  query.limit = async () => [];
  return query;
}

describe("get-recording-player-data view count", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPlayerQuery.build = emptyPlayerQuery;
    mockComments.mockResolvedValue([]);
    mockCountRecordingViews.mockClear();
    mockCountRecordingViews.mockResolvedValue(0);
    mockIsSeekableRepairPending.mockClear();
    mockIsSeekableRepairPending.mockResolvedValue(false);
    mockResolvePlayerVideoUrl.mockClear();
    mockShareLimit.mockResolvedValue([]);
    mockMarkerLimit.mockResolvedValue([]);
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        id: "rec-1",
        ownerEmail: "owner@example.com",
        visibility: "private",
        password: null,
        expiresAt: null,
        status: "ready",
        chaptersJson: "[]",
        folderId: "folder-1",
        videoUrl: "https://cdn.example.com/rec-1.webm",
        videoSizeBytes: 1234,
      },
    });
  });

  afterEach(() => {
    mockPlayerQuery.build = null;
  });

  it.each([
    null,
    "",
    '{"trims":"bad"}',
    '{"trims":[{"startMs":0,"endMs":100,"excluded":true}]}',
  ])("holds the signed-in viewer with edits %s", async (editsJson) => {
    vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", undefined);
    mockShareLimit.mockResolvedValue([{ id: "share-1" }]);
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        id: "rec-1",
        visibility: "public",
        ownerEmail: "owner@example.com",
        status: "ready",
        videoUrl: "/api/video/rec-1",
        durationMs: 3000,
        editsJson,
        filmstripUrl: "/film.jpg",
        enableDownloads: true,
      },
    });
    const result = await action.run({ recordingId: "rec-1" });
    expect(result.recording).toMatchObject({
      videoUrl: null,
      filmstripUrl: null,
      enableDownloads: false,
      viewerMessage: "This clip isn't available right now.",
    });
    expect(result.transcript).toBeNull();
  });

  it("redacts other viewers' reaction emails and email-derived names for public viewers", async () => {
    const reactionRows = [
      {
        id: "rx-other-email-name",
        emoji: "👍",
        videoTimestampMs: 1000,
        viewerEmail: "alice@example.com",
        viewerName: "alice@example.com",
        createdAt: "2026-12-30T00:00:00.000Z",
      },
      {
        id: "rx-other-safe-name",
        emoji: "❤️",
        videoTimestampMs: 2000,
        viewerEmail: "bob@example.com",
        viewerName: "Bobby Tables",
        createdAt: "2026-12-30T00:01:00.000Z",
      },
      {
        id: "rx-self",
        emoji: "🎉",
        videoTimestampMs: 3000,
        viewerEmail: "viewer@example.com",
        viewerName: "viewer@example.com",
        createdAt: "2026-12-30T00:02:00.000Z",
      },
    ];
    mockPlayerQuery.build = () => {
      let table: unknown = null;
      const query: Record<string, unknown> = {};
      query.from = (t: unknown) => {
        table = t;
        return query;
      };
      query.where = () => query;
      query.orderBy = async () =>
        table &&
        typeof table === "object" &&
        "recordingId" in table &&
        table.recordingId === "recordingReactions.recordingId"
          ? reactionRows
          : [];
      query.limit = async () => [];
      return query;
    };
    mockShareLimit.mockResolvedValue([{ id: "share-1" }]);
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        id: "rec-1",
        visibility: "public",
        ownerEmail: "owner@example.com",
        status: "ready",
        videoUrl: "/api/video/rec-1",
        durationMs: 3000,
        enableReactions: true,
      },
    });
    const publicResult = await action.run(
      { recordingId: "rec-1" },
      { userEmail: "viewer@example.com" } as never,
    );
    expect(publicResult.reactions).toEqual([
      expect.objectContaining({
        id: "rx-other-email-name",
        viewerEmail: null,
        viewerName: null,
      }),
      expect.objectContaining({
        id: "rx-other-safe-name",
        viewerEmail: null,
        viewerName: "Bobby Tables",
      }),
      expect.objectContaining({
        id: "rx-self",
        viewerEmail: "viewer@example.com",
        viewerName: "viewer@example.com",
      }),
    ]);

    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        id: "rec-1",
        visibility: "public",
        ownerEmail: "owner@example.com",
        status: "ready",
        videoUrl: "/api/video/rec-1",
        durationMs: 3000,
        enableReactions: true,
      },
    });
    const ownerResult = await action.run(
      { recordingId: "rec-1" },
      { userEmail: "owner@example.com" } as never,
    );
    expect(ownerResult.reactions[0]).toMatchObject({
      viewerEmail: "alice@example.com",
      viewerName: "alice@example.com",
    });
  });

  it.each(["viewer", "editor", "owner"])(
    "uses the correct playback timeline for a signed-in %s",
    async (role) => {
      const editsJson = JSON.stringify({
        viewerCopyId: "active",
        trims: [{ startMs: 1000, endMs: 2000, excluded: true }],
      });
      mockViewerCopy.mockResolvedValue({
        state: "ready",
        video: "https://cdn.example.com/kept.mp4",
        revision: "new",
      });
      mockShareLimit.mockResolvedValue([{ id: "share-1" }]);
      mockResolveAccess.mockResolvedValue({
        role,
        resource: {
          id: "rec-1",
          visibility: "public",
          ownerEmail: "owner@example.com",
          status: "ready",
          videoUrl: "/api/video/rec-1",
          durationMs: 3000,
          mediaUpdatedAt: "source-version",
          editsJson,
        },
      });
      const result = await action.run({ recordingId: "rec-1" });
      expect(result.recording.durationMs).toBe(role === "viewer" ? 2000 : 3000);
      expect(result.recording.mediaUpdatedAt).toBe(
        role === "viewer" ? "new" : "source-version",
      );
      expect(result.recording.editsJson).toBe(
        role === "viewer" ? "{}" : editsJson,
      );
      expect(JSON.stringify(result)).not.toContain("kept.mp4");
    },
  );
  it("returns the counted-view total for the recording", async () => {
    mockCountRecordingViews.mockResolvedValue(9);

    const result = await action.run({ recordingId: "rec-1" });

    expect(result.viewCount).toBe(9);
    expect(mockCountRecordingViews).toHaveBeenCalledWith("rec-1");
  });

  it("returns upload identity only to recording editors", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        id: "rec-1",
        ownerEmail: "owner@example.com",
        visibility: "private",
        password: null,
        expiresAt: null,
        status: "processing",
        chaptersJson: "[]",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
    });

    const result = await action.run({ recordingId: "rec-1" });

    expect(result.recording.uploadAttemptId).toBe("attempt-1");
    expect(result.recording.uploadGenerationId).toBe("generation-1");
  });

  it("holds the filmstrip back while redactions are pending", async () => {
    mockShareLimit.mockResolvedValue([{ id: "share-1" }]);
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        id: "rec-1",
        visibility: "public",
        password: null,
        expiresAt: null,
        videoUrl: "https://cdn.example.com/video.mp4",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
        filmstripUrl: "https://cdn.example.com/strip.jpg",
        editsJson: JSON.stringify({
          trims: [],
          overlays: [
            {
              kind: "redact",
              id: "r1",
              startMs: 0,
              endMs: 5_000,
              keys: [{ atMs: 0, x: 0.1, y: 0.1, w: 0.2, h: 0.2 }],
            },
          ],
        }),
      },
    });
    mockPlayerQuery.build = () => {
      const query: Record<string, unknown> = {};
      query.from = () => query;
      query.where = () => query;
      query.orderBy = async () => [];
      query.limit = async () => [];
      query.then = (resolve: (rows: unknown[]) => unknown) => resolve([]);
      return query;
    };

    const result = await action.run({ recordingId: "rec-1" });

    expect(result.recording.filmstripUrl).toBeNull();
    expect(result.recording.uploadAttemptId).toBeUndefined();
    expect(result.recording.uploadGenerationId).toBeUndefined();
  });

  it("keeps a mid-burn screenshot's leftover file URLs from viewers", async () => {
    // The marker lists the unredacted original until it is deleted; handing
    // it out would get round the hold the media routes enforce.
    mockShareLimit.mockResolvedValue([{ id: "share-1" }]);
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        id: "rec-1",
        kind: "image",
        visibility: "public",
        password: null,
        expiresAt: null,
        imageUrl: "https://cdn.example.com/burned.png",
        mediaUpdatedAt: "burned-version",
        editsJson: JSON.stringify({
          burnInProgress: {
            staleUrls: ["https://cdn.example.com/original.png"],
          },
        }),
      },
    });
    mockPlayerQuery.build = () => {
      const query: Record<string, unknown> = {};
      query.from = () => query;
      query.where = () => query;
      query.orderBy = async () => [];
      query.limit = async () => [];
      query.then = (resolve: (rows: unknown[]) => unknown) => resolve([]);
      return query;
    };

    const result = await action.run({ recordingId: "rec-1" });

    expect(result.recording.mediaUpdatedAt).toBe("burned-version");
    expect(JSON.stringify(result)).not.toContain("original.png");
  });

  it.each([
    "{not json",
    JSON.stringify({ annotations: { id: "not-an-array" } }),
    JSON.stringify({ burnInProgress: { editsJson: "{not json" } }),
  ])(
    "fails when an editor's screenshot edits cannot be read: %s",
    async (editsJson) => {
      mockResolveAccess.mockResolvedValue({
        role: "owner",
        resource: {
          id: "rec-1",
          kind: "image",
          visibility: "private",
          password: null,
          expiresAt: null,
          imageUrl: "https://cdn.example.com/screenshot.png",
          editsJson,
        },
      });

      await expect(action.run({ recordingId: "rec-1" })).rejects.toThrow(
        "CLIPS_SCREENSHOT_EDITS_UNREADABLE",
      );
    },
  );

  it.each([
    ["owner", true],
    ["admin", true],
    ["editor", true],
    ["viewer", false],
  ] as const)(
    "lists replaced transcripts to a %s only if they can edit",
    async (role, listed) => {
      const versions = [
        {
          id: "version-1",
          replacedAt: "2026-10-16T12:00:00.000Z",
          reason: "import",
          source: null,
          language: "en",
          preview: "Automatic words.",
        },
      ];
      mockListTranscriptVersions.mockReset();
      mockListTranscriptVersions.mockImplementation(async () => versions);
      mockShareLimit.mockResolvedValue([{ id: "share-1" }]);
      mockResolveAccess.mockResolvedValue({
        role,
        resource: {
          id: "rec-1",
          ownerEmail: "owner@example.com",
          visibility: "public",
          password: null,
          expiresAt: null,
          status: "ready",
          chaptersJson: "[]",
          enableDownloads: true,
          editsJson: JSON.stringify({
            trims: [{ startMs: 1000, endMs: 2000, excluded: true }],
          }),
          filmstripUrl: "/original.jpg",
        },
      });
      let transcriptRead = false;
      mockPlayerQuery.build = () => {
        const query: Record<string, unknown> = {};
        query.from = () => query;
        query.where = () => query;
        query.orderBy = async () => [];
        query.limit = async () => {
          if (transcriptRead) return [];
          transcriptRead = true;
          return [
            {
              recordingId: "rec-1",
              status: "ready",
              fullText: "Imported words.",
              segmentsJson: "[]",
              language: "en",
              source: "imported",
              importId: "import-1",
            },
          ];
        };
        query.then = (resolve: (rows: unknown[]) => unknown) => resolve([]);
        return query;
      };

      const result = await action.run({ recordingId: "rec-1" });

      expect(result.recording.enableDownloads).toBe(listed);
      expect(result.recording.filmstripUrl).toBe(
        listed ? "/original.jpg" : null,
      );
      expect(result.transcript?.fullText).toBe(listed ? "Imported words." : "");
      if (listed) {
        expect(result.transcript?.versions).toEqual(versions);
        expect(mockListTranscriptVersions).toHaveBeenCalledWith(
          mockDb,
          "rec-1",
        );
      } else {
        expect(result.transcript).not.toHaveProperty("versions");
        expect(mockListTranscriptVersions).not.toHaveBeenCalled();
      }
      mockListTranscriptVersions.mockReset();
    },
  );

  it.each([
    { segmentsJson: "[{", unreadable: true },
    { segmentsJson: "[]", unreadable: false },
  ])(
    "only calls an empty transcript no speech when its saved lines can be read ($segmentsJson)",
    async ({ segmentsJson, unreadable }) => {
      mockResolveAccess.mockResolvedValue({
        role: "owner",
        resource: {
          id: "rec-1",
          ownerEmail: "owner@example.com",
          visibility: "private",
          password: null,
          expiresAt: null,
          status: "ready",
          chaptersJson: "[]",
        },
      });
      let transcriptRead = false;
      mockPlayerQuery.build = () => {
        const query: Record<string, unknown> = {};
        query.from = () => query;
        query.where = () => query;
        query.orderBy = async () => [];
        query.limit = async () => {
          if (transcriptRead) return [];
          transcriptRead = true;
          return [
            {
              recordingId: "rec-1",
              status: "ready",
              fullText: "",
              segmentsJson,
              language: "en",
            },
          ];
        };
        query.then = (resolve: (rows: unknown[]) => unknown) => resolve([]);
        return query;
      };

      const result = await action.run({ recordingId: "rec-1" });

      if (unreadable) {
        expect(result.transcript).toMatchObject({ segmentsUnreadable: true });
        expect(result.transcript?.status).not.toBe("failed");
        expect(result.transcript?.failureReason).toBeNull();
      } else {
        expect(result.transcript).not.toHaveProperty("segmentsUnreadable");
        expect(result.transcript).toMatchObject({
          status: "failed",
          failureReason: expect.stringContaining("No speech was detected"),
        });
      }
    },
  );

  it("reports zero views without failing the player payload", async () => {
    const result = await action.run({ recordingId: "rec-1" });

    expect(result.viewCount).toBe(0);
    expect(result.recording.id).toBe("rec-1");
    expect(result.recording.folderId).toBe("folder-1");
  });

  it.each(["owner", "viewer"])(
    "applies owner visibility to disabled comments in the %s player payload",
    async (role) => {
      mockResolveAccess.mockResolvedValue({
        role,
        resource: {
          id: "rec-1",
          ownerEmail: "owner@example.com",
          visibility: "org",
          enableComments: false,
          password: null,
          expiresAt: null,
          status: "ready",
          chaptersJson: "[]",
        },
      });
      mockComments.mockResolvedValue([
        {
          id: "comment-1",
          authorEmail: "author@example.com",
          authorName: "Author",
          content: "Saved comment",
          mentions: [],
        },
      ]);
      const result = await action.run({ recordingId: "rec-1" });
      expect(result.comments.map((comment) => comment.content)).toEqual(
        role === "owner" ? ["Saved comment"] : [],
      );
    },
  );

  it("includes a trashed recording's timestamp in the player payload", async () => {
    const trashedAt = "2026-09-22T12:00:00.000Z";
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        id: "rec-1",
        ownerEmail: "owner@example.com",
        visibility: "private",
        password: null,
        expiresAt: null,
        status: "ready",
        chaptersJson: "[]",
        trashedAt,
      },
    });

    const result = await action.run({ recordingId: "rec-1" });

    expect(result.recording.trashedAt).toBe(trashedAt);
  });

  it("returns only bounded marker presentation data for the authorized recording", async () => {
    mockMarkerLimit.mockResolvedValueOnce([
      {
        id: "marker-1",
        label: "Menu opened",
        kind: "observed-endpoint",
        requestedAt: "2026-09-07T12:00:00.000Z",
        mediaTimeMs: 1250,
        uncertaintyMs: 40,
        ownerEmail: "owner@example.com",
        secretHash: "do-not-expose",
      },
    ]);

    const result = await action.run({ recordingId: "rec-1" });

    expect(result.captureMarkers).toEqual([
      {
        id: "marker-1",
        label: "Menu opened",
        kind: "observed-endpoint",
        requestedAt: "2026-09-07T12:00:00.000Z",
        mediaTimeMs: 1250,
        uncertaintyMs: 40,
      },
    ]);
    expect(mockMarkerQuery.from).toHaveBeenCalledWith(
      expect.objectContaining({ id: "captureMarkers.id" }),
    );
    expect(mockMarkerQuery.where).toHaveBeenCalledWith({
      kind: "and",
      conditions: [
        {
          kind: "eq",
          column: "captureSessions.recordingId",
          value: "rec-1",
        },
        {
          kind: "eq",
          column: "captureSessions.ownerEmail",
          value: "owner@example.com",
        },
      ],
    });
    expect(mockMarkerLimit).toHaveBeenCalledWith(200);
    expect(JSON.stringify(result.captureMarkers)).not.toContain("ownerEmail");
    expect(JSON.stringify(result.captureMarkers)).not.toContain("secretHash");
  });

  it("never returns capture markers to a viewer of a shared recording", async () => {
    mockShareLimit.mockResolvedValue([{ id: "share-1" }]);
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        id: "rec-1",
        ownerEmail: "owner@example.com",
        visibility: "public",
        password: null,
        expiresAt: null,
        status: "ready",
        chaptersJson: "[]",
        videoUrl: "https://cdn.example.com/rec-1.webm",
      },
    });
    mockMarkerLimit.mockResolvedValue([
      {
        id: "marker-1",
        label: "Opened the cut menu",
        kind: "action-intent",
        requestedAt: "2026-09-07T12:00:00.000Z",
        mediaTimeMs: 1250,
        uncertaintyMs: 40,
      },
    ]);

    const result = await action.run({ recordingId: "rec-1" });

    expect(result.captureMarkers).toEqual([]);
    expect(mockMarkerQuery.from).not.toHaveBeenCalled();
  });

  it("exposes pending seekable repair state to the player", async () => {
    mockIsSeekableRepairPending.mockResolvedValue(true);

    const result = await action.run({ recordingId: "rec-1" });

    expect(result.recording.seekableRepairPending).toBe(true);
    expect(mockIsSeekableRepairPending).toHaveBeenCalledWith({
      ownerEmail: "owner@example.com",
      recordingId: "rec-1",
      recordingStatus: "ready",
      videoUrl: "https://cdn.example.com/rec-1.webm",
    });
  });

  it("keeps an owner's expired recording available", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        id: "rec-1",
        ownerEmail: "owner@example.com",
        visibility: "private",
        password: null,
        expiresAt: "2020-01-01T00:00:00.000Z",
        status: "ready",
        chaptersJson: "[]",
        videoUrl: "https://cdn.example.com/rec-1.webm",
        videoSizeBytes: 1234,
      },
    });

    const result = await action.run({ recordingId: "rec-1" });

    expect(result.recording.id).toBe("rec-1");
  });

  it("keeps owner media behind the same-origin video proxy", async () => {
    mockResolveAccess.mockResolvedValueOnce({
      role: "owner",
      resource: {
        id: "rec-1",
        ownerEmail: "owner@example.com",
        visibility: "private",
        password: null,
        expiresAt: null,
        status: "ready",
        chaptersJson: "[]",
        videoUrl: "https://cdn.example.com/rec-1.webm",
        videoSizeBytes: 1234,
        thumbnailUrl: "https://cdn.example.com/rec-1.jpg",
        animatedThumbnailUrl: "https://cdn.example.com/preview.gif",
      },
    });

    const result = await action.run({ recordingId: "rec-1" });

    expect(mockResolvePlayerVideoUrl).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "rec-1",
        videoUrl: "https://cdn.example.com/rec-1.webm",
      }),
      {
        addPasswordToken: false,
        proxyRemoteMedia: true,
      },
    );
    expect(result.recording.videoUrl).toBe("/api/video/rec-1");
    expect(mockResolvePlayerThumbnailUrl).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "rec-1",
        thumbnailUrl: "https://cdn.example.com/rec-1.jpg",
      }),
    );
    expect(mockResolvePlayerThumbnailUrl).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "rec-1",
        animatedThumbnailUrl: "https://cdn.example.com/preview.gif",
      }),
      { animated: true },
    );
    expect(result.recording.thumbnailUrl).toBe("/api/thumbnail/rec-1");
    expect(result.recording.animatedThumbnailUrl).toBe(
      "/api/thumbnail/rec-1?animated=1",
    );
    expect(result.recording.videoSizeBytes).toBe(1234);
  });
});

describe("get-recording-player-data for agents reading a YouTube clip", () => {
  const comment = {
    id: "comment-1",
    recordingId: "rec-yt",
    threadId: "comment-1",
    parentId: null,
    authorEmail: "viewer@example.com",
    authorName: "Viewer",
    content: "This is where it breaks",
    mentions: [],
    videoTimestampMs: 12_000,
    emojiReactionsJson: "{}",
    resolved: false,
    createdAt: "2026-10-16T00:00:00.000Z",
    updatedAt: "2026-10-16T00:00:00.000Z",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetRequestUserEmail.mockReturnValue("owner@example.com");
    mockIsSeekableRepairPending.mockResolvedValue(false);
    mockCountRecordingViews.mockResolvedValue(0);
    mockShareLimit.mockResolvedValue([]);
    mockPlayerQuery.build = emptyPlayerQuery;
    mockComments.mockResolvedValue([comment]);
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        id: "rec-yt",
        enableComments: true,
        ownerEmail: "owner@example.com",
        visibility: "private",
        password: null,
        expiresAt: null,
        status: "ready",
        chaptersJson: "[]",
        sourceAppName: "YouTube",
        sourceWindowTitle: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
        videoUrl: "https://www.youtube.com/embed/jNQXAC9IVRw",
      },
    });
    vi.mocked(normalizeTranscriptSegments).mockReturnValue([
      { startMs: 8_000, endMs: 11_000, text: "Now paste the link." },
      { startMs: 11_000, endMs: 14_000, text: "And it fails here." },
      { startMs: 40_000, endMs: 42_000, text: "Unrelated." },
    ]);
  });

  afterEach(() => {
    mockPlayerQuery.build = null;
    vi.mocked(normalizeTranscriptSegments).mockReturnValue([]);
  });

  it("says frames aren't available and gives each comment its transcript", async () => {
    const result = await action.run({ recordingId: "rec-yt" }, {
      caller: "mcp",
    } as any);

    expect(result.media).toMatchObject({
      embedProvider: "youtube",
      framesAvailable: false,
      note: expect.stringContaining("frames aren't available"),
    });
    expect(result.comments[0]).toMatchObject({
      videoTimestampMs: 12_000,
      transcriptContext: {
        startMs: 8_000,
        endMs: 14_000,
        text: "Now paste the link. And it fails here.",
      },
    });
  });

  it("withholds frames from a hosted clip until it is ready", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        id: "rec-native",
        ownerEmail: "owner@example.com",
        visibility: "private",
        password: null,
        expiresAt: null,
        status: "processing",
        chaptersJson: "[]",
        sourceAppName: null,
        sourceWindowTitle: null,
        videoUrl: "/api/video/rec-native",
      },
    });

    const result = await action.run({ recordingId: "rec-native" }, {
      caller: "mcp",
    } as any);

    expect(result.media).toMatchObject({
      embedProvider: null,
      framesAvailable: false,
      note: expect.stringContaining("still processing"),
    });
  });

  it("keeps image-only comments in the browser player without agent context", async () => {
    const attachments = [
      { url: "https://cdn.builder.io/api/v1/image/clip", name: "Frame" },
    ];
    mockComments.mockResolvedValue([{ ...comment, content: "", attachments }]);
    const result = await action.run({ recordingId: "rec-yt" });

    expect(result).not.toHaveProperty("media");
    expect(result.comments[0]).toMatchObject({ content: "", attachments });
    expect(result.comments[0]).not.toHaveProperty("transcriptContext");
  });

  it("runs post-access player metadata queries in parallel instead of sequentially", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        id: "rec-parallel",
        ownerEmail: "owner@example.com",
        visibility: "private",
        password: null,
        expiresAt: null,
        status: "ready",
        enableComments: true,
        chaptersJson: "[]",
        sourceAppName: null,
        sourceWindowTitle: null,
        videoUrl: "https://storage.example.com/rec-parallel.webm",
      },
    });

    let resolveTranscript!: (rows: unknown[]) => void;
    let queriesStartedBeforeTranscriptSettled = 0;
    let transcriptSettled = false;
    let selectIndex = 0;

    mockPlayerQuery.build = () => {
      const idx = selectIndex++;
      type MockSelectChain = {
        from: () => MockSelectChain;
        where: () => MockSelectChain;
        orderBy: () => Promise<unknown[]>;
        limit: () => Promise<unknown[]>;
      };
      const q: MockSelectChain = {
        from: () => q,
        where: () => q,
        orderBy: () => {
          if (!transcriptSettled) queriesStartedBeforeTranscriptSettled++;
          return Promise.resolve([]);
        },
        limit: () => {
          if (idx === 0) {
            return new Promise<unknown[]>((resolve) => {
              resolveTranscript = (rows) => {
                transcriptSettled = true;
                resolve(rows);
              };
            });
          }
          if (!transcriptSettled) queriesStartedBeforeTranscriptSettled++;
          return Promise.resolve([]);
        },
      };
      return q;
    };

    const runPromise = action.run({ recordingId: "rec-parallel" });
    await vi.waitFor(() => {
      expect(resolveTranscript).toBeDefined();
      expect(queriesStartedBeforeTranscriptSettled).toBeGreaterThanOrEqual(4);
    });
    resolveTranscript([]);

    const result = await runPromise;
    expect(result.recording.videoUrl).toBe("/api/video/rec-1");
  });

  it("blocks unauthorized private clip access before running metadata queries or resolving video URL", async () => {
    mockResolveAccess.mockResolvedValue(null);
    mockPlayerQuery.build = () => {
      throw new Error(
        "should not query recording tables when access is denied",
      );
    };

    await expect(
      action.run({ recordingId: "rec-private-denied" }),
    ).rejects.toThrow("No access to recording rec-private-denied");
    expect(mockResolvePlayerVideoUrl).not.toHaveBeenCalled();
    expect(mockComments).not.toHaveBeenCalled();
  });
});
