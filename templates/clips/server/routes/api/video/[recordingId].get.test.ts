const viewerCopy = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/viewer-copy.js", () => ({
  resolveViewerCopy: viewerCopy,
}));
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

const mockGetRouterParam = vi.hoisted(() => vi.fn());
const mockGetCookie = vi.hoisted(() => vi.fn());
const mockGetRequestHeader = vi.hoisted(() => vi.fn());
const mockGetQuery = vi.hoisted(() => vi.fn());
const mockSetResponseHeader = vi.hoisted(() => vi.fn());
const mockSetResponseStatus = vi.hoisted(() => vi.fn());
const mockSetCookie = vi.hoisted(() => vi.fn());
const mockReadAppState = vi.hoisted(() => vi.fn());
const mockCreateSsrfSafeDispatcher = vi.hoisted(() => vi.fn());
const mockIsBlockedExtensionUrlWithDns = vi.hoisted(() => vi.fn());
const mockGetOrgContext = vi.hoisted(() => vi.fn());
const mockResolveAccess = vi.hoisted(() => vi.fn());
const mockGetSession = vi.hoisted(() => vi.fn());
const mockRunWithRequestContext = vi.hoisted(() => vi.fn());
const mockSignShortLivedToken = vi.hoisted(() => vi.fn());
const mockVerifyShortLivedToken = vi.hoisted(() => vi.fn());
const mockGetDb = vi.hoisted(() => vi.fn());
const mockFetchS3ObjectByUrl = vi.hoisted(() => vi.fn());
const mockAnd = vi.hoisted(() => vi.fn());
const mockEq = vi.hoisted(() => vi.fn());
const mockNe = vi.hoisted(() => vi.fn());
const mockResolveRecordingDownloadAccess = vi.hoisted(() => vi.fn());

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getCookie: (...args: unknown[]) => mockGetCookie(...args),
  getRouterParam: (...args: unknown[]) => mockGetRouterParam(...args),
  getRequestHeader: (...args: unknown[]) => mockGetRequestHeader(...args),
  getQuery: (...args: unknown[]) => mockGetQuery(...args),
  setResponseHeader: (...args: unknown[]) => mockSetResponseHeader(...args),
  setResponseStatus: (...args: unknown[]) => mockSetResponseStatus(...args),
  setCookie: (...args: unknown[]) => mockSetCookie(...args),
}));

vi.mock("@agent-native/core/a2a", () => ({
  getGlobalA2ASecret: vi.fn(() => undefined),
}));

vi.mock("@agent-native/core/application-state", () => ({
  appStateGet: (...args: unknown[]) => mockReadAppState(...args),
  appStateSessionIdForUser: (email: string, orgId?: string | null) =>
    `scope:${orgId ?? "personal"}:${email.trim().toLowerCase()}`,
  readAppState: (...args: unknown[]) => mockReadAppState(...args),
}));

vi.mock("@agent-native/core/extensions/url-safety", () => ({
  createSsrfSafeDispatcher: (...args: unknown[]) =>
    mockCreateSsrfSafeDispatcher(...args),
  isBlockedExtensionUrlWithDns: (...args: unknown[]) =>
    mockIsBlockedExtensionUrlWithDns(...args),
}));

vi.mock("@agent-native/core/org", () => ({
  getOrgContext: (...args: unknown[]) => mockGetOrgContext(...args),
}));

vi.mock("@agent-native/core/sharing", () => ({
  resolveAccess: (...args: unknown[]) => mockResolveAccess(...args),
}));

vi.mock("@agent-native/core/server", () => ({
  captureRouteError: vi.fn(),
  getRequestOrgId: vi.fn(() => undefined),
  resolveSecret: vi.fn(async () => null),
  resolveBuilderPrivateKey: vi.fn(async () => null),
  getSession: (...args: unknown[]) => mockGetSession(...args),
  runWithRequestContext: (...args: unknown[]) =>
    mockRunWithRequestContext(...args),
  signShortLivedToken: (...args: unknown[]) => mockSignShortLivedToken(...args),
  verifyShortLivedToken: (...args: unknown[]) =>
    mockVerifyShortLivedToken(...args),
}));

vi.mock("../../../../shared/loom.js", () => ({
  LOOM_START_MS_QUERY_PARAM: "loomStartMs",
  isLoomEmbedBackedRecording: vi.fn(() => false),
  loomEmbedUrlWithTimestamp: vi.fn(),
  loomEmbedUrlForRecording: vi.fn(),
}));

vi.mock("../../../lib/share-password.js", () => ({
  getRecordingAccessTokenResourceId: (
    id: string,
    password: string | null,
    _sharePasswordVersion?: string | null,
  ) => (password ? `${id}:password-scoped` : `${id}:update-scoped`),
  verifySharePassword: vi.fn(() => false),
}));

vi.mock("drizzle-orm", () => ({
  and: (...args: unknown[]) => mockAnd(...args),
  eq: (...args: unknown[]) => mockEq(...args),
  ne: (...args: unknown[]) => mockNe(...args),
}));

vi.mock("../../../db/index.js", () => ({
  getDb: (...args: unknown[]) => mockGetDb(...args),
  schema: {
    recordings: {
      id: "recordings.id",
      ownerEmail: "recordings.ownerEmail",
      orgId: "recordings.orgId",
      visibility: "recordings.visibility",
      videoUrl: "recordings.videoUrl",
      editsJson: "recordings.editsJson",
      storageMode: "recordings.storageMode",
      trashedAt: "recordings.trashedAt",
    },
    recordingContextItems: {
      recordingId: "recordingContextItems.recordingId",
      mediaRecordingId: "recordingContextItems.mediaRecordingId",
      status: "recordingContextItems.status",
    },
  },
}));

vi.mock("../../../lib/s3-upload-provider.js", () => ({
  fetchS3ObjectByUrl: (...args: unknown[]) => mockFetchS3ObjectByUrl(...args),
}));

vi.mock("../../../lib/recording-download-link.js", () => ({
  RECORDING_DOWNLOAD_ACCESS_PARAM: "download_access",
  resolveRecordingDownloadAccess: (...args: unknown[]) =>
    mockResolveRecordingDownloadAccess(...args),
}));

import {
  isLoomEmbedBackedRecording,
  loomEmbedUrlForRecording,
} from "../../../../shared/loom.js";
import handler from "./[recordingId].get";

function createDbWithSelectResult(rows: unknown[]) {
  return {
    select: vi.fn(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => rows),
      };
      return builder;
    }),
  };
}

// Rows are handed out per select call, in order; later calls get no rows.
function createDbWithSelectSequence(...results: unknown[][]) {
  let call = 0;
  return {
    select: vi.fn(() => {
      const rows = results[call++] ?? [];
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => rows),
      };
      return builder;
    }),
  };
}

function makeEvent() {
  return {
    cookies: new Map<string, string>(),
    headers: new Map<string, string>(),
    query: {},
    routerParams: { recordingId: "rec-1" },
    setCookies: [] as unknown[],
    status: 200,
  };
}

describe("/api/video/:recordingId route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyShortLivedToken.mockReset();
    mockSignShortLivedToken.mockReset();
    vi.stubGlobal("fetch", vi.fn());
    mockGetRouterParam.mockImplementation((event, name) => {
      return event.routerParams?.[String(name)];
    });
    mockGetCookie.mockImplementation((event, name) => {
      return event.cookies.get(String(name));
    });
    mockGetRequestHeader.mockImplementation((event, name) => {
      return event.headers.get(String(name).toLowerCase()) ?? undefined;
    });
    mockGetQuery.mockImplementation((event) => event.query);
    mockSetResponseHeader.mockImplementation((event, name, value) => {
      event.headers.set(String(name).toLowerCase(), String(value));
    });
    mockSetResponseStatus.mockImplementation((event, status) => {
      event.status = status;
    });
    mockSetCookie.mockImplementation((event, name, value, options) => {
      event.cookies.set(String(name), String(value));
      event.setCookies.push({ name, value, options });
    });
    mockReadAppState.mockResolvedValue(null);
    mockCreateSsrfSafeDispatcher.mockResolvedValue(null);
    mockIsBlockedExtensionUrlWithDns.mockResolvedValue(false);
    mockGetSession.mockResolvedValue(null);
    mockGetOrgContext.mockResolvedValue(null);
    mockRunWithRequestContext.mockImplementation((_context, callback) =>
      callback(),
    );
    mockSignShortLivedToken.mockReturnValue("renewed-token");
    mockVerifyShortLivedToken.mockReturnValue({ ok: false, reason: "expired" });
    mockFetchS3ObjectByUrl.mockResolvedValue(null);
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        editsJson: "{}",
        ownerEmail: "owner@example.com",
        visibility: "public",
        password: null,
        expiresAt: null,
        videoUrl: "https://cdn.example.com/clip.mp4",
      },
    });
    mockGetDb.mockReturnValue(createDbWithSelectResult([]));
  });
  describe("default playback policy", () => {
    const legacy = { trims: [{ startMs: 100, endMs: 200, excluded: true }] };
    const prior = JSON.stringify(legacy);
    const current = JSON.stringify({ ...legacy, viewerCopyId: "revision" });
    const row = (editsJson: string | null | undefined) => ({
      id: "rec-1",
      ownerEmail: "owner@example.com",
      status: "ready",
      visibility: "public",
      videoUrl: "https://cdn.example.com/source.mp4",
      storageMode: "hosted",
      editsJson,
    });
    beforeEach(() => {
      vi.stubEnv("CLIPS_VIEWER_COPIES", undefined);
      vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", undefined);
      vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", undefined);
      mockFetchS3ObjectByUrl.mockResolvedValue(new Response("test media"));
      vi.mocked(fetch).mockResolvedValue(
        new Response("test media", {
          headers: { "content-type": "video/mp4" },
        }),
      );
    });
    it.each([
      prior,
      current,
      '{"trims":"bad"}',
      '{"viewerCopyId":"old"}',
      null,
      undefined,
      "",
    ])("checks media and prior grants for %s", async (raw) => {
      const recording = row(raw);
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: recording,
      });
      mockResolveRecordingDownloadAccess.mockResolvedValue({
        ok: true,
        recording,
      });
      for (const request of ["playback", "range", "grant"]) {
        const event = makeEvent();
        if (request === "range") event.headers.set("range", "bytes=0-12");
        if (request === "grant")
          event.query = { download_access: "prior-grant" };
        await handler(event as never);
        expect.soft(event.status, request).toBe(409);
        expect
          .soft(event.headers.get("cache-control"), request)
          .toContain("no-store");
      }
      expect(mockFetchS3ObjectByUrl).not.toHaveBeenCalled();
      expect(mockReadAppState).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    });
    it.each(["owner", "editor", "admin", "viewer"])(
      "keeps permitted playback for %s",
      async (role) => {
        const recording = row(role === "viewer" ? "{}" : current);
        mockResolveAccess.mockResolvedValue({ role, resource: recording });
        const event = makeEvent();
        const result = await handler(event as never);
        expect(event.status).toBe(200);
        expect(await (result as Response).text()).toBe("test media");
      },
    );
  });

  it.each(["preparing", "failed"])(
    "holds existing playback URLs while %s",
    async (state) => {
      viewerCopy.mockResolvedValue({ state });
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: {
          ownerEmail: "owner@example.test",
          orgId: "storage-org",
          organizationId: "clips-workspace",
          editsJson: cutEdits,
          visibility: "public",
          videoUrl: "https://cdn.example.com/original.webm",
        },
      });
      const event = makeEvent();
      await handler(event as unknown as Parameters<typeof handler>[0]);
      expect(event.status).toBe(409);
      expect(mockReadAppState).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    },
  );
  it.each(["owner", "editor"])(
    "keeps the source available to an authenticated %s for export",
    async (role) => {
      viewerCopy.mockClear();
      mockResolveAccess.mockResolvedValue({
        role,
        resource: {
          ownerEmail: "owner@example.test",
          orgId: "storage-org",
          organizationId: "clips-workspace",
          editsJson: cutEdits,
          visibility: "private",
          videoUrl: "https://cdn.example.com/original.webm",
        },
      });
      mockReadAppState.mockResolvedValue({ data: "c291cmNl" });
      const result = await handler(
        makeEvent() as unknown as Parameters<typeof handler>[0],
      );
      expect(result).toEqual(Buffer.from("source"));
      expect(mockReadAppState).toHaveBeenCalledExactlyOnceWith(
        "scope:storage-org:owner@example.test",
        "recording-blob-rec-1",
      );
      expect(viewerCopy).not.toHaveBeenCalled();
    },
  );
  it.each([
    ["disabled", "0", cutEdits],
    [
      "legacy",
      "1",
      JSON.stringify({
        trims: [{ startMs: 1000, endMs: 2000, excluded: true }],
      }),
    ],
  ] as const)(
    "uses recording scope for uncut playback and holds %s cuts",
    async (_mode, enabled, editsJson) => {
      vi.stubEnv("CLIPS_VIEWER_COPIES", enabled);
      vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "0");
      mockGetSession.mockResolvedValue({
        email: "viewer@example.test",
        orgId: "viewer-org",
      });
      const recording = {
        visibility: "public",
        ownerEmail: "owner@example.test",
        orgId: "storage-org",
        organizationId: "clips-workspace",
      };
      mockResolveAccess.mockResolvedValueOnce({
        role: "viewer",
        resource: { ...recording, editsJson },
      });
      const held = makeEvent();
      await handler(held as unknown as Parameters<typeof handler>[0]);
      expect(held.status).toBe(409);
      expect(mockReadAppState).not.toHaveBeenCalled();

      mockResolveAccess.mockResolvedValueOnce({
        role: "viewer",
        resource: { ...recording, editsJson: "{}" },
      });
      mockReadAppState.mockResolvedValue({ data: "c291cmNl" });
      const result = await handler(
        makeEvent() as unknown as Parameters<typeof handler>[0],
      );
      expect(result).toEqual(Buffer.from("source"));
      expect(mockReadAppState).toHaveBeenCalledExactlyOnceWith(
        "scope:storage-org:owner@example.test",
        "recording-blob-rec-1",
      );
      expect(viewerCopy).not.toHaveBeenCalled();
    },
  );
  it("skips the blob when the authorized row lacks a storage scope", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        visibility: "public",
        ownerEmail: "owner@example.test",
        organizationId: "clips-workspace",
        editsJson: "{}",
        videoUrl: "/api/video/rec-1",
      },
    });
    const event = makeEvent();
    await handler(event as unknown as Parameters<typeof handler>[0]);
    expect(event.status).toBe(404);
    expect(mockReadAppState).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([true, false])(
    "serves ranges from the viewer copy with downloads=%s",
    async (enableDownloads) => {
      viewerCopy.mockResolvedValue(prepared);
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: {
          enableDownloads,
          ownerEmail: "owner@example.test",
          orgId: "storage-org",
          organizationId: "clips-workspace",
          editsJson: cutEdits,
          visibility: "public",
          videoUrl: "https://cdn.example.com/original.webm",
        },
      });
      mockReadAppState.mockResolvedValue({ data: "c291cmNl" });
      mockFetchS3ObjectByUrl.mockResolvedValue(
        new Response("kept", {
          status: 206,
          headers: { "content-type": "video/mp4" },
        }),
      );
      const event = makeEvent();
      event.headers.set("range", "bytes=0-3");
      const result = await handler(
        event as unknown as Parameters<typeof handler>[0],
      );
      expect(await (result as Response).text()).toBe("kept");
      expect(mockFetchS3ObjectByUrl).toHaveBeenCalledWith(
        prepared.video,
        expect.objectContaining({ range: "bytes=0-3" }),
      );
      expect(mockReadAppState).not.toHaveBeenCalled();
    },
  );

  it.each(["viewer", "editor", "admin"])(
    "does not serve a trashed recording to a %s with an existing media token",
    async (role) => {
      mockResolveAccess.mockResolvedValue({
        role,
        resource: {
          editsJson: "{}",
          ownerEmail: "owner@example.com",
          visibility: "public",
          password: null,
          trashedAt: "2026-10-22T12:00:00.000Z",
          videoUrl: "https://cdn.example.com/clip.mp4",
        },
      });
      mockVerifyShortLivedToken.mockReturnValue({ ok: true });
      vi.mocked(fetch).mockResolvedValue(new Response("video"));
      const event = makeEvent();
      event.query = { t: "existing-token" };

      expect(
        await handler(event as unknown as Parameters<typeof handler>[0]),
      ).toEqual({ error: "Not found" });
      expect(event.status).toBe(404);
      expect(fetch).not.toHaveBeenCalled();
      expect(mockFetchS3ObjectByUrl).not.toHaveBeenCalled();
    },
  );

  it.each([
    { role: "owner", trashedAt: "2026-10-22T12:00:00.000Z" },
    { role: "viewer", trashedAt: null },
  ])(
    "serves owner Trash previews and restored videos: $role",
    async ({ role, trashedAt }) => {
      mockResolveAccess.mockResolvedValue({
        role,
        resource: {
          editsJson: "{}",
          ownerEmail: "owner@example.com",
          visibility: "public",
          password: null,
          trashedAt,
          videoUrl: "https://cdn.example.com/clip.mp4",
        },
      });
      vi.mocked(fetch).mockResolvedValue(
        new Response("video", { headers: { "content-type": "video/mp4" } }),
      );
      const result = await handler(
        makeEvent() as unknown as Parameters<typeof handler>[0],
      );
      expect(result).toBeInstanceOf(Response);
      expect(await (result as Response).text()).toBe("video");
    },
  );

  it("returns a controlled media fetch error when upstream fetch throws", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("fetch failed"));

    const event = makeEvent();
    const result = await handler(event as any);

    expect(event.status).toBe(502);
    expect(result).toEqual({
      error: "Recording media could not be fetched.",
    });
  });

  it("uses the persisted hosted mode for a public recording's signed media read", async () => {
    const videoUrl = "https://storage.example.com/clips/rec-1/clip.webm";
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        editsJson: "{}",
        ownerEmail: "owner@example.com",
        visibility: "public",
        password: null,
        expiresAt: null,
        videoUrl,
        storageMode: "own",
      },
    });
    mockGetDb.mockReturnValue(
      createDbWithSelectResult([
        { videoUrl, editsJson: "{}", storageMode: "hosted" },
      ]),
    );
    mockFetchS3ObjectByUrl.mockResolvedValue(
      new Response("private media", {
        status: 200,
        headers: { "content-type": "video/webm" },
      }),
    );

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect(await (result as Response).text()).toBe("private media");
    expect(mockFetchS3ObjectByUrl).toHaveBeenCalledWith(
      videoUrl,
      expect.objectContaining({
        recordingId: "rec-1",
        storageMode: "hosted",
      }),
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not fall back to an unsigned public fetch for hosted media", async () => {
    const videoUrl = "https://storage.example.com/clips/rec-1/clip.webm";
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        editsJson: "{}",
        ownerEmail: "owner@example.com",
        visibility: "public",
        password: null,
        expiresAt: null,
        videoUrl,
      },
    });
    mockGetDb.mockReturnValue(
      createDbWithSelectResult([
        { videoUrl, editsJson: "{}", storageMode: "hosted" },
      ]),
    );
    mockFetchS3ObjectByUrl.mockResolvedValue(null);

    const event = makeEvent();
    const result = await handler(event as any);

    expect(event.status).toBe(404);
    expect(result).toEqual({
      error: "The recording's media could not be loaded from storage.",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("maps provider fetch aborts to timeout errors", async () => {
    vi.mocked(fetch).mockImplementation((_url, init) => {
      expect((init as RequestInit).signal).toBeInstanceOf(AbortSignal);
      const err = new Error("aborted");
      err.name = "AbortError";
      return Promise.reject(err);
    });

    const event = makeEvent();
    const result = await handler(event as any);

    expect(event.status).toBe(504);
    expect(result).toEqual({ error: "Recording media fetch timed out." });
  });

  it("serves expired media to the owner", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        editsJson: "{}",
        visibility: "private",
        password: null,
        expiresAt: "2020-01-01T00:00:00.000Z",
        ownerEmail: "owner@example.com",
        videoUrl: "https://cdn.example.com/clip.mp4",
      },
    });
    vi.mocked(fetch).mockResolvedValue(
      new Response("media", {
        status: 200,
        headers: { "content-type": "video/mp4" },
      }),
    );

    const event = makeEvent();
    const result = await handler(event as any);

    expect(result).toBeInstanceOf(Response);
    expect(event.status).toBe(200);
    expect(fetch).toHaveBeenCalled();
  });

  it("rejects expired media for non-owners", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        editsJson: "{}",
        ownerEmail: "owner@example.com",
        visibility: "public",
        password: null,
        expiresAt: "2020-01-01T00:00:00.000Z",
        videoUrl: "https://cdn.example.com/clip.mp4",
      },
    });

    const event = makeEvent();
    const result = await handler(event as any);

    expect(result).toEqual({ error: "Recording has expired" });
    expect(event.status).toBe(410);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reads configured S3 media directly instead of rejecting its public URL as SSRF", async () => {
    const sourceUrl =
      "https://clips.example.com/api/storage/clips/recording.webm";
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        editsJson: "{}",
        visibility: "public",
        password: null,
        expiresAt: null,
        ownerEmail: "owner@example.com",
        organizationId: "owner-org",
        videoUrl: sourceUrl,
      },
    });
    mockGetRequestHeader.mockImplementation((event, name) => {
      if (String(name).toLowerCase() === "range") return "bytes=0-31";
      return event.headers.get(String(name).toLowerCase()) ?? undefined;
    });
    mockIsBlockedExtensionUrlWithDns.mockResolvedValue(true);
    mockFetchS3ObjectByUrl.mockResolvedValue(
      new Response("s3 media", {
        status: 206,
        headers: {
          "accept-ranges": "bytes",
          "content-range": "bytes 0-31/100",
          "content-type": "video/webm",
        },
      }),
    );

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(206);
    expect((result as Response).headers.get("content-range")).toBe(
      "bytes 0-31/100",
    );
    expect(mockFetchS3ObjectByUrl).toHaveBeenCalledWith(sourceUrl, {
      range: "bytes=0-31",
      timeoutMs: 30_000,
      recordingId: "rec-1",
      storageMode: "own",
    });
    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      {
        userEmail: "owner@example.com",
        orgId: "owner-org",
      },
      expect.any(Function),
    );
    expect(mockIsBlockedExtensionUrlWithDns).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("authorizes the legacy S3 object layout only for pre-migration recordings", async () => {
    const sourceUrl =
      "https://clips.example.com/api/storage/clips/1722720000000-abc123xy.webm";
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        editsJson: "{}",
        visibility: "private",
        password: null,
        expiresAt: null,
        ownerEmail: "owner@example.com",
        organizationId: "owner-org",
        videoUrl: sourceUrl,
      },
    });
    mockGetDb.mockReturnValue(
      createDbWithSelectResult([{ videoUrl: sourceUrl, editsJson: "{}" }]),
    );
    mockFetchS3ObjectByUrl.mockResolvedValue(new Response("legacy media"));

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect(mockFetchS3ObjectByUrl).toHaveBeenCalledWith(sourceUrl, {
      range: undefined,
      timeoutMs: 30_000,
      recordingId: "rec-1",
      allowLegacyObjectKey: true,
      storageMode: "own",
    });
  });

  it("maps signed S3 read timeouts to the media timeout response", async () => {
    const timeoutError = new Error("S3 request timed out");
    timeoutError.name = "TimeoutError";
    mockFetchS3ObjectByUrl.mockRejectedValue(timeoutError);

    const event = makeEvent();
    const result = await handler(event as any);

    expect(event.status).toBe(504);
    expect(result).toEqual({ error: "Recording media fetch timed out." });
  });

  it("does not sign an S3 object that is not bound to the served recording", async () => {
    const sourceUrl =
      "https://clips.example.com/api/storage/clips/other-recording/video.webm";
    mockResolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        editsJson: "{}",
        visibility: "public",
        password: null,
        expiresAt: null,
        ownerEmail: "owner@example.com",
        organizationId: "owner-org",
        videoUrl: sourceUrl,
      },
    });
    mockFetchS3ObjectByUrl.mockResolvedValue(null);
    mockIsBlockedExtensionUrlWithDns.mockResolvedValue(true);

    const event = makeEvent();
    const result = await handler(event as any);

    expect(event.status).toBe(403);
    expect(result).toEqual({
      error: "Recording media URL points to a private/internal address",
    });
    expect(mockFetchS3ObjectByUrl).toHaveBeenCalledWith(
      sourceUrl,
      expect.objectContaining({ recordingId: "rec-1" }),
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("falls back to the safe public fetch when a signed S3 read is denied", async () => {
    mockFetchS3ObjectByUrl.mockResolvedValue(
      new Response("denied", { status: 403 }),
    );
    vi.mocked(fetch).mockResolvedValue(
      new Response("public media", {
        status: 200,
        headers: { "content-type": "video/mp4" },
      }),
    );

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(200);
    expect(mockFetchS3ObjectByUrl).toHaveBeenCalled();
    expect(fetch).toHaveBeenCalled();
  });

  it("preserves a signed S3 unsatisfied range response", async () => {
    mockGetRequestHeader.mockImplementation((event, name) => {
      if (String(name).toLowerCase() === "range") return "bytes=9999-";
      return event.headers.get(String(name).toLowerCase()) ?? undefined;
    });
    mockFetchS3ObjectByUrl.mockResolvedValue(
      new Response(null, {
        status: 416,
        headers: {
          "accept-ranges": "bytes",
          "content-range": "bytes */100",
        },
      }),
    );

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(416);
    expect((result as Response).headers.get("content-range")).toBe(
      "bytes */100",
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("serves only the persisted media URL until compression is published", async () => {
    const sourceUrl =
      "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-ready?apiKey=org-probe&token=asset-ready&alt=media";
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        editsJson: "{}",
        ownerEmail: "owner@example.com",
        visibility: "public",
        password: null,
        expiresAt: null,
        videoUrl: sourceUrl,
      },
    });
    vi.mocked(fetch).mockResolvedValue(
      new Response("source media", {
        status: 206,
        headers: { "content-type": "video/mp4" },
      }),
    );

    const event = makeEvent();
    event.headers.set("range", "bytes=100-199");
    const result = await handler(event as any);

    expect(result).toBeInstanceOf(Response);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [requestUrl, requestInit] = vi.mocked(fetch).mock.calls[0];
    expect(
      requestUrl instanceof URL
        ? requestUrl.toString()
        : requestUrl instanceof Request
          ? requestUrl.url
          : requestUrl,
    ).toBe(sourceUrl);
    expect(new Headers(requestInit?.headers).get("range")).toBe(
      "bytes=100-199",
    );
    expect(
      requestUrl instanceof URL
        ? requestUrl.toString()
        : requestUrl instanceof Request
          ? requestUrl.url
          : requestUrl,
    ).not.toContain("/compressed");
  });

  it.each(["private", "org"] as const)(
    "serves %s media to an authorized viewer despite a stored password",
    async (visibility) => {
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: {
          editsJson: "{}",
          ownerEmail: "owner@example.com",
          visibility,
          password: "encrypted-password",
          expiresAt: null,
          videoUrl: "https://cdn.example.com/clip.mp4",
        },
      });
      vi.mocked(fetch).mockResolvedValue(
        new Response("media", { headers: { "content-type": "video/mp4" } }),
      );
      const event = makeEvent();
      const result = await handler(
        event as unknown as Parameters<typeof handler>[0],
      );
      expect(result).toBeInstanceOf(Response);
      expect(event.status).not.toBe(401);
      expect(mockVerifyShortLivedToken).not.toHaveBeenCalled();
    },
  );

  it("accepts a protected media cookie when the query token is expired", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        editsJson: "{}",
        ownerEmail: "owner@example.com",
        visibility: "public",
        password: "encrypted-password",
        expiresAt: null,
        videoUrl: "https://cdn.example.com/clip.mp4",
      },
    });
    mockVerifyShortLivedToken.mockImplementation((token: string) =>
      token === "cookie-token"
        ? { ok: true }
        : { ok: false, reason: "expired" },
    );
    vi.mocked(fetch).mockResolvedValue(
      new Response("media", {
        status: 206,
        headers: { "content-type": "video/mp4" },
      }),
    );

    const event = makeEvent();
    event.query = { t: "expired-token" };
    event.cookies.set("clips_media_rec-1", "cookie-token");

    const result = await handler(event as any);

    expect(result).toBeInstanceOf(Response);
    expect(fetch).toHaveBeenCalled();
    expect(mockVerifyShortLivedToken).toHaveBeenCalledWith(
      "expired-token",
      "rec-1:password-scoped",
    );
    expect(mockVerifyShortLivedToken).toHaveBeenCalledWith(
      "cookie-token",
      "rec-1:password-scoped",
    );
    expect(mockSignShortLivedToken).toHaveBeenCalledWith({
      resourceId: "rec-1:password-scoped",
      ttlSeconds: 21_600,
    });
    expect(mockSetCookie).toHaveBeenCalledWith(
      event,
      "clips_media_rec-1",
      "renewed-token",
      expect.objectContaining({
        httpOnly: true,
        maxAge: 21_600,
        path: "/api/video/rec-1",
        sameSite: "lax",
        secure: false,
      }),
    );
  });

  it.each(["private", "org"] as const)(
    "rejects a real media grant from dormant %s access after becoming public",
    async (visibility) => {
      const core =
        await import("../../../../../../packages/core/src/server/short-lived-token.js");
      const dormantToken = core.signShortLivedToken({
        resourceId: `rec-1:password-scoped:visibility:${visibility}`,
      });
      mockVerifyShortLivedToken.mockImplementation(core.verifyShortLivedToken);
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: {
          editsJson: "{}",
          ownerEmail: "owner@example.com",
          visibility: "public",
          password: "encrypted-password",
          expiresAt: null,
          videoUrl: "https://cdn.example.com/clip.mp4",
        },
      });
      const event = makeEvent();
      event.query = { t: dormantToken };
      const result = await handler(
        event as unknown as Parameters<typeof handler>[0],
      );
      expect(event.status).toBe(401);
      expect(result).toEqual({
        error: "Password required",
        passwordRequired: true,
      });
    },
  );

  it("rejects a protected media cookie minted before a password was added", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        editsJson: "{}",
        ownerEmail: "owner@example.com",
        visibility: "public",
        password: "encrypted-password",
        expiresAt: null,
        videoUrl: "https://cdn.example.com/clip.mp4",
      },
    });
    mockVerifyShortLivedToken.mockImplementation(
      (_token: string, resourceId: string) => ({
        ok: resourceId === "rec-1",
      }),
    );

    const event = makeEvent();
    event.cookies.set("clips_media_rec-1", "pre-password-cookie");
    const result = await handler(event as any);

    expect(event.status).toBe(401);
    expect(result).toEqual({
      error: "Password required",
      passwordRequired: true,
    });
    expect(mockVerifyShortLivedToken).toHaveBeenCalledWith(
      "pre-password-cookie",
      "rec-1:password-scoped",
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("serves a public recording to anonymous viewers without a share grant", async () => {
    mockGetSession.mockResolvedValue(null);
    mockResolveAccess.mockResolvedValue(null);
    mockGetDb.mockReturnValue(
      createDbWithSelectResult([
        {
          visibility: "public",
          password: null,
          expiresAt: null,
          videoUrl: "https://cdn.example.com/clip.mp4",
          editsJson: "{}",
          ownerEmail: "owner@example.com",
        },
      ]),
    );
    vi.mocked(fetch).mockResolvedValue(
      new Response("media", {
        status: 200,
        headers: { "content-type": "video/mp4" },
      }),
    );

    const event = makeEvent();
    const result = await handler(event as any);

    expect(result).toBeInstanceOf(Response);
    expect(event.status).not.toBe(403);
    expect(fetch).toHaveBeenCalled();
  });

  it("does not emit a CSP header on Loom embed HTML responses", async () => {
    vi.mocked(isLoomEmbedBackedRecording).mockReturnValueOnce(true);
    vi.mocked(loomEmbedUrlForRecording).mockReturnValueOnce(
      "https://www.loom.com/embed/recording",
    );
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        editsJson: "{}",
        ownerEmail: "owner@example.com",
        visibility: "public",
        password: null,
        expiresAt: null,
        videoUrl: "loom:recording",
      },
    });

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect(
      (result as Response).headers.get("content-security-policy"),
    ).toBeNull();
    expect((result as Response).headers.get("content-type")).toContain(
      "text/html",
    );
  });

  it("forbids anonymous viewers on a non-public recording with no grant", async () => {
    mockGetSession.mockResolvedValue(null);
    mockResolveAccess.mockResolvedValue(null);
    mockGetDb.mockReturnValue(
      createDbWithSelectResult([
        {
          visibility: "private",
          password: null,
          expiresAt: null,
          videoUrl: "https://cdn.example.com/clip.mp4",
          ownerEmail: "owner@example.com",
        },
      ]),
    );

    const event = makeEvent();
    const result = await handler(event as any);

    expect(event.status).toBe(403);
    expect(result).toEqual({ error: "Forbidden" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns 404 when no grant and the recording does not exist", async () => {
    mockGetSession.mockResolvedValue(null);
    mockResolveAccess.mockResolvedValue(null);
    mockGetDb.mockReturnValue(createDbWithSelectResult([]));

    const event = makeEvent();
    const result = await handler(event as any);

    expect(event.status).toBe(404);
    expect(result).toEqual({ error: "Not found" });
  });

  it("still enforces the password gate for anonymous viewers of public clips", async () => {
    mockGetSession.mockResolvedValue(null);
    mockResolveAccess.mockResolvedValue(null);
    mockGetDb.mockReturnValue(
      createDbWithSelectResult([
        {
          visibility: "public",
          password: "encrypted-password",
          expiresAt: null,
          videoUrl: "https://cdn.example.com/clip.mp4",
          ownerEmail: "owner@example.com",
        },
      ]),
    );

    const event = makeEvent();
    const result = await handler(event as any);

    expect(event.status).toBe(401);
    expect(result).toEqual({
      error: "Password required",
      passwordRequired: true,
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not 500 when application-state is unavailable for anonymous viewers", async () => {
    mockGetSession.mockResolvedValue(null);
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        editsJson: "{}",
        ownerEmail: "owner@example.test",
        orgId: null,
        visibility: "public",
        password: null,
        expiresAt: null,
        videoUrl: "https://cdn.example.com/clip.mp4",
      },
    });
    mockReadAppState.mockRejectedValue(
      new Error(
        "Application state access requires an authenticated request context or AGENT_USER_EMAIL env var",
      ),
    );
    vi.mocked(fetch).mockResolvedValue(
      new Response("media", {
        status: 206,
        headers: { "content-type": "video/mp4" },
      }),
    );

    const event = makeEvent();
    event.headers.set("range", "bytes=0-2047");
    const result = await handler(event as any);

    expect(result).toBeInstanceOf(Response);
    expect(event.status).not.toBe(500);
    expect(mockReadAppState).toHaveBeenCalledExactlyOnceWith(
      "scope:personal:owner@example.test",
      "recording-blob-rec-1",
    );
    expect(fetch).toHaveBeenCalled();
  });
  describe("earlier-screen-time footage", () => {
    const footageRow = {
      editsJson: "{}",
      visibility: "private",
      videoUrl: "https://cdn.example.com/footage.mp4",
      ownerEmail: "owner@example.com",
      organizationId: null,
      trashedAt: null,
    };

    it("checks the attached recording before reading its media", async () => {
      vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", undefined);
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence(
          [{ recordingId: "clip-1" }],
          [{ ...footageRow, editsJson: cutEdits }],
        ),
      );
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: {
          id: "clip-1",
          ownerEmail: "owner@example.com",
          editsJson: "{}",
          visibility: "private",
        },
      });
      const event = makeEvent();
      await handler(event as never);
      expect(event.status).toBe(404);
      expect(fetch).not.toHaveBeenCalled();
      expect(mockFetchS3ObjectByUrl).not.toHaveBeenCalled();
    });

    it("is served under the access of the clip it is attached to", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence([{ recordingId: "clip-1" }], [footageRow]),
      );
      mockResolveAccess.mockImplementation(async (_type, id) =>
        id === "clip-1"
          ? {
              role: "viewer",
              resource: {
                editsJson: "{}",
                ownerEmail: "owner@example.com",
                visibility: "public",
                password: null,
              },
            }
          : null,
      );
      vi.mocked(fetch).mockResolvedValue(
        new Response("media", {
          status: 200,
          headers: { "content-type": "video/mp4" },
        }),
      );

      const event = makeEvent();
      const result = await handler(event as any);

      expect(mockResolveAccess).toHaveBeenCalledWith("recording", "clip-1");
      expect(mockResolveAccess).not.toHaveBeenCalledWith("recording", "rec-1");
      expect(mockEq).toHaveBeenCalledWith(
        "recordingContextItems.status",
        "ready",
      );
      expect(result).toBeInstanceOf(Response);
      expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe(
        "https://cdn.example.com/footage.mp4",
      );
    });

    it("is refused when the clip is private to the viewer", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence(
          [{ recordingId: "clip-1" }],
          [{ visibility: "private", organizationId: null }],
        ),
      );
      mockResolveAccess.mockResolvedValue(null);

      const event = makeEvent();
      const result = await handler(event as any);

      expect(event.status).toBe(403);
      expect(result).toEqual({ error: "Forbidden" });
      expect(fetch).not.toHaveBeenCalled();
    });

    it.each([null, "viewer", "editor", "admin", "owner"])(
      "does not serve footage from a taken-down Clip to %s",
      async (role) => {
        const clip = {
          visibility: "public",
          password: null,
          failureCode: "taken_down",
        };
        mockGetDb.mockReturnValue(
          createDbWithSelectSequence(
            [{ recordingId: "clip-1" }],
            ...(role ? [] : [[clip]]),
            [footageRow],
          ),
        );
        mockResolveAccess.mockResolvedValue(
          role ? { role, resource: clip } : null,
        );
        vi.mocked(fetch).mockResolvedValue(
          new Response("media", {
            headers: { "content-type": "video/mp4" },
          }),
        );

        const event = makeEvent();
        const result = await handler(
          event as unknown as Parameters<typeof handler>[0],
        );

        expect(event.status).toBe(404);
        expect(result).toEqual({ error: "Not found" });
        expect(mockReadAppState).not.toHaveBeenCalled();
        expect(mockFetchS3ObjectByUrl).not.toHaveBeenCalled();
        expect(fetch).not.toHaveBeenCalled();
      },
    );

    it.each(["viewer", "owner"])(
      "does not serve taken-down footage under a healthy Clip to a %s",
      async (role) => {
        mockGetDb.mockReturnValue(
          createDbWithSelectSequence(
            [{ recordingId: "clip-1" }],
            [{ ...footageRow, failureCode: "taken_down" }],
          ),
        );
        mockResolveAccess.mockResolvedValue({
          role,
          resource: {
            editsJson: "{}",
            ownerEmail: "owner@example.com",
            visibility: "public",
            password: null,
          },
        });

        const event = makeEvent();
        const result = await handler(
          event as unknown as Parameters<typeof handler>[0],
        );

        expect(event.status).toBe(404);
        expect(result).toEqual({ error: "Not found" });
        expect(mockReadAppState).not.toHaveBeenCalled();
        expect(mockFetchS3ObjectByUrl).not.toHaveBeenCalled();
        expect(fetch).not.toHaveBeenCalled();
      },
    );

    it("requires the clip's password, not the footage's", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence([{ recordingId: "clip-1" }], [footageRow]),
      );
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: {
          editsJson: "{}",
          ownerEmail: "owner@example.com",
          visibility: "public",
          password: "hashed-secret",
        },
      });

      const event = makeEvent();
      const result = await handler(event as any);

      expect(event.status).toBe(401);
      expect(result).toEqual({
        error: "Password required",
        passwordRequired: true,
      });
      expect(fetch).not.toHaveBeenCalled();
    });

    it("does not serve footage once it has been moved to Trash", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence(
          [{ recordingId: "clip-1" }],
          [{ ...footageRow, trashedAt: "2026-10-14T12:00:00.000Z" }],
        ),
      );
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: {
          editsJson: "{}",
          ownerEmail: "owner@example.com",
          visibility: "public",
          password: null,
        },
      });

      const event = makeEvent();
      const result = await handler(event as any);

      expect(event.status).toBe(404);
      expect(result).toEqual({ error: "Not found" });
      expect(fetch).not.toHaveBeenCalled();
    });

    it("does not serve attached footage when the parent Clip is in Trash", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence([{ recordingId: "clip-1" }], []),
      );
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: {
          editsJson: "{}",
          ownerEmail: "owner@example.com",
          visibility: "public",
          password: null,
          trashedAt: "2026-10-14T12:00:00.000Z",
        },
      });

      const event = makeEvent();
      const result = await handler(event as any);

      expect(mockResolveAccess).toHaveBeenCalledWith("recording", "clip-1");
      expect(event.status).toBe(404);
      expect(result).toEqual({ error: "Not found" });
      expect(fetch).not.toHaveBeenCalled();
    });

    it("serves attached footage to the owner while the parent Clip is in Trash", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence([{ recordingId: "clip-1" }], [footageRow]),
      );
      mockResolveAccess.mockResolvedValue({
        role: "owner",
        resource: {
          editsJson: "{}",
          ownerEmail: "owner@example.com",
          visibility: "private",
          password: null,
          trashedAt: "2026-10-14T12:00:00.000Z",
        },
      });
      vi.mocked(fetch).mockResolvedValue(
        new Response("media", {
          status: 200,
          headers: { "content-type": "video/mp4" },
        }),
      );

      const event = makeEvent();
      const result = await handler(event as any);

      expect(result).toBeInstanceOf(Response);
      expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe(footageRow.videoUrl);
    });

    it("does not attach footage while its Clip context is pending", async () => {
      mockGetDb.mockReturnValue(createDbWithSelectSequence([], [footageRow]));
      mockResolveAccess.mockResolvedValue(null);

      const event = makeEvent();
      const result = await handler(event as any);

      expect(mockEq).toHaveBeenCalledWith(
        "recordingContextItems.status",
        "ready",
      );
      expect(mockResolveAccess).toHaveBeenCalledWith("recording", "rec-1");
      expect(event.status).toBe(403);
      expect(result).toEqual({ error: "Forbidden" });
      expect(fetch).not.toHaveBeenCalled();
    });

    it("plays password-protected footage with the Clip's valid access token", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence([{ recordingId: "clip-1" }], [footageRow]),
      );
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: {
          editsJson: "{}",
          ownerEmail: "owner@example.com",
          visibility: "public",
          password: "hashed-secret",
          sharePasswordVersion: "initial",
        },
      });
      mockVerifyShortLivedToken.mockReturnValue({ ok: true });
      mockSignShortLivedToken.mockReturnValue("renewed-token");
      vi.mocked(fetch).mockResolvedValue(
        new Response("media", {
          status: 200,
          headers: { "content-type": "video/mp4" },
        }),
      );

      const event = makeEvent();
      event.query = { t: "clip-token" };
      const result = await handler(event as any);

      expect(mockVerifyShortLivedToken).toHaveBeenCalledWith(
        "clip-token",
        "clip-1:password-scoped",
      );
      expect(result).toBeInstanceOf(Response);
      expect(fetch).toHaveBeenCalledWith(
        "https://cdn.example.com/footage.mp4",
        expect.any(Object),
      );
    });
  });

  describe("download links", () => {
    const videoUrl = "https://storage.example.com/clips/rec-1/clip.webm";
    const privateRecording = {
      id: "rec-1",
      ownerEmail: "owner@example.com",
      organizationId: "org-1",
      orgId: "org-1",
      visibility: "private",
      password: "hashed-secret",
      sharePasswordVersion: "initial",
      expiresAt: "2000-01-01T00:00:00.000Z",
      editsJson: "{}",
      status: "ready",
      storageMode: "hosted",
      videoUrl,
    };

    it.each(["playback", "download"])(
      "holds %s for all owners with an existing revision",
      async (kind) => {
        vi.stubEnv("CLIPS_VIEWER_COPIES", "selected@example.com");
        vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
        viewerCopy.mockClear();
        const recording = {
          ...privateRecording,
          password: null,
          expiresAt: null,
          editsJson: cutEdits,
        };
        mockResolveAccess.mockResolvedValue({
          role: "viewer",
          resource: recording,
        });
        mockResolveRecordingDownloadAccess.mockResolvedValue({
          ok: true,
          recording,
        });
        mockFetchS3ObjectByUrl.mockResolvedValue(new Response("video"));
        const event = makeEvent();
        event.query =
          kind === "download" ? { download_access: "download-token" } : {};
        await handler(event as never);
        expect(event.status).toBe(409);
        expect(mockFetchS3ObjectByUrl).not.toHaveBeenCalled();
        expect(viewerCopy).not.toHaveBeenCalled();
      },
    );
    it("uses the prepared video for a transferable download", async () => {
      mockGetSession.mockResolvedValue(null);
      viewerCopy.mockResolvedValue(prepared);
      mockResolveRecordingDownloadAccess.mockResolvedValue({
        ok: true,
        recording: { ...privateRecording, editsJson: cutEdits },
      });
      mockFetchS3ObjectByUrl.mockResolvedValue(
        new Response("kept", { headers: { "content-type": "video/mp4" } }),
      );
      const event = makeEvent();
      event.query = { download_access: "download-token" };
      const result = await handler(
        event as unknown as Parameters<typeof handler>[0],
      );
      expect(await (result as Response).text()).toBe("kept");
      expect(mockFetchS3ObjectByUrl).toHaveBeenCalledWith(
        prepared.video,
        expect.anything(),
      );
      expect(mockReadAppState).not.toHaveBeenCalled();
    });
    it("serves a private, password-protected recording as its owner without a session", async () => {
      mockGetSession.mockResolvedValue(null);
      mockResolveRecordingDownloadAccess.mockResolvedValue({
        ok: true,
        recording: privateRecording,
      });
      mockGetDb.mockReturnValue(
        createDbWithSelectResult([
          { videoUrl, editsJson: "{}", storageMode: "hosted" },
        ]),
      );
      mockFetchS3ObjectByUrl.mockResolvedValue(
        new Response("owner media", {
          status: 206,
          headers: {
            "content-type": "video/webm",
            "content-range": "bytes 0-10/100",
          },
        }),
      );

      const event = makeEvent();
      event.query = { download_access: "download-token" };
      event.headers.set("range", "bytes=0-10");
      const result = await handler(event as never);

      expect(mockResolveRecordingDownloadAccess).toHaveBeenCalledWith(
        "rec-1",
        "download-token",
      );
      expect(mockResolveAccess).not.toHaveBeenCalled();
      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(206);
      expect(await (result as Response).text()).toBe("owner media");
      expect(mockFetchS3ObjectByUrl).toHaveBeenCalledWith(
        videoUrl,
        expect.objectContaining({
          range: "bytes=0-10",
          recordingId: "rec-1",
          storageMode: "hosted",
        }),
      );
      expect(mockRunWithRequestContext).toHaveBeenCalledWith(
        { userEmail: "owner@example.com", orgId: "org-1" },
        expect.any(Function),
      );
      expect(event.setCookies).toEqual([]);
    });

    it.each([
      [410, "link_expired"],
      [403, "link_invalid"],
      [409, "redaction_pending"],
    ])(
      "refuses with %i %s and never falls back to the session's access",
      async (statusCode, errorCode) => {
        mockGetSession.mockResolvedValue({ email: "owner@example.com" });
        mockResolveRecordingDownloadAccess.mockResolvedValue({
          ok: false,
          errorCode,
          statusCode,
          message: "refused",
        });

        const event = makeEvent();
        event.query = { download_access: "download-token" };
        const result = await handler(event as never);

        expect(event.status).toBe(statusCode);
        expect(result).toEqual({ error: "refused", errorCode });
        expect(event.headers.get("cache-control")).toBe(
          "private, max-age=0, no-store",
        );
        expect(mockResolveAccess).not.toHaveBeenCalled();
        expect(mockFetchS3ObjectByUrl).not.toHaveBeenCalled();
        expect(fetch).not.toHaveBeenCalled();
      },
    );

    it("reads a file kept in local storage as the owner", async () => {
      mockGetSession.mockResolvedValue(null);
      mockResolveRecordingDownloadAccess.mockResolvedValue({
        ok: true,
        recording: { ...privateRecording, videoUrl: "/api/video/rec-1" },
      });
      let currentUser: string | undefined;
      mockRunWithRequestContext.mockImplementation(
        async (context: { userEmail?: string }, callback: () => unknown) => {
          const previous = currentUser;
          currentUser = context.userEmail;
          try {
            return await callback();
          } finally {
            currentUser = previous;
          }
        },
      );
      const readAs: Array<[string, string]> = [];
      mockReadAppState.mockImplementation(
        async (sessionId: string, key: string) => {
          readAs.push([sessionId, key]);
          return {
            data: Buffer.from("local media").toString("base64"),
            mimeType: "video/webm",
          };
        },
      );

      const event = makeEvent();
      event.query = { download_access: "download-token" };
      const result = await handler(event as never);

      expect(readAs).toEqual([
        ["scope:org-1:owner@example.com", "recording-blob-rec-1"],
      ]);
      expect(Buffer.from(result as Uint8Array).toString()).toBe("local media");
    });

    it("ignores an empty download parameter", async () => {
      const event = makeEvent();
      event.query = { download_access: "" };
      vi.mocked(fetch).mockResolvedValue(
        new Response("media", {
          status: 200,
          headers: { "content-type": "video/mp4" },
        }),
      );

      await handler(event as never);

      expect(mockResolveRecordingDownloadAccess).not.toHaveBeenCalled();
      expect(mockResolveAccess).toHaveBeenCalledWith("recording", "rec-1");
    });
  });
});
