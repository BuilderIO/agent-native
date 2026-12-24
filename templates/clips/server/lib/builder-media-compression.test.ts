import { beforeEach, describe, expect, it, vi } from "vitest";

const mockWriteAppState = vi.hoisted(() => vi.fn());
const mockReadAppState = vi.hoisted(() => vi.fn());
const mockAppStateGet = vi.hoisted(() => vi.fn());
const mockAppStatePut = vi.hoisted(() => vi.fn());
const mockDbExecute = vi.hoisted(() => vi.fn());
const mockRunWithRequestContext = vi.hoisted(() =>
  vi.fn((_ctx: unknown, fn: () => unknown) => fn()),
);
const mockOwnerEmailMatches = vi.hoisted(() => vi.fn());
const mockRecordingRow = vi.hoisted(() => ({
  captureMetadataJson: null as string | null,
  ownerEmail: "owner@example.com",
  orgId: "org-test",
  durationMs: 1_592_773,
  videoUrl:
    "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-worker?apiKey=org-probe&token=asset-worker&alt=media",
}));
const mockRecordingRows = vi.hoisted(
  () => [] as Array<typeof mockRecordingRow>,
);
const mockRecordingSelectResults = vi.hoisted(
  () => [] as Array<Array<typeof mockRecordingRow>>,
);
const mockUpdateWhere = vi.hoisted(() => vi.fn());
const mockUpdateSet = vi.hoisted(() =>
  vi.fn(() => ({ where: mockUpdateWhere })),
);

vi.mock("@agent-native/core/application-state", () => ({
  appStateGet: (...args: unknown[]) => mockAppStateGet(...args),
  appStatePut: (...args: unknown[]) => mockAppStatePut(...args),
  appStateSessionIdForUser: (email: string, orgId?: string | null) =>
    `scope:${orgId ?? "personal"}:${email.trim().toLowerCase()}`,
  readAppState: (...args: unknown[]) => mockReadAppState(...args),
  writeAppState: (...args: unknown[]) => mockWriteAppState(...args),
}));

vi.mock("@agent-native/core/db", () => ({
  getDbExec: () => ({ execute: mockDbExecute }),
}));

vi.mock("@agent-native/core/server", () => ({
  BUILDER_ASSETS_WRITE_SCOPE: "builder:assets:write",
  captureRouteError: vi.fn(),
  getRequestOrgId: vi.fn(() => "org-test"),
  resolveSecret: vi.fn(async (key: string) => process.env[key] ?? null),
  resolveBuilderApiAuthorization: vi.fn(async () => "Bearer bpk-test"),
  runWithRequestContext: (ctx: unknown, fn: () => unknown) =>
    mockRunWithRequestContext(ctx, fn),
}));

vi.mock("../db/index.js", () => ({
  getDb: () => ({
    select: vi.fn(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () =>
          mockRecordingSelectResults.length
            ? (mockRecordingSelectResults.shift() ?? [])
            : [mockRecordingRows.shift() ?? mockRecordingRow],
        ),
      };
      return builder;
    }),
    update: vi.fn(() => ({ set: mockUpdateSet })),
  }),
  schema: {
    recordings: {
      id: "recordings.id",
      ownerEmail: "recordings.ownerEmail",
      orgId: "recordings.orgId",
      status: "recordings.status",
      trashedAt: "recordings.trashedAt",
      videoUrl: "recordings.videoUrl",
      durationMs: "recordings.durationMs",
      captureMetadataJson: "recordings.captureMetadataJson",
    },
  },
}));

vi.mock("drizzle-orm", () => ({
  and: vi.fn((...args: unknown[]) => args),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  isNull: vi.fn((column: unknown) => ({ column, kind: "isNull" })),
}));

vi.mock("./recordings.js", () => ({
  ownerEmailMatches: (...args: unknown[]) => mockOwnerEmailMatches(...args),
}));

import {
  applyMediaWorkerCallback,
  builderCompressedMediaUrl,
  extractBuilderMediaTarget,
  mediaDurationsMateriallyMatch,
  noteCompressedCopyRewritten,
  preCompressionSourceMedia,
  queueBuilderMediaCompression,
  runBuilderMediaCompressionSweepOnce,
  runBuilderMediaCompressionForRecording,
} from "./builder-media-compression";

describe("builder-media-compression", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    mockRecordingRows.length = 0;
    mockRecordingSelectResults.length = 0;
    mockDbExecute.mockResolvedValue({ rows: [] });
    mockOwnerEmailMatches.mockReturnValue("owner-match");
    mockReadAppState.mockResolvedValue(null);
    delete process.env.CLIPS_BUILDER_BACKGROUND_COMPRESSION_MAX_BYTES;
    delete process.env.CLIPS_DISABLE_BUILDER_COMPRESSION;
    delete process.env.CLIPS_MEDIA_WORKER_ENABLED;
    delete process.env.CLIPS_MEDIA_WORKER_URL;
    delete process.env.CLIPS_MEDIA_WORKER_SECRET;
    delete process.env.APP_URL;
  });

  it("enters verified personal scope when reading a personal compression job", async () => {
    mockReadAppState.mockResolvedValueOnce(null);
    await expect(
      runBuilderMediaCompressionForRecording({
        recordingId: "rec-personal",
        ownerEmail: "owner@example.com",
        orgId: null,
      }),
    ).resolves.toBeNull();
    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      { userEmail: "owner@example.com", orgScope: "personal" },
      expect.any(Function),
    );
  });

  it("derives the deterministic compressed URL for Builder object URLs", () => {
    const target = extractBuilderMediaTarget(
      "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-ready?apiKey=org-probe&token=asset-ready&alt=media",
    );

    expect(target).toMatchObject({
      objectPath: "assets/org-probe/asset-ready",
      apiKey: "org-probe",
      assetId: "asset-ready",
    });
    expect(target?.compressedUrl).toBe(
      "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-ready%2Fcompressed?apiKey=org-probe&token=asset-ready&alt=media&optimized=true",
    );
  });

  it("derives compressed URLs for Builder file API URLs", () => {
    expect(
      builderCompressedMediaUrl(
        "https://cdn.builder.io/api/v1/file/assets%2Forg-probe%2Fasset-ready?apiKey=org-probe&token=asset-ready",
      ),
    ).toBe(
      "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-ready%2Fcompressed?apiKey=org-probe&token=asset-ready&alt=media&optimized=true",
    );
  });

  it("does not derive targets for optimized, already-compressed, or non-Builder media", () => {
    expect(
      extractBuilderMediaTarget(
        "https://cdn.builder.io/o/assets%2Forg%2Fasset?optimized=true",
      ),
    ).toBeNull();
    expect(
      extractBuilderMediaTarget(
        "https://cdn.builder.io/o/assets%2Forg%2Fasset%2Fcompressed?apiKey=org",
      ),
    ).toBeNull();
    expect(
      extractBuilderMediaTarget("https://example.com/assets/org/asset.mp4"),
    ).toBeNull();
  });

  it("rejects compressed output that is materially shorter than the source", () => {
    expect(mediaDurationsMateriallyMatch(1_592_773, 483_000)).toBe(false);
    expect(mediaDurationsMateriallyMatch(1_592_773, 1_593_259)).toBe(true);
  });

  it("records a terminal skip instead of retrying videos above the compression size gate", async () => {
    process.env.CLIPS_BUILDER_BACKGROUND_COMPRESSION_MAX_BYTES = "100";

    const result = await queueBuilderMediaCompression({
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      videoUrl:
        "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-large?apiKey=org-probe&token=asset-large&alt=media",
      mimeType: "video/webm",
      providerId: "builder",
      sourceSizeBytes: 101,
    });

    expect(result).toEqual({
      queued: false,
      reason: "too-large",
      compressedUrl:
        "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-large%2Fcompressed?apiKey=org-probe&token=asset-large&alt=media&optimized=true",
    });
    expect(mockWriteAppState).toHaveBeenCalledWith(
      "recording-builder-compression-rec-1",
      expect.objectContaining({
        recordingId: "rec-1",
        status: "skipped-too-large",
        sourceSizeBytes: 101,
      }),
    );
  });

  it("does not queue Builder compression while the kill switch is enabled", async () => {
    process.env.CLIPS_DISABLE_BUILDER_COMPRESSION = "true";
    vi.stubGlobal("fetch", vi.fn());

    const result = await queueBuilderMediaCompression({
      recordingId: "rec-disabled",
      ownerEmail: "owner@example.com",
      videoUrl:
        "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-disabled?apiKey=org-probe&token=asset-disabled&alt=media",
      mimeType: "video/webm",
      providerId: "builder",
      sourceSizeBytes: 50,
    });

    expect(result).toEqual({ queued: false, reason: "disabled" });
    expect(mockWriteAppState).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not enqueue the media worker while the worker flag is off", async () => {
    vi.stubGlobal("fetch", vi.fn());
    process.env.CLIPS_MEDIA_WORKER_URL = "https://worker.example.com/enqueue";
    process.env.CLIPS_MEDIA_WORKER_SECRET = "worker-secret-with-enough-length";

    await queueBuilderMediaCompression({
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      videoUrl:
        "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-normal?apiKey=org-probe&token=asset-normal&alt=media",
      mimeType: "video/webm",
      providerId: "builder",
      sourceSizeBytes: 50,
    });

    expect(fetch).not.toHaveBeenCalled();
  });

  it("marks compression failed after the Builder trigger retry limit", async () => {
    mockReadAppState.mockResolvedValue({
      recordingId: "rec-give-up",
      ownerEmail: "owner@example.com",
      sourceUrl:
        "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-give-up?apiKey=org-probe&token=asset-give-up&alt=media",
      compressedUrl:
        "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-give-up%2Fcompressed?apiKey=org-probe&token=asset-give-up&alt=media&optimized=true",
      objectPath: "assets/org-probe/asset-give-up",
      origin: "https://cdn.builder.io",
      apiKey: "org-probe",
      assetId: "asset-give-up",
      status: "retry",
      attempts: 4,
      queuedAt: "2026-07-06T00:00:00.000Z",
      updatedAt: "2026-07-06T00:00:00.000Z",
      nextAttemptAt: "2026-07-06T00:00:00.000Z",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("builder unavailable", { status: 503 })),
    );

    const result = await runBuilderMediaCompressionForRecording({
      recordingId: "rec-give-up",
      ownerEmail: "owner@example.com",
      orgId: "org-test",
    });

    expect(result?.status).toBe("failed");
    expect(fetch).toHaveBeenCalledTimes(1);
    const [requestUrl] = vi.mocked(fetch).mock.calls[0];
    expect(
      requestUrl instanceof URL ? requestUrl.toString() : requestUrl,
    ).toContain("/api/v1/compress-media/");
    expect(
      requestUrl instanceof URL ? requestUrl.toString() : requestUrl,
    ).not.toContain("/compressed");
    expect(mockWriteAppState).toHaveBeenLastCalledWith(
      "recording-builder-compression-rec-give-up",
      expect.objectContaining({
        status: "failed",
        attempts: 5,
        detail: expect.stringContaining(
          "Builder media compression did not finish after 5 attempts",
        ),
      }),
    );
  });

  it("keeps polling when Builder returns a URL before duration verification is ready", async () => {
    mockReadAppState.mockResolvedValue({
      recordingId: "rec-pending-duration",
      ownerEmail: "owner@example.com",
      sourceUrl:
        "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-pending?apiKey=org-probe&token=asset-pending&alt=media",
      compressedUrl:
        "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-pending%2Fcompressed?apiKey=org-probe&token=asset-pending&alt=media&optimized=true",
      objectPath: "assets/org-probe/asset-pending",
      origin: "https://cdn.builder.io",
      apiKey: "org-probe",
      assetId: "asset-pending",
      status: "queued",
      attempts: 0,
      queuedAt: "2026-07-06T00:00:00.000Z",
      updatedAt: "2026-07-06T00:00:00.000Z",
      nextAttemptAt: "2026-07-06T00:00:00.000Z",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              url: "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-pending%2Fcompressed",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    const result = await runBuilderMediaCompressionForRecording({
      recordingId: "rec-pending-duration",
      ownerEmail: "owner@example.com",
      orgId: "org-test",
    });

    expect(result?.status).toBe("triggered");
    expect(result?.attempts).toBe(1);
    expect(mockUpdateSet).not.toHaveBeenCalled();
    expect(mockWriteAppState).toHaveBeenLastCalledWith(
      "recording-builder-compression-rec-pending-duration",
      expect.objectContaining({
        status: "triggered",
        attempts: 1,
        detail: expect.stringContaining("not ready"),
      }),
    );
  });

  it("never probes or publishes a readable partial worker output before the done callback", async () => {
    const compressedUrl =
      "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-worker%2Fcompressed?apiKey=org-probe&token=asset-worker&alt=media&optimized=true";
    process.env.CLIPS_MEDIA_WORKER_ENABLED = "true";
    process.env.CLIPS_MEDIA_WORKER_URL =
      "https://worker.example.com/media/enqueue";
    process.env.CLIPS_MEDIA_WORKER_SECRET = "worker-secret-with-enough-length";
    process.env.APP_URL = "https://clips.example.com";
    mockReadAppState.mockResolvedValue({
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      sourceUrl: mockRecordingRow.videoUrl,
      compressedUrl,
      objectPath: "assets/org-probe/asset-worker",
      origin: "https://cdn.builder.io",
      apiKey: "org-probe",
      assetId: "asset-worker",
      status: "worker-queued",
      attempts: 1,
      queuedAt: "2026-07-06T00:00:00.000Z",
      updatedAt: "2026-07-06T00:00:00.000Z",
      nextAttemptAt: "2026-07-06T00:00:00.000Z",
      mediaWorker: {
        jobId: "rec-1:compress",
        outputUrl: compressedUrl,
        callbackUrl: "https://clips.example.com/api/media-worker/callback",
        attempts: 1,
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (
          (input instanceof URL ? input.toString() : input) === compressedUrl
        ) {
          return new Response("partial derivative", {
            status: 206,
            headers: { "content-range": "bytes 0-1023/183000000" },
          });
        }
        return new Response(null, { status: 202 });
      }),
    );

    const result = await runBuilderMediaCompressionForRecording({
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      orgId: "org-test",
    });

    expect(result?.status).toBe("worker-queued");
    expect(fetch).toHaveBeenCalledTimes(1);
    const requestUrl = vi.mocked(fetch).mock.calls[0][0];
    expect(requestUrl instanceof URL ? requestUrl.toString() : requestUrl).toBe(
      "https://worker.example.com/media/enqueue",
    );
    expect(fetch).not.toHaveBeenCalledWith(compressedUrl, expect.anything());
    expect(mockUpdateSet).not.toHaveBeenCalled();
  });

  it("rejects media worker callbacks whose output URL is not the expected destination", async () => {
    mockReadAppState.mockResolvedValue({
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      sourceUrl: mockRecordingRow.videoUrl,
      compressedUrl:
        "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-worker%2Fcompressed?apiKey=org-probe&token=asset-worker&alt=media&optimized=true",
      objectPath: "assets/org-probe/asset-worker",
      origin: "https://cdn.builder.io",
      apiKey: "org-probe",
      assetId: "asset-worker",
      status: "worker-queued",
      attempts: 1,
      queuedAt: "2026-07-06T00:00:00.000Z",
      updatedAt: "2026-07-06T00:00:00.000Z",
      mediaWorker: {
        jobId: "rec-1:compress",
        outputUrl:
          "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-worker%2Fcompressed?apiKey=org-probe&token=asset-worker&alt=media&optimized=true",
        callbackUrl: "https://clips.example.com/api/media-worker/callback",
        attempts: 1,
      },
    });

    const result = await applyMediaWorkerCallback({
      jobId: "rec-1:compress",
      status: "done",
      outputUrl: "https://attacker.example.com/video.mp4",
      durationMs: 1_592_773,
    });

    expect(result).toEqual({
      ok: false,
      status: 400,
      error: "Media worker outputUrl does not match the expected output",
      recordingId: "rec-1",
    });
    expect(mockUpdateSet).not.toHaveBeenCalled();
  });

  it("never queues compression for a Motion take", async () => {
    vi.stubGlobal("fetch", vi.fn());
    mockRecordingRows.push({
      ...mockRecordingRow,
      captureMetadataJson: JSON.stringify({ captureMode: "motion" }),
    });

    const result = await queueBuilderMediaCompression({
      recordingId: "rec-motion",
      ownerEmail: "owner@example.com",
      videoUrl: mockRecordingRow.videoUrl,
      mimeType: "video/webm",
      providerId: "builder",
      sourceSizeBytes: 50,
    });

    expect(result).toEqual({
      queued: false,
      reason: "source-timeline-preserved",
    });
    expect(mockWriteAppState).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps a Motion take's original media when a compression job finishes anyway", async () => {
    const compressedUrl =
      "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-worker%2Fcompressed?apiKey=org-probe&token=asset-worker&alt=media&optimized=true";
    mockRecordingRows.push(mockRecordingRow, {
      ...mockRecordingRow,
      captureMetadataJson: JSON.stringify({ captureMode: "motion" }),
    });
    mockReadAppState.mockResolvedValue({
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      sourceUrl: mockRecordingRow.videoUrl,
      compressedUrl,
      objectPath: "assets/org-probe/asset-worker",
      origin: "https://cdn.builder.io",
      apiKey: "org-probe",
      assetId: "asset-worker",
      status: "worker-queued",
      attempts: 1,
      queuedAt: "2026-07-06T00:00:00.000Z",
      updatedAt: "2026-07-06T00:00:00.000Z",
      mediaWorker: {
        jobId: "rec-1:compress",
        outputUrl: compressedUrl,
        callbackUrl: "https://clips.example.com/api/media-worker/callback",
        attempts: 1,
      },
    });

    const result = await applyMediaWorkerCallback({
      jobId: "rec-1:compress",
      status: "done",
      outputUrl: compressedUrl,
      durationMs: 1_592_773,
    });

    expect(result).toEqual({ ok: true, status: 200, recordingId: "rec-1" });
    expect(mockUpdateSet).not.toHaveBeenCalled();
    expect(mockWriteAppState).toHaveBeenLastCalledWith(
      "recording-builder-compression-rec-1",
      expect.objectContaining({ status: "skipped-source-preserved" }),
    );
  });

  it("names the original media only while a compressed copy replaced it", async () => {
    const compressedUrl =
      "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-worker%2Fcompressed?apiKey=org-probe&token=asset-worker&alt=media&optimized=true";
    const state = {
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      sourceUrl: mockRecordingRow.videoUrl,
      compressedUrl,
      objectPath: "assets/org-probe/asset-worker",
      origin: "https://cdn.builder.io",
      apiKey: "org-probe",
      assetId: "asset-worker",
      sourceSizeBytes: 9_000,
      status: "ready",
      attempts: 1,
      queuedAt: "2026-07-06T00:00:00.000Z",
      updatedAt: "2026-07-06T00:00:00.000Z",
    };
    const recording = {
      id: "rec-1",
      ownerEmail: "owner@example.com",
      orgId: "org-test",
      videoUrl: compressedUrl,
    };

    mockAppStateGet.mockResolvedValueOnce(state);
    await expect(preCompressionSourceMedia(recording)).resolves.toEqual({
      videoUrl: mockRecordingRow.videoUrl,
      sizeBytes: 9_000,
    });
    expect(mockAppStateGet).toHaveBeenCalledWith(
      "scope:org-test:owner@example.com",
      "recording-builder-compression-rec-1",
    );

    mockAppStateGet.mockResolvedValueOnce(state);
    await expect(
      preCompressionSourceMedia({
        ...recording,
        videoUrl: "https://example.com/replaced-video.mp4",
      }),
    ).resolves.toBeNull();

    mockAppStateGet.mockResolvedValueOnce({
      ...state,
      status: "worker-queued",
    });
    await expect(preCompressionSourceMedia(recording)).resolves.toBeNull();
  });

  it("still names the original after seekability repair rewrote the compressed copy", async () => {
    const compressedUrl =
      "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-worker%2Fcompressed?apiKey=org-probe&token=asset-worker&alt=media&optimized=true";
    const repairedUrl = "https://cdn.example.com/repaired-compressed.mp4";
    const state = {
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      sourceUrl: mockRecordingRow.videoUrl,
      compressedUrl,
      objectPath: "assets/org-probe/asset-worker",
      origin: "https://cdn.builder.io",
      apiKey: "org-probe",
      assetId: "asset-worker",
      sourceSizeBytes: 9_000,
      status: "ready",
      attempts: 1,
      queuedAt: "2026-07-06T00:00:00.000Z",
      updatedAt: "2026-07-06T00:00:00.000Z",
    };

    mockAppStateGet.mockResolvedValueOnce(state);
    await expect(
      noteCompressedCopyRewritten({
        recordingId: "rec-1",
        ownerEmail: "owner@example.com",
        orgId: "org-test",
        fromUrl: compressedUrl,
        toUrl: repairedUrl,
      }),
    ).resolves.toBe(true);
    expect(mockAppStatePut).toHaveBeenCalledWith(
      "scope:org-test:owner@example.com",
      "recording-builder-compression-rec-1",
      expect.objectContaining({
        compressedUrl,
        rewrittenCompressedUrls: [repairedUrl],
      }),
    );
    const rewritten = mockAppStatePut.mock.calls[0]?.[2];

    mockAppStateGet.mockResolvedValueOnce(rewritten);
    await expect(
      preCompressionSourceMedia({
        id: "rec-1",
        ownerEmail: "owner@example.com",
        orgId: "org-test",
        videoUrl: repairedUrl,
      }),
    ).resolves.toEqual({
      videoUrl: mockRecordingRow.videoUrl,
      sizeBytes: 9_000,
    });

    mockAppStateGet.mockResolvedValueOnce(rewritten);
    await expect(
      preCompressionSourceMedia({
        id: "rec-1",
        ownerEmail: "owner@example.com",
        orgId: "org-test",
        videoUrl: "https://example.com/redactions-burned-in.mp4",
      }),
    ).resolves.toBeNull();

    mockAppStateGet.mockResolvedValueOnce(state);
    await expect(
      noteCompressedCopyRewritten({
        recordingId: "rec-1",
        ownerEmail: "owner@example.com",
        orgId: "org-test",
        fromUrl: "https://example.com/replaced-by-an-edit.mp4",
        toUrl: "https://example.com/repaired-edit.mp4",
      }),
    ).resolves.toBe(false);
    expect(mockAppStatePut).toHaveBeenCalledTimes(1);
  });

  it("does not swap to compressed media when the recording URL changes during the atomic update", async () => {
    const compressedUrl =
      "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-worker%2Fcompressed?apiKey=org-probe&token=asset-worker&alt=media&optimized=true";
    mockRecordingRows.push(mockRecordingRow, mockRecordingRow, {
      ...mockRecordingRow,
      videoUrl: "https://example.com/replaced-video.mp4",
    });
    mockReadAppState.mockResolvedValue({
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      sourceUrl: mockRecordingRow.videoUrl,
      compressedUrl,
      objectPath: "assets/org-probe/asset-worker",
      origin: "https://cdn.builder.io",
      apiKey: "org-probe",
      assetId: "asset-worker",
      status: "worker-queued",
      attempts: 1,
      queuedAt: "2026-07-06T00:00:00.000Z",
      updatedAt: "2026-07-06T00:00:00.000Z",
      mediaWorker: {
        jobId: "rec-1:compress",
        outputUrl: compressedUrl,
        callbackUrl: "https://clips.example.com/api/media-worker/callback",
        attempts: 1,
      },
    });

    const result = await applyMediaWorkerCallback({
      jobId: "rec-1:compress",
      status: "done",
      outputUrl: compressedUrl,
      durationMs: 1_592_773,
    });

    expect(result).toEqual({
      ok: false,
      status: 409,
      error: "Recording media URL changed before worker completion",
      recordingId: "rec-1",
    });
    expect(mockUpdateWhere).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          column: "recordings.videoUrl",
          value: mockRecordingRow.videoUrl,
        }),
      ]),
    );
    expect(mockWriteAppState).toHaveBeenLastCalledWith(
      "recording-builder-compression-rec-1",
      expect.objectContaining({
        status: "skipped-source-changed",
      }),
    );
  });

  it("runs sweep work only in SQL-verified owner context with a recomputed target", async () => {
    mockDbExecute.mockResolvedValue({
      rows: [
        {
          session_id: "scope:org-test:owner@example.com",
          key: "recording-builder-compression-rec-1",
          value: JSON.stringify({
            recordingId: "rec-1",
            ownerEmail: "spoofed@example.com",
            orgId: "spoofed-org",
            sourceUrl: mockRecordingRow.videoUrl,
            compressedUrl: "https://attacker.example.com/output.mp4",
            objectPath: "assets/other-org/other-asset",
            origin: "https://attacker.example.com",
            apiKey: "other-org",
            assetId: "other-asset",
            status: "retry",
            attempts: 4,
            queuedAt: "2026-07-06T00:00:00.000Z",
            updatedAt: "2026-07-06T00:00:00.000Z",
            nextAttemptAt: "2026-07-06T00:00:00.000Z",
          }),
        },
      ],
    });
    mockRecordingSelectResults.push([mockRecordingRow]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("builder unavailable", { status: 503 })),
    );

    await runBuilderMediaCompressionSweepOnce();

    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      { userEmail: "owner@example.com", orgId: "org-test" },
      expect.any(Function),
    );
    expect(fetch).toHaveBeenCalledOnce();
    const [requestUrl] = vi.mocked(fetch).mock.calls[0];
    expect(
      requestUrl instanceof URL ? requestUrl.toString() : requestUrl,
    ).toContain(encodeURIComponent("assets/org-probe/asset-worker"));
    expect(
      requestUrl instanceof URL ? requestUrl.toString() : requestUrl,
    ).not.toContain("attacker.example.com");
    expect(
      requestUrl instanceof URL ? requestUrl.toString() : requestUrl,
    ).not.toContain("other-asset");
  });

  it("skips sweep state when the SQL session does not own the recording", async () => {
    mockDbExecute.mockResolvedValue({
      rows: [
        {
          session_id: "attacker@example.com",
          key: "recording-builder-compression-rec-1",
          value: JSON.stringify({
            recordingId: "rec-1",
            ownerEmail: "owner@example.com",
            sourceUrl: mockRecordingRow.videoUrl,
            compressedUrl:
              "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-worker%2Fcompressed?apiKey=org-probe&token=asset-worker&alt=media&optimized=true",
            objectPath: "assets/org-probe/asset-worker",
            origin: "https://cdn.builder.io",
            apiKey: "org-probe",
            assetId: "asset-worker",
            status: "retry",
            attempts: 1,
            queuedAt: "2026-07-06T00:00:00.000Z",
            updatedAt: "2026-07-06T00:00:00.000Z",
            nextAttemptAt: "2026-07-06T00:00:00.000Z",
          }),
        },
      ],
    });
    mockRecordingSelectResults.push([]);
    vi.stubGlobal("fetch", vi.fn());

    await runBuilderMediaCompressionSweepOnce();

    expect(mockRunWithRequestContext).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects compression state whose key names another recording", async () => {
    mockDbExecute.mockResolvedValue({
      rows: [
        {
          session_id: "owner@example.com",
          key: "recording-builder-compression-rec-2",
          value: JSON.stringify({
            recordingId: "rec-1",
            ownerEmail: "owner@example.com",
            sourceUrl: mockRecordingRow.videoUrl,
            compressedUrl:
              "https://cdn.builder.io/o/assets%2Forg-probe%2Fasset-worker%2Fcompressed?apiKey=org-probe&token=asset-worker&alt=media&optimized=true",
            objectPath: "assets/org-probe/asset-worker",
            origin: "https://cdn.builder.io",
            apiKey: "org-probe",
            assetId: "asset-worker",
            status: "retry",
            attempts: 1,
            queuedAt: "2026-07-06T00:00:00.000Z",
            updatedAt: "2026-07-06T00:00:00.000Z",
            nextAttemptAt: "2026-07-06T00:00:00.000Z",
          }),
        },
      ],
    });

    await runBuilderMediaCompressionSweepOnce();

    expect(mockOwnerEmailMatches).not.toHaveBeenCalled();
    expect(mockRunWithRequestContext).not.toHaveBeenCalled();
  });

  it("never runs another org's compression state for the same owner and recording", async () => {
    mockDbExecute.mockResolvedValue({
      rows: [
        {
          session_id: "scope:org-other:owner@example.com",
          key: "recording-builder-compression-rec-1",
          value: JSON.stringify({
            recordingId: "rec-1",
            ownerEmail: "owner@example.com",
            orgId: "org-other",
            sourceUrl: mockRecordingRow.videoUrl,
            compressedUrl: "https://attacker.example.com/output.mp4",
            objectPath: "assets/org-probe/asset-worker",
            origin: "https://cdn.builder.io",
            apiKey: "org-probe",
            assetId: "asset-worker",
            status: "retry",
            attempts: 1,
            queuedAt: "2026-07-06T00:00:00.000Z",
            updatedAt: "2026-07-06T00:00:00.000Z",
            nextAttemptAt: "2026-07-06T00:00:00.000Z",
          }),
        },
      ],
    });
    mockRecordingSelectResults.push([mockRecordingRow]);
    vi.stubGlobal("fetch", vi.fn());

    await runBuilderMediaCompressionSweepOnce();

    expect(mockRunWithRequestContext).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reads and rewrites compression state only in the recording's org session", async () => {
    mockAppStateGet.mockResolvedValue(null);

    await preCompressionSourceMedia({
      id: "rec-1",
      ownerEmail: "Owner@example.com",
      orgId: "org-b",
      videoUrl: "https://cdn.example.com/video.mp4",
    });
    await noteCompressedCopyRewritten({
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      orgId: "org-b",
      fromUrl: "https://cdn.example.com/a.mp4",
      toUrl: "https://cdn.example.com/b.mp4",
    });

    expect(mockAppStateGet.mock.calls.map(([session]) => session)).toEqual([
      "scope:org-b:owner@example.com",
      "scope:org-b:owner@example.com",
    ]);
    expect(mockAppStatePut).not.toHaveBeenCalled();
  });
});
