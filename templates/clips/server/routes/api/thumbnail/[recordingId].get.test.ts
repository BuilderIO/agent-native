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
import { captureRouteError } from "@agent-native/core/server";
import { AGENT_NATIVE_DEFAULT_SOCIAL_IMAGE } from "@agent-native/core/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.stubEnv("CLIPS_VIEWER_COPIES", "1");
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
  vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", "release-verified");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const mockGetCookie = vi.hoisted(() => vi.fn());
const mockGetQuery = vi.hoisted(() => vi.fn());
const mockGetRequestURL = vi.hoisted(() => vi.fn());
const mockGetRouterParam = vi.hoisted(() => vi.fn());
const mockSetCookie = vi.hoisted(() => vi.fn());
const mockSetResponseStatus = vi.hoisted(() => vi.fn());
const mockGetSession = vi.hoisted(() => vi.fn());
const mockGetOrgContext = vi.hoisted(() => vi.fn());
const mockRunWithRequestContext = vi.hoisted(() => vi.fn());
const mockResolveAccess = vi.hoisted(() => vi.fn());
const mockGetDb = vi.hoisted(() => vi.fn());
const mockVerifyShortLivedToken = vi.hoisted(() => vi.fn());
const mockSignShortLivedToken = vi.hoisted(() => vi.fn());
const mockCreateSsrfSafeDispatcher = vi.hoisted(() => vi.fn());
const mockIsBlockedExtensionUrlWithDns = vi.hoisted(() => vi.fn());
const mockFetchS3ObjectByUrl = vi.hoisted(() => vi.fn());
const mockIsUrlInS3Storage = vi.hoisted(() => vi.fn());

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getCookie: (...args: unknown[]) => mockGetCookie(...args),
  getQuery: (...args: unknown[]) => mockGetQuery(...args),
  getRequestURL: (...args: unknown[]) => mockGetRequestURL(...args),
  getRouterParam: (...args: unknown[]) => mockGetRouterParam(...args),
  setCookie: (...args: unknown[]) => mockSetCookie(...args),
  setResponseStatus: (...args: unknown[]) => mockSetResponseStatus(...args),
}));

vi.mock("drizzle-orm", () => ({
  and: vi.fn(),
  eq: vi.fn(),
}));

vi.mock("@agent-native/core/a2a", () => ({
  getGlobalA2ASecret: vi.fn(() => undefined),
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

vi.mock("@agent-native/core/server", () => ({
  captureRouteError: vi.fn(),
  getForwardedRequestOrigin: (...args: unknown[]) =>
    mockGetRequestURL(...args).origin,
  getForwardedRequestURL: (...args: unknown[]) => mockGetRequestURL(...args),
  getSession: (...args: unknown[]) => mockGetSession(...args),
  runWithRequestContext: (...args: unknown[]) =>
    mockRunWithRequestContext(...args),
  signShortLivedToken: (...args: unknown[]) => mockSignShortLivedToken(...args),
  verifyShortLivedToken: (...args: unknown[]) =>
    mockVerifyShortLivedToken(...args),
}));

vi.mock("@agent-native/core/sharing", () => ({
  resolveAccess: (...args: unknown[]) => mockResolveAccess(...args),
}));

vi.mock("../../../db/index.js", () => ({
  getDb: (...args: unknown[]) => mockGetDb(...args),
  schema: {
    recordings: {
      id: "recordings.id",
      editsJson: "recordings.editsJson",
      thumbnailUrl: "recordings.thumbnailUrl",
      animatedThumbnailUrl: "recordings.animatedThumbnailUrl",
      expiresAt: "recordings.expiresAt",
      organizationId: "recordings.organizationId",
      ownerEmail: "recordings.ownerEmail",
      password: "recordings.password",
      sharePasswordVersion: "recordings.sharePasswordVersion",
      storageMode: "recordings.storageMode",
      trashedAt: "recordings.trashedAt",
      failureCode: "recordings.failureCode",
      visibility: "recordings.visibility",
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
  isUrlInS3Storage: (...args: unknown[]) => mockIsUrlInS3Storage(...args),
}));

vi.mock("../../../lib/recordings.js", () => ({
  getOrganizationRoleForEmail: vi.fn(),
}));

vi.mock("../../../lib/share-password.js", () => ({
  getRecordingAccessTokenResourceId: (
    id: string,
    password: string | null,
    _sharePasswordVersion?: string | null,
  ) => (password ? `${id}:password-scoped` : `${id}:update-scoped`),
  verifySharePassword: vi.fn(() => true),
}));

import handler from "./[recordingId].get";

function createDbWithRow(row: Record<string, unknown> | null) {
  return {
    select: vi.fn(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => (row ? [row] : [])),
      };
      return builder;
    }),
  };
}

// Rows are handed out per select call, in order; later calls get no rows.
function createDbWithSelectSequence(...results: Array<unknown[]>) {
  let call = 0;
  return {
    select: vi.fn((columns?: Record<string, unknown>) => {
      const rows = results[call++] ?? [];
      const selected = columns
        ? rows.map((row) =>
            Object.fromEntries(
              Object.keys(columns)
                .filter((key) => columns[key] !== undefined)
                .map((key) => [key, (row as Record<string, unknown>)[key]]),
            ),
          )
        : rows;
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => selected),
      };
      return builder;
    }),
  };
}

function makeEvent() {
  return {
    cookies: new Map<string, string>(),
    query: {},
    recordingId: "rec-1",
    status: 200,
  };
}

function makeRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "rec-1",
    ownerEmail: "owner@example.com",
    editsJson: "{}",
    thumbnailUrl: "https://cdn.example.com/thumb.jpg",
    animatedThumbnailUrl: null,
    expiresAt: null,
    organizationId: null,
    password: null,
    sharePasswordVersion: "initial",
    visibility: "public",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function expectDefaultSocialRedirect(result: unknown) {
  expect(result).toBeInstanceOf(Response);
  expect((result as Response).status).toBe(302);
  expect((result as Response).headers.get("location")).toBe(
    AGENT_NATIVE_DEFAULT_SOCIAL_IMAGE,
  );
}

describe("/api/thumbnail/:recordingId route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
    mockGetCookie.mockImplementation((event, name) =>
      event.cookies.get(String(name)),
    );
    mockGetQuery.mockImplementation((event) => event.query);
    mockGetRequestURL.mockReturnValue(
      new URL("https://clips.example.com/api/thumbnail/rec-1"),
    );
    mockGetRouterParam.mockImplementation((event, name) =>
      name === "recordingId" ? event.recordingId : undefined,
    );
    mockSetCookie.mockImplementation((event, name, value) => {
      event.cookies.set(String(name), String(value));
    });
    mockSetResponseStatus.mockImplementation((event, status) => {
      event.status = status;
    });
    mockGetSession.mockResolvedValue(null);
    mockGetOrgContext.mockResolvedValue(null);
    mockRunWithRequestContext.mockImplementation((_context, callback) =>
      callback(),
    );
    mockResolveAccess.mockResolvedValue(null);
    mockCreateSsrfSafeDispatcher.mockResolvedValue(null);
    mockIsBlockedExtensionUrlWithDns.mockResolvedValue(false);
    mockFetchS3ObjectByUrl.mockResolvedValue(null);
    mockIsUrlInS3Storage.mockResolvedValue(true);
    mockVerifyShortLivedToken.mockReturnValue({ ok: false });
    mockSignShortLivedToken.mockReturnValue("renewed-token");
  });

  it.each([null, "viewer", "editor", "admin"])(
    "does not serve trashed thumbnails to %s callers",
    async (role) => {
      const recording = makeRow({ trashedAt: "2026-10-22T12:00:00.000Z" });
      mockGetDb.mockReturnValue(createDbWithRow(recording));
      if (role)
        mockResolveAccess.mockResolvedValue({ role, resource: recording });
      vi.mocked(fetch).mockResolvedValue(
        new Response("thumbnail", {
          headers: { "content-type": "image/jpeg" },
        }),
      );
      const event = makeEvent();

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
    "serves owner Trash previews and restored thumbnails: $role",
    async ({ role, trashedAt }) => {
      const recording = makeRow({ trashedAt });
      mockGetDb.mockReturnValue(createDbWithSelectSequence([]));
      mockResolveAccess.mockResolvedValue({ role, resource: recording });
      vi.mocked(fetch).mockResolvedValue(
        new Response("thumbnail", {
          headers: { "content-type": "image/jpeg" },
        }),
      );
      const result = await handler(
        makeEvent() as unknown as Parameters<typeof handler>[0],
      );
      expect(result).toBeInstanceOf(Response);
      expect(await (result as Response).text()).toBe("thumbnail");
    },
  );

  it.each([false, true])(
    "reads only the kept preview (animated=%s)",
    async (animated) => {
      viewerCopy.mockResolvedValue(prepared);
      const recording = makeRow({ editsJson: cutEdits });
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: recording,
      });
      mockGetDb.mockReturnValue(createDbWithSelectSequence([]));
      mockGetQuery.mockReturnValue({ animated: animated ? "1" : "0" });
      vi.mocked(fetch).mockResolvedValue(
        new Response("kept", {
          headers: { "content-type": animated ? "image/gif" : "image/jpeg" },
        }),
      );
      await handler(makeEvent() as unknown as Parameters<typeof handler>[0]);
      const url = vi.mocked(fetch).mock.calls[0]?.[0];
      expect(url instanceof Request ? url.url : String(url)).toBe(
        animated ? prepared.animation : prepared.poster,
      );
    },
  );

  it.each([false, true])(
    "holds previews for all owners (animated=%s)",
    async (animated) => {
      vi.stubEnv("CLIPS_VIEWER_COPIES", "selected@example.com");
      vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
      viewerCopy.mockClear();
      const recording = makeRow({
        ownerEmail: "other@example.com",
        editsJson: cutEdits,
        animatedThumbnailUrl: "https://cdn.example.com/thumb.gif",
      });
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: recording,
      });
      mockGetDb.mockReturnValue(createDbWithSelectSequence([]));
      mockGetQuery.mockReturnValue({ animated: animated ? "1" : "0" });
      vi.mocked(fetch).mockResolvedValue(
        new Response("preview", {
          headers: { "content-type": animated ? "image/gif" : "image/jpeg" },
        }),
      );
      const event = makeEvent();
      await handler(event as never);
      expect(fetch).not.toHaveBeenCalled();
      expect(viewerCopy).not.toHaveBeenCalled();
    },
  );
  it("proxies a public provider thumbnail", async () => {
    mockGetDb.mockReturnValue(createDbWithRow(makeRow()));
    vi.mocked(fetch).mockResolvedValue(
      new Response("thumbnail", {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      }),
    );

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get("content-type")).toBe("image/jpeg");
    expect(await (result as Response).text()).toBe("thumbnail");
    expect(fetch).toHaveBeenCalledWith(
      "https://cdn.example.com/thumb.jpg",
      expect.objectContaining({ redirect: "manual" }),
    );
  });

  it("uses the recording-scoped signed reader for hosted public thumbnails", async () => {
    const thumbnailUrl = "https://storage.example.com/clips/rec-1/thumb.jpg";
    mockGetDb.mockReturnValue(
      createDbWithRow(makeRow({ thumbnailUrl, storageMode: "hosted" })),
    );
    mockFetchS3ObjectByUrl.mockResolvedValue(
      new Response("private thumbnail", {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      }),
    );

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect(await (result as Response).text()).toBe("private thumbnail");
    expect(mockFetchS3ObjectByUrl).toHaveBeenCalledWith(
      thumbnailUrl,
      expect.objectContaining({
        recordingId: "rec-1",
        storageMode: "hosted",
      }),
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("serves an external thumbnail for a hosted recording without the bucket reader", async () => {
    const thumbnailUrl = "https://cdn.loom.com/sessions/thumbnails/abc.jpg";
    mockIsUrlInS3Storage.mockResolvedValue(false);
    mockGetDb.mockReturnValue(
      createDbWithRow(makeRow({ thumbnailUrl, storageMode: "hosted" })),
    );
    vi.mocked(fetch).mockResolvedValue(
      new Response("loom thumbnail", {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      }),
    );

    const result = await handler(makeEvent() as any);

    expect(await (result as Response).text()).toBe("loom thumbnail");
    expect(mockFetchS3ObjectByUrl).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith(
      thumbnailUrl,
      expect.objectContaining({ redirect: "manual" }),
    );
  });

  it("reads an own-bucket thumbnail on a private address with the owner's bucket credentials", async () => {
    const thumbnailUrl = "http://127.0.0.1:4634/bucket/clips/rec-1/thumb.jpg";
    mockIsBlockedExtensionUrlWithDns.mockResolvedValue(true);
    mockGetDb.mockReturnValue(
      createDbWithRow(
        makeRow({
          thumbnailUrl,
          storageMode: "own",
          ownerEmail: "owner@example.com",
          organizationId: "org-1",
        }),
      ),
    );
    const contexts: unknown[] = [];
    mockRunWithRequestContext.mockImplementation(async (context, callback) => {
      contexts.push(context);
      try {
        return await callback();
      } finally {
        contexts.pop();
      }
    });
    let readerContext: unknown;
    mockFetchS3ObjectByUrl.mockImplementation(async () => {
      readerContext = contexts[contexts.length - 1];
      return new Response("bucket thumbnail", {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      });
    });

    const result = await handler(makeEvent() as any);

    expect(await (result as Response).text()).toBe("bucket thumbnail");
    expect(mockFetchS3ObjectByUrl).toHaveBeenCalledWith(
      thumbnailUrl,
      expect.objectContaining({ recordingId: "rec-1", storageMode: "own" }),
    );
    expect(readerContext).toEqual({
      userEmail: "owner@example.com",
      orgId: "org-1",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("still refuses a private address the own bucket does not serve", async () => {
    mockIsBlockedExtensionUrlWithDns.mockResolvedValue(true);
    mockGetDb.mockReturnValue(
      createDbWithRow(
        makeRow({
          thumbnailUrl: "http://169.254.169.254/latest/meta-data",
          storageMode: "own",
        }),
      ),
    );

    const result = await handler(makeEvent() as any);

    expectDefaultSocialRedirect(result);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("falls back to the public fetch when the own bucket refuses the thumbnail", async () => {
    const thumbnailUrl = "https://bucket.example.com/clips/rec-1/thumb.jpg";
    mockGetDb.mockReturnValue(
      createDbWithRow(makeRow({ thumbnailUrl, storageMode: "own" })),
    );
    mockFetchS3ObjectByUrl.mockResolvedValue(
      new Response("denied", { status: 403 }),
    );
    vi.mocked(fetch).mockResolvedValue(
      new Response("public thumbnail", {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      }),
    );

    const result = await handler(makeEvent() as any);

    expect(await (result as Response).text()).toBe("public thumbnail");
    expect(mockIsBlockedExtensionUrlWithDns).toHaveBeenCalledWith(thumbnailUrl);
    expect(captureRouteError).not.toHaveBeenCalled();
  });

  it("reports a bucket 5xx that the public fallback would hide", async () => {
    mockGetDb.mockReturnValue(
      createDbWithRow(
        makeRow({
          thumbnailUrl: "https://bucket.example.com/clips/rec-1/thumb.jpg",
          storageMode: "own",
        }),
      ),
    );
    mockFetchS3ObjectByUrl.mockResolvedValue(
      new Response("unavailable", { status: 503 }),
    );
    vi.mocked(fetch).mockResolvedValue(new Response("denied", { status: 403 }));

    const result = await handler(makeEvent() as any);

    expectDefaultSocialRedirect(result);
    expect(captureRouteError).toHaveBeenCalledWith(
      new Error("Storage provider returned 503 for thumbnail"),
      expect.objectContaining({ tags: { upstreamStatus: "503" } }),
    );
  });

  it("refuses the public fallback when its DNS check outlasts the budget", async () => {
    vi.useFakeTimers();
    try {
      mockGetDb.mockReturnValue(
        createDbWithRow(
          makeRow({
            thumbnailUrl: "https://bucket.example.com/clips/rec-1/thumb.jpg",
            storageMode: "own",
          }),
        ),
      );
      mockFetchS3ObjectByUrl.mockImplementation(async () => {
        vi.setSystemTime(Date.now() + 25_000);
        throw new Error("bucket timed out");
      });
      mockIsBlockedExtensionUrlWithDns.mockReturnValue(new Promise(() => {}));
      let settled = false;
      const pending = handler(makeEvent() as any).finally(() => {
        settled = true;
      });
      await vi.waitFor(() =>
        expect(mockIsBlockedExtensionUrlWithDns).toHaveBeenCalled(),
      );

      await vi.advanceTimersByTimeAsync(5_000);

      expect(settled).toBe(true);
      expectDefaultSocialRedirect(await pending);
      expect(fetch).not.toHaveBeenCalled();
      expect(captureRouteError).toHaveBeenCalledWith(
        new Error("Thumbnail fetch ran out of time before the host check"),
        expect.anything(),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("treats a host check that finishes after the deadline as too late", async () => {
    vi.useFakeTimers();
    try {
      mockGetDb.mockReturnValue(
        createDbWithRow(
          makeRow({
            thumbnailUrl: "https://bucket.example.com/clips/rec-1/thumb.jpg",
            storageMode: "own",
          }),
        ),
      );
      mockFetchS3ObjectByUrl.mockRejectedValue(new Error("bucket timed out"));
      // The clock passes the deadline without the race's timer getting a turn.
      mockIsBlockedExtensionUrlWithDns.mockImplementation(async () => {
        vi.setSystemTime(Date.now() + 31_000);
        return false;
      });

      const result = await handler(makeEvent() as any);

      expectDefaultSocialRedirect(result);
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("skips the public fallback when the bucket read spent the whole budget", async () => {
    vi.useFakeTimers();
    try {
      mockGetDb.mockReturnValue(
        createDbWithRow(
          makeRow({
            thumbnailUrl: "https://bucket.example.com/clips/rec-1/thumb.jpg",
            storageMode: "own",
          }),
        ),
      );
      mockFetchS3ObjectByUrl.mockImplementation(async () => {
        vi.setSystemTime(Date.now() + 30_000);
        throw new Error("bucket timed out");
      });

      const result = await handler(makeEvent() as any);

      expectDefaultSocialRedirect(result);
      expect(mockIsBlockedExtensionUrlWithDns).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives the public fallback only what the bucket read left of the budget", async () => {
    vi.useFakeTimers();
    try {
      mockGetDb.mockReturnValue(
        createDbWithRow(
          makeRow({
            thumbnailUrl: "https://bucket.example.com/clips/rec-1/thumb.jpg",
            storageMode: "own",
          }),
        ),
      );
      mockFetchS3ObjectByUrl.mockImplementation(async () => {
        vi.setSystemTime(Date.now() + 25_000);
        throw new Error("bucket timed out");
      });
      vi.mocked(fetch).mockImplementation(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () =>
              reject(new Error("aborted")),
            );
          }),
      );
      let settled = false;
      const pending = handler(makeEvent() as any).finally(() => {
        settled = true;
      });
      await vi.waitFor(() => expect(fetch).toHaveBeenCalled());

      await vi.advanceTimersByTimeAsync(5_000);

      expect(settled).toBe(true);
      expectDefaultSocialRedirect(await pending);
    } finally {
      vi.useRealTimers();
    }
  });

  it("falls back to the public fetch when the own bucket read throws", async () => {
    const thumbnailUrl = "https://bucket.example.com/clips/rec-1/thumb.jpg";
    mockGetDb.mockReturnValue(
      createDbWithRow(makeRow({ thumbnailUrl, storageMode: "own" })),
    );
    mockFetchS3ObjectByUrl.mockRejectedValue(new Error("bucket timed out"));
    vi.mocked(fetch).mockResolvedValue(
      new Response("public thumbnail", {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      }),
    );

    const result = await handler(makeEvent() as any);

    expect(await (result as Response).text()).toBe("public thumbnail");
  });

  it("redirects to the branded image while a thumbnail is unavailable", async () => {
    mockGetDb.mockReturnValue(
      createDbWithRow(
        makeRow({ thumbnailUrl: null, animatedThumbnailUrl: null }),
      ),
    );

    const result = await handler(makeEvent() as any);

    expectDefaultSocialRedirect(result);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("redirects to the branded image when the provider object is missing", async () => {
    mockGetDb.mockReturnValue(createDbWithRow(makeRow()));
    vi.mocked(fetch).mockResolvedValue(
      new Response("Not found", {
        status: 404,
        headers: { "content-type": "text/html" },
      }),
    );

    const result = await handler(makeEvent() as any);

    expectDefaultSocialRedirect(result);
  });

  it("redirects to the branded image when the provider fetch fails", async () => {
    mockGetDb.mockReturnValue(createDbWithRow(makeRow()));
    vi.mocked(fetch).mockRejectedValue(new Error("Storage unavailable"));

    const result = await handler(makeEvent() as any);

    expectDefaultSocialRedirect(result);
  });

  it("can proxy the animated preview when requested", async () => {
    mockGetDb.mockReturnValue(
      createDbWithRow(
        makeRow({
          animatedThumbnailUrl: "https://cdn.example.com/preview.gif",
        }),
      ),
    );
    mockGetQuery.mockReturnValue({ animated: "1" });
    vi.mocked(fetch).mockResolvedValue(
      new Response("preview", {
        status: 200,
        headers: { "content-type": "image/gif" },
      }),
    );

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get("content-type")).toBe("image/gif");
    expect(fetch).toHaveBeenCalledWith(
      "https://cdn.example.com/preview.gif",
      expect.objectContaining({ redirect: "manual" }),
    );
  });

  it("serves local data-url thumbnails without a provider fetch", async () => {
    mockGetDb.mockReturnValue(
      createDbWithRow(
        makeRow({
          thumbnailUrl: "data:image/png;charset=binary;base64,aGVsbG8=",
        }),
      ),
    );

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get("content-type")).toBe("image/png");
    expect(await (result as Response).text()).toBe("hello");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not serve active image formats from data URLs", async () => {
    mockGetDb.mockReturnValue(
      createDbWithRow(
        makeRow({
          thumbnailUrl:
            "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E",
        }),
      ),
    );

    const result = await handler(makeEvent() as any);

    expectDefaultSocialRedirect(result);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not serve active content returned by the provider", async () => {
    mockGetDb.mockReturnValue(createDbWithRow(makeRow()));
    vi.mocked(fetch).mockResolvedValue(
      new Response("<svg></svg>", {
        status: 200,
        headers: { "content-type": "image/svg+xml" },
      }),
    );

    const result = await handler(makeEvent() as any);

    expectDefaultSocialRedirect(result);
  });

  it("cancels redirect bodies before following the next URL", async () => {
    mockGetDb.mockReturnValue(createDbWithRow(makeRow()));
    const cancel = vi.fn();
    const redirectBody = new ReadableStream({ cancel });
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(redirectBody, {
          status: 302,
          headers: { location: "https://cdn.example.com/final.jpg" },
        }),
      )
      .mockResolvedValueOnce(
        new Response("thumbnail", {
          status: 200,
          headers: { "content-type": "image/jpeg" },
        }),
      );

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect(cancel).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      "https://cdn.example.com/final.jpg",
      expect.objectContaining({ redirect: "manual" }),
    );
  });

  it("rejects private thumbnails without a share grant", async () => {
    mockGetDb.mockReturnValue(
      createDbWithRow(makeRow({ visibility: "private" })),
    );

    const result = await handler(makeEvent() as any);

    expect(result).toEqual({ error: "Not found" });
    expect(mockSetResponseStatus).toHaveBeenCalledWith(expect.anything(), 404);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(["private", "org"] as const)(
    "serves %s thumbnails to an authorized viewer despite a stored password",
    async (visibility) => {
      const recording = makeRow({ visibility, password: "encrypted-password" });
      mockGetDb.mockReturnValue(createDbWithSelectSequence([]));
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: recording,
      });
      vi.mocked(fetch).mockResolvedValue(
        new Response("thumbnail", {
          headers: { "content-type": "image/jpeg" },
        }),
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

  it("accepts the short-lived token minted after password unlock", async () => {
    mockGetDb.mockReturnValue(
      createDbWithRow(makeRow({ password: "encrypted-password" })),
    );
    mockGetQuery.mockReturnValue({ t: "media-token" });
    mockVerifyShortLivedToken.mockReturnValue({ ok: true });
    vi.mocked(fetch).mockResolvedValue(
      new Response("thumbnail", {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      }),
    );

    const result = await handler(makeEvent() as any);

    expect(result).toBeInstanceOf(Response);
    expect(mockVerifyShortLivedToken).toHaveBeenCalledWith(
      "media-token",
      "rec-1:password-scoped",
    );
    expect(mockSignShortLivedToken).toHaveBeenCalledWith({
      resourceId: "rec-1:password-scoped",
      ttlSeconds: 21_600,
    });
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
      mockGetDb.mockReturnValue(
        createDbWithRow(makeRow({ password: "encrypted-password" })),
      );
      mockGetQuery.mockReturnValue({ t: dormantToken });
      const event = makeEvent();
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

  it("rejects a protected media token minted before a password was added", async () => {
    mockGetDb.mockReturnValue(
      createDbWithRow(makeRow({ password: "encrypted-password" })),
    );
    mockGetQuery.mockReturnValue({ t: "old-media-token" });
    mockVerifyShortLivedToken.mockImplementation(
      (_token: string, resourceId: string) => ({ ok: resourceId === "rec-1" }),
    );

    const event = makeEvent();
    const result = await handler(event as any);

    expect(event.status).toBe(401);
    expect(result).toEqual({
      error: "Password required",
      passwordRequired: true,
    });
    expect(mockVerifyShortLivedToken).toHaveBeenCalledWith(
      "old-media-token",
      "rec-1:password-scoped",
    );
  });
  describe("earlier-screen-time footage", () => {
    const footageRow = {
      editsJson: "{}",
      ownerEmail: "owner@example.com",
      thumbnailUrl: "https://cdn.example.com/footage-thumb.jpg",
      animatedThumbnailUrl: null,
    };
    const imageResponse = () =>
      new Response("thumbnail", {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      });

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
              resource: makeRow({ id: "clip-1", visibility: "private" }),
            }
          : null,
      );
      vi.mocked(fetch).mockResolvedValue(imageResponse());

      const result = await handler(makeEvent() as any);

      expect(mockResolveAccess).toHaveBeenCalledWith("recording", "clip-1");
      expect(mockResolveAccess).not.toHaveBeenCalledWith("recording", "rec-1");
      expect(result).toBeInstanceOf(Response);
      expect(fetch).toHaveBeenCalledWith(
        "https://cdn.example.com/footage-thumb.jpg",
        expect.objectContaining({ redirect: "manual" }),
      );
    });

    it.each(["viewer", "owner"])(
      "refuses taken-down footage beneath a healthy Clip for a %s",
      async (role) => {
        mockGetDb.mockReturnValue(
          createDbWithSelectSequence(
            [{ recordingId: "clip-1" }],
            [{ ...footageRow, failureCode: "taken_down" }],
          ),
        );
        mockResolveAccess.mockResolvedValue({
          role,
          resource: makeRow({ id: "clip-1" }),
        });
        vi.mocked(fetch).mockResolvedValue(imageResponse());

        const event = makeEvent();
        const result = await handler(
          event as unknown as Parameters<typeof handler>[0],
        );

        expect(event.status).toBe(404);
        expect(result).toEqual({ error: "Not found" });
        expect(fetch).not.toHaveBeenCalled();
        expect(mockFetchS3ObjectByUrl).not.toHaveBeenCalled();
      },
    );

    it("still refuses a taken-down Clip with healthy footage", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence([{ recordingId: "clip-1" }], [footageRow]),
      );
      mockResolveAccess.mockResolvedValue({
        role: "owner",
        resource: makeRow({ id: "clip-1", failureCode: "taken_down" }),
      });
      vi.mocked(fetch).mockResolvedValue(imageResponse());

      const event = makeEvent();
      expect(
        await handler(event as unknown as Parameters<typeof handler>[0]),
      ).toEqual({
        error: "Not found",
      });
      expect(event.status).toBe(404);
      expect(fetch).not.toHaveBeenCalled();
    });

    it("is refused when the footage itself is in Trash", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence(
          [{ recordingId: "clip-1" }],
          [{ ...footageRow, trashedAt: "2026-10-14T12:00:00.000Z" }],
        ),
      );
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: makeRow({ id: "clip-1" }),
      });

      const event = makeEvent();
      const result = await handler(event as any);

      expect(event.status).toBe(404);
      expect(result).toEqual({ error: "Not found" });
      expect(fetch).not.toHaveBeenCalled();
    });

    it("is refused when the clip is private to the viewer", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence(
          [{ recordingId: "clip-1" }],
          [makeRow({ id: "clip-1", visibility: "private" })],
        ),
      );
      mockResolveAccess.mockResolvedValue(null);

      const event = makeEvent();
      const result = await handler(event as any);

      expect(event.status).toBe(404);
      expect(result).toEqual({ error: "Not found" });
      expect(fetch).not.toHaveBeenCalled();
    });

    it("is refused to non-owners while the clip is in Trash", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence([{ recordingId: "clip-1" }], [footageRow]),
      );
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: makeRow({
          id: "clip-1",
          trashedAt: "2026-10-14T12:00:00.000Z",
        }),
      });

      const event = makeEvent();
      const result = await handler(event as any);

      expect(event.status).toBe(404);
      expect(result).toEqual({ error: "Not found" });
      expect(fetch).not.toHaveBeenCalled();
    });

    it("requires the clip's password, not the footage's", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence([{ recordingId: "clip-1" }], [footageRow]),
      );
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: makeRow({ id: "clip-1", password: "encrypted-password" }),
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

    it("is read from the footage's storage, with the clip owner's credentials", async () => {
      mockGetDb.mockReturnValue(
        createDbWithSelectSequence(
          [{ recordingId: "clip-1" }],
          [{ ...footageRow, storageMode: "own" }],
        ),
      );
      mockResolveAccess.mockResolvedValue({
        role: "viewer",
        resource: makeRow({
          id: "clip-1",
          storageMode: "hosted",
          ownerEmail: "owner@example.com",
        }),
      });
      mockFetchS3ObjectByUrl.mockResolvedValue(imageResponse());

      const result = await handler(makeEvent() as any);

      expect(await (result as Response).text()).toBe("thumbnail");
      expect(mockFetchS3ObjectByUrl).toHaveBeenCalledWith(
        "https://cdn.example.com/footage-thumb.jpg",
        expect.objectContaining({ recordingId: "rec-1", storageMode: "own" }),
      );
      expect(mockRunWithRequestContext).toHaveBeenCalledWith(
        expect.objectContaining({ userEmail: "owner@example.com" }),
        expect.any(Function),
      );
    });
  });
});
