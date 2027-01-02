const viewerCopy = vi.hoisted(() => vi.fn());
vi.mock("../../lib/viewer-copy.js", () => ({ resolveViewerCopy: viewerCopy }));
const cutEdits = JSON.stringify({
  viewerCopyId: "new",
  trims: [{ startMs: 1000, endMs: 2000, excluded: true }],
});
const prepared = {
  state: "ready",
  revision: "current",
  video: "https://cdn.example.com/kept.mp4",
  poster: "https://cdn.example.com/kept.jpg",
  animation: "https://cdn.example.com/kept.gif",
};
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.stubEnv("CLIPS_VIEWER_COPIES", "1");
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
  vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", "release-verified");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const mockGetHeader = vi.hoisted(() => vi.fn());
const mockGetQuery = vi.hoisted(() => vi.fn());
const mockGetRequestURL = vi.hoisted(() => vi.fn());
const mockSetResponseHeader = vi.hoisted(() => vi.fn());
const mockSetResponseStatus = vi.hoisted(() => vi.fn());
const mockSetCookie = vi.hoisted(() => vi.fn());
const mockSignShortLivedToken = vi.hoisted(() => vi.fn());
const mockVerifyShortLivedToken = vi.hoisted(() => vi.fn());
const mockSignScopedAgentAccessToken = vi.hoisted(() => vi.fn());
const mockVerifyScopedAgentAccessToken = vi.hoisted(() => vi.fn());
const mockGetSession = vi.hoisted(() => vi.fn());
const mockResolveAccess = vi.hoisted(() => vi.fn());
const mockGetOrganizationRoleForEmail = vi.hoisted(() => vi.fn());
const mockGetDb = vi.hoisted(() => vi.fn());
const mockVerifySharePassword = vi.hoisted(() => vi.fn());
const mockResolvePlayerVideoUrl = vi.hoisted(() => vi.fn());
const mockBuildAgentApiUrls = vi.hoisted(() => vi.fn());
const mockIsMediaVerificationPending = vi.hoisted(() => vi.fn());
const mockIsSeekableRepairPending = vi.hoisted(() => vi.fn());
const mockCountRecordingViews = vi.hoisted(() => vi.fn());
const mockCountRecordingAgentViews = vi.hoisted(() => vi.fn());
const mockHasExplicitRecordingShare = vi.hoisted(() => vi.fn());
const mockListComments = vi.hoisted(() =>
  vi.fn(async (_recordingId: string): Promise<unknown[]> => []),
);

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getHeader: (...args: unknown[]) => mockGetHeader(...args),
  getQuery: (...args: unknown[]) => mockGetQuery(...args),
  getRequestURL: (...args: unknown[]) => mockGetRequestURL(...args),
  setResponseHeader: (...args: unknown[]) => mockSetResponseHeader(...args),
  setResponseStatus: (...args: unknown[]) => mockSetResponseStatus(...args),
  setCookie: (...args: unknown[]) => mockSetCookie(...args),
}));

vi.mock("drizzle-orm", () => ({
  asc: vi.fn(),
  eq: vi.fn(),
  sql: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  getForwardedRequestOrigin: (...args: unknown[]) =>
    mockGetRequestURL(...args).origin,
  getForwardedRequestURL: (...args: unknown[]) => mockGetRequestURL(...args),
  getSession: (...args: unknown[]) => mockGetSession(...args),
  signShortLivedToken: (...args: unknown[]) => mockSignShortLivedToken(...args),
  verifyShortLivedToken: (...args: unknown[]) =>
    mockVerifyShortLivedToken(...args),
  signScopedAgentAccessToken: (...args: unknown[]) =>
    mockSignScopedAgentAccessToken(...args),
  verifyScopedAgentAccessToken: (...args: unknown[]) =>
    mockVerifyScopedAgentAccessToken(...args),
}));

vi.mock("@agent-native/core/sharing", () => ({
  resolveAccess: (...args: unknown[]) => mockResolveAccess(...args),
}));

vi.mock("../../db/index.js", () => ({
  getDb: (...args: unknown[]) => mockGetDb(...args),
  schema: {
    recordings: { id: "recordings.id" },
    recordingTranscripts: { recordingId: "transcripts.recordingId" },
    recordingReactions: {
      recordingId: "reactions.recordingId",
      createdAt: "reactions.createdAt",
    },
    recordingCtas: {
      recordingId: "ctas.recordingId",
      createdAt: "ctas.createdAt",
    },
  },
}));

vi.mock("../../lib/recordings.js", () => ({
  countRecordingViews: (...args: unknown[]) => mockCountRecordingViews(...args),
  getOrganizationRoleForEmail: (...args: unknown[]) =>
    mockGetOrganizationRoleForEmail(...args),
  parseSpaceIds: vi.fn(() => []),
  sameOwnerEmail: (left: string, right: string) =>
    left.trim().toLowerCase() === right.trim().toLowerCase(),
}));

vi.mock("../../lib/recording-comments.js", () => ({
  listRecordingComments: mockListComments,
}));

vi.mock("../../lib/agent-views.js", () => ({
  countRecordingAgentViews: (...args: unknown[]) =>
    mockCountRecordingAgentViews(...args),
}));

vi.mock("../../lib/recording-share-grant.js", () => ({
  hasExplicitRecordingShare: (...args: unknown[]) =>
    mockHasExplicitRecordingShare(...args),
}));

vi.mock("../../lib/player-video-url.js", () => ({
  resolvePlayerVideoUrl: (...args: unknown[]) =>
    mockResolvePlayerVideoUrl(...args),
}));

vi.mock("../../lib/media-verification-state.js", () => ({
  isMediaVerificationPending: (...args: unknown[]) =>
    mockIsMediaVerificationPending(...args),
}));

vi.mock("../../lib/seekable-media-state.js", () => ({
  isSeekableRepairPending: (...args: unknown[]) =>
    mockIsSeekableRepairPending(...args),
}));

vi.mock("../../lib/share-password.js", () => ({
  getRecordingAccessTokenResourceId: (
    id: string,
    password: string | null,
    _version: string,
    visibility: string,
  ) => {
    const base = password ? `${id}:password-scoped` : `${id}:update-scoped`;
    return visibility === "public" ? base : `${base}:visibility:${visibility}`;
  },
  verifySharePassword: (...args: unknown[]) => mockVerifySharePassword(...args),
}));

vi.mock("../../../shared/agent-context.js", () => ({
  agentAccessTokenResourceId: (recordingId: string) =>
    `clip-agent-context:${recordingId}`,
  buildAgentApiUrls: (...args: unknown[]) => mockBuildAgentApiUrls(...args),
  CLIP_AGENT_ACCESS_TOKEN_PREFIX: "clip-agent-context",
  CLIPS_AGENT_ACCESS_PARAM: "agent_access",
}));

import handler from "./public-recording.get";

function createDbWithSelectResults(results: unknown[][]) {
  let index = 0;
  return {
    select: vi.fn(() => {
      const rows = results[index++] ?? [];
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        orderBy: vi.fn(async () => rows),
        limit: vi.fn(async () => rows),
      };
      return builder;
    }),
  };
}

function makeRecording(overrides: Record<string, unknown> = {}) {
  return {
    id: "rec-1",
    title: "Protected clip",
    description: null,
    thumbnailUrl: null,
    animatedThumbnailUrl: null,
    sourceAppName: "Screen Recorder",
    durationMs: 120_000,
    videoSizeBytes: 1200,
    editsJson: "{}",
    videoFormat: "mp4",
    width: 1920,
    height: 1080,
    hasAudio: true,
    hasCamera: false,
    status: "ready",
    uploadProgress: 100,
    failureReason: null,
    password: "encrypted-password",
    expiresAt: null,
    enableComments: false,
    enableReactions: false,
    enableDownloads: true,
    defaultSpeed: 1.2,
    animatedThumbnailEnabled: false,
    visibility: "public",
    ownerEmail: "owner@example.com",
    archivedAt: null,
    trashedAt: null,
    chaptersJson: "[]",
    spaceIds: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    mediaUpdatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("/api/public-recording route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSignShortLivedToken.mockReset();
    mockVerifyShortLivedToken.mockReset();
    mockSignScopedAgentAccessToken.mockReset();
    mockVerifyScopedAgentAccessToken.mockReset();
    mockGetHeader.mockReturnValue(undefined);
    mockGetQuery.mockReturnValue({ id: "rec-1", password: "open-sesame" });
    mockGetRequestURL.mockReturnValue(
      new URL("https://clips.example/share/rec-1"),
    );
    mockSetCookie.mockImplementation((event, name, value, options) => {
      event.setCookies.push({ name, value, options });
    });
    mockGetSession.mockResolvedValue(null);
    mockResolveAccess.mockResolvedValue(null);
    mockGetOrganizationRoleForEmail.mockResolvedValue(null);
    mockVerifyScopedAgentAccessToken.mockReturnValue({ ok: false });
    mockVerifySharePassword.mockReturnValue(true);
    mockResolvePlayerVideoUrl.mockReturnValue("/api/video/rec-1");
    mockSignScopedAgentAccessToken.mockReturnValue("agent-token");
    mockSignShortLivedToken.mockImplementation(({ resourceId }) =>
      resourceId.startsWith("clips-comment:") ? "comment-token" : "media-token",
    );
    mockBuildAgentApiUrls.mockReturnValue({
      contextUrl: "https://clips.example/api/agent-context.json?id=rec-1",
    });
    mockIsMediaVerificationPending.mockResolvedValue(false);
    mockIsSeekableRepairPending.mockResolvedValue(false);
    mockCountRecordingViews.mockResolvedValue(7);
    mockCountRecordingAgentViews.mockResolvedValue(2);
    mockHasExplicitRecordingShare.mockResolvedValue(false);
  });

  it.each([null, "viewer", "editor", "admin"])(
    "withholds trashed share data from %s callers, including existing agent tokens",
    async (role) => {
      const event = { setCookies: [] as unknown[] };
      const recording = makeRecording({
        trashedAt: "2026-10-22T12:00:00.000Z",
      });
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([[recording], [], [], [], []]),
      );
      mockGetQuery.mockReturnValue({
        id: "rec-1",
        agent_access: "existing-token",
      });
      mockVerifyScopedAgentAccessToken.mockReturnValue({ ok: true });
      if (role) {
        mockGetSession.mockResolvedValue({
          email: "viewer@example.com",
          orgId: "org-1",
        });
        mockResolveAccess.mockResolvedValue({ role, resource: recording });
      }

      expect(
        await handler(event as unknown as Parameters<typeof handler>[0]),
      ).toEqual({ error: "Not found" });
      expect(mockSetResponseStatus).toHaveBeenCalledWith(event, 404);
      expect(mockSignShortLivedToken).not.toHaveBeenCalled();
      expect(mockSignScopedAgentAccessToken).not.toHaveBeenCalled();
      expect(mockResolvePlayerVideoUrl).not.toHaveBeenCalled();
    },
  );

  it.each([
    { role: "owner", trashedAt: "2026-10-22T12:00:00.000Z" },
    { role: "viewer", trashedAt: null },
  ])(
    "keeps owner Trash previews and restored shares available: $role",
    async ({ role, trashedAt }) => {
      const recording = makeRecording({ trashedAt });
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([[recording], [], [], [], []]),
      );
      mockGetSession.mockResolvedValue({
        email: `${role}@example.com`,
        orgId: "org-1",
      });
      mockResolveAccess.mockResolvedValue({ role, resource: recording });

      expect(
        await handler({ setCookies: [] } as unknown as Parameters<
          typeof handler
        >[0]),
      ).toMatchObject({
        recording: { id: "rec-1" },
      });
    },
  );

  it.each(["owner", "viewer"])(
    "applies owner visibility to disabled comments for %s",
    async (role) => {
      const recording = makeRecording({
        password: null,
        enableComments: false,
      });
      mockGetQuery.mockReturnValue({ id: "rec-1" });
      mockGetSession.mockResolvedValue({
        email: `${role}@example.com`,
        orgId: "org-1",
      });
      mockResolveAccess.mockResolvedValue({ role, resource: recording });
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([[recording], [], [], []]),
      );
      const attachments = [
        { url: "https://cdn.builder.io/api/v1/image/clip", name: "Frame" },
      ];
      mockListComments.mockResolvedValueOnce([
        {
          id: "comment-test",
          content: "Fake saved comment",
          attachments,
          authorEmail: "author@example.com",
          authorName: "Fake author",
          mentions: [],
        },
      ]);
      const result = await handler({ setCookies: [] } as unknown as Parameters<
        typeof handler
      >[0]);
      expect(result).toMatchObject({
        comments:
          role === "owner"
            ? [{ content: "Fake saved comment", attachments }]
            : [],
      });
      expect(mockListComments).toHaveBeenCalledTimes(role === "owner" ? 1 : 0);
    },
  );

  it.each(
    [
      { mode: "password", expected: "comment-token" },
      { mode: "agent", expected: null },
      { mode: "owner", expected: null },
      { mode: "unprotected", expected: null },
      { mode: "missing", expected: undefined },
      { mode: "wrong", expected: undefined },
    ].flatMap((entry) =>
      [true, false].map((enableComments) => ({ ...entry, enableComments })),
    ),
  )(
    "issues password proof independently of comments being enabled: $mode / $enableComments",
    async ({ mode, expected, enableComments }) => {
      const rec = makeRecording({
        enableComments,
        sharePasswordVersion: "initial",
        ...(mode === "unprotected" ? { password: null } : {}),
      });
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([[rec], [], [], [], []]),
      );
      mockSignShortLivedToken
        .mockReset()
        .mockImplementation(({ resourceId }) =>
          resourceId.startsWith("clips-comment:")
            ? "comment-token"
            : "media-token",
        );
      if (mode === "agent") {
        mockGetQuery.mockReturnValue({
          id: "rec-1",
          agent_access: "agent-read-token",
        });
        mockVerifyScopedAgentAccessToken.mockReturnValue({ ok: true });
      }
      if (mode === "owner") {
        mockGetSession.mockResolvedValue({ email: "owner@example.com" });
        mockResolveAccess.mockResolvedValue({ role: "owner", resource: rec });
      }
      if (mode === "password" && !enableComments) {
        mockGetSession.mockResolvedValue({ email: "viewer@example.test" });
        mockResolveAccess.mockResolvedValue({ role: "viewer", resource: rec });
      }
      if (mode === "missing") mockGetQuery.mockReturnValue({ id: "rec-1" });
      if (mode === "wrong") mockVerifySharePassword.mockReturnValue(false);
      const result = await handler({ setCookies: [] } as unknown as Parameters<
        typeof handler
      >[0]);
      const recording = "recording" in result ? result.recording : undefined;
      expect(recording?.commentAccessToken).toBe(expected);
      if (mode === "password" && !enableComments) {
        expect(recording?.enableComments).toBe(false);
        expect("comments" in result ? result.comments : undefined).toEqual([]);
      }
      const grants = mockSignShortLivedToken.mock.calls.filter(([claims]) =>
        claims.resourceId.startsWith("clips-comment:"),
      );
      if (mode === "password") {
        expect(grants).toEqual([
          [
            {
              resourceId:
                "clips-comment:rec-1:fb0b690c4db3c30649e97252a8748e8e6e6a7c00b0f01d68d7beffa54343f494",
              ttlSeconds: 600,
            },
          ],
        ]);
        expect(mockVerifySharePassword).toHaveBeenCalledWith(
          "open-sesame",
          "encrypted-password",
        );
      } else expect(grants).toEqual([]);
    },
  );

  it("sets a protected media cookie and long fallback token after password unlock", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([[makeRecording()], [], [], [], []]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      recording: {
        videoUrl: "/api/video/rec-1?t=media-token",
        mediaAccessToken: "media-token",
        videoSizeBytes: 1200,
        mediaUpdatedAt: "2026-01-01T00:00:00.000Z",
      },
    });
    expect(mockSignShortLivedToken).toHaveBeenCalledWith({
      resourceId: "rec-1:password-scoped",
      ttlSeconds: 21_600,
    });
    expect(mockSetCookie).toHaveBeenCalledWith(
      event,
      "clips_media_rec-1",
      "media-token",
      expect.objectContaining({
        httpOnly: true,
        maxAge: 21_600,
        path: "/api/video/rec-1",
        sameSite: "none",
        secure: true,
        partitioned: true,
      }),
    );
    expect(mockSetCookie).toHaveBeenCalledTimes(1);
    expect(mockResolvePlayerVideoUrl).toHaveBeenCalledWith(
      expect.objectContaining({ id: "rec-1" }),
      expect.objectContaining({ addPasswordToken: false }),
    );
  });

  it("reuses a valid protected-media token across public-share polling", async () => {
    mockSignShortLivedToken
      .mockReset()
      .mockImplementation(({ resourceId }) =>
        resourceId.startsWith("clips-comment:")
          ? "comment-token"
          : "media-token",
      );
    const firstEvent = { setCookies: [] as unknown[] };
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ enableComments: true })],
        [],
        [],
        [],
        [],
      ]),
    );

    const firstResult = (await handler(firstEvent as any)) as any;
    const firstToken = firstResult.recording.videoUrl?.split("?t=")[1];
    expect(firstToken).toBe("media-token");

    const secondEvent = { setCookies: [] as unknown[] };
    mockGetHeader.mockImplementation((_event, name) =>
      name === "x-clips-media-token" ? firstToken : undefined,
    );
    mockVerifyShortLivedToken.mockReturnValue({ ok: true });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ enableComments: true })],
        [],
        [],
        [],
        [],
      ]),
    );

    const secondResult = (await handler(secondEvent as any)) as any;

    expect(secondResult.recording.videoUrl).toBe(
      firstResult.recording.videoUrl,
    );
    expect(secondResult.recording.mediaAccessToken).toBe(firstToken);
    expect(secondResult.recording.commentAccessToken).toBe("comment-token");
    expect(
      mockSignShortLivedToken.mock.calls.filter(([claims]) =>
        claims.resourceId.startsWith("clips-comment:"),
      ),
    ).toHaveLength(2);
    expect(mockVerifyShortLivedToken).toHaveBeenCalledWith(
      firstToken,
      "rec-1:password-scoped",
    );
    expect(
      mockSignShortLivedToken.mock.calls.filter(
        ([claims]) => claims.resourceId === "rec-1:password-scoped",
      ),
    ).toHaveLength(1);
  });

  it("does not inspect a cached media token until the password gate succeeds", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetHeader.mockImplementation((_event, name) =>
      name === "x-clips-media-token" ? "cached-token" : undefined,
    );
    mockVerifySharePassword.mockReturnValue(false);
    mockGetDb.mockReturnValue(createDbWithSelectResults([[makeRecording()]]));

    await expect(handler(event as any)).resolves.toEqual({
      error: "Password required",
      passwordRequired: true,
    });

    expect(mockVerifyShortLivedToken).not.toHaveBeenCalled();
    expect(mockSignShortLivedToken).not.toHaveBeenCalled();
  });

  it("scopes context tokens to the recording access version", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([[makeRecording()], [], [], [], []]),
    );

    await handler(event as any);

    expect(mockSignScopedAgentAccessToken).toHaveBeenCalledWith({
      resourceKind: "clip-agent-context",
      resourceId: "rec-1:password-scoped",
    });
  });

  it("holds share and embed access for all owners", async () => {
    vi.stubEnv("CLIPS_VIEWER_COPIES", "selected@example.com");
    vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
    viewerCopy.mockClear();
    const recording = makeRecording({
      password: null,
      ownerEmail: "other@example.com",
      editsJson: cutEdits,
      durationMs: 3000,
    });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([[recording], [], [], []]),
    );
    const result = await handler({ setCookies: [] } as never);
    expect(result).toMatchObject({ viewerCopy: "failed" });
    expect(result).not.toHaveProperty("recording");
    expect(viewerCopy).not.toHaveBeenCalled();
  });
  it("serves the share page and embed one compact timeline with matching captions", async () => {
    viewerCopy.mockResolvedValue(prepared);
    const recording = makeRecording({
      password: null,
      editsJson: cutEdits,
      durationMs: 3000,
      chaptersJson: JSON.stringify([{ startMs: 2200, title: "After" }]),
    });
    const transcript = {
      status: "ready",
      fullText: "marker kept",
      segmentsJson: JSON.stringify([
        { startMs: 1100, endMs: 1900, text: "marker" },
        { startMs: 2200, endMs: 2600, text: "kept" },
      ]),
    };
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([[recording], [transcript], [], []]),
    );
    const result = await handler({ setCookies: [] } as unknown as Parameters<
      typeof handler
    >[0]);
    expect(result).toMatchObject({
      recording: {
        editsJson: "{}",
        durationMs: 2000,
        videoFormat: "mp4",
        videoUrl: "/api/video/rec-1",
      },
      transcript: {
        fullText: "kept",
        segments: [{ startMs: 1200, endMs: 1600, text: "kept" }],
      },
      chapters: [{ startMs: 1200, title: "After" }],
    });
    expect(JSON.stringify(result)).not.toContain(prepared.video);
  });
  it.each(["failed", "preparing"])(
    "holds the share page and embed when %s",
    async (state) => {
      viewerCopy.mockResolvedValue({ state });
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([
          [makeRecording({ editsJson: cutEdits })],
          [],
          [],
          [],
        ]),
      );
      const result = await handler({ setCookies: [] } as unknown as Parameters<
        typeof handler
      >[0]);
      expect(result).toMatchObject({ viewerCopy: state });
      expect(result).not.toHaveProperty("recording");
    },
  );

  it.each([true, false])(
    "omits cut captions and download controls for viewers (downloads=%s)",
    async (enableDownloads) => {
      viewerCopy.mockResolvedValue(prepared);
      const recording = makeRecording({
        enableDownloads,
        editsJson: JSON.stringify({
          trims: [{ startMs: 1000, endMs: 2000, excluded: true }],
        }),
      });
      const kept = { startMs: 0, endMs: 1000, text: "before" };
      const transcript = {
        status: "ready",
        fullText: "before marker",
        segmentsJson: JSON.stringify([
          kept,
          { startMs: 900, endMs: 2100, text: "marker" },
        ]),
      };
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([[recording], [transcript], [], []]),
      );
      const result = await handler({ setCookies: [] } as unknown as Parameters<
        typeof handler
      >[0]);
      expect(result).toMatchObject({
        recording: { enableDownloads: false },
        transcript: { fullText: "before", segments: [kept] },
      });
    },
  );

  it("keeps static and animated thumbnails behind the same-origin proxy", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [
          makeRecording({
            thumbnailUrl: "https://private-bucket.example/thumb.jpg",
            animatedThumbnailUrl: "https://private-bucket.example/preview.gif",
          }),
        ],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      recording: {
        // Versioned by when the stored image last changed, so an edited
        // screenshot is a new URL and the browser fetches it again.
        thumbnailUrl:
          "/api/thumbnail/rec-1?t=media-token&media=2026-01-01T00%3A00%3A00.000Z",
        animatedThumbnailUrl:
          "/api/thumbnail/rec-1?t=media-token&animated=1&media=2026-01-01T00%3A00%3A00.000Z",
      },
    });
  });

  it("exposes durable media verification to processing players", async () => {
    const event = { setCookies: [] as unknown[] };
    mockIsMediaVerificationPending.mockResolvedValue(true);
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ status: "processing", videoUrl: null })],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      recording: { status: "processing", verificationPending: true },
    });
    expect(mockIsMediaVerificationPending).toHaveBeenCalledWith({
      ownerEmail: "owner@example.com",
      recordingId: "rec-1",
      recordingStatus: "processing",
    });
  });

  it("exposes pending seekable repair to ready players", async () => {
    const event = { setCookies: [] as unknown[] };
    mockIsSeekableRepairPending.mockResolvedValue(true);
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ videoUrl: "https://cdn.example.com/rec-1.webm" })],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      recording: { status: "ready", seekableRepairPending: true },
    });
    expect(mockIsSeekableRepairPending).toHaveBeenCalledWith({
      ownerEmail: "owner@example.com",
      recordingId: "rec-1",
      recordingStatus: "ready",
      videoUrl: "https://cdn.example.com/rec-1.webm",
    });
  });

  it("exposes an interrupted upload as failed immediately after a share reload", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetQuery.mockReturnValue({ id: "rec-1" });
    // Same rule as the real lookup: only a "processing" row can be awaiting
    // media verification, so the answer depends on the status the handler
    // forwards rather than on a canned value.
    mockIsMediaVerificationPending.mockImplementation(
      async (args: { recordingStatus: string }) =>
        args.recordingStatus === "processing",
    );
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [
          makeRecording({
            password: null,
            status: "failed",
            uploadProgress: 40,
            failureReason:
              "Upload was interrupted. The local recording is safe; retry from the Clips desktop app.",
          }),
        ],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    // The share page renders the interrupted state from these fields, and must
    // not keep showing a verification spinner for a row that already failed.
    expect(result).toMatchObject({
      recording: {
        status: "failed",
        uploadProgress: 40,
        failureReason:
          "Upload was interrupted. The local recording is safe; retry from the Clips desktop app.",
        verificationPending: false,
      },
    });
    expect(mockIsMediaVerificationPending).toHaveBeenCalledWith(
      expect.objectContaining({ recordingStatus: "failed" }),
    );
  });

  it("allows a scoped agent access token to load private clips without changing visibility", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetQuery.mockReturnValue({
      id: "rec-1",
      agent_access: "agent-token",
    });
    mockVerifyScopedAgentAccessToken.mockReturnValue({ ok: true });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [
          makeRecording({
            visibility: "private",
            password: null,
          }),
        ],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      recording: {
        id: "rec-1",
        visibility: "private",
        videoUrl: "/api/video/rec-1?t=media-token",
      },
    });
    expect(mockVerifyScopedAgentAccessToken).toHaveBeenCalledWith(
      "agent-token",
      {
        resourceKind: "clip-agent-context",
        resourceId: "rec-1:update-scoped:visibility:private",
      },
    );
    expect(mockSetResponseStatus).not.toHaveBeenCalledWith(event, 404);
    expect(mockBuildAgentApiUrls).toHaveBeenCalledWith(
      "rec-1",
      expect.objectContaining({ token: "agent-token" }),
    );
  });

  it.each(["private", "org"] as const)(
    "scopes media derived from a %s agent grant away from the public password gate",
    async (visibility) => {
      const event = { setCookies: [] as unknown[] };
      mockGetQuery.mockReturnValue({
        id: "rec-1",
        agent_access: "agent-token",
      });
      mockVerifyScopedAgentAccessToken.mockReturnValue({ ok: true });
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([
          [makeRecording({ visibility, password: "encrypted-password" })],
          [],
          [],
          [],
          [],
        ]),
      );
      await handler(event as unknown as Parameters<typeof handler>[0]);
      expect(mockSignShortLivedToken).toHaveBeenCalledWith({
        resourceId: `rec-1:password-scoped:visibility:${visibility}`,
        ttlSeconds: 21_600,
      });
    },
  );

  it("rejects a token minted before a recording gained a password", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetQuery.mockReturnValue({
      id: "rec-1",
      agent_access: "old-agent-token",
    });
    mockVerifyScopedAgentAccessToken.mockImplementation(
      (_token: string, scope: { resourceId: string }) => ({
        ok: scope.resourceId === "rec-1",
      }),
    );
    mockGetDb.mockReturnValue(createDbWithSelectResults([[makeRecording()]]));

    await expect(handler(event as any)).resolves.toEqual({
      error: "Password required",
      passwordRequired: true,
    });
    expect(mockSetResponseStatus).toHaveBeenCalledWith(event, 401);
    expect(mockVerifyScopedAgentAccessToken).toHaveBeenCalledWith(
      "old-agent-token",
      {
        resourceKind: "clip-agent-context",
        resourceId: "rec-1:password-scoped",
      },
    );
  });

  it("hides private recording existence from anonymous API callers", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetQuery.mockReturnValue({ id: "rec-1" });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ visibility: "private", password: null })],
      ]),
    );

    await expect(handler(event as any)).resolves.toEqual({
      error: "Not found",
    });
    expect(mockSetResponseStatus).toHaveBeenCalledWith(event, 404);
    expect(mockSetResponseHeader).toHaveBeenCalledWith(
      event,
      "Cache-Control",
      "private, max-age=0, no-store",
    );
  });

  it("hides private recording existence from authenticated outsiders", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetQuery.mockReturnValue({ id: "rec-1" });
    mockGetSession.mockResolvedValue({
      email: "viewer@example.com",
      orgId: "org-1",
    });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ visibility: "private", password: null })],
      ]),
    );

    await expect(handler(event as any)).resolves.toEqual({
      error: "Not found",
    });
    expect(mockSetResponseStatus).toHaveBeenCalledWith(event, 404);
    expect(mockSetResponseHeader).toHaveBeenCalledWith(
      event,
      "Cache-Control",
      "private, max-age=0, no-store",
    );
  });

  it.each(["private", "org"] as const)(
    "allows authorized %s viewers without the stored password",
    async (visibility) => {
      const event = { setCookies: [] as unknown[] };
      const recording = makeRecording({ visibility, organizationId: "org-1" });
      mockGetQuery.mockReturnValue({ id: "rec-1" });
      mockGetSession.mockResolvedValue({
        email: "viewer@example.com",
        orgId: "org-1",
      });
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: recording,
      });
      mockGetOrganizationRoleForEmail.mockResolvedValue("member");
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([[recording], [], [], [], []]),
      );
      const result = await handler(
        event as unknown as Parameters<typeof handler>[0],
      );
      expect(result).toMatchObject({ recording: { id: "rec-1", visibility } });
      expect(mockVerifySharePassword).not.toHaveBeenCalled();
      expect(mockSetResponseStatus).not.toHaveBeenCalledWith(event, 401);
    },
  );

  it("allows an authenticated viewer with an explicit user share", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetSession.mockResolvedValue({
      email: "viewer@example.com",
      orgId: "org-1",
    });
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: makeRecording({ visibility: "private", password: null }),
    });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ visibility: "private", password: null })],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      recording: { id: "rec-1", visibility: "private" },
    });
    expect(mockResolveAccess).toHaveBeenCalledWith("recording", "rec-1", {
      userEmail: "viewer@example.com",
      orgId: "org-1",
    });
    expect(mockSetResponseStatus).not.toHaveBeenCalledWith(event, 404);
  });

  it("allows a signed-in member to open an organization-visible clip", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetSession.mockResolvedValue({
      email: "member@example.com",
      orgId: "org-1",
    });
    mockGetOrganizationRoleForEmail.mockResolvedValue("member");
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [
          makeRecording({
            visibility: "org",
            organizationId: "org-1",
            password: null,
          }),
        ],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      recording: { id: "rec-1", visibility: "org" },
      viewer: { canEdit: false, isOwner: false, role: "viewer" },
    });
    expect(mockGetOrganizationRoleForEmail).toHaveBeenCalledWith(
      "org-1",
      "member@example.com",
    );
    expect(mockSetResponseStatus).not.toHaveBeenCalledWith(event, 404);
  });

  it("preserves an explicit editor grant in the share payload", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetSession.mockResolvedValue({
      email: "editor@example.com",
      orgId: "org-1",
    });
    mockResolveAccess.mockResolvedValue({
      role: "editor",
      resource: makeRecording({ visibility: "private", password: null }),
    });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ visibility: "private", password: null })],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      viewer: { canEdit: true, isOwner: false, role: "editor" },
    });
  });

  it("returns an aggregate view count to anonymous visitors without viewer identities", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetQuery.mockReturnValue({ id: "rec-1" });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ password: null })],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = (await handler(event as any)) as Record<string, unknown>;

    expect(result.viewCount).toBe(7);
    expect(Number.isInteger(result.viewCount)).toBe(true);
    expect(mockCountRecordingViews).toHaveBeenCalledWith("rec-1");
    expect(result.agentViewCount).toBe(2);
    expect(mockCountRecordingAgentViews).toHaveBeenCalledWith("rec-1");
    expect(result.viewer).toBeNull();
    expect(result).not.toHaveProperty("viewers");
    expect(JSON.stringify(result)).not.toContain("viewerEmail");
  });

  it("omits commenter and reactor emails from an anonymous public share", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetQuery.mockReturnValue({ id: "rec-1" });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [
          makeRecording({
            password: null,
            enableComments: true,
            enableReactions: true,
          }),
        ],
        [],
        [
          {
            id: "reaction-1",
            emoji: "👍",
            videoTimestampMs: 1500,
            viewerEmail: "reactor@example.com",
            viewerName: "Reactor Name",
            createdAt: "2026-01-01T00:00:01.000Z",
          },
        ],
        [],
        [],
      ]),
    );
    mockListComments.mockResolvedValueOnce([
      {
        id: "comment-1",
        recordingId: "rec-1",
        threadId: "comment-1",
        parentId: null,
        authorEmail: "author@example.com",
        authorName: "Author Name",
        content: "A public comment",
        attachments: [],
        mentions: [
          { email: "mention@example.com", name: "mention@example.com" },
        ],
        videoTimestampMs: 1000,
        emojiReactionsJson: JSON.stringify({
          "👍": ["comment-reactor@example.com"],
        }),
        resolved: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    const result = (await handler(
      event as unknown as Parameters<typeof handler>[0],
    )) as {
      comments: Array<{
        id: string;
        authorEmail: string | null;
        authorName: string | null;
        emojiReactionsJson: string;
        mentions: Array<{ name: string }>;
      }>;
      reactions: Array<{
        viewerEmail?: string | null;
        viewerName?: string | null;
      }>;
    };
    const comment = result.comments.find(
      (candidate) => candidate.id === "comment-1",
    );
    if (!comment) throw new Error("missing public comment");

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("author@example.com");
    expect(serialized).not.toContain("mention@example.com");
    expect(serialized).not.toContain("comment-reactor@example.com");
    expect(serialized).not.toContain("reactor@example.com");
    expect(serialized).not.toContain("viewerEmail");
    expect(comment).toMatchObject({
      authorEmail: null,
      authorName: "Author Name",
      content: "A public comment",
      mentions: [{ name: "Mentioned user" }],
    });
    expect(JSON.parse(comment.emojiReactionsJson)["👍"]).toHaveLength(1);
    expect(result.reactions[0]).toMatchObject({
      viewerName: "Reactor Name",
    });
    expect(result.reactions[0]).not.toHaveProperty("viewerEmail");
  });

  it("lets the owner open the dashboard even for a password-protected clip", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetSession.mockResolvedValue({
      email: "owner@example.com",
      orgId: "org-1",
    });
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: makeRecording(),
    });
    mockHasExplicitRecordingShare.mockResolvedValue(true);
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([[makeRecording()], [], [], [], []]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      viewer: { isOwner: true, role: "owner", canOpenDashboard: true },
    });
  });

  it("keeps a non-owner on the share page for a password-protected clip", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetSession.mockResolvedValue({
      email: "viewer@example.com",
      orgId: "org-1",
    });
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: makeRecording(),
    });
    mockHasExplicitRecordingShare.mockResolvedValue(true);
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([[makeRecording()], [], [], [], []]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      viewer: { isOwner: false, canOpenDashboard: false },
    });
  });

  it("keeps a public-link viewer without an explicit grant on the share page", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetQuery.mockReturnValue({ id: "rec-1" });
    mockGetSession.mockResolvedValue({
      email: "viewer@example.com",
      orgId: "org-1",
    });
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: makeRecording({ password: null }),
    });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ password: null })],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({ viewer: { canOpenDashboard: false } });
    expect(mockHasExplicitRecordingShare).toHaveBeenCalledWith({
      recordingId: "rec-1",
      role: "viewer",
      visibility: "public",
      hasPassword: false,
      userEmail: "viewer@example.com",
      orgId: "org-1",
    });
  });

  it("lets an explicitly shared public clip open the dashboard", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetQuery.mockReturnValue({ id: "rec-1" });
    mockGetSession.mockResolvedValue({
      email: "viewer@example.com",
      orgId: "org-1",
    });
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: makeRecording({ password: null }),
    });
    mockHasExplicitRecordingShare.mockResolvedValue(true);
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ password: null })],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({ viewer: { canOpenDashboard: true } });
  });

  it("never promotes the org-member display role the player action would reject", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetQuery.mockReturnValue({ id: "rec-1" });
    mockGetSession.mockResolvedValue({
      email: "member@example.com",
      orgId: "org-1",
    });
    mockGetOrganizationRoleForEmail.mockResolvedValue("member");
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [
          makeRecording({
            visibility: "org",
            organizationId: "org-1",
            password: null,
          }),
        ],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      viewer: { role: "viewer", canOpenDashboard: false },
    });
    expect(mockHasExplicitRecordingShare).not.toHaveBeenCalled();
  });

  it("marks an authenticated public viewer as comment-capable", async () => {
    const event = { setCookies: [] as unknown[] };
    mockGetQuery.mockReturnValue({ id: "rec-1" });
    mockGetSession.mockResolvedValue({ email: "viewer@example.com" });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ visibility: "public", password: null })],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(event as any);

    expect(result).toMatchObject({
      viewer: {
        canComment: true,
        role: "viewer",
      },
    });
  });

  it.each([
    { segmentsJson: "[{", unreadable: true },
    { segmentsJson: "[]", unreadable: false },
    { segmentsJson: null, unreadable: false },
  ])(
    "tells the share page when saved transcript lines can't be read ($segmentsJson)",
    async ({ segmentsJson, unreadable }) => {
      const event = { setCookies: [] as unknown[] };
      mockGetQuery.mockReturnValue({ id: "rec-1" });
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([
          [makeRecording({ visibility: "public", password: null })],
          [{ status: "ready", language: "en", fullText: "", segmentsJson }],
          [],
          [],
          [],
        ]),
      );

      const result = (await handler(
        event as unknown as Parameters<typeof handler>[0],
      )) as {
        transcript: Record<string, unknown>;
      };

      if (unreadable) {
        expect(result.transcript).toMatchObject({ segmentsUnreadable: true });
      } else {
        expect(result.transcript).not.toHaveProperty("segmentsUnreadable");
      }
    },
  );

  it.each([
    "2020-01-01T00:00:00.000Z",
    "not-a-date",
    "2030-02-30T12:00:00Z",
    "12:30:00",
    "123",
    "2030-01-01T00:00:00+23:00",
    "2030-01-01T00:00:00.1234567Z",
  ])(
    "refuses unavailable expiry %s before exposing counts",
    async (expiresAt) => {
      const event = { setCookies: [] as unknown[] };
      mockGetSession.mockResolvedValue({
        email: "viewer@example.com",
        orgId: "org-1",
      });
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: makeRecording(),
      });
      mockGetDb.mockReturnValue(
        createDbWithSelectResults([
          [makeRecording({ expiresAt })],
          [],
          [],
          [],
          [],
        ]),
      );

      const result = await handler(
        event as unknown as Parameters<typeof handler>[0],
      );

      expect(result).toEqual({ error: "Recording has expired", expired: true });
      expect(mockSetResponseStatus).toHaveBeenCalledWith(event, 410);
      expect(result).not.toHaveProperty("viewer");
      expect(mockCountRecordingViews).not.toHaveBeenCalled();
    },
  );

  it.each([
    "2020-01-01T00:00:00.000Z",
    "not-a-date",
    "2030-02-30T12:00:00Z",
    "2030-01-01T00:00:00.1234567Z",
  ])("keeps owner previews available for expiry %s", async (expiresAt) => {
    const event = { setCookies: [] as unknown[] };
    mockGetSession.mockResolvedValue({
      email: "OWNER@example.com",
      orgId: "org-1",
    });
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: makeRecording({ expiresAt }),
    });
    mockGetDb.mockReturnValue(
      createDbWithSelectResults([
        [makeRecording({ expiresAt })],
        [],
        [],
        [],
        [],
      ]),
    );

    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(result).toMatchObject({
      recording: { id: "rec-1" },
      viewer: { role: "owner", canOpenDashboard: true },
    });
    expect(mockCountRecordingViews).toHaveBeenCalledWith("rec-1");
  });
});
