import { MAX_UPLOAD_BYTES } from "@shared/upload-limits.js";
import type { H3Event } from "h3";
import { beforeEach, describe, expect, it, vi } from "vitest";

const RECORDING_TOO_LARGE_REASON = `Recording exceeds the ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB size limit. Please record a shorter clip.`;
const MockVideoStorageStatusUnavailableError = vi.hoisted(
  () => class VideoStorageStatusUnavailableError extends Error {},
);

const mockAppState = vi.hoisted(() => new Map<string, Record<string, any>>());
const mockReadAppState = vi.hoisted(() => vi.fn());
const mockWriteAppState = vi.hoisted(() => vi.fn());
const mockDeleteAppState = vi.hoisted(() => vi.fn());
const mockCompareAndSetAppState = vi.hoisted(() => vi.fn());
const mockTrack = vi.hoisted(() => vi.fn());
const mockRunWithRequestContext = vi.hoisted(() =>
  vi.fn((_ctx: unknown, fn: () => unknown) => fn()),
);
const mockReadBrowserSessionIdHeader = vi.hoisted(() =>
  vi.fn<(...args: unknown[]) => string | undefined>(() => undefined),
);
const mockIsFeatureFlagEnabled = vi.hoisted(() => vi.fn());
const mockGetRouterParam = vi.hoisted(() => vi.fn());
const mockGetQuery = vi.hoisted(() => vi.fn());
const mockGetHeader = vi.hoisted(() => vi.fn());
const mockReadRawBody = vi.hoisted(() => vi.fn());
const mockSetResponseStatus = vi.hoisted(() => vi.fn());
const mockGetEventOwnerContext = vi.hoisted(() => vi.fn());
const mockOwnerEmailMatches = vi.hoisted(() => vi.fn());
const mockDeleteRecordingChunks = vi.hoisted(() => vi.fn());
const mockRenewUploadLease = vi.hoisted(() => vi.fn());
const mockMarkHostedCleanupConfirmed = vi.hoisted(() => vi.fn());
const mockSumRecordingChunkBytes = vi.hoisted(() => vi.fn());
const mockGetResumableSession = vi.hoisted(() => vi.fn());
const mockDeleteResumableSession = vi.hoisted(() => vi.fn());
const mockSetResumableSession = vi.hoisted(() => vi.fn());
const mockCompareAndSetResumableSession = vi.hoisted(() => vi.fn());
const mockRelayChunk = vi.hoisted(() => vi.fn());
const mockAbortSession = vi.hoisted(() => vi.fn());
const mockRecordSourceHeadFromFirstChunk = vi.hoisted(() => vi.fn());
const mockResolveResumableUploadProvider = vi.hoisted(() => vi.fn());
const mockReconcileMeetingOnRecordingFailed = vi.hoisted(() => vi.fn());
const mockIsStreamingUploadDisabled = vi.hoisted(() => vi.fn());
const mockAllowsSqlRecordingChunkScratch = vi.hoisted(() => vi.fn());
const mockShouldRejectVideoUploadWithoutStorage = vi.hoisted(() => vi.fn());
const mockReleaseHostedClipRecording = vi.hoisted(() => vi.fn());
const mockGetAppConfig = vi.hoisted(() =>
  vi.fn(() => ({ clips: { hostedStorage: { maxClipBytes: 100_000_000 } } })),
);
const mockFinalizeRun = vi.hoisted(() => vi.fn());
const mockRefuseContentUploadChunk = vi.hoisted(() => vi.fn());
const mockUpdateSets = vi.hoisted(() => [] as Record<string, unknown>[]);
const mockUpdateRows = vi.hoisted(() => ({
  current: [] as Array<{
    id: string;
    uploadAttemptId?: string | null;
    recordingPlatform?: string | null;
  }>,
}));
const mockEqCalls = vi.hoisted(() => [] as unknown[][]);
const mockSelectRows = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
}));
const mockDb = vi.hoisted(() => ({
  select: vi.fn(() => {
    const builder = {
      from: vi.fn(() => builder),
      where: vi.fn(async () => mockSelectRows.rows),
    };
    return builder;
  }),
  update: vi.fn(() => {
    const builder = {
      set: vi.fn((values: Record<string, unknown>) => {
        mockUpdateSets.push(values);
        return builder;
      }),
      where: vi.fn(() => builder),
      returning: vi.fn(async () => mockUpdateRows.current),
    };
    return builder;
  }),
}));

const mockRecordingStateOrgId = vi.hoisted(() =>
  vi.fn(
    async (
      _recordingId: string,
      _ownerEmail: string,
      requestOrgId: string | null | undefined,
    ) => requestOrgId,
  ),
);
vi.mock("../../../../lib/recording-state-org.js", () => ({
  recordingStateOrgId: (...args: [string, string, string | null | undefined]) =>
    mockRecordingStateOrgId(...args),
}));

vi.mock("@agent-native/core/application-state", () => ({
  compareAndSetAppState: (...args: unknown[]) =>
    mockCompareAndSetAppState(...args),
  readAppState: (...args: unknown[]) => mockReadAppState(...args),
  writeAppState: (...args: unknown[]) => mockWriteAppState(...args),
  deleteAppState: (...args: unknown[]) => mockDeleteAppState(...args),
}));

vi.mock("@agent-native/core/feature-flags", () => ({
  isFeatureFlagEnabled: (...args: unknown[]) =>
    mockIsFeatureFlagEnabled(...args),
}));

vi.mock("@agent-native/core/server", () => ({
  captureError: vi.fn(),
  getAppConfig: () => mockGetAppConfig(),
  readBrowserSessionIdHeader: (...args: unknown[]) =>
    mockReadBrowserSessionIdHeader(...args),
  runWithRequestContext: (...args: unknown[]) =>
    mockRunWithRequestContext(...(args as [unknown, () => unknown])),
}));

vi.mock("@agent-native/core/tracking", () => ({
  classifyTrackingFailure: () => "error",
  track: (...args: unknown[]) => mockTrack(...args),
}));

vi.mock("drizzle-orm", () => ({
  and: vi.fn(() => "and"),
  eq: (...args: unknown[]) => {
    mockEqCalls.push(args);
    return "eq";
  },
  inArray: vi.fn(() => "in-array"),
  isNull: vi.fn(() => "is-null"),
}));

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getRouterParam: (...args: unknown[]) => mockGetRouterParam(...args),
  getQuery: (...args: unknown[]) => mockGetQuery(...args),
  getHeader: (...args: unknown[]) => mockGetHeader(...args),
  readRawBody: (...args: unknown[]) => mockReadRawBody(...args),
  setResponseStatus: (...args: unknown[]) => mockSetResponseStatus(...args),
  createError: ({ statusCode, message }: any) =>
    Object.assign(new Error(message), { statusCode }),
}));

vi.mock("../../../../../actions/finalize-recording.js", () => ({
  default: { run: (...args: unknown[]) => mockFinalizeRun(...args) },
}));

vi.mock("../../../../db/index.js", () => ({
  getDb: () => mockDb,
  schema: {
    recordings: {
      id: "recordings.id",
      ownerEmail: "recordings.ownerEmail",
      status: "recordings.status",
      failureReason: "recordings.failureReason",
      videoUrl: "recordings.videoUrl",
      videoSizeBytes: "recordings.videoSizeBytes",
      durationMs: "recordings.durationMs",
      width: "recordings.width",
      height: "recordings.height",
      hasAudio: "recordings.hasAudio",
      hasCamera: "recordings.hasCamera",
      uploadProgress: "recordings.uploadProgress",
      uploadGenerationId: "recordings.uploadGenerationId",
      uploadAttemptId: "recordings.uploadAttemptId",
      storageMode: "recordings.storageMode",
      failureCode: "recordings.failureCode",
      updatedAt: "recordings.updatedAt",
    },
  },
}));

vi.mock("../../../../lib/content-uploads.js", () => ({
  refuseContentUploadChunk: mockRefuseContentUploadChunk,
}));
vi.mock("../../../../lib/recording-upload-state.js", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../../../lib/recording-upload-state.js")
    >();
  return {
    ...actual,
    deleteRecordingChunks: (...args: unknown[]) =>
      mockDeleteRecordingChunks(...args),
    sumRecordingChunkBytes: (...args: unknown[]) =>
      mockSumRecordingChunkBytes(...args),
  };
});

vi.mock("../../../../lib/recordings.js", () => ({
  getEventOwnerContext: (...args: unknown[]) =>
    mockGetEventOwnerContext(...args),
  ownerEmailMatches: (...args: unknown[]) => mockOwnerEmailMatches(...args),
}));
vi.mock("../../../../lib/reconcile-meeting-on-finalize.js", () => ({
  reconcileMeetingOnRecordingFailedBestEffort: async (...args: unknown[]) => {
    try {
      await mockReconcileMeetingOnRecordingFailed(...args);
    } catch (error) {
      console.warn(
        "[clips-meeting] finalization dispatch failed after upload failure",
        { error: error instanceof Error ? error.message : String(error) },
      );
    }
  },
}));

vi.mock("../../../../lib/resumable-session.js", () => ({
  compareAndSetResumableSession: (...args: unknown[]) =>
    mockCompareAndSetResumableSession(...args),
  deleteResumableSession: (...args: unknown[]) =>
    mockDeleteResumableSession(...args),
  getResumableSession: (...args: unknown[]) => mockGetResumableSession(...args),
  setResumableSession: (...args: unknown[]) => mockSetResumableSession(...args),
}));

vi.mock("../../../../lib/upload-lease.js", () => ({
  markHostedCleanupConfirmed: (...args: unknown[]) =>
    mockMarkHostedCleanupConfirmed(...args),
  renewUploadLease: (...args: unknown[]) => mockRenewUploadLease(...args),
  uploadLeaseExpiry: () => "2099-01-01T00:00:00.000Z",
}));

vi.mock("../../../../lib/resumable-upload-provider.js", () => ({
  resolveResumableUploadProvider: (...args: unknown[]) =>
    mockResolveResumableUploadProvider(...args),
}));

vi.mock("../../../../lib/source-fingerprint.js", () => ({
  recordSourceHeadFromFirstChunk: (...args: unknown[]) =>
    mockRecordSourceHeadFromFirstChunk(...args),
}));

vi.mock("../../../../lib/streaming-upload-mode.js", () => ({
  isStreamingUploadDisabled: (...args: unknown[]) =>
    mockIsStreamingUploadDisabled(...args),
}));

vi.mock("../../../../lib/video-storage.js", () => ({
  allowsSqlRecordingChunkScratch: (...args: unknown[]) =>
    mockAllowsSqlRecordingChunkScratch(...args),
  shouldRejectVideoUploadWithoutStorage: (...args: unknown[]) =>
    mockShouldRejectVideoUploadWithoutStorage(...args),
  releaseHostedClipRecording: (...args: unknown[]) =>
    mockReleaseHostedClipRecording(...args),
  STORAGE_SETUP_REQUIRED_REASON: "Storage setup required",
  HOSTED_STORAGE_UNAVAILABLE_REASON:
    "Clips hosted storage is temporarily unavailable. Try again later.",
  VideoStorageStatusUnavailableError: MockVideoStorageStatusUnavailableError,
}));

import handler, { handleRecordingChunk } from "./chunk.post";

const UPLOAD_KEY = "recording-upload-rec-1";
const VERIFICATION_KEY = "recording-media-verification-rec-1";
const CHUNK_PREFIX = "recording-chunks-rec-1-";

function chunkKeys(): string[] {
  return [...mockAppState.keys()].filter((key) => key.startsWith(CHUNK_PREFIX));
}

function setRequest(options: {
  query: Record<string, unknown>;
  body?: Uint8Array;
}) {
  mockGetQuery.mockReturnValue(options.query);
  mockReadRawBody.mockResolvedValue(options.body ?? new Uint8Array(0));
}

describe("/api/uploads/:recordingId/chunk route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAppState.clear();
    mockCompareAndSetAppState.mockImplementation(
      async (
        key: string,
        expected: Record<string, unknown> | null,
        next: Record<string, unknown>,
      ) => {
        const current = mockAppState.get(key) ?? null;
        if (JSON.stringify(current) !== JSON.stringify(expected)) return false;
        mockAppState.set(key, next);
        return true;
      },
    );
    mockUpdateSets.length = 0;
    mockUpdateRows.current = [{ id: "rec-1" }];
    mockEqCalls.length = 0;
    mockReadBrowserSessionIdHeader.mockReturnValue(undefined);
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        failureReason: null,
        ownerEmail: "owner@example.com",
        uploadAttemptId: null,
        uploadGenerationId: null,
        failureCode: null,
        videoUrl: null,
      },
    ];
    mockGetRouterParam.mockReturnValue("rec-1");
    mockGetHeader.mockReturnValue(undefined);
    mockReadBrowserSessionIdHeader.mockImplementation((event) =>
      mockGetHeader(event, "x-agent-native-session-id"),
    );
    mockGetEventOwnerContext.mockResolvedValue({
      userEmail: "owner@example.com",
      orgId: "org-1",
      authUserId: "user-1",
    });
    mockOwnerEmailMatches.mockReturnValue("owner-match");
    mockGetResumableSession.mockResolvedValue(null);
    mockDeleteResumableSession.mockResolvedValue(undefined);
    mockSetResumableSession.mockResolvedValue(undefined);
    mockCompareAndSetResumableSession.mockResolvedValue(true);
    mockIsStreamingUploadDisabled.mockReturnValue(false);
    mockShouldRejectVideoUploadWithoutStorage.mockResolvedValue(false);
    mockReleaseHostedClipRecording.mockResolvedValue({ ok: true });
    mockAllowsSqlRecordingChunkScratch.mockReturnValue(true);
    mockIsFeatureFlagEnabled.mockResolvedValue(true);
    mockResolveResumableUploadProvider.mockResolvedValue({
      resumable: {
        relayChunk: mockRelayChunk,
        abortSession: mockAbortSession,
      },
    });
    mockAbortSession.mockResolvedValue(undefined);
    mockRelayChunk.mockResolvedValue({ ok: true, status: 308 });
    mockFinalizeRun.mockResolvedValue({
      id: "rec-1",
      status: "ready",
      videoUrl: "/api/video/rec-1",
    });
    mockRenewUploadLease.mockImplementation(async () => {
      const row = mockSelectRows.rows[0] as Record<string, any> | undefined;
      if (row?.status === "uploading" || row?.status === "processing") {
        return { held: true };
      }
      return {
        held: false,
        status: row?.status ?? null,
        failureReason: row?.failureReason ?? null,
        videoUrl: row?.videoUrl ?? null,
        videoSizeBytes: row?.videoSizeBytes ?? null,
        durationMs: row?.durationMs ?? null,
      };
    });
    mockReadAppState.mockImplementation(
      async (key: string) => mockAppState.get(key) ?? null,
    );
    mockWriteAppState.mockImplementation(
      async (key: string, value: Record<string, any>) => {
        mockAppState.set(key, value);
      },
    );
    mockDeleteAppState.mockImplementation(async (key: string) => {
      mockAppState.delete(key);
    });
    mockSumRecordingChunkBytes.mockImplementation(
      async (_ownerEmail: string, recordingId: string) => {
        let sum = 0;
        for (const [key, value] of mockAppState) {
          if (key.startsWith(`recording-chunks-${recordingId}-`)) {
            sum += Number(value.bytes) || 0;
          }
        }
        return sum;
      },
    );
    mockDeleteRecordingChunks.mockImplementation(
      async (_ownerEmail: string, recordingId: string) => {
        let deleted = 0;
        for (const key of [...mockAppState.keys()]) {
          if (key.startsWith(`recording-chunks-${recordingId}-`)) {
            mockAppState.delete(key);
            deleted += 1;
          }
        }
        return deleted;
      },
    );
  });

  it("refuses a chunk for an upload from a Content page before reading it", async () => {
    mockRefuseContentUploadChunk.mockRejectedValueOnce(
      Object.assign(new Error("This upload came from a Content page."), {
        statusCode: 409,
      }),
    );
    setRequest({
      query: { index: "0", total: "2", isFinal: "0", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3]),
    });

    await expect(handler({} as H3Event)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(mockRefuseContentUploadChunk).toHaveBeenCalledWith("rec-1");
    expect(mockReadRawBody).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalled();
  });

  it("leaves an upload's page binding to Content's own chunk route", async () => {
    setRequest({
      query: { index: "0", total: "2", isFinal: "0", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3]),
    });

    await handleRecordingChunk({} as H3Event, {
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      orgId: "org-1",
      fromContentPage: true,
    });

    expect(mockRefuseContentUploadChunk).not.toHaveBeenCalled();
    expect(mockReadRawBody).toHaveBeenCalled();
  });

  it("rejects chunk indices that cannot fit the exact scratch-key contract", async () => {
    setRequest({
      query: {
        index: "1000000",
        total: "1000001",
        mimeType: "video/webm",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).rejects.toMatchObject({
      message: "Invalid chunk index",
      statusCode: 400,
    });

    expect(mockReadRawBody).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalled();
  });

  it("rejects a stale retry token before reading or storing its chunk", async () => {
    mockRenewUploadLease.mockResolvedValueOnce({
      held: false,
      staleAttempt: true,
      status: "uploading",
      failureReason: null,
      videoUrl: null,
      videoSizeBytes: null,
      durationMs: null,
    });
    setRequest({
      query: {
        index: "0",
        total: "2",
        isFinal: "0",
        mimeType: "video/webm",
        attemptId: "stale-attempt",
      },
      body: new Uint8Array([1, 2, 3]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      error: "A newer upload retry is already active.",
      staleAttempt: true,
    });
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(mockReadRawBody).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalled();
  });

  it("keeps stale resumable attribution attempts distinct from CAS contention", async () => {
    const attemptState = {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockAppState.set(UPLOAD_KEY, attemptState);
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockGetHeader.mockImplementation((_, name) =>
      name === "x-agent-native-session-id" ? "browser-session-1" : undefined,
    );
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 0,
      lastCommittedIndex: -1,
    });
    mockCompareAndSetAppState.mockImplementationOnce(async (key: string) => {
      mockAppState.set(key, {
        ...attemptState,
        uploadAttemptId: "attempt-2",
        uploadGenerationId: "generation-2",
      });
      return false;
    });
    setRequest({
      query: {
        index: "0",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      error: "A newer upload retry is already active.",
      staleAttempt: true,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(1);
    expect(mockRelayChunk).not.toHaveBeenCalled();
  });

  it("returns terminal storage failure when upload-state repair is unreadable", async () => {
    mockShouldRejectVideoUploadWithoutStorage.mockResolvedValueOnce(true);
    mockGetHeader.mockImplementation((_, name) =>
      name === "x-agent-native-session-id" ? "browser-session-1" : undefined,
    );
    mockReadAppState.mockImplementation(async (key: string) => {
      if (key === UPLOAD_KEY) throw new Error("state read unavailable");
      return mockAppState.get(key) ?? null;
    });
    setRequest({
      query: { index: "0", total: "1", mimeType: "video/webm" },
      body: new Uint8Array([1]),
    });
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: false,
        finalized: false,
        status: "failed",
        error: "Storage setup required",
        storageSetupRequired: true,
        uploadStateRepairFailed: true,
      });
    } finally {
      consoleWarn.mockRestore();
    }

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 500);
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_failed",
      expect.any(Object),
      expect.objectContaining({ sessionId: "browser-session-1" }),
    );
    expect(mockCompareAndSetAppState).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalled();
  });

  it("returns a retriable error when storage status is unavailable", async () => {
    mockShouldRejectVideoUploadWithoutStorage.mockRejectedValueOnce(
      new MockVideoStorageStatusUnavailableError(),
    );
    setRequest({
      query: { index: "0", total: "1", mimeType: "video/webm" },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      errorCode: "video_storage_status_unavailable",
      retryable: true,
      storageSetupRequired: false,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 503);
    expect(mockRenewUploadLease).toHaveBeenCalledOnce();
    expect(mockRenewUploadLease).toHaveBeenCalledWith(
      "rec-1",
      expect.objectContaining({
        attemptId: null,
        generationId: null,
        uploadProgress: undefined,
      }),
    );
    expect(mockWriteAppState).not.toHaveBeenCalled();
    expect(mockCompareAndSetAppState).not.toHaveBeenCalled();
    expect(mockTrack).not.toHaveBeenCalledWith(
      "recording_failed",
      expect.anything(),
      expect.anything(),
    );
  });

  it("returns a stale-attempt conflict when storage status is unavailable", async () => {
    mockShouldRejectVideoUploadWithoutStorage.mockRejectedValueOnce(
      new MockVideoStorageStatusUnavailableError(),
    );
    mockRenewUploadLease.mockResolvedValueOnce({
      held: false,
      staleAttempt: true,
    });
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "current-attempt",
      uploadGenerationId: "generation-1",
    };
    setRequest({
      query: {
        index: "0",
        total: "1",
        mimeType: "video/webm",
        attemptId: "stale-attempt",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      error: "A newer upload retry is already active.",
      staleAttempt: true,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(mockShouldRejectVideoUploadWithoutStorage).toHaveBeenCalledOnce();
    expect(mockRenewUploadLease).toHaveBeenCalledOnce();
    expect(mockRenewUploadLease).toHaveBeenCalledWith(
      "rec-1",
      expect.objectContaining({
        attemptId: "stale-attempt",
        generationId: "generation-1",
      }),
    );
    expect(mockWriteAppState).not.toHaveBeenCalled();
  });

  it("keeps an upload parked when storage status is unavailable", async () => {
    mockShouldRejectVideoUploadWithoutStorage.mockRejectedValueOnce(
      new MockVideoStorageStatusUnavailableError(),
    );
    mockRenewUploadLease.mockResolvedValueOnce({
      held: false,
      staleAttempt: false,
      status: "uploading",
      failureReason: "Connect storage to finish saving.",
      videoUrl: null,
      videoSizeBytes: null,
      durationMs: null,
    });
    setRequest({
      query: { index: "0", total: "1", mimeType: "video/webm" },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      errorCode: "video_storage_status_unavailable",
      retryable: true,
      storageSetupRequired: false,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 503);
    expect(mockRenewUploadLease).toHaveBeenCalledWith(
      "rec-1",
      expect.objectContaining({ preserveParked: true }),
    );
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalled();
  });

  it("retries storage failure state repair after same-attempt app-state contention", async () => {
    const attemptState = {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockShouldRejectVideoUploadWithoutStorage.mockResolvedValueOnce(true);
    mockReconcileMeetingOnRecordingFailed.mockRejectedValueOnce(
      new Error("meeting dispatch unavailable"),
    );
    mockAppState.set(UPLOAD_KEY, attemptState);
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockCompareAndSetAppState.mockImplementationOnce(
      async (key: string, expected: Record<string, unknown> | null) => {
        mockAppState.set(key, { ...(expected ?? {}), bytesReceived: 2 });
        return false;
      },
    );
    setRequest({
      query: {
        index: "0",
        total: "1",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      error: "Storage setup required",
      storageSetupRequired: true,
    });

    expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(2);
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        status: "failed",
        failureCode: "storage_setup_required",
        storageSetupRequired: true,
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
        bytesReceived: 2,
      }),
    );
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
  });

  it.each(["contention", "write failure"] as const)(
    "returns terminal storage failure when upload-state repair has a %s",
    async (repairFailure) => {
      mockShouldRejectVideoUploadWithoutStorage.mockResolvedValueOnce(true);
      mockAppState.set(UPLOAD_KEY, {
        recordingId: "rec-1",
        status: "uploading",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      });
      mockSelectRows.rows[0] = {
        ...mockSelectRows.rows[0],
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      };
      if (repairFailure === "contention") {
        mockCompareAndSetAppState.mockResolvedValue(false);
      } else {
        mockCompareAndSetAppState.mockRejectedValue(
          new Error("app-state write unavailable"),
        );
      }
      setRequest({
        query: {
          index: "0",
          total: "1",
          mimeType: "video/webm",
          attemptId: "attempt-1",
          uploadGenerationId: "generation-1",
        },
        body: new Uint8Array([1]),
      });
      const consoleWarn = vi
        .spyOn(console, "warn")
        .mockImplementation(() => undefined);

      try {
        await expect(handler({} as any)).resolves.toEqual({
          ok: false,
          finalized: false,
          status: "failed",
          error: "Storage setup required",
          storageSetupRequired: true,
          uploadStateRepairFailed: true,
        });
      } finally {
        consoleWarn.mockRestore();
      }

      expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 500);
      expect(mockSetResponseStatus).not.toHaveBeenCalledWith({}, 409);
      expect(mockUpdateSets).toContainEqual(
        expect.objectContaining({
          status: "failed",
          failureCode: "storage_setup_required",
        }),
      );
      expect(mockTrack).toHaveBeenCalledTimes(1);
      if (repairFailure === "contention") {
        expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(3);
      } else {
        expect(mockCompareAndSetAppState).toHaveBeenCalledOnce();
      }
    },
  );

  it("does not overwrite upload state owned by a newer retry", async () => {
    const newerAttemptState = {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-2",
      uploadGenerationId: "generation-2",
      browserSessionId: "newer-browser-session",
    };
    mockShouldRejectVideoUploadWithoutStorage.mockResolvedValueOnce(true);
    mockAppState.set(UPLOAD_KEY, newerAttemptState);
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    setRequest({
      query: {
        index: "0",
        total: "1",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      error: "A newer upload retry is already active.",
      staleAttempt: true,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(mockCompareAndSetAppState).not.toHaveBeenCalled();
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(newerAttemptState);
  });

  it("returns a retryable 503 after same-attempt session CAS contention", async () => {
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockGetHeader.mockImplementation((_, name) =>
      name === "x-agent-native-session-id" ? "browser-session-1" : undefined,
    );
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 0,
      lastCommittedIndex: -1,
    });
    mockCompareAndSetAppState.mockResolvedValue(false);
    setRequest({
      query: {
        index: "0",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toBeUndefined();

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 503);
    expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(3);
    expect(mockRelayChunk).not.toHaveBeenCalled();
  });

  it.each(["initial", "retry"])(
    "continues resumable upload when the %s attribution state read fails",
    async (failedRead) => {
      const attemptState = {
        recordingId: "rec-1",
        status: "uploading",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      };
      mockSelectRows.rows[0] = {
        ...mockSelectRows.rows[0],
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      };
      mockGetHeader.mockImplementation((_, name) =>
        name === "x-agent-native-session-id" ? "browser-session-1" : undefined,
      );
      mockGetResumableSession.mockResolvedValueOnce({
        providerId: "s3",
        sessionId: "sess-1",
        meta: { objectKey: "clips/rec-1.webm" },
        bytesUploaded: 0,
        lastCommittedIndex: -1,
      });
      if (failedRead === "initial") {
        mockReadAppState.mockRejectedValueOnce(
          new Error("state read unavailable"),
        );
      } else {
        mockReadAppState
          .mockResolvedValueOnce(attemptState)
          .mockRejectedValueOnce(new Error("state read unavailable"));
        mockCompareAndSetAppState.mockResolvedValueOnce(false);
      }
      setRequest({
        query: {
          index: "0",
          mimeType: "video/webm",
          attemptId: "attempt-1",
          uploadGenerationId: "generation-1",
        },
        body: new Uint8Array([1]),
      });
      const consoleWarn = vi
        .spyOn(console, "warn")
        .mockImplementation(() => undefined);

      try {
        await expect(handler({} as any)).resolves.toMatchObject({
          ok: true,
          finalized: false,
          index: 0,
          bytes: 1,
        });
      } finally {
        consoleWarn.mockRestore();
      }

      expect(mockRelayChunk).toHaveBeenCalledOnce();
      expect(mockRunWithRequestContext).toHaveBeenCalledWith(
        expect.objectContaining({ browserSessionId: "browser-session-1" }),
        expect.any(Function),
      );
      expect(mockSetResponseStatus).not.toHaveBeenCalledWith({}, 503);
      expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(
        failedRead === "initial" ? 0 : 1,
      );
    },
  );

  it("accepts a browser session already persisted during CAS contention", async () => {
    const attemptState = {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockAppState.set(UPLOAD_KEY, attemptState);
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockGetHeader.mockImplementation((_, name) =>
      name === "x-agent-native-session-id" ? "browser-session-1" : undefined,
    );
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 0,
      lastCommittedIndex: -1,
    });
    let compareAndSetAttempts = 0;
    mockCompareAndSetAppState.mockImplementation(async (key: string) => {
      compareAndSetAttempts += 1;
      if (compareAndSetAttempts === 3) {
        mockAppState.set(key, {
          ...attemptState,
          browserSessionId: "browser-session-1",
        });
      }
      return false;
    });
    setRequest({
      query: {
        index: "0",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      finalized: false,
      index: 0,
      bytes: 1,
    });

    expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(3);
    expect(mockRelayChunk).toHaveBeenCalledOnce();
  });

  it("does not rewrite an attempt's attribution for a later session", async () => {
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
      browserSessionId: "original-session",
    });
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockGetHeader.mockImplementation((_, name) =>
      name === "x-agent-native-session-id" ? "later-session" : undefined,
    );
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 0,
      lastCommittedIndex: -1,
    });
    setRequest({
      query: {
        index: "0",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      finalized: false,
      index: 0,
      bytes: 1,
    });

    expect(mockCompareAndSetAppState).not.toHaveBeenCalled();
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({ browserSessionId: "original-session" }),
    );
    expect(mockRelayChunk).toHaveBeenCalledOnce();
  });

  it("preserves a fenced retry when the retry flag switches off between chunks", async () => {
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 0,
      lastCommittedIndex: -1,
    });
    mockIsFeatureFlagEnabled
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    setRequest({
      query: {
        index: "0",
        total: "2",
        mimeType: "video/webm",
        attemptId: "retry-attempt",
      },
      body: new Uint8Array([1, 2, 3]),
    });
    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      finalized: false,
      index: 0,
      bytes: 3,
    });

    setRequest({
      query: {
        index: "1",
        total: "2",
        mimeType: "video/webm",
        attemptId: "retry-attempt",
      },
      body: new Uint8Array([4, 5, 6]),
    });
    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      finalized: false,
      index: 1,
      bytes: 3,
    });
    expect(mockReadRawBody).toHaveBeenCalledTimes(2);
    expect(mockRelayChunk).toHaveBeenCalledTimes(2);
    expect(mockRenewUploadLease).toHaveBeenCalledTimes(6);
  });

  it("heartbeats a fenced retry while a provider relay is still in flight", async () => {
    vi.useFakeTimers();
    try {
      mockGetResumableSession.mockResolvedValue({
        providerId: "s3",
        sessionId: "sess-1",
        meta: { objectKey: "clips/rec-1.webm" },
        bytesUploaded: 0,
        lastCommittedIndex: -1,
      });
      let finishRelay!: (value: { ok: boolean; status: number }) => void;
      mockRelayChunk.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishRelay = resolve;
          }),
      );
      setRequest({
        query: {
          index: "0",
          mimeType: "video/webm",
          attemptId: "retry-attempt",
        },
        body: new Uint8Array([1]),
      });

      const pending = handler({} as any);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(mockRenewUploadLease).toHaveBeenCalledTimes(3);
      finishRelay({ ok: true, status: 308 });
      await expect(pending).resolves.toEqual(
        expect.objectContaining({ ok: true, finalized: false }),
      );
      const renewalsAfterRelay = mockRenewUploadLease.mock.calls.length;
      await vi.advanceTimersByTimeAsync(30_000);
      expect(mockRenewUploadLease).toHaveBeenCalledTimes(renewalsAfterRelay);
    } finally {
      vi.useRealTimers();
    }
  });

  it("fails loudly when a provider relay loses its fenced retry claim", async () => {
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 0,
      lastCommittedIndex: -1,
    });
    mockRenewUploadLease
      .mockResolvedValueOnce({ held: true })
      .mockResolvedValueOnce({ held: true })
      .mockResolvedValueOnce({ held: false, staleAttempt: true });
    let finishRelay!: (value: { ok: boolean; status: number }) => void;
    mockRelayChunk.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishRelay = resolve;
        }),
    );
    vi.useFakeTimers();
    try {
      setRequest({
        query: {
          index: "0",
          mimeType: "video/webm",
          attemptId: "retry-attempt",
        },
        body: new Uint8Array([1]),
      });
      const pending = handler({} as any);
      await vi.advanceTimersByTimeAsync(10_000);
      finishRelay({ ok: true, status: 308 });
      await expect(pending).resolves.toEqual(
        expect.objectContaining({ staleAttempt: true }),
      );
      expect(mockCompareAndSetResumableSession).toHaveBeenCalledWith(
        "rec-1",
        expect.objectContaining({ bytesUploaded: 0 }),
        expect.objectContaining({ bytesUploaded: 1, lastCommittedIndex: 0 }),
        null,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("propagates the verified auth id into the upload request context", async () => {
    mockGetEventOwnerContext.mockResolvedValue({
      userEmail: "owner@example.com",
      orgId: "org-1",
      authUserId: "better-auth-user-1",
    });
    setRequest({
      query: { index: "0", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });

    await handler({} as unknown as H3Event);

    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      {
        userEmail: "owner@example.com",
        orgId: "org-1",
        authUserId: "better-auth-user-1",
      },
      expect.any(Function),
    );
  });

  it("propagates a scope outage before any chunk or session access", async () => {
    setRequest({
      query: { index: "0", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3]),
    });
    const unavailable = Object.assign(new Error("Scope unavailable"), {
      statusCode: 503,
    });
    mockGetEventOwnerContext.mockRejectedValueOnce(unavailable);
    await expect(handler({} as H3Event)).rejects.toBe(unavailable);
    expect(mockRunWithRequestContext).not.toHaveBeenCalled();
    expect(mockReadAppState).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalled();
    expect(mockSumRecordingChunkBytes).not.toHaveBeenCalled();
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
  });

  it("buffers a personal upload and accounts for it in the same scope", async () => {
    mockGetEventOwnerContext.mockResolvedValueOnce({
      userEmail: "owner@example.com",
      orgId: null,
      authUserId: "user-1",
    });
    setRequest({
      query: { index: "0", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3]),
    });
    await expect(handler({} as H3Event)).resolves.toMatchObject({
      ok: true,
      finalized: false,
    });
    expect(mockRecordingStateOrgId).toHaveBeenCalledWith(
      "rec-1",
      "owner@example.com",
      null,
    );
    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      {
        userEmail: "owner@example.com",
        orgScope: "personal",
        authUserId: "user-1",
      },
      expect.any(Function),
    );
    expect(mockWriteAppState).toHaveBeenCalledWith(
      "recording-chunks-rec-1-000000",
      expect.objectContaining({ bytes: 3 }),
    );
    expect(
      mockSumRecordingChunkBytes.mock.calls.map(([owner]) => owner),
    ).toEqual([
      { ownerEmail: "owner@example.com", orgId: null },
      { ownerEmail: "owner@example.com", orgId: null },
    ]);
  });

  it("keeps the upload in the active org when it matches the recording", async () => {
    mockGetEventOwnerContext.mockResolvedValue({
      userEmail: "owner@example.com",
      orgId: "org-1",
      authUserId: "better-auth-user-1",
    });
    mockRecordingStateOrgId.mockResolvedValueOnce("org-1");
    setRequest({
      query: { index: "0", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });

    await handler({} as unknown as H3Event);

    expect(mockRecordingStateOrgId).toHaveBeenCalledWith(
      "rec-1",
      "owner@example.com",
      "org-1",
    );
    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      expect.objectContaining({ orgId: "org-1" }),
      expect.any(Function),
    );
  });

  it("runs a ticketed upload under the auth user id its ticket carries", async () => {
    setRequest({
      query: { index: "0", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });

    await handleRecordingChunk({} as any, {
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      orgId: "org-1",
      authUserId: "better-auth-user-1",
    });

    expect(mockGetEventOwnerContext).not.toHaveBeenCalled();
    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      {
        userEmail: "owner@example.com",
        orgId: "org-1",
        authUserId: "better-auth-user-1",
      },
      expect.any(Function),
    );
  });

  it("propagates the browser analytics session into recording finalization", async () => {
    mockReadBrowserSessionIdHeader.mockReturnValue("browser-session-42");
    setRequest({
      query: { index: "0", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });

    await handler({} as unknown as H3Event);

    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      expect.objectContaining({ browserSessionId: "browser-session-42" }),
      expect.any(Function),
    );
  });

  it("stores in-order chunks and advances upload progress state", async () => {
    setRequest({
      query: { index: "0", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });
    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      finalized: false,
      index: 0,
      bytes: 5,
    });

    expect(mockAppState.get(`${CHUNK_PREFIX}000000`)).toEqual(
      expect.objectContaining({
        recordingId: "rec-1",
        index: 0,
        bytes: 5,
        mimeType: "video/webm",
        data: Buffer.from([1, 2, 3, 4, 5]).toString("base64"),
      }),
    );
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        recordingId: "rec-1",
        status: "uploading",
        progress: 25,
        chunksReceived: 1,
        totalChunks: 4,
        bytesReceived: 5,
        maxBytes: MAX_UPLOAD_BYTES,
        mimeType: "video/webm",
      }),
    );

    setRequest({
      query: { index: "1", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([6, 7, 8, 9, 10]),
    });
    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      finalized: false,
      index: 1,
      bytes: 5,
    });

    expect(chunkKeys().sort()).toEqual([
      `${CHUNK_PREFIX}000000`,
      `${CHUNK_PREFIX}000001`,
    ]);
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        status: "uploading",
        progress: 50,
        chunksReceived: 2,
        bytesReceived: 10,
      }),
    );
    expect(
      mockRenewUploadLease.mock.calls.filter(
        ([, options]) => options?.uploadProgress !== undefined,
      ),
    ).toEqual([
      ["rec-1", { attemptId: null, generationId: null, uploadProgress: 25 }],
      ["rec-1", { attemptId: null, generationId: null, uploadProgress: 50 }],
    ]);
    expect(mockUpdateSets).toEqual([]);
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("persists the first chunk request session for its upload attempt", async () => {
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockGetHeader.mockImplementation((_, name) =>
      name === "x-agent-native-session-id" ? "browser-session-1" : undefined,
    );
    let resumableSession = {
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 0,
      lastCommittedIndex: -1,
    };
    mockGetResumableSession.mockImplementation(async () => resumableSession);
    mockCompareAndSetResumableSession.mockImplementation(
      async (_recordingId, expected, next) => {
        if (JSON.stringify(resumableSession) !== JSON.stringify(expected)) {
          return false;
        }
        resumableSession = next;
        return true;
      },
    );
    setRequest({
      query: {
        index: "0",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1, 2, 3]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      finalized: false,
      index: 0,
      bytes: 3,
    });
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        recordingId: "rec-1",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
        browserSessionId: "browser-session-1",
      }),
    );
    expect(mockCompareAndSetAppState).toHaveBeenCalledOnce();

    setRequest({
      query: {
        index: "1",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([4, 5, 6]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      finalized: false,
      index: 1,
      bytes: 3,
    });
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
        browserSessionId: "browser-session-1",
      }),
    );
    expect(mockCompareAndSetAppState).toHaveBeenCalledOnce();
  });

  it("finalizes on the empty final sentinel and reports the finalize result", async () => {
    mockGetHeader.mockImplementation((_, name) =>
      name === "x-agent-native-session-id" ? "browser-session-1" : undefined,
    );
    mockAppState.set(`${CHUNK_PREFIX}000000`, { bytes: 5 });
    mockAppState.set(`${CHUNK_PREFIX}000001`, { bytes: 5 });
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      progress: 66,
      chunksReceived: 2,
      totalChunks: 3,
      bytesReceived: 10,
    });
    setRequest({
      query: {
        index: "2",
        total: "3",
        isFinal: "1",
        mimeType: "video/webm",
        durationMs: "1234",
        width: "1280",
        height: "720",
        hasAudio: "1",
        hasCamera: "0",
      },
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      finalized: true,
      waitingForStorage: false,
      id: "rec-1",
      status: "ready",
      videoUrl: "/api/video/rec-1",
    });

    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      expect.objectContaining({
        userEmail: "owner@example.com",
        orgId: "org-1",
        browserSessionId: "browser-session-1",
      }),
      expect.any(Function),
    );

    expect(mockFinalizeRun).toHaveBeenCalledWith({
      id: "rec-1",
      durationMs: 1234,
      width: 1280,
      height: 720,
      hasAudio: true,
      hasCamera: false,
      locallyTranscoded: undefined,
      mimeType: "video/webm",
      uploadAttemptId: null,
    });
    expect(chunkKeys().sort()).toEqual([
      `${CHUNK_PREFIX}000000`,
      `${CHUNK_PREFIX}000001`,
    ]);
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        status: "processing",
        progress: 100,
        chunksReceived: 3,
        totalChunks: 3,
        expectedDataChunks: 2,
        finalChunkIndex: 2,
        finalChunkBytes: 0,
        bytesReceived: 10,
      }),
    );
  });

  it("accepts out-of-order chunks under their own keys with monotonic progress", async () => {
    setRequest({
      query: { index: "2", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });
    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      finalized: false,
      index: 2,
      bytes: 5,
    });
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({ chunksReceived: 3, progress: 75 }),
    );

    setRequest({
      query: { index: "0", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([6, 7, 8, 9, 10]),
    });
    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      finalized: false,
      index: 0,
      bytes: 5,
    });

    expect(chunkKeys().sort()).toEqual([
      `${CHUNK_PREFIX}000000`,
      `${CHUNK_PREFIX}000002`,
    ]);
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        chunksReceived: 3,
        progress: 75,
        bytesReceived: 10,
      }),
    );
  });

  it("treats a repeated chunk index as an idempotent overwrite without double-counting bytes", async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      setRequest({
        query: { index: "1", total: "4", mimeType: "video/webm" },
        body: new Uint8Array([1, 2, 3, 4, 5]),
      });
      await expect(handler({} as any)).resolves.toEqual({
        ok: true,
        finalized: false,
        index: 1,
        bytes: 5,
      });
    }

    expect(chunkKeys()).toEqual([`${CHUNK_PREFIX}000001`]);
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        chunksReceived: 2,
        progress: 50,
        bytesReceived: 5,
      }),
    );
  });

  it("rejects chunks for an already-aborted recording without recreating scratch chunks", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "failed",
        failureReason: "Recording was cancelled.",
        ownerEmail: "owner@example.com",
      },
    ];
    setRequest({
      query: { index: "3", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });

    await expect(handler({} as any)).resolves.toEqual(
      expect.objectContaining({
        ok: false,
        error: "Recording was cancelled.",
        maxBytes: MAX_UPLOAD_BYTES,
      }),
    );

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(chunkKeys()).toEqual([]);
    expect(mockWriteAppState).not.toHaveBeenCalled();
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("stops before persisting when an abort lands mid-request and clears scratch chunks", async () => {
    mockRenewUploadLease.mockResolvedValue({
      held: false,
      status: "failed",
      failureReason: "Recording was cancelled.",
      videoUrl: null,
      videoSizeBytes: null,
      durationMs: null,
    });
    setRequest({
      query: { index: "1", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });

    await expect(handler({} as any)).resolves.toEqual(
      expect.objectContaining({
        ok: false,
        error: "Recording was cancelled.",
      }),
    );

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(mockDeleteRecordingChunks).toHaveBeenCalledWith(
      { ownerEmail: "owner@example.com", orgId: "org-1" },
      "rec-1",
      null,
    );
    expect(chunkKeys()).toEqual([]);
    expect(mockWriteAppState).not.toHaveBeenCalled();
  });

  it("revalidates the lease after reading the body before persisting a chunk", async () => {
    mockRenewUploadLease
      .mockResolvedValueOnce({ held: true })
      .mockResolvedValueOnce({
        held: false,
        status: "failed",
        failureReason: "Recording was cancelled.",
        videoUrl: null,
        videoSizeBytes: null,
        durationMs: null,
      });
    setRequest({
      query: { index: "0", total: "2", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3]),
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: false,
      error: "Recording was cancelled.",
    });

    expect(mockRenewUploadLease).toHaveBeenCalledTimes(2);
    expect(mockWriteAppState).not.toHaveBeenCalled();
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("acks a retried final chunk after the recording is ready without rewriting state", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "ready",
        failureReason: null,
        ownerEmail: "owner@example.com",
        videoUrl: "/api/video/rec-1",
        videoSizeBytes: 581_614_005,
        durationMs: 1_592_773,
      },
    ];
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "ready",
      sourceSizeBytes: 581_614_005,
    });
    setRequest({
      query: { index: "2", total: "3", isFinal: "1", mimeType: "video/webm" },
    });

    await expect(handler({} as any)).resolves.toEqual(
      expect.objectContaining({
        ok: true,
        finalized: true,
        status: "ready",
        sourceSizeBytes: 581_614_005,
        durationMs: 1_592_773,
      }),
    );

    expect(mockWriteAppState).not.toHaveBeenCalled();
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("returns 202 when final media verification is durably queued", async () => {
    mockAppState.set(`${CHUNK_PREFIX}000000`, { bytes: 10 });
    mockFinalizeRun.mockResolvedValue({
      id: "rec-1",
      status: "processing",
      verificationPending: true,
      videoUrl: "https://cdn.example/rec-1.webm",
      videoSizeBytes: 10,
      sourceSizeBytes: 10,
      durationMs: 1_234,
    });
    setRequest({
      query: {
        index: "1",
        total: "2",
        isFinal: "1",
        mimeType: "video/webm",
      },
    });

    await expect(handler({} as any)).resolves.toEqual(
      expect.objectContaining({
        ok: true,
        finalized: false,
        status: "processing",
        verificationPending: true,
        retryAfterMs: 3_000,
        sourceSizeBytes: 10,
      }),
    );
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 202);
  });

  it("keeps a processing recording intact when pending-state reads fail", async () => {
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "processing",
          ownerEmail: "owner@example.com",
          uploadAttemptId: null,
          uploadGenerationId: null,
          videoUrl: "https://cdn.example/rec-1.webm",
        },
      ];
      throw new Error("finalize response lost");
    });
    mockReadAppState.mockImplementation(async (key: string) => {
      if (
        key === UPLOAD_KEY &&
        mockSelectRows.rows[0]?.status === "processing"
      ) {
        throw new Error("state read unavailable");
      }
      return mockAppState.get(key) ?? null;
    });
    setRequest({
      query: {
        index: "0",
        total: "1",
        isFinal: "1",
        mimeType: "video/webm",
      },
      body: new Uint8Array([1]),
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toBeUndefined();
    } finally {
      consoleError.mockRestore();
      consoleWarn.mockRestore();
    }

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 503);
    expect(mockUpdateSets).not.toContainEqual(
      expect.objectContaining({ status: "failed" }),
    );
  });

  it("acks a duplicate final during verification without touching the provider", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "processing",
        failureReason: null,
        ownerEmail: "owner@example.com",
        videoUrl: "https://cdn.example/rec-1.webm",
      },
    ];
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "processing",
      pendingMediaVerification: true,
      videoUrl: "https://cdn.example/rec-1.webm",
      videoSizeBytes: 10,
      sourceSizeBytes: 10,
      durationMs: 1_234,
    });
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "stale-session",
      meta: {},
      bytesUploaded: 10,
    });
    setRequest({
      query: {
        index: "1",
        total: "2",
        isFinal: "1",
        mimeType: "video/webm",
      },
    });

    await expect(handler({} as any)).resolves.toEqual(
      expect.objectContaining({
        ok: true,
        finalized: false,
        status: "processing",
        verificationPending: true,
      }),
    );
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 202);
    expect(mockRelayChunk).not.toHaveBeenCalled();
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("returns 409 aborted when finalize reports the recording was cancelled", async () => {
    mockAppState.set(`${CHUNK_PREFIX}000000`, { bytes: 5 });
    mockFinalizeRun.mockResolvedValue({ status: "failed", aborted: true });
    setRequest({
      query: { index: "1", total: "2", isFinal: "1", mimeType: "video/webm" },
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      finalized: false,
      aborted: true,
      status: "failed",
      error: "Recording was cancelled before it finished saving.",
    });
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(mockTrack).not.toHaveBeenCalled();
  });

  it("does not duplicate tracking for a failure returned by the finalizer", async () => {
    mockAppState.set(`${CHUNK_PREFIX}000000`, { bytes: 5 });
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "failed",
          ownerEmail: "owner@example.com",
          uploadAttemptId: null,
          uploadGenerationId: null,
          failureCode: "storage_setup_required",
          failureReason: "storage setup required",
        },
      ];
      return {
        status: "failed",
        storageSetupRequired: true,
        failureReason: "storage setup required",
      };
    });
    setRequest({
      query: { index: "1", total: "2", isFinal: "1", mimeType: "video/webm" },
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: false,
      finalized: false,
      status: "failed",
      storageSetupRequired: true,
    });
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 500);
    expect(mockTrack).not.toHaveBeenCalled();
  });

  it("does not re-track a buffered assembly failure claimed by the finalizer", async () => {
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "failed",
          ownerEmail: "owner@example.com",
          uploadAttemptId: null,
          uploadGenerationId: null,
          failureCode: "chunk_assembly_failed",
          failureReason: "missing chunk 1",
        },
      ];
      throw new Error("missing chunk 1");
    });
    mockUpdateRows.current = [];
    setRequest({
      query: {
        index: "0",
        total: "1",
        isFinal: "1",
        mimeType: "video/webm",
      },
      body: new Uint8Array([1]),
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).rejects.toThrow("missing chunk 1");
    } finally {
      consoleError.mockRestore();
    }

    expect(mockTrack).not.toHaveBeenCalled();
  });

  it("retries failed-state repair after a same-attempt app-state race", async () => {
    const uploadingState = {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockAppState.set(UPLOAD_KEY, uploadingState);
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
      recordingPlatform: "web",
    };
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "processing",
          ownerEmail: "owner@example.com",
          uploadAttemptId: "attempt-1",
          uploadGenerationId: "generation-1",
          videoUrl: null,
        },
      ];
      throw new Error("finalize exploded");
    });
    mockUpdateRows.current = [{ id: "rec-1" }];
    mockCompareAndSetAppState.mockImplementationOnce(
      async (
        key: string,
        expected: Record<string, unknown> | null,
        _next: Record<string, unknown>,
      ) => {
        mockAppState.set(key, { ...(expected ?? {}), bytesReceived: 2 });
        return false;
      },
    );
    setRequest({
      query: {
        index: "0",
        total: "1",
        isFinal: "1",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: false,
        error: "finalize exploded",
      });
    } finally {
      consoleError.mockRestore();
      consoleWarn.mockRestore();
    }

    expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(2);
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        status: "failed",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
        bytesReceived: 2,
      }),
    );
  });

  it("returns terminal failure when failed-state repair stays contended", async () => {
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
      recordingPlatform: "web",
    };
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "processing",
          ownerEmail: "owner@example.com",
          uploadAttemptId: "attempt-1",
          uploadGenerationId: "generation-1",
          videoUrl: null,
        },
      ];
      throw new Error("finalize exploded");
    });
    mockUpdateRows.current = [{ id: "rec-1" }];
    mockCompareAndSetAppState.mockImplementation(
      async (key: string, _expected: unknown) => {
        const current = mockAppState.get(key) ?? {};
        mockAppState.set(key, {
          ...current,
          concurrentWriter: Number(current.concurrentWriter ?? 0) + 1,
        });
        return false;
      },
    );
    setRequest({
      query: {
        index: "0",
        total: "1",
        isFinal: "1",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: false,
        finalized: false,
        status: "failed",
        error: "finalize exploded",
      });
    } finally {
      consoleError.mockRestore();
      consoleWarn.mockRestore();
    }

    expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(3);
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 500);
    expect(mockUpdateSets).toContainEqual(
      expect.objectContaining({
        status: "failed",
        failureCode: "finalize_failed",
      }),
    );
    expect(mockTrack).toHaveBeenCalledTimes(2);
  });

  it("tracks buffered finalize failure when upload-state reads fail", async () => {
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
      recordingPlatform: "web",
    };
    let finalizeFailed = false;
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "processing",
          ownerEmail: "owner@example.com",
          uploadAttemptId: "attempt-1",
          uploadGenerationId: "generation-1",
          videoUrl: null,
        },
      ];
      finalizeFailed = true;
      throw new Error("finalize exploded");
    });
    mockUpdateRows.current = [{ id: "rec-1" }];
    mockGetHeader.mockImplementation((_, name) =>
      name === "x-agent-native-session-id" ? "browser-session-1" : undefined,
    );
    mockReadAppState.mockImplementation(async (key: string) => {
      if (key === UPLOAD_KEY && finalizeFailed) {
        throw new Error("state read unavailable");
      }
      return mockAppState.get(key) ?? null;
    });
    setRequest({
      query: {
        index: "0",
        total: "1",
        isFinal: "1",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);
    let warningCalls: unknown[][] = [];

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: false,
        finalized: false,
        status: "failed",
        error: "finalize exploded",
      });
      warningCalls = consoleWarn.mock.calls;
    } finally {
      consoleError.mockRestore();
      consoleWarn.mockRestore();
    }

    expect(mockTrack).toHaveBeenCalledTimes(2);
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 500);
    expect(mockUpdateSets).toContainEqual(
      expect.objectContaining({
        status: "failed",
        failureCode: "finalize_failed",
      }),
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "clips_upload_blocking_failure",
      expect.any(Object),
      expect.objectContaining({ sessionId: "browser-session-1" }),
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_failed",
      expect.any(Object),
      expect.objectContaining({ sessionId: "browser-session-1" }),
    );
    expect(warningCalls).toContainEqual([
      expect.stringContaining("failed to read upload state during recovery"),
      expect.objectContaining({
        recordingId: "rec-1",
        err: "state read unavailable",
      }),
    ]);
    expect(mockReconcileMeetingOnRecordingFailed).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "rec-1",
        ownerEmail: "owner@example.com",
      }),
    );
    expect(mockWriteAppState.mock.calls).not.toContainEqual([
      UPLOAD_KEY,
      expect.objectContaining({ status: "failed" }),
    ]);
  });

  it("preserves cancellation when resumable finalize failure publication loses its app-state race", async () => {
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "processing",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        failureReason: null,
        ownerEmail: "owner@example.com",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
        failureCode: null,
        videoUrl: null,
      },
    ];
    mockGetResumableSession.mockResolvedValueOnce({
      providerId: "s3",
      sessionId: "session-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 5,
      lastCommittedIndex: 0,
    });
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "processing",
          ownerEmail: "owner@example.com",
          uploadAttemptId: "attempt-1",
          uploadGenerationId: "generation-1",
          videoUrl: null,
        },
      ];
      throw new Error("finalize exploded");
    });
    mockUpdateRows.current = [
      {
        id: "rec-1",
        uploadAttemptId: "attempt-1",
        recordingPlatform: "web",
      },
    ];
    mockRelayChunk.mockResolvedValueOnce({ ok: true, status: 200 });
    mockCompareAndSetAppState.mockImplementationOnce(
      async (
        key: string,
        _expected: unknown,
        next: Record<string, unknown>,
      ) => {
        mockAppState.set(key, {
          ...next,
          status: "failed",
          aborted: true,
          failureCode: "user_cancelled",
        });
        return false;
      },
    );
    setRequest({
      query: {
        index: "1",
        total: "2",
        isFinal: "1",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: false,
        finalized: false,
        aborted: true,
        status: "failed",
        error: "Recording was cancelled before it finished saving.",
      });
    } finally {
      consoleError.mockRestore();
    }

    expect(mockFinalizeRun).toHaveBeenCalledWith(
      expect.objectContaining({
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      }),
    );
    expect(mockEqCalls).toContainEqual(["recordings.status", "processing"]);
    expect(mockEqCalls).toContainEqual([
      "recordings.uploadAttemptId",
      "attempt-1",
    ]);
    expect(mockEqCalls).toContainEqual([
      "recordings.uploadGenerationId",
      "generation-1",
    ]);
    expect(mockCompareAndSetAppState).toHaveBeenCalledWith(
      UPLOAD_KEY,
      expect.objectContaining({ status: "processing" }),
      expect.objectContaining({
        status: "failed",
        failureReason: "finalize exploded",
      }),
    );
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        aborted: true,
        failureCode: "user_cancelled",
      }),
    );
    expect(mockWriteAppState).not.toHaveBeenCalledWith(
      UPLOAD_KEY,
      expect.objectContaining({ status: "failed" }),
    );
  });

  it("tracks resumable finalize failure when upload-state reads fail", async () => {
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        failureReason: null,
        ownerEmail: "owner@example.com",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
        failureCode: null,
        videoUrl: null,
        recordingPlatform: "web",
      },
    ];
    mockGetResumableSession.mockResolvedValueOnce({
      providerId: "s3",
      sessionId: "session-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 5,
      lastCommittedIndex: 0,
    });
    mockRelayChunk.mockResolvedValueOnce({ ok: true, status: 200 });
    let finalizeFailed = false;
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "processing",
          ownerEmail: "owner@example.com",
          uploadAttemptId: "attempt-1",
          uploadGenerationId: "generation-1",
          videoUrl: null,
        },
      ];
      finalizeFailed = true;
      throw new Error("finalize exploded");
    });
    mockUpdateRows.current = [
      {
        id: "rec-1",
        uploadAttemptId: "attempt-1",
        recordingPlatform: "web",
      },
    ];
    mockGetHeader.mockImplementation((_, name) =>
      name === "x-agent-native-session-id" ? "browser-session-1" : undefined,
    );
    mockReadAppState.mockImplementation(async (key: string) => {
      if (key === UPLOAD_KEY && finalizeFailed) {
        throw new Error("state read unavailable");
      }
      return mockAppState.get(key) ?? null;
    });
    setRequest({
      query: {
        index: "1",
        total: "2",
        isFinal: "1",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);
    let warningCalls: unknown[][] = [];

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: false,
        finalized: false,
        status: "failed",
        error: "finalize exploded",
      });
      warningCalls = consoleWarn.mock.calls;
    } finally {
      consoleError.mockRestore();
      consoleWarn.mockRestore();
    }

    expect(mockTrack).toHaveBeenCalledTimes(2);
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 500);
    expect(mockUpdateSets).toContainEqual(
      expect.objectContaining({
        status: "failed",
        failureCode: "finalize_failed",
      }),
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "clips_upload_blocking_failure",
      expect.any(Object),
      expect.objectContaining({ sessionId: "browser-session-1" }),
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_failed",
      expect.any(Object),
      expect.objectContaining({ sessionId: "browser-session-1" }),
    );
    expect(warningCalls).toContainEqual([
      expect.stringContaining("failed to read upload state during recovery"),
      expect.objectContaining({
        recordingId: "rec-1",
        err: "state read unavailable",
      }),
    ]);
    expect(mockReconcileMeetingOnRecordingFailed).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "rec-1",
        ownerEmail: "owner@example.com",
      }),
    );
    expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(1);
  });

  it("returns hosted auth failures from resumable finalization as retryable 503s", async () => {
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        storageMode: "hosted",
        failureReason: null,
        ownerEmail: "owner@example.com",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
        failureCode: null,
        videoUrl: null,
        recordingPlatform: "web",
      },
    ];
    mockGetResumableSession.mockResolvedValueOnce({
      providerId: "clips-hosted",
      sessionId: "hosted-session-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 5,
      lastCommittedIndex: 0,
    });
    mockRelayChunk.mockResolvedValueOnce({ ok: true, status: 200 });
    const providerError = Object.assign(
      new Error("Clips hosted storage is temporarily unavailable."),
      {
        errorCode: "hosted_storage_unavailable",
        statusCode: 503,
        cause: Object.assign(new Error("provider denied completion"), {
          statusCode: 403,
        }),
      },
    );
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockSelectRows.rows = [
        {
          ...mockSelectRows.rows[0],
          status: "processing",
        },
      ];
      throw providerError;
    });
    mockUpdateRows.current = [
      {
        id: "rec-1",
        uploadAttemptId: "attempt-1",
        recordingPlatform: "web",
      },
    ];
    setRequest({
      query: {
        index: "1",
        total: "2",
        isFinal: "1",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      error:
        "Clips hosted storage is temporarily unavailable. Try again later.",
      errorCode: "hosted_storage_unavailable",
      retryable: true,
    });

    expect(mockSetResponseStatus).toHaveBeenLastCalledWith({}, 503);
    expect(mockUpdateSets).toContainEqual(
      expect.objectContaining({
        status: "failed",
        failureCode: "hosted_storage_unavailable",
        failureReason:
          "Clips hosted storage is temporarily unavailable. Try again later.",
      }),
    );
  });

  it("does not track or publish a resumable finalize failure without claiming its row", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        failureReason: null,
        ownerEmail: "owner@example.com",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
        failureCode: null,
        videoUrl: null,
      },
    ];
    mockGetResumableSession.mockResolvedValueOnce({
      providerId: "s3",
      sessionId: "session-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 5,
      lastCommittedIndex: 0,
    });
    mockRelayChunk.mockResolvedValueOnce({ ok: true, status: 200 });
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "processing",
          ownerEmail: "owner@example.com",
          uploadAttemptId: "attempt-1",
          uploadGenerationId: "generation-1",
          videoUrl: null,
        },
      ];
      throw new Error("finalize exploded");
    });
    mockUpdateRows.current = [];
    setRequest({
      query: {
        index: "1",
        total: "2",
        isFinal: "1",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1]),
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).rejects.toThrow("finalize exploded");
    } finally {
      consoleError.mockRestore();
    }

    expect(mockTrack).not.toHaveBeenCalled();
    expect(mockCompareAndSetAppState).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalledWith(
      UPLOAD_KEY,
      expect.objectContaining({ status: "failed" }),
    );
  });

  it("preserves buffered source-byte proof when finalize committed before its response was lost", async () => {
    mockAppState.set(`${CHUNK_PREFIX}000000`, { bytes: 10 });
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      bytesReceived: 10,
    });
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockAppState.set(UPLOAD_KEY, {
        recordingId: "rec-1",
        status: "processing",
        pendingMediaVerification: true,
        uploadAttemptId: null,
        uploadGenerationId: null,
        bytesReceived: 10,
      });
      mockAppState.set(VERIFICATION_KEY, { status: "pending" });
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "ready",
          uploadAttemptId: null,
          uploadGenerationId: null,
          videoUrl: "https://cdn.example/rec-1.webm",
          videoSizeBytes: 10,
          durationMs: 1_234,
          width: 1280,
          height: 720,
          hasAudio: true,
          hasCamera: false,
        },
      ];
      throw new Error("response connection closed");
    });
    mockCompareAndSetAppState.mockImplementationOnce(
      async (key: string, expected: Record<string, unknown> | null) => {
        mockAppState.set(key, {
          ...(expected ?? {}),
          updatedByConcurrentWriter: true,
        });
        return false;
      },
    );
    setRequest({
      query: {
        index: "1",
        total: "2",
        isFinal: "1",
        mimeType: "video/webm",
      },
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual(
        expect.objectContaining({
          ok: true,
          finalized: true,
          recoveredAfterFinalizeError: true,
          sourceSizeBytes: 10,
        }),
      );
    } finally {
      consoleError.mockRestore();
      consoleWarn.mockRestore();
    }

    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        status: "ready",
        bytesReceived: 10,
        sourceSizeBytes: 10,
        updatedByConcurrentWriter: true,
        pendingMediaVerification: false,
        uploadAttemptId: null,
        uploadGenerationId: null,
        failureReason: null,
        failureCode: null,
      }),
    );
    expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(2);
    expect(mockAppState.has(VERIFICATION_KEY)).toBe(false);
  });

  it("does not report buffered ready when upload-state repair stays contended", async () => {
    mockAppState.set(`${CHUNK_PREFIX}000000`, { bytes: 10 });
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockAppState.set(UPLOAD_KEY, {
        recordingId: "rec-1",
        status: "processing",
        pendingMediaVerification: true,
        uploadAttemptId: null,
        uploadGenerationId: null,
        bytesReceived: 10,
      });
      mockAppState.set(VERIFICATION_KEY, { status: "pending" });
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "ready",
          uploadAttemptId: null,
          uploadGenerationId: null,
          videoUrl: "https://cdn.example/rec-1.webm",
          videoSizeBytes: 10,
          durationMs: 1_234,
        },
      ];
      throw new Error("response connection closed");
    });
    mockCompareAndSetAppState.mockImplementation(async (key: string) => {
      const current = mockAppState.get(key) ?? {};
      mockAppState.set(key, {
        ...current,
        concurrentWriter: Number(current.concurrentWriter ?? 0) + 1,
      });
      return false;
    });
    setRequest({
      query: {
        index: "1",
        total: "2",
        isFinal: "1",
        mimeType: "video/webm",
      },
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toBeUndefined();
    } finally {
      consoleError.mockRestore();
      consoleWarn.mockRestore();
    }

    expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(3);
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 503);
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        status: "processing",
        pendingMediaVerification: true,
      }),
    );
    expect(mockAppState.has(VERIFICATION_KEY)).toBe(true);
  });

  it("does not recover a ready result from a newer upload generation", async () => {
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "ready",
          uploadAttemptId: "attempt-new",
          uploadGenerationId: "generation-new",
          videoUrl: "https://cdn.example/new-generation.webm",
          videoSizeBytes: 10,
          durationMs: 1_234,
          width: 1280,
          height: 720,
          hasAudio: true,
          hasCamera: false,
        },
      ];
      mockUpdateRows.current = [];
      throw new Error("response connection closed");
    });
    setRequest({
      query: {
        index: "1",
        total: "2",
        isFinal: "1",
        mimeType: "video/webm",
      },
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).rejects.toThrow(
        "response connection closed",
      );
    } finally {
      consoleError.mockRestore();
    }

    expect(mockWriteAppState).not.toHaveBeenCalledWith(
      UPLOAD_KEY,
      expect.objectContaining({ status: "ready" }),
    );
    expect(mockTrack).not.toHaveBeenCalled();
  });

  it("rejects a chunk above the per-chunk byte cap before any owner or db work", async () => {
    mockGetHeader.mockReturnValue(String(5 * 1024 * 1024));
    setRequest({
      query: { index: "0", total: "4", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      error: "Chunk too large",
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 413);
    expect(mockGetEventOwnerContext).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalled();
  });

  it("fails the recording when cumulative bytes exceed the upload ceiling", async () => {
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: null,
      uploadGenerationId: null,
      browserSessionId: "original-session",
    });
    mockGetHeader.mockImplementation((_, name) =>
      name === "x-agent-native-session-id" ? "current-session" : undefined,
    );
    mockAppState.set(`${CHUNK_PREFIX}000000`, {
      recordingId: "rec-1",
      index: 0,
      bytes: MAX_UPLOAD_BYTES,
    });
    setRequest({
      query: { index: "1", total: "0", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      error: RECORDING_TOO_LARGE_REASON,
      bytesReceived: MAX_UPLOAD_BYTES + 5,
      maxBytes: MAX_UPLOAD_BYTES,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 413);
    expect(mockUpdateSets).toEqual([
      expect.objectContaining({
        status: "failed",
        failureCode: "recording_too_large",
        failureReason: RECORDING_TOO_LARGE_REASON,
      }),
    ]);
    expect(mockReconcileMeetingOnRecordingFailed).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "rec-1",
        ownerEmail: "owner@example.com",
      }),
    );
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        status: "failed",
        failureReason: RECORDING_TOO_LARGE_REASON,
        bytesReceived: MAX_UPLOAD_BYTES + 5,
        maxBytes: MAX_UPLOAD_BYTES,
      }),
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_failed",
      expect.objectContaining({ failure_code: "recording_too_large" }),
      expect.objectContaining({
        userId: "owner@example.com",
        sessionId: "original-session",
      }),
    );
    expect(chunkKeys()).toEqual([]);
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("does not classify an oversized chunk after an abort wins the state race", async () => {
    mockSelectRows.rows[0]!.uploadAttemptId = "attempt-1";
    mockAppState.set(`${CHUNK_PREFIX}000000`, {
      recordingId: "rec-1",
      index: 0,
      bytes: MAX_UPLOAD_BYTES,
    });
    let renewals = 0;
    mockRenewUploadLease.mockImplementation(async () => {
      renewals += 1;
      if (renewals === 2) mockUpdateRows.current = [];
      return { held: true };
    });
    setRequest({
      query: {
        index: "1",
        total: "0",
        mimeType: "video/webm",
        attemptId: "attempt-1",
      },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      error: "A newer upload retry is already active.",
      staleAttempt: true,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(mockEqCalls).toContainEqual(["recordings.status", "uploading"]);
    expect(mockEqCalls).toContainEqual([
      "recordings.uploadAttemptId",
      "attempt-1",
    ]);
    expect(mockTrack).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalled();
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
  });

  it("relays a fresh resumable chunk to the provider and advances the committed offset", async () => {
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockGetHeader.mockImplementation((_, name) =>
      name === "x-agent-native-session-id" ? "browser-session-1" : undefined,
    );
    const initialUploadState = {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
      progress: 25,
      chunksReceived: 1,
    };
    mockAppState.set(UPLOAD_KEY, initialUploadState);
    mockGetResumableSession.mockImplementationOnce(async () => {
      mockAppState.set(UPLOAD_KEY, {
        ...initialUploadState,
        status: "processing",
        progress: 75,
        chunksReceived: 3,
      });
      return {
        providerId: "s3",
        sessionId: "sess-1",
        meta: { objectKey: "clips/rec-1.webm" },
        bytesUploaded: 100,
        lastCommittedIndex: 2,
      };
    });
    let simulatedCasRace = false;
    mockCompareAndSetAppState.mockImplementation(
      async (
        key: string,
        expected: Record<string, unknown>,
        next: Record<string, unknown>,
      ) => {
        if (!simulatedCasRace && key === UPLOAD_KEY) {
          simulatedCasRace = true;
          const current = mockAppState.get(key);
          mockAppState.set(key, {
            ...current,
            progress: 88,
            chunksReceived: 4,
            concurrentUpdate: true,
          });
        }
        const current = mockAppState.get(key) ?? null;
        if (JSON.stringify(current) !== JSON.stringify(expected)) return false;
        mockAppState.set(key, next);
        return true;
      },
    );
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    setRequest({
      query: {
        index: "3",
        total: "0",
        mimeType: "video/webm;codecs=vp9,opus",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: bytes,
    });
    const consoleLog = vi
      .spyOn(console, "log")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: true,
        finalized: false,
        index: 3,
        bytes: 5,
      });
    } finally {
      consoleLog.mockRestore();
    }

    expect(mockRelayChunk).toHaveBeenCalledWith(
      { sessionId: "sess-1", meta: { objectKey: "clips/rec-1.webm" } },
      "bytes 100-104/*",
      bytes,
      { mimeType: "video/webm" },
    );
    expect(mockCompareAndSetResumableSession).toHaveBeenCalledWith(
      "rec-1",
      {
        providerId: "s3",
        sessionId: "sess-1",
        meta: { objectKey: "clips/rec-1.webm" },
        bytesUploaded: 100,
        lastCommittedIndex: 2,
      },
      {
        providerId: "s3",
        sessionId: "sess-1",
        meta: { objectKey: "clips/rec-1.webm" },
        bytesUploaded: 105,
        lastCommittedIndex: 3,
      },
      "generation-1",
    );
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
        browserSessionId: "browser-session-1",
        progress: 88,
        chunksReceived: 4,
        concurrentUpdate: true,
      }),
    );
    expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(2);
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("persists hosted provider authorization failures as retryable storage outages", async () => {
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      storageMode: "hosted",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockGetResumableSession.mockResolvedValue({
      providerId: "clips-hosted",
      sessionId: "hosted-session-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 100,
      lastCommittedIndex: 2,
    });
    mockRelayChunk.mockResolvedValueOnce({ ok: false, status: 403 });
    setRequest({
      query: {
        index: "3",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1, 2, 3]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      error:
        "Clips hosted storage is temporarily unavailable. Try again later.",
      errorCode: "hosted_storage_unavailable",
      retryable: true,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 503);
    expect(mockUpdateSets).toContainEqual(
      expect.objectContaining({
        failureCode: "hosted_storage_unavailable",
        failureReason:
          "Clips hosted storage is temporarily unavailable. Try again later.",
      }),
    );
    const { captureError } = await import("@agent-native/core/server");
    expect(captureError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        errorMessagePolicy: "omit",
        tags: expect.objectContaining({
          errorCode: "hosted_storage_unavailable",
          providerStatus: "403",
        }),
      }),
    );
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("defers destructive cleanup when a final provider call throws", async () => {
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-final",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 100,
      lastCommittedIndex: 2,
    });
    mockRelayChunk.mockRejectedValueOnce(
      new Error("S3 staging object read failed (500)"),
    );
    setRequest({
      query: {
        index: "3",
        total: "4",
        isFinal: "1",
        mimeType: "video/webm",
      },
      body: new Uint8Array([1, 2, 3]),
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: false,
        error:
          "Chunk upload outcome is unknown: S3 staging object read failed (500)",
        restartRequired: true,
      });
    } finally {
      consoleError.mockRestore();
    }

    expect(mockAbortSession).not.toHaveBeenCalled();
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("forces a retired-generation restart for an ambiguous ordinary chunk", async () => {
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-ordinary",
      meta: {},
      bytesUploaded: 100,
      lastCommittedIndex: 2,
    });
    mockRelayChunk.mockRejectedValueOnce(new Error("connection reset"));
    setRequest({
      query: { index: "3", mimeType: "video/webm" },
      body: new Uint8Array([1]),
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: false,
        error: "Chunk upload outcome is unknown: connection reset",
        restartRequired: true,
      });
    } finally {
      consoleError.mockRestore();
    }
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(mockAbortSession).not.toHaveBeenCalled();
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
  });

  it("aborts an oversized hosted resumable upload before releasing its grant", async () => {
    mockGetAppConfig.mockReturnValueOnce({
      clips: { hostedStorage: { maxClipBytes: 1_000_000 } },
    });
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      storageMode: "hosted",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockGetResumableSession.mockResolvedValue({
      providerId: "clips-hosted",
      sessionId: "hosted-session",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 1_000_000,
      lastCommittedIndex: 0,
    });
    setRequest({
      query: {
        index: "1",
        total: "2",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1, 2, 3]),
    });

    const oversizedResult = await handler({} as any);
    expect(oversizedResult).toMatchObject({
      ok: false,
      maxBytes: 1_000_000,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 413);
    expect(mockAbortSession).toHaveBeenCalledWith({
      sessionId: "hosted-session",
      meta: { objectKey: "clips/rec-1.webm" },
    });
    expect(mockReleaseHostedClipRecording).toHaveBeenCalledWith({
      recordingId: "rec-1",
      userId: "user-1",
      reason: "upload_failed",
    });
    expect(mockRelayChunk).not.toHaveBeenCalled();
  });

  it("keeps the hosted grant reserved when oversized-upload cleanup fails", async () => {
    mockGetAppConfig.mockReturnValueOnce({
      clips: { hostedStorage: { maxClipBytes: 1_000_000 } },
    });
    mockSelectRows.rows[0] = {
      ...mockSelectRows.rows[0],
      storageMode: "hosted",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockAppState.set(UPLOAD_KEY, {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockGetResumableSession.mockResolvedValue({
      providerId: "clips-hosted",
      sessionId: "hosted-session",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 1_000_000,
      lastCommittedIndex: 0,
    });
    mockAbortSession.mockRejectedValueOnce(new Error("provider unavailable"));
    setRequest({
      query: {
        index: "1",
        total: "2",
        mimeType: "video/webm",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
      body: new Uint8Array([1, 2, 3]),
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: false,
      maxBytes: 1_000_000,
    });

    expect(mockReleaseHostedClipRecording).not.toHaveBeenCalled();
  });

  it("acks a replayed resumable chunk without re-uploading to the provider", async () => {
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 100,
      lastCommittedIndex: 2,
    });
    setRequest({
      query: { index: "2", total: "0", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });
    const consoleLog = vi
      .spyOn(console, "log")
      .mockImplementation(() => undefined);
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: true,
        finalized: false,
        index: 2,
        bytes: 5,
        duplicate: true,
      });
    } finally {
      consoleLog.mockRestore();
      consoleWarn.mockRestore();
    }

    expect(mockRelayChunk).not.toHaveBeenCalled();
    expect(mockSetResumableSession).not.toHaveBeenCalled();
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("fingerprints a fresh first resumable chunk before relaying it", async () => {
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 0,
      lastCommittedIndex: -1,
    });
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    setRequest({
      query: { index: "0", total: "0", mimeType: "video/webm" },
      body: bytes,
    });
    const consoleLog = vi
      .spyOn(console, "log")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as H3Event)).resolves.toEqual(
        expect.objectContaining({ ok: true, index: 0 }),
      );
    } finally {
      consoleLog.mockRestore();
    }

    expect(mockRecordSourceHeadFromFirstChunk).toHaveBeenCalledWith({
      recordingId: "rec-1",
      ownerEmail: "owner@example.com",
      index: 0,
      bytes,
      isFinal: false,
    });
    expect(mockRecordSourceHeadFromFirstChunk).toHaveBeenCalledBefore(
      mockRelayChunk,
    );
  });

  it("leaves the fingerprint alone for a replayed first resumable chunk", async () => {
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 5,
      lastCommittedIndex: 0,
    });
    setRequest({
      query: { index: "0", total: "0", mimeType: "video/webm" },
      body: new Uint8Array([9, 9, 9, 9, 9]),
    });
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as H3Event)).resolves.toEqual(
        expect.objectContaining({ duplicate: true, index: 0 }),
      );
    } finally {
      consoleWarn.mockRestore();
    }

    expect(mockRecordSourceHeadFromFirstChunk).not.toHaveBeenCalled();
  });

  it("reports an expired provider session without destroying its live generation", async () => {
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "expired-session",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 100,
      lastCommittedIndex: 2,
    });
    mockRelayChunk.mockResolvedValue({ ok: false, status: 410 });
    setRequest({
      query: { index: "3", total: "0", mimeType: "video/webm" },
      body: new Uint8Array([1, 2, 3]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      error: "Chunk upload failed (410)",
      restartRequired: true,
    });
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
    expect(mockSetResumableSession).not.toHaveBeenCalled();
  });

  it("returns stale without cleanup when a failed provider response loses ownership", async () => {
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-final",
      meta: {},
      bytesUploaded: 100,
      lastCommittedIndex: 2,
    });
    mockRenewUploadLease
      .mockResolvedValueOnce({ held: true })
      .mockResolvedValueOnce({ held: true })
      .mockResolvedValueOnce({ held: false, staleAttempt: true });
    mockRelayChunk.mockResolvedValueOnce({ ok: false, status: 500 });
    setRequest({
      query: {
        index: "3",
        isFinal: "1",
        mimeType: "video/webm",
        attemptId: "attempt-a",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual(
      expect.objectContaining({ staleAttempt: true }),
    );
    expect(mockAbortSession).not.toHaveBeenCalled();
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
  });

  it("settles an accepted close sentinel before returning stale ownership", async () => {
    vi.useFakeTimers();
    try {
      mockGetResumableSession.mockResolvedValue({
        providerId: "s3",
        sessionId: "sess-close",
        meta: { uploadId: "upload-1" },
        bytesUploaded: 100,
        lastCommittedIndex: 2,
      });
      mockRenewUploadLease
        .mockResolvedValueOnce({ held: true })
        .mockResolvedValueOnce({ held: true })
        .mockResolvedValueOnce({ held: false, staleAttempt: true });
      let finishRelay!: (value: {
        ok: boolean;
        status: number;
        updatedMeta: Record<string, unknown>;
      }) => void;
      mockRelayChunk.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishRelay = resolve;
          }),
      );
      setRequest({
        query: {
          index: "3",
          isFinal: "1",
          mimeType: "video/webm",
          attemptId: "attempt-a",
        },
      });

      const pending = handler({} as any);
      await vi.advanceTimersByTimeAsync(10_000);
      finishRelay({
        ok: true,
        status: 200,
        updatedMeta: { completedPart: 3 },
      });
      await expect(pending).resolves.toEqual(
        expect.objectContaining({ staleAttempt: true }),
      );
      expect(mockCompareAndSetResumableSession).toHaveBeenCalledWith(
        "rec-1",
        expect.objectContaining({ sessionId: "sess-close" }),
        expect.objectContaining({
          providerClosed: true,
          meta: { uploadId: "upload-1", completedPart: 3 },
        }),
        null,
      );
      expect(mockFinalizeRun).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("forces a retired-generation restart for an ambiguous close sentinel", async () => {
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-close",
      meta: {},
      bytesUploaded: 100,
      lastCommittedIndex: 2,
    });
    mockRelayChunk.mockRejectedValueOnce(
      new Error("response connection closed"),
    );
    setRequest({
      query: { index: "3", isFinal: "1", mimeType: "video/webm" },
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: false,
        error:
          "Resumable session close outcome is unknown: response connection closed",
        restartRequired: true,
      });
    } finally {
      consoleError.mockRestore();
    }
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(mockAbortSession).not.toHaveBeenCalled();
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
  });

  it("settles accepted final data before returning stale ownership", async () => {
    vi.useFakeTimers();
    try {
      mockGetResumableSession.mockResolvedValue({
        providerId: "s3",
        sessionId: "sess-final",
        meta: { uploadId: "upload-1" },
        bytesUploaded: 100,
        lastCommittedIndex: 2,
      });
      mockRenewUploadLease
        .mockResolvedValueOnce({ held: true })
        .mockResolvedValueOnce({ held: true })
        .mockResolvedValueOnce({ held: false, staleAttempt: true });
      let finishRelay!: (value: {
        ok: boolean;
        status: number;
        updatedMeta: Record<string, unknown>;
      }) => void;
      mockRelayChunk.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishRelay = resolve;
          }),
      );
      setRequest({
        query: {
          index: "3",
          isFinal: "1",
          mimeType: "video/webm",
          attemptId: "attempt-a",
        },
        body: new Uint8Array([1, 2, 3]),
      });

      const pending = handler({} as any);
      await vi.advanceTimersByTimeAsync(10_000);
      finishRelay({
        ok: true,
        status: 200,
        updatedMeta: { completedPart: 3 },
      });
      await expect(pending).resolves.toEqual(
        expect.objectContaining({ staleAttempt: true }),
      );
      expect(mockCompareAndSetResumableSession).toHaveBeenCalledWith(
        "rec-1",
        expect.objectContaining({ bytesUploaded: 100 }),
        expect.objectContaining({
          bytesUploaded: 103,
          lastCommittedIndex: 3,
          meta: { uploadId: "upload-1", completedPart: 3 },
        }),
        null,
      );
      expect(mockFinalizeRun).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("accepts an already-reconciled CAS loss for the same session", async () => {
    const initial = {
      providerId: "s3",
      sessionId: "sess-1",
      meta: { uploadId: "upload-1" },
      bytesUploaded: 100,
      lastCommittedIndex: 2,
    };
    mockGetResumableSession
      .mockResolvedValueOnce(initial)
      .mockResolvedValueOnce({
        ...initial,
        meta: { uploadId: "upload-1", completedPart: 3 },
        bytesUploaded: 101,
        lastCommittedIndex: 3,
      });
    mockCompareAndSetResumableSession.mockResolvedValueOnce(false);
    mockRelayChunk.mockResolvedValueOnce({
      ok: true,
      status: 308,
      updatedMeta: { completedPart: 3 },
    });
    setRequest({
      query: { index: "3", mimeType: "video/webm" },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual(
      expect.objectContaining({ ok: true, finalized: false }),
    );
  });

  it("forces restart when accepted state contradicts the same stored session", async () => {
    const initial = {
      providerId: "s3",
      sessionId: "sess-1",
      meta: { uploadId: "upload-1" },
      bytesUploaded: 100,
      lastCommittedIndex: 2,
    };
    mockGetResumableSession
      .mockResolvedValueOnce(initial)
      .mockResolvedValueOnce(initial);
    mockCompareAndSetResumableSession.mockResolvedValueOnce(false);
    mockRelayChunk.mockResolvedValueOnce({ ok: true, status: 308 });
    setRequest({
      query: { index: "3", mimeType: "video/webm" },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: false,
      error: "Accepted provider state could not be reconciled safely.",
      restartRequired: true,
    });
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("keeps replacement-generation scratch when a stale writer loses its lease", async () => {
    (mockSelectRows.rows[0] as Record<string, unknown>).uploadGenerationId =
      "generation-a";
    mockRenewUploadLease
      .mockResolvedValueOnce({ held: true })
      .mockImplementationOnce(async () => {
        (mockSelectRows.rows[0] as Record<string, unknown>).uploadGenerationId =
          "generation-b";
        return { held: false, staleAttempt: true };
      });
    setRequest({
      query: {
        index: "0",
        total: "1",
        mimeType: "video/webm",
        uploadGenerationId: "generation-a",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual(
      expect.objectContaining({ ok: false }),
    );

    expect(mockDeleteRecordingChunks).toHaveBeenCalledWith(
      { ownerEmail: "owner@example.com", orgId: "org-1" },
      "rec-1",
      "generation-a",
    );
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalledWith(
      "owner@example.com",
      "rec-1",
      "generation-b",
    );
  });

  it("does not delete a replacement session when an old provider response expires", async () => {
    (mockSelectRows.rows[0] as Record<string, unknown>).uploadGenerationId =
      "generation-a";
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "old-session",
      meta: {},
      bytesUploaded: 100,
      lastCommittedIndex: 0,
    });
    // Mirror the real lease: it is only held while the row still carries the
    // generation the caller asked to renew.
    mockRenewUploadLease.mockImplementation(async (_id, options) => {
      const row = mockSelectRows.rows[0] as Record<string, unknown>;
      return row.uploadGenerationId === (options as any).generationId
        ? { held: true }
        : { held: false, staleAttempt: true };
    });
    mockRelayChunk.mockImplementationOnce(async () => {
      (mockSelectRows.rows[0] as Record<string, unknown>).uploadGenerationId =
        "generation-b";
      return { ok: false, status: 410 };
    });
    setRequest({
      query: {
        index: "1",
        mimeType: "video/webm",
        uploadGenerationId: "generation-a",
      },
      body: new Uint8Array([1]),
    });

    // generation-a lost the row to generation-b while its provider call was in
    // flight, so the expired response must be reported as a stale attempt. A
    // restartRequired answer would send the client to tear down the session
    // that now belongs to generation-b.
    const result = await handler({} as any);
    expect(result).toEqual(
      expect.objectContaining({ ok: false, staleAttempt: true }),
    );
    expect(result).not.toHaveProperty("restartRequired");
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 409);
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
    expect(mockCompareAndSetResumableSession).not.toHaveBeenCalled();
  });

  it("settles a delayed provider success before returning stale ownership", async () => {
    (mockSelectRows.rows[0] as Record<string, unknown>).uploadGenerationId =
      "generation-a";
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "old-session",
      meta: {},
      bytesUploaded: 100,
      lastCommittedIndex: 0,
    });
    mockRenewUploadLease
      .mockResolvedValueOnce({ held: true })
      .mockResolvedValueOnce({ held: true })
      .mockResolvedValueOnce({ held: false, staleAttempt: true });
    mockRelayChunk.mockImplementationOnce(async () => {
      (mockSelectRows.rows[0] as Record<string, unknown>).uploadGenerationId =
        "generation-b";
      return { ok: true, status: 308 };
    });
    setRequest({
      query: {
        index: "1",
        mimeType: "video/webm",
        uploadGenerationId: "generation-a",
      },
      body: new Uint8Array([1]),
    });

    await expect(handler({} as any)).resolves.toEqual(
      expect.objectContaining({ ok: false }),
    );
    expect(mockCompareAndSetResumableSession).toHaveBeenCalledWith(
      "rec-1",
      expect.objectContaining({
        sessionId: "old-session",
        bytesUploaded: 100,
        lastCommittedIndex: 0,
      }),
      expect.objectContaining({
        sessionId: "old-session",
        bytesUploaded: 101,
        lastCommittedIndex: 1,
      }),
      "generation-a",
    );
  });

  it("returns exact resumable source-byte proof when finalize committed before its response was lost", async () => {
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 100,
      lastCommittedIndex: 2,
    });
    mockRelayChunk.mockResolvedValue({ ok: true, status: 200 });
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockAppState.set(UPLOAD_KEY, {
        recordingId: "rec-1",
        status: "processing",
        pendingMediaVerification: true,
        uploadAttemptId: null,
        uploadGenerationId: null,
        bytesReceived: 105,
      });
      mockAppState.set(VERIFICATION_KEY, { status: "pending" });
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "ready",
          uploadAttemptId: null,
          uploadGenerationId: null,
          videoUrl: "https://cdn.example/rec-1.webm",
          videoSizeBytes: 105,
          durationMs: 1_234,
          width: 1280,
          height: 720,
          hasAudio: true,
          hasCamera: false,
        },
      ];
      throw new Error("response connection closed");
    });
    setRequest({
      query: {
        index: "3",
        total: "4",
        isFinal: "1",
        mimeType: "video/webm",
      },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });
    const consoleLog = vi
      .spyOn(console, "log")
      .mockImplementation(() => undefined);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual(
        expect.objectContaining({
          ok: true,
          finalized: true,
          recoveredAfterFinalizeError: true,
          sourceSizeBytes: 105,
        }),
      );
    } finally {
      consoleLog.mockRestore();
      consoleError.mockRestore();
      consoleWarn.mockRestore();
    }

    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        status: "ready",
        sourceSizeBytes: 105,
        pendingMediaVerification: false,
        uploadAttemptId: null,
        uploadGenerationId: null,
        failureReason: null,
        failureCode: null,
      }),
    );
    expect(mockAppState.has(VERIFICATION_KEY)).toBe(false);
  });

  it("does not report resumable ready when upload-state repair stays contended", async () => {
    mockGetResumableSession.mockResolvedValueOnce({
      providerId: "s3",
      sessionId: "sess-1",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 100,
      lastCommittedIndex: 2,
    });
    mockRelayChunk.mockResolvedValueOnce({ ok: true, status: 200 });
    mockFinalizeRun.mockImplementationOnce(async () => {
      mockAppState.set(UPLOAD_KEY, {
        recordingId: "rec-1",
        status: "processing",
        pendingMediaVerification: true,
        uploadAttemptId: null,
        uploadGenerationId: null,
        bytesReceived: 105,
      });
      mockAppState.set(VERIFICATION_KEY, { status: "pending" });
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "ready",
          uploadAttemptId: null,
          uploadGenerationId: null,
          videoUrl: "https://cdn.example/rec-1.webm",
          videoSizeBytes: 105,
          durationMs: 1_234,
        },
      ];
      throw new Error("response connection closed");
    });
    mockCompareAndSetAppState.mockImplementation(async (key: string) => {
      const current = mockAppState.get(key) ?? {};
      mockAppState.set(key, {
        ...current,
        concurrentWriter: Number(current.concurrentWriter ?? 0) + 1,
      });
      return false;
    });
    setRequest({
      query: {
        index: "3",
        total: "4",
        isFinal: "1",
        mimeType: "video/webm",
      },
      body: new Uint8Array([1, 2, 3, 4, 5]),
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toBeUndefined();
    } finally {
      consoleError.mockRestore();
      consoleWarn.mockRestore();
    }

    expect(mockCompareAndSetAppState).toHaveBeenCalledTimes(3);
    expect(mockSetResponseStatus).toHaveBeenCalledWith({}, 503);
    expect(mockAppState.get(UPLOAD_KEY)).toEqual(
      expect.objectContaining({
        status: "processing",
        pendingMediaVerification: true,
      }),
    );
    expect(mockAppState.has(VERIFICATION_KEY)).toBe(true);
  });
});
