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

const mockGetQuery = vi.hoisted(() => vi.fn());
const mockSetResponseHeader = vi.hoisted(() => vi.fn());
const mockSetResponseStatus = vi.hoisted(() => vi.fn());
const mockApplyAgentJsonHeaders = vi.hoisted(() => vi.fn());
const mockLoadPublicAgentAccess = vi.hoisted(() => vi.fn());
const mockLoadRecordingMediaFile = vi.hoisted(() => vi.fn());
const mockLoadScreenshotImage = vi.hoisted(() => vi.fn());
const mockExtractJpegFrameFromFile = vi.hoisted(() => vi.fn());
const mockProbeMediaDurationMsFromFile = vi.hoisted(() => vi.fn());
const mockCleanupMediaFile = vi.hoisted(() => vi.fn());
const mockEnsureRecordingThumbnail = vi.hoisted(() => vi.fn());
const mockRunWithRequestContext = vi.hoisted(() => vi.fn());
const mockLoadStoredAgentFrame = vi.hoisted(() => vi.fn());
const mockClaimFill = vi.hoisted(() => vi.fn());
const mockClaimRelease = vi.hoisted(() => vi.fn());
const MockVideoFrameExtractionError = vi.hoisted(
  () =>
    class VideoFrameExtractionError extends Error {
      code?: string;
      constructor(message: string, code?: string) {
        super(message);
        this.code = code;
      }
    },
);

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getQuery: (...args: unknown[]) => mockGetQuery(...args),
  getRequestURL: (event: { url: string }) => new URL(event.url),
  setResponseHeader: (...args: unknown[]) => mockSetResponseHeader(...args),
  setResponseStatus: (...args: unknown[]) => mockSetResponseStatus(...args),
}));

vi.mock("@agent-native/core/server", () => ({
  getForwardedRequestURL: (event: { url: string }) => new URL(event.url),
  runWithRequestContext: (...args: unknown[]) =>
    mockRunWithRequestContext(...args),
}));

vi.mock("../../lib/public-agent-context.js", () => ({
  applyAgentJsonHeaders: (...args: unknown[]) =>
    mockApplyAgentJsonHeaders(...args),
  CLIPS_AGENT_ACCESS_PARAM: "agent_access",
  describeAgentAccessFailure: (failure: unknown) => failure,
  loadPublicAgentAccess: (...args: unknown[]) =>
    mockLoadPublicAgentAccess(...args),
  loadRecordingMediaFile: (...args: unknown[]) =>
    mockLoadRecordingMediaFile(...args),
  loadScreenshotImage: (...args: unknown[]) => mockLoadScreenshotImage(...args),
  RecordingMediaFetchError: class RecordingMediaFetchError extends Error {
    statusCode: number;
    constructor(message: string, statusCode = 502) {
      super(message);
      this.statusCode = statusCode;
    }
  },
  queryString: (value: unknown) => {
    if (typeof value === "string") return value;
    if (Array.isArray(value) && typeof value[0] === "string") return value[0];
    return "";
  },
}));

vi.mock("../../lib/agent-frame-store.js", () => ({
  loadStoredAgentFrame: (...args: unknown[]) =>
    mockLoadStoredAgentFrame(...args),
  clampAgentFrameAtMs: (atMs: number, durationMs: number) =>
    durationMs > 0 ? Math.min(atMs, Math.max(0, durationMs - 1)) : atMs,
}));
vi.mock("../../lib/video-frame.js", () => ({
  extractJpegFrameFromFile: (...args: unknown[]) =>
    mockExtractJpegFrameFromFile(...args),
  probeMediaDurationMsFromFile: (...args: unknown[]) =>
    mockProbeMediaDurationMsFromFile(...args),
  VideoFrameExtractionError: MockVideoFrameExtractionError,
}));
vi.mock("../../lib/ensure-recording-thumbnail.js", () => ({
  ensureRecordingThumbnail: (...args: unknown[]) =>
    mockEnsureRecordingThumbnail(...args),
  RECORDING_THUMBNAIL_AT_MS: 350,
}));

import { RecordingMediaFetchError } from "../../lib/public-agent-context.js";
import handler from "./agent-frame.jpg.get";

function makeAccess(overrides: Record<string, unknown> = {}) {
  const { recording: recordingOverrides, ...accessOverrides } = overrides;
  return {
    recording: {
      id: "rec-1",
      editsJson: "{}",
      visibility: "public",
      password: null,
      updatedAt: "2026-01-01T00:00:00.000Z",
      durationMs: 10_000,
      ownerEmail: "owner@example.com",
      ...((recordingOverrides as Record<string, unknown> | undefined) ?? {}),
    },
    viewerIsOwner: false,
    apiToken: null,
    ...accessOverrides,
  };
}

function makeEvent(query: Record<string, string>) {
  const url = new URL("https://clips.example.com/api/agent-frame.jpg");
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  return {
    query,
    url: url.href,
    headers: new Map<string, string>(),
    status: 200,
  };
}

function headerValue(event: ReturnType<typeof makeEvent>, name: string) {
  return event.headers.get(name.toLowerCase());
}

describe("agent-frame.jpg route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetQuery.mockImplementation((event) => event.query);
    mockSetResponseHeader.mockImplementation((event, name, value) => {
      event.headers.set(String(name).toLowerCase(), String(value));
    });
    mockSetResponseStatus.mockImplementation((event, status) => {
      event.status = status;
    });
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess(),
    });
    mockLoadRecordingMediaFile.mockResolvedValue({
      path: "/tmp/recording.webm",
      mimeType: "video/webm",
      cleanup: mockCleanupMediaFile,
    });
    mockLoadScreenshotImage.mockResolvedValue({
      bytes: new Uint8Array([1, 2, 3]),
      mimeType: "image/png",
    });
    mockExtractJpegFrameFromFile.mockResolvedValue(new Uint8Array([1, 2, 3]));
    mockProbeMediaDurationMsFromFile.mockResolvedValue(null);
    mockClaimFill.mockResolvedValue(undefined);
    mockClaimRelease.mockResolvedValue(undefined);
    mockLoadStoredAgentFrame.mockResolvedValue({
      claim: { fill: mockClaimFill, release: mockClaimRelease },
    });
    mockCleanupMediaFile.mockResolvedValue(undefined);
    mockEnsureRecordingThumbnail.mockResolvedValue({
      recordingId: "rec-1",
      status: "generated",
      changed: true,
      thumbnailUrl: "https://cdn.example.com/thumb.jpg",
    });
    mockRunWithRequestContext.mockImplementation(
      (_context: unknown, callback: () => unknown) => callback(),
    );
  });

  it("takes the requested frame from the prepared copy", async () => {
    viewerCopy.mockResolvedValue(prepared);
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        recording: { editsJson: cutEdits, status: "ready" },
      }),
    });
    await handler(
      makeEvent({ id: "rec-1", atMs: "1500" }) as unknown as Parameters<
        typeof handler
      >[0],
    );
    expect(mockLoadRecordingMediaFile).toHaveBeenCalledWith(
      expect.objectContaining({ videoUrl: prepared.video, editsJson: "{}" }),
    );
  });

  it("reports a failed media cleanup without exposing its path", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      mockCleanupMediaFile.mockRejectedValueOnce(
        Object.assign(new Error("too large /private/temp/path"), {
          code: "EACCES",
        }),
      );
      const event = makeEvent({ id: "cleanup-failure", atMs: "1000" });
      const result = await handler(
        event as unknown as Parameters<typeof handler>[0],
      );
      expect(event.status).toBe(502);
      expect(result).toMatchObject({
        failureKind: "processing",
        error: "Recording media cleanup failed.",
      });
      expect(JSON.stringify(result)).not.toContain("/private/temp/path");
      expect(log.mock.calls).toEqual([
        ["[agent-frame] Media cleanup failed.", "EACCES"],
      ]);
      expect(mockCleanupMediaFile).toHaveBeenCalledOnce();
    } finally {
      log.mockRestore();
    }
  });

  it.each([
    ["NO_VIDEO_TRACK", 422],
    ["FFMPEG_UNAVAILABLE", 503],
  ])("preserves %s when cleanup also fails", async (code, status) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      mockExtractJpegFrameFromFile.mockRejectedValueOnce(
        new MockVideoFrameExtractionError("frame extraction failed", code),
      );
      mockCleanupMediaFile.mockRejectedValueOnce(
        new Error("media cleanup failed"),
      );
      const event = makeEvent({ id: `combined-${code}`, atMs: "1000" });
      const result = await handler(
        event as unknown as Parameters<typeof handler>[0],
      );
      expect(event.status).toBe(status);
      expect(result).toMatchObject({ error: "frame extraction failed" });
      expect(mockCleanupMediaFile).toHaveBeenCalledOnce();
      expect(log).toHaveBeenCalledOnce();
    } finally {
      log.mockRestore();
    }
  });

  it("returns the verified requested frame when optional fill exhausts the broker", async () => {
    const assertHealthy = vi
      .fn()
      .mockRejectedValue(new Error("Recording range budget exceeded."));
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({ recording: { id: "optional-fill-budget" } }),
    });
    mockLoadRecordingMediaFile.mockResolvedValue({
      path: "http://127.0.0.1/test",
      mimeType: "video/mp4",
      cleanup: mockCleanupMediaFile,
      remote: { format: "mov", assertHealthy },
    });
    mockClaimFill.mockResolvedValue(undefined);
    const event = makeEvent({ id: "optional-fill-budget", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );
    expect(event.status).toBe(200);
    expect(result).toEqual(Buffer.from([1, 2, 3]));
    expect(mockClaimFill).not.toHaveBeenCalled();
    expect(mockClaimRelease).toHaveBeenCalledOnce();
  });

  it("reports optional local fill failures", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({ recording: { id: "local-fill-failure" } }),
    });
    mockClaimFill.mockRejectedValueOnce(new Error("fill failed"));
    const event = makeEvent({ id: "local-fill-failure", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );
    expect(event.status).toBe(502);
    expect(result).toMatchObject({ error: "fill failed" });
    expect(mockClaimRelease).toHaveBeenCalledOnce();
  });

  it("cuts the frame from the trimmed timeline, never from trimmed-out footage", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        viewerIsOwner: true,
        recording: {
          id: "trimmed",
          editsJson: JSON.stringify({
            trims: [{ startMs: 2_000, endMs: 6_000, excluded: true }],
          }),
        },
      }),
    });

    const event = makeEvent({ id: "trimmed", atMs: "2000" });
    await handler(event as unknown as Parameters<typeof handler>[0]);

    expect(mockExtractJpegFrameFromFile).toHaveBeenCalledWith(
      expect.objectContaining({ atMs: 6_000 }),
    );
    expect(mockLoadStoredAgentFrame).toHaveBeenCalledWith(
      expect.anything(),
      6_000,
    );
  });

  it("clamps frame requests to the trimmed duration", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        viewerIsOwner: true,
        recording: {
          id: "trimmed-end",
          editsJson: JSON.stringify({
            trims: [{ startMs: 2_000, endMs: 6_000, excluded: true }],
          }),
        },
      }),
    });

    await handler(
      makeEvent({ id: "trimmed-end", atMs: "99000" }) as unknown as Parameters<
        typeof handler
      >[0],
    );

    expect(mockExtractJpegFrameFromFile).toHaveBeenCalledWith(
      expect.objectContaining({ atMs: 9_999 }),
    );
  });

  it("holds the frame back while redactions are drawn but not burned", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        recording: {
          id: "pending-redaction",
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
      }),
    });

    const event = makeEvent({ id: "pending-redaction", atMs: "1000" });
    const result = (await handler(
      event as unknown as Parameters<typeof handler>[0],
    )) as Record<string, unknown>;

    expect(result.redactionPending).toBe(true);
    expect(result).toMatchObject({
      failureKind: "processing",
      nextStep: expect.stringContaining("redactions"),
    });
    expect(mockSetResponseStatus).toHaveBeenCalledWith(event, 409);
    expect(mockLoadStoredAgentFrame).not.toHaveBeenCalled();
    expect(mockLoadRecordingMediaFile).not.toHaveBeenCalled();
  });

  it("still serves the owner while a redaction is pending", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        viewerIsOwner: true,
        recording: {
          id: "pending-owner",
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
      }),
    });

    const event = makeEvent({ id: "pending-owner", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(Buffer.from(result as Buffer)).toEqual(Buffer.from([1, 2, 3]));
    expect(mockLoadRecordingMediaFile).toHaveBeenCalled();
  });

  it.each(["uploading", "processing"])(
    "returns retry guidance without fetching frames while a clip is %s",
    async (status) => {
      mockLoadPublicAgentAccess.mockResolvedValue({
        ok: true,
        access: makeAccess({ recording: { id: `clip-${status}`, status } }),
      });

      const event = makeEvent({ id: `clip-${status}`, atMs: "1000" });
      const result = await handler(
        event as unknown as Parameters<typeof handler>[0],
      );

      expect(event.status).toBe(409);
      expect(headerValue(event, "Retry-After")).toBe("15");
      expect(mockApplyAgentJsonHeaders).toHaveBeenCalledWith(event);
      expect(result).toMatchObject({
        failureKind: "processing",
        retryAfterSeconds: 15,
        nextStep: expect.stringContaining("Wait 15 seconds"),
      });
      expect(mockLoadRecordingMediaFile).not.toHaveBeenCalled();
      expect(mockExtractJpegFrameFromFile).not.toHaveBeenCalled();
    },
  );

  it("returns a terminal frame failure without loading media for failed clips", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        recording: { id: "failed-clip", status: "failed" },
      }),
    });

    const event = makeEvent({ id: "failed-clip", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(event.status).toBe(409);
    expect(result).toMatchObject({
      failureKind: "processing",
      error: expect.stringContaining("recording failed"),
      nextStep: expect.stringContaining("Do not request frame URLs again"),
    });
    expect(mockLoadRecordingMediaFile).not.toHaveBeenCalled();
    expect(mockExtractJpegFrameFromFile).not.toHaveBeenCalled();
  });

  it("reports legacy Loom embeds as unsupported without retry guidance", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        recording: {
          sourceAppName: "Loom",
          sourceWindowTitle: "https://www.loom.com/share/abcDEF_123456",
          videoUrl: "/api/video/rec-1",
        },
      }),
    });

    const event = makeEvent({ id: "rec-1", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(event.status).toBe(422);
    expect(result).toMatchObject({
      failureKind: "unsupported",
      nextStep: expect.stringContaining("reimport the video into Clips"),
    });
    expect((result as { nextStep: string }).nextStep).not.toContain("Retry");
    expect(mockLoadRecordingMediaFile).not.toHaveBeenCalled();
    expect(mockExtractJpegFrameFromFile).not.toHaveBeenCalled();
  });

  it("does not fetch a screenshot while its clip is still processing", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        recording: {
          id: "processing-screenshot",
          kind: "image",
          status: "processing",
        },
      }),
    });

    const event = makeEvent({ id: "processing-screenshot", atMs: "0" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(event.status).toBe(409);
    expect(result).toMatchObject({ failureKind: "processing" });
    expect(mockLoadScreenshotImage).not.toHaveBeenCalled();
  });

  it("serves a stored frame of a private clip without downloading the video", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        apiToken: "token",
        recording: { id: "private-stored", visibility: "private" },
      }),
    });
    mockLoadStoredAgentFrame.mockResolvedValue({
      frame: new Uint8Array([9, 8, 7]),
    });

    const event = makeEvent({ id: "private-stored", atMs: "1000" });
    const result = await handler(event as never);

    expect(Buffer.from(result as Buffer)).toEqual(Buffer.from([9, 8, 7]));
    expect(headerValue(event, "Content-Type")).toBe("image/jpeg");
    expect(mockLoadStoredAgentFrame).toHaveBeenCalledWith(
      expect.objectContaining({ id: "private-stored" }),
      1000,
    );
    expect(mockLoadRecordingMediaFile).not.toHaveBeenCalled();
    expect(mockExtractJpegFrameFromFile).not.toHaveBeenCalled();
  });

  it("fills every recommended frame from the one download on a miss", async () => {
    const event = makeEvent({ id: "rec-1", atMs: "3000" });
    await handler(event as never);

    expect(mockLoadRecordingMediaFile).toHaveBeenCalledTimes(1);
    const [extract, known] = mockClaimFill.mock.lastCall ?? [];
    expect(known).toEqual({ atMs: 3000, frame: new Uint8Array([1, 2, 3]) });
    await extract(7000);
    expect(mockClaimRelease).toHaveBeenCalledTimes(1);
    expect(mockExtractJpegFrameFromFile).toHaveBeenLastCalledWith({
      mediaPath: "/tmp/recording.webm",
      atMs: 7000,
    });
  });

  it("releases the claim when the video cannot be loaded, so waiting requests move on", async () => {
    mockLoadRecordingMediaFile.mockRejectedValue(
      new RecordingMediaFetchError("Recording media is missing.", 404),
    );

    const event = makeEvent({ id: "rec-1", atMs: "2000" });
    await handler(event as never);

    expect(event.status).toBe(404);
    expect(mockClaimFill).not.toHaveBeenCalled();
    expect(mockClaimRelease).toHaveBeenCalledTimes(1);
  });

  it("releases the claim when the frame redirects to a resolved timestamp", async () => {
    mockExtractJpegFrameFromFile
      .mockRejectedValueOnce(
        new MockVideoFrameExtractionError("no frame", "NO_FRAME_AT_TIMESTAMP"),
      )
      .mockResolvedValue(new Uint8Array([1, 2, 3]));
    mockProbeMediaDurationMsFromFile.mockResolvedValue(1500);

    const event = makeEvent({ id: "rec-1", atMs: "2000" });
    const result = await handler(event as never);

    expect(result).toBeInstanceOf(Response);
    expect(mockClaimFill).not.toHaveBeenCalled();
    expect(mockClaimRelease).toHaveBeenCalledTimes(1);
  });

  it("serves a repeat request for a public clip's stored frame from memory", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({ recording: { id: "public-stored" } }),
    });
    mockLoadStoredAgentFrame.mockResolvedValueOnce({
      frame: new Uint8Array([9, 8, 7]),
    });

    const first = await handler(
      makeEvent({ id: "public-stored", atMs: "1000" }) as never,
    );
    const second = await handler(
      makeEvent({ id: "public-stored", atMs: "1000" }) as never,
    );

    expect(Buffer.from(first as Buffer)).toEqual(Buffer.from([9, 8, 7]));
    expect(Buffer.from(second as Buffer)).toEqual(Buffer.from([9, 8, 7]));
    expect(mockLoadStoredAgentFrame).toHaveBeenCalledTimes(1);
  });

  it("serves on demand, without a fill, when the store offers no claim", async () => {
    mockLoadStoredAgentFrame.mockResolvedValue({ claim: null });

    const event = makeEvent({ id: "rec-1", atMs: "4000" });
    const result = await handler(event as never);

    expect(Buffer.from(result as Buffer)).toEqual(Buffer.from([1, 2, 3]));
    expect(mockLoadRecordingMediaFile).toHaveBeenCalledTimes(1);
    expect(mockClaimFill).not.toHaveBeenCalled();
    expect(mockClaimRelease).not.toHaveBeenCalled();
  });

  it("takes no claim when a stored frame answers", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        recording: { id: "claimless", visibility: "private" },
      }),
    });
    mockLoadStoredAgentFrame.mockResolvedValue({
      frame: new Uint8Array([9]),
    });

    await handler(makeEvent({ id: "claimless", atMs: "1000" }) as never);

    expect(mockClaimRelease).not.toHaveBeenCalled();
  });

  it("rechecks availability before using a previously cached frame", async () => {
    const id = "warmed-clip";
    vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", undefined);
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({ recording: { id } }),
    });
    const first = await handler(makeEvent({ id, atMs: "1000" }) as never);
    expect(Buffer.from(first as Buffer)).toEqual(Buffer.from([1, 2, 3]));
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({ recording: { id, editsJson: cutEdits } }),
    });
    const second = makeEvent({ id, atMs: "1000" });
    const result = await handler(second as never);
    expect(second.status).toBe(409);
    expect(result).toMatchObject({ failureKind: "processing" });
    expect(mockExtractJpegFrameFromFile).toHaveBeenCalledTimes(1);
  });

  it("caches anonymous public frames without shared caching", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        recording: { id: "public-cacheable" },
      }),
    });

    const firstEvent = makeEvent({ id: "public-cacheable", atMs: "1000" });
    const secondEvent = makeEvent({ id: "public-cacheable", atMs: "1000" });

    const first = await handler(firstEvent as any);
    const second = await handler(secondEvent as any);

    expect(Buffer.from(first as Buffer)).toEqual(Buffer.from([1, 2, 3]));
    expect(Buffer.from(second as Buffer)).toEqual(Buffer.from([1, 2, 3]));
    expect(mockLoadRecordingMediaFile).toHaveBeenCalledTimes(1);
    expect(mockExtractJpegFrameFromFile).toHaveBeenCalledTimes(1);
    expect(mockCleanupMediaFile).toHaveBeenCalledTimes(1);
    expect(headerValue(firstEvent, "Cache-Control")).toBe(
      "private, max-age=0, no-store",
    );
    expect(headerValue(secondEvent, "Cache-Control")).toBe(
      "private, max-age=0, no-store",
    );
  });

  it("does not cache owner/private frames when no token is present", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        recording: {
          id: "private-owner",
          visibility: "private",
        },
        viewerIsOwner: true,
        apiToken: null,
      }),
    });

    const firstEvent = makeEvent({ id: "private-owner", atMs: "1000" });
    const secondEvent = makeEvent({ id: "private-owner", atMs: "1000" });

    await handler(firstEvent as any);
    await handler(secondEvent as any);

    expect(mockLoadRecordingMediaFile).toHaveBeenCalledTimes(2);
    expect(mockExtractJpegFrameFromFile).toHaveBeenCalledTimes(2);
    expect(headerValue(firstEvent, "Cache-Control")).toBe(
      "private, max-age=0, no-store",
    );
  });

  it("does not cache tokenized public frames", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        recording: { id: "tokenized-public" },
        apiToken: "token",
      }),
    });

    await handler(makeEvent({ id: "tokenized-public", atMs: "1000" }) as any);
    await handler(makeEvent({ id: "tokenized-public", atMs: "1000" }) as any);

    expect(mockLoadRecordingMediaFile).toHaveBeenCalledTimes(2);
    expect(mockExtractJpegFrameFromFile).toHaveBeenCalledTimes(2);
  });

  it("redirects to the actual media range when stored duration is stale", async () => {
    mockProbeMediaDurationMsFromFile.mockResolvedValue(4000);
    mockExtractJpegFrameFromFile
      .mockRejectedValueOnce(
        new MockVideoFrameExtractionError(
          "No frame was available at that timestamp.",
          "NO_FRAME_AT_TIMESTAMP",
        ),
      )
      .mockResolvedValueOnce(new Uint8Array([1, 2, 3]));

    const result = await handler(
      makeEvent({ id: "rec-1", atMs: "9999" }) as any,
    );

    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(302);
    expect((result as Response).headers.get("location")).toBe(
      "https://clips.example.com/api/agent-frame.jpg?id=rec-1&atMs=3999",
    );
    expect(mockProbeMediaDurationMsFromFile).toHaveBeenCalledWith(
      "/tmp/recording.webm",
    );
    expect(mockExtractJpegFrameFromFile).toHaveBeenLastCalledWith(
      expect.objectContaining({ atMs: 3999 }),
    );
  });

  it("persists the generated social frame as the recording thumbnail", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({
        recording: {
          id: "social-thumbnail",
          ownerEmail: "owner@example.com",
          videoUrl: "https://cdn.example.com/video.webm",
          videoFormat: "webm",
          thumbnailUrl: null,
        },
      }),
    });

    const result = await handler(
      makeEvent({ id: "social-thumbnail", atMs: "350" }) as any,
    );

    expect(Buffer.from(result as Buffer)).toEqual(Buffer.from([1, 2, 3]));
    expect(mockEnsureRecordingThumbnail).toHaveBeenCalledWith({
      recordingId: "social-thumbnail",
      ownerEmail: "owner@example.com",
      thumbnailBytes: new Uint8Array([1, 2, 3]),
      mimeType: "video/webm",
    });
    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      { userEmail: "owner@example.com", orgId: undefined },
      expect.any(Function),
    );
  });

  it("replaces password and legacy token query params with the scoped token", async () => {
    mockProbeMediaDurationMsFromFile.mockResolvedValue(4000);
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({ apiToken: "scoped-token" }),
    });
    mockExtractJpegFrameFromFile
      .mockRejectedValueOnce(
        new MockVideoFrameExtractionError(
          "No frame was available at that timestamp.",
          "NO_FRAME_AT_TIMESTAMP",
        ),
      )
      .mockResolvedValueOnce(new Uint8Array([1, 2, 3]));

    const result = await handler(
      makeEvent({
        id: "rec-1",
        password: "plain-text-password",
        agent_access: "frame-token",
        tSeconds: "9.999",
      }) as any,
    );

    expect((result as Response).headers.get("location")).toBe(
      "https://clips.example.com/api/agent-frame.jpg?id=rec-1&atMs=3999&agent_access=scoped-token",
    );
  });

  it("marks a missing stored video as a media failure", async () => {
    mockLoadRecordingMediaFile.mockRejectedValue(
      new RecordingMediaFetchError(
        "Recording media fetch failed: HTTP 404 Not Found",
        404,
      ),
    );

    const event = makeEvent({ id: "rec-1", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(event.status).toBe(404);
    expect(result).toEqual({
      failureKind: "media",
      error: "Recording media fetch failed: HTTP 404 Not Found",
      nextStep: expect.stringContaining(
        "another Share with agents link will not restore it",
      ),
    });
    expect(mockExtractJpegFrameFromFile).not.toHaveBeenCalled();
  });

  it("does not suggest retrying storage access failures as transient", async () => {
    mockLoadRecordingMediaFile.mockRejectedValue(
      new RecordingMediaFetchError(
        "Recording media fetch failed: HTTP 403 Forbidden",
        403,
      ),
    );

    const event = makeEvent({ id: "rec-1", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(event.status).toBe(403);
    expect(result).toMatchObject({
      failureKind: "media",
      nextStep: expect.stringContaining("media-storage issue"),
    });
    expect((result as { nextStep: string }).nextStep).not.toContain(
      "Retry once",
    );
    expect(mockExtractJpegFrameFromFile).not.toHaveBeenCalled();
  });

  it("classifies unauthorized stored-media access as a media failure", async () => {
    mockLoadRecordingMediaFile.mockRejectedValue(
      new RecordingMediaFetchError(
        "Recording media fetch failed: HTTP 401 Unauthorized",
        401,
      ),
    );

    const event = makeEvent({ id: "rec-1", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(event.status).toBe(401);
    expect(result).toMatchObject({
      failureKind: "media",
      nextStep: expect.stringContaining("media-storage issue"),
    });
    expect((result as { nextStep: string }).nextStep).not.toContain(
      "Retry once",
    );
    expect(mockExtractJpegFrameFromFile).not.toHaveBeenCalled();
  });

  it("marks frame extraction failures as processing, not missing media", async () => {
    mockExtractJpegFrameFromFile.mockRejectedValue(
      new MockVideoFrameExtractionError(
        "FFmpeg is not available",
        "FFMPEG_UNAVAILABLE",
      ),
    );

    const event = makeEvent({ id: "rec-1", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(event.status).toBe(503);
    expect(result).toMatchObject({
      failureKind: "processing",
      error: "FFmpeg is not available",
      nextStep: expect.stringContaining("Retry once"),
    });
  });

  it("does not suggest timestamp retries when the recording has no video track", async () => {
    mockExtractJpegFrameFromFile.mockRejectedValue(
      new MockVideoFrameExtractionError(
        "This recording does not contain a video track.",
        "NO_VIDEO_TRACK",
      ),
    );

    const event = makeEvent({ id: "audio-only", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(event.status).toBe(422);
    expect(result).toMatchObject({
      failureKind: "unsupported",
      nextStep: expect.stringContaining("has no video track"),
    });
    expect((result as { nextStep: string }).nextStep).toContain(
      "Do not retry with another timestamp",
    );
    expect(mockProbeMediaDurationMsFromFile).not.toHaveBeenCalled();
  });

  it("does not suggest timestamp retries when the stored recording is empty", async () => {
    mockExtractJpegFrameFromFile.mockRejectedValue(
      new MockVideoFrameExtractionError(
        "Recording media is empty.",
        "EMPTY_MEDIA",
      ),
    );

    const event = makeEvent({ id: "empty-recording", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(event.status).toBe(422);
    expect(result).toMatchObject({ failureKind: "processing" });
    expect((result as { nextStep: string }).nextStep).toContain(
      "Do not retry with another timestamp",
    );
    expect((result as { nextStep: string }).nextStep).toContain(
      "replace or reupload",
    );
    expect(mockProbeMediaDurationMsFromFile).not.toHaveBeenCalled();
  });

  it("classifies interrupted media downloads without timestamp retry advice", async () => {
    mockLoadRecordingMediaFile.mockRejectedValue(
      new RecordingMediaFetchError(
        "Recording media download failed while reading the response body.",
        502,
      ),
    );

    const event = makeEvent({ id: "rec-1", atMs: "1000" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(event.status).toBe(502);
    expect(result).toMatchObject({
      failureKind: "processing",
      nextStep: expect.stringContaining("Retry once"),
    });
    expect((result as { nextStep: string }).nextStep).not.toContain(
      "different timestamp",
    );
  });

  it("marks unavailable screenshot assets as media failures", async () => {
    mockLoadPublicAgentAccess.mockResolvedValue({
      ok: true,
      access: makeAccess({ recording: { kind: "image" } }),
    });
    mockLoadScreenshotImage.mockRejectedValue(
      new RecordingMediaFetchError("Screenshot media is missing.", 404),
    );

    const event = makeEvent({ id: "rec-1", atMs: "0" });
    const result = await handler(
      event as unknown as Parameters<typeof handler>[0],
    );

    expect(event.status).toBe(404);
    expect(result).toMatchObject({
      failureKind: "media",
      error: "Screenshot media is missing.",
    });
  });
});
