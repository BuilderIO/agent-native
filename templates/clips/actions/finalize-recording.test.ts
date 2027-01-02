import { beforeEach, describe, expect, it, vi } from "vitest";

const mockState = vi.hoisted(() => ({
  existingRecording: {
    id: "rec_1",
    status: "uploading",
    videoUrl: null,
    videoSizeBytes: 0,
    durationMs: 0,
    width: 0,
    height: 0,
    hasAudio: true,
    hasCamera: false,
    title: "Test recording",
    storageMode: null as "own" | "hosted" | null,
    failureCode: null as string | null,
    uploadAttemptId: null as string | null,
    uploadGenerationId: null as string | null,
  },
  uploadState: null as Record<string, unknown> | null,
  chunkRows: [] as Array<{ key: string }>,
  selectRows: [] as Array<Array<Record<string, unknown>>>,
  transcriptRows: null as Array<Record<string, unknown>> | null,
}));

const mockUploadFile = vi.hoisted(() => vi.fn());
const mockProbeHasAudioStream = vi.hoisted(() =>
  vi.fn(async (): Promise<boolean | null> => null),
);
const mockProbeMediaInfo = vi.hoisted(() => vi.fn());
const mockRemuxWebmToSeekable = vi.hoisted(() =>
  vi.fn(async (bytes: Uint8Array, _options?: unknown) => ({
    changed: false,
    bytes,
  })),
);
const mockHostedUploadFile = vi.hoisted(() => vi.fn());
const mockDeleteS3ObjectByUrl = vi.hoisted(() => vi.fn());
const mockConsumeHostedClipRecording = vi.hoisted(() => vi.fn());
const mockReleaseHostedClipRecording = vi.hoisted(() => vi.fn());
const mockMarkHostedCleanupConfirmed = vi.hoisted(() => vi.fn());
const mockHostedMaxClipBytes = vi.hoisted(() => ({ value: 16 }));
const mockFetchS3ObjectByUrl = vi.hoisted(() => vi.fn());
const mockDispatchPostFinalizeJob = vi.hoisted(() =>
  vi.fn(async () => undefined),
);
const mockReconcileMeetingOnRecordingReady = vi.hoisted(() => vi.fn());
const mockReconcileMeetingOnRecordingFailed = vi.hoisted(() => vi.fn());
const mockClearSeekableRepairPending = vi.hoisted(() => vi.fn());
const mockMarkSeekableRepairPending = vi.hoisted(() => vi.fn());
const mockEnsureRecordingThumbnail = vi.hoisted(() =>
  vi.fn(async () => ({
    recordingId: "rec_1",
    status: "already-set" as const,
    changed: false,
    thumbnailUrl: null,
  })),
);
const mockReadAppState = vi.hoisted(() => vi.fn());
const mockWriteAppState = vi.hoisted(() => vi.fn());
const mockDeleteAppState = vi.hoisted(() => vi.fn());
const mockCompareAndSetAppState = vi.hoisted(() => vi.fn());
const mockCompareAndSetManyAppState = vi.hoisted(() => vi.fn());
const mockTrack = vi.hoisted(() => vi.fn());
const mockGetRequestContext = vi.hoisted(() =>
  vi.fn(
    () =>
      undefined as
        | { authUserId?: string; browserSessionId?: string }
        | undefined,
  ),
);
const mockDbExecute = vi.hoisted(() => vi.fn());
const mockUpdateReturning = vi.hoisted(() =>
  vi.fn(async () => [{ id: "rec_1" }]),
);
const mockUpdateWhere = vi.hoisted(() =>
  vi.fn(() => ({ returning: mockUpdateReturning })),
);
const mockUpdateSet = vi.hoisted(() =>
  vi.fn(() => ({ where: mockUpdateWhere })),
);
const mockInsertReturning = vi.hoisted(() =>
  vi.fn(async () => {
    if ((mockState.transcriptRows ?? []).length > 0) return [];
    mockState.transcriptRows = [
      {
        recordingId: "rec_1",
        status: "pending",
        updatedAt: new Date().toISOString(),
        fullText: "",
        source: null,
      },
    ];
    return [{ recordingId: "rec_1" }];
  }),
);
const mockInsertOnConflictDoNothing = vi.hoisted(() =>
  vi.fn(() => ({ returning: mockInsertReturning })),
);
const mockInsertValues = vi.hoisted(() =>
  vi.fn(() => ({ onConflictDoNothing: mockInsertOnConflictDoNothing })),
);
const mockDb = vi.hoisted(() => ({
  select: vi.fn(() => ({
    from: vi.fn((table: { recordingId?: string }) => ({
      where: vi.fn(async () => {
        if (table?.recordingId === "recordingTranscripts.recordingId") {
          return mockState.transcriptRows ?? [];
        }
        const next = mockState.selectRows.shift();
        return next ?? [mockState.existingRecording];
      }),
    })),
  })),
  update: vi.fn(() => ({
    set: mockUpdateSet,
  })),
  insert: vi.fn(() => ({
    values: mockInsertValues,
  })),
}));

beforeEach(() => {
  mockGetRequestContext.mockReturnValue(undefined);
  mockCompareAndSetAppState.mockResolvedValue(true);
  mockCompareAndSetManyAppState.mockResolvedValue(true);
  mockUpdateReturning.mockReset();
  mockUpdateReturning.mockResolvedValue([{ id: "rec_1" }]);
});

vi.mock("@agent-native/core", () => ({
  defineAction: (options: unknown) => options,
}));

vi.mock("@agent-native/core/application-state", () => ({
  compareAndSetAppState: (...args: unknown[]) =>
    mockCompareAndSetAppState(...args),
  compareAndSetManyAppState: (...args: unknown[]) =>
    mockCompareAndSetManyAppState(...args),
  readAppState: (...args: unknown[]) => mockReadAppState(...args),
  writeAppState: (...args: unknown[]) => mockWriteAppState(...args),
  deleteAppState: (...args: unknown[]) => mockDeleteAppState(...args),
}));

vi.mock("@agent-native/core/db", () => ({
  getDbExec: () => ({ execute: mockDbExecute }),
}));

vi.mock("@agent-native/core/event-bus", () => ({
  emit: vi.fn(),
}));

vi.mock("@agent-native/core/tracking", () => ({
  track: (...args: unknown[]) => mockTrack(...args),
}));

vi.mock("@agent-native/core/file-upload", () => ({
  getActiveFileUploadProvider: vi.fn(() => null),
  uploadFile: (...args: unknown[]) => mockUploadFile(...args),
}));

vi.mock("@agent-native/core/server", () => ({
  captureError: vi.fn(),
  captureRouteError: vi.fn(),
  getAppConfig: () => ({
    clips: { hostedStorage: { maxClipBytes: mockHostedMaxClipBytes.value } },
  }),
  getRequestOrgId: vi.fn(() => undefined),
  resolveHasBuilderGatewayCredential: vi.fn(async () => true),
  BuilderCredentialLookupError: class BuilderCredentialLookupError extends Error {},
}));

vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestContext: () => mockGetRequestContext(),
}));

vi.mock("@shared/upload-limits.js", () => ({
  MAX_UPLOAD_BYTES: 16,
}));

vi.mock("drizzle-orm", () => ({
  and: vi.fn((...args: unknown[]) => args),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  inArray: vi.fn((column: unknown, values: unknown[]) => ({ column, values })),
  isNull: vi.fn((column: unknown) => ({ column, kind: "isNull" })),
  ne: vi.fn((column: unknown, value: unknown) => ({
    column,
    value,
    kind: "ne",
  })),
  or: vi.fn((...args: unknown[]) => args),
}));

vi.mock("../server/db/index.js", () => ({
  getDb: () => mockDb,
  schema: {
    recordings: {
      id: "recordings.id",
      ownerEmail: "recordings.ownerEmail",
      status: "recordings.status",
      failureCode: "recordings.failureCode",
      storageMode: "recordings.storageMode",
      uploadAttemptId: "recordings.uploadAttemptId",
      recordingPlatform: "recordings.recordingPlatform",
      uploadGenerationId: "recordings.uploadGenerationId",
      videoUrl: "recordings.videoUrl",
      videoSizeBytes: "recordings.videoSizeBytes",
      trashedAt: "recordings.trashedAt",
    },
    recordingTranscripts: {
      recordingId: "recordingTranscripts.recordingId",
      status: "recordingTranscripts.status",
      updatedAt: "recordingTranscripts.updatedAt",
      fullText: "recordingTranscripts.fullText",
      source: "recordingTranscripts.source",
      failureReason: "recordingTranscripts.failureReason",
    },
  },
}));

vi.mock("../server/lib/debug.js", () => ({
  debugLog: vi.fn(),
}));

vi.mock("../server/lib/ensure-recording-thumbnail.js", () => ({
  ensureRecordingThumbnail: (...args: unknown[]) =>
    mockEnsureRecordingThumbnail(...args),
}));

vi.mock("../server/lib/builder-media-compression.js", () => ({
  queueBuilderMediaCompression: vi.fn(async () => ({
    queued: false,
    reason: "test",
  })),
}));

vi.mock("../server/lib/post-finalize-dispatch.js", () => ({
  dispatchPostFinalizeJob: (...args: unknown[]) =>
    mockDispatchPostFinalizeJob(...args),
}));

vi.mock("../server/lib/reconcile-meeting-on-finalize.js", () => ({
  reconcileMeetingOnRecordingFailed: (...args: unknown[]) =>
    mockReconcileMeetingOnRecordingFailed(...args),
  reconcileMeetingOnRecordingReady: (...args: unknown[]) =>
    mockReconcileMeetingOnRecordingReady(...args),
}));

vi.mock("../server/lib/faststart.js", () => ({
  applyFaststart: vi.fn((bytes: Uint8Array) => bytes),
  hasPlayableMp4Metadata: vi.fn(() => true),
}));

vi.mock("../server/lib/recordings.js", () => ({
  getCurrentOwnerEmail: vi.fn(() => "owner@example.com"),
  ownerEmailMatches: (column: unknown, email: string) => ({
    column,
    email,
    kind: "ownerEmailMatches",
  }),
}));

vi.mock("../server/lib/resumable-session.js", () => ({
  deleteResumableSession: vi.fn(async () => undefined),
  getResumableSession: vi.fn(async () => null),
}));

vi.mock("../server/lib/resumable-upload-provider.js", () => ({
  resolveResumableUploadProvider: vi.fn(async () => null),
}));

vi.mock("../server/lib/streaming-upload-mode.js", () => ({
  isStreamingUploadDisabled: vi.fn(() => false),
}));

vi.mock("../server/lib/s3-upload-provider.js", () => ({
  clipsHostedFileUploadProvider: {
    upload: (...args: unknown[]) => mockHostedUploadFile(...args),
  },
  deleteS3ObjectByUrl: (...args: unknown[]) => mockDeleteS3ObjectByUrl(...args),
  fetchS3ObjectByUrl: (...args: unknown[]) => mockFetchS3ObjectByUrl(...args),
}));

vi.mock("../server/lib/seekable-media-state.js", () => ({
  clearSeekableRepairPending: (...args: unknown[]) =>
    mockClearSeekableRepairPending(...args),
  markSeekableRepairPending: (...args: unknown[]) =>
    mockMarkSeekableRepairPending(...args),
}));

vi.mock("../server/lib/upload-lease.js", () => ({
  markHostedCleanupConfirmed: (...args: unknown[]) =>
    mockMarkHostedCleanupConfirmed(...args),
  uploadLeaseExpiry: () => new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  waitingStorageLeaseExpiry: () =>
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  UPLOAD_LEASE_MS: 60 * 60 * 1000,
  WAITING_STORAGE_LEASE_MS: 7 * 24 * 60 * 60 * 1000,
}));

vi.mock("../server/lib/video-remux.js", () => ({
  probeHasAudioStream: () => mockProbeHasAudioStream(),
  probeMediaInfo: (...args: unknown[]) => mockProbeMediaInfo(...args),
  remuxWebmToSeekable: (bytes: Uint8Array, options?: unknown) =>
    mockRemuxWebmToSeekable(bytes, options),
}));

vi.mock("../server/lib/video-storage.js", () => ({
  consumeHostedClipRecording: (...args: unknown[]) =>
    mockConsumeHostedClipRecording(...args),
  releaseHostedClipRecording: (...args: unknown[]) =>
    mockReleaseHostedClipRecording(...args),
  requiresConfiguredVideoStorage: vi.fn(() => false),
  STORAGE_SETUP_REQUIRED_REASON: "Storage required",
  HOSTED_STORAGE_UNAVAILABLE_REASON:
    "Clips hosted storage is temporarily unavailable. Try again later.",
}));

vi.mock("./lib/ensure-seekable-video.js", () => ({
  ensureRecordingSeekable: vi.fn(),
  isRemoteProviderUrl: vi.fn(
    (videoUrl: string | null | undefined) =>
      typeof videoUrl === "string" && videoUrl.startsWith("https://"),
  ),
  markRecordingSeekable: vi.fn(async () => undefined),
}));

import {
  UPLOAD_LEASE_MS,
  WAITING_STORAGE_LEASE_MS,
} from "../server/lib/upload-lease.js";
import finalizeRecording from "./finalize-recording";

describe("finalize-recording chunk completeness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMarkHostedCleanupConfirmed.mockResolvedValue("marker");
    mockState.uploadState = {
      expectedDataChunks: 3,
      mimeType: "video/webm",
      durationMs: 60_000,
    };
    mockState.chunkRows = [];
    mockState.selectRows = [];
    mockState.transcriptRows = null;
    mockState.existingRecording.status = "uploading";
    mockState.existingRecording.uploadAttemptId = null;
    mockState.existingRecording.uploadGenerationId = null;
    mockState.existingRecording.storageMode = null;
    mockState.existingRecording.failureCode = null;
    mockState.existingRecording.videoUrl = null;
    mockState.existingRecording.videoSizeBytes = 0;
    mockHostedMaxClipBytes.value = 16;
    mockConsumeHostedClipRecording.mockResolvedValue({ ok: true });
    mockReleaseHostedClipRecording.mockResolvedValue(undefined);
    mockMarkSeekableRepairPending.mockResolvedValue(undefined);
    mockReadAppState.mockImplementation(async (key: string) => {
      if (key === "recording-upload-rec_1") return mockState.uploadState;
      return null;
    });
    mockDbExecute.mockImplementation(async () => ({
      rows: mockState.chunkRows,
      rowsAffected: 0,
    }));
  });

  it("does not finalize after reset wins the generation claim race", async () => {
    mockState.existingRecording = {
      ...mockState.existingRecording,
      status: "uploading",
      uploadGenerationId: "generation-a",
    };
    mockUpdateReturning.mockResolvedValueOnce([]);

    await expect(
      finalizeRecording.run({
        id: "rec_1",
        uploadGenerationId: "generation-a",
      }),
    ).rejects.toThrow("Upload changed before finalization could claim it");

    expect(mockUploadFile).not.toHaveBeenCalled();
  });

  it("does not finalize a taken-down recording from retained upload state", async () => {
    mockState.existingRecording = {
      ...mockState.existingRecording,
      status: "failed",
      failureCode: "taken_down",
    };

    await expect(finalizeRecording.run({ id: "rec_1" })).rejects.toThrow(
      "Recording is no longer available",
    );

    expect(mockUploadFile).not.toHaveBeenCalled();
    expect(mockHostedUploadFile).not.toHaveBeenCalled();
    expect(mockUpdateSet).not.toHaveBeenCalled();
    mockState.existingRecording.status = "uploading";
    mockState.existingRecording.failureCode = null;
  });

  it.each([
    [{ status: "ready", sourceSizeBytes: 11 }, 11],
    [null, 0],
  ])(
    "reports the received bytes, never the served size, for an already ready row (%o)",
    async (uploadState, sourceSizeBytes) => {
      mockDeleteAppState.mockResolvedValue(undefined);
      mockState.uploadState = uploadState;
      mockState.selectRows = [
        [
          {
            ...mockState.existingRecording,
            status: "ready",
            videoUrl: "https://cdn.example.com/rec_1",
            videoSizeBytes: 2,
          },
        ],
      ];

      const result = await finalizeRecording.run({ id: "rec_1" });

      expect(result).toEqual(
        expect.objectContaining({
          status: "ready",
          videoSizeBytes: 2,
          sourceSizeBytes,
        }),
      );
    },
  );

  it.each([
    [true, "audio-level", "seekable"],
    [false, "seekable", "audio-level"],
  ])(
    "levels audio on its own only when no seekable job runs (seekableApplied=%s)",
    async (seekableApplied, dispatched, notDispatched) => {
      mockDeleteAppState.mockResolvedValue(undefined);
      mockClearSeekableRepairPending.mockResolvedValue(undefined);
      mockState.uploadState = { seekableApplied };
      mockState.selectRows = [
        [
          {
            ...mockState.existingRecording,
            status: "ready",
            videoUrl: "https://cdn.example.com/rec_1",
            videoSizeBytes: 2,
          },
        ],
      ];

      await finalizeRecording.run({ id: "rec_1" });

      expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith(
        expect.objectContaining({ recordingId: "rec_1", kind: dispatched }),
      );
      expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalledWith(
        expect.objectContaining({ kind: notDispatched }),
      );
    },
  );

  it("marks the audio level pending before a dispatch it does not wait on", async () => {
    mockDeleteAppState.mockResolvedValue(undefined);
    mockWriteAppState.mockResolvedValue(undefined);
    mockClearSeekableRepairPending.mockResolvedValue(undefined);
    mockState.uploadState = { seekableApplied: true };
    mockState.selectRows = [
      [
        {
          ...mockState.existingRecording,
          status: "ready",
          videoUrl: "https://cdn.example.com/rec_1",
          videoSizeBytes: 2,
        },
      ],
    ];
    mockDispatchPostFinalizeJob.mockImplementation(
      async (job: { kind: string }) => {
        if (job.kind === "audio-level") throw new Error("worker rejected 503");
      },
    );

    await finalizeRecording.run({ id: "rec_1" });

    const markCall = mockWriteAppState.mock.calls.findIndex(
      ([key]) => key === "recording-audio-level-repair-rec_1",
    );
    const dispatchCall = mockDispatchPostFinalizeJob.mock.calls.findIndex(
      ([job]) => (job as { kind: string }).kind === "audio-level",
    );
    expect(mockWriteAppState.mock.calls[markCall]?.[1]).toMatchObject({
      recordingId: "rec_1",
      status: "pending",
    });
    expect(mockDispatchPostFinalizeJob.mock.calls[dispatchCall]?.[0]).toEqual({
      recordingId: "rec_1",
      kind: "audio-level",
    });
    expect(
      mockWriteAppState.mock.invocationCallOrder[markCall] ?? Infinity,
    ).toBeLessThan(
      mockDispatchPostFinalizeJob.mock.invocationCallOrder[dispatchCall] ?? 0,
    );
  });

  it("gives the claimed re-finalize a live upload lease", async () => {
    mockState.existingRecording = {
      ...mockState.existingRecording,
      status: "uploading",
      uploadGenerationId: "generation-a",
    };
    mockUpdateReturning.mockResolvedValueOnce([]);
    const before = Date.now();

    await expect(
      finalizeRecording.run({
        id: "rec_1",
        uploadGenerationId: "generation-a",
      }),
    ).rejects.toThrow("Upload changed before finalization could claim it");

    const claim = mockUpdateSet.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(claim).toMatchObject({ status: "processing" });
    const leaseMs = Date.parse(String(claim.uploadLeaseExpiresAt)) - before;
    expect(leaseMs).toBeGreaterThanOrEqual(UPLOAD_LEASE_MS);
    expect(leaseMs).toBeLessThan(WAITING_STORAGE_LEASE_MS);
  });

  it("rejects an unfenced finalizer after reset installs a generation", async () => {
    mockState.existingRecording.uploadGenerationId = "generation-b";

    await expect(finalizeRecording.run({ id: "rec_1" })).rejects.toThrow(
      "Upload generation changed before finalization",
    );

    expect(mockUploadFile).not.toHaveBeenCalled();
  });

  it("fails before upload when persisted chunk indices have a gap", async () => {
    mockGetRequestContext.mockReturnValue({
      authUserId: "better-auth-user-1",
    });
    mockState.chunkRows = [
      { key: "recording-chunks-rec_1-000000" },
      { key: "recording-chunks-rec_1-000002" },
    ];
    mockState.selectRows = [
      [{ ...mockState.existingRecording }],
      [
        {
          status: "processing",
          uploadAttemptId: null,
          uploadGenerationId: null,
        },
      ],
    ];

    await expect(finalizeRecording.run({ id: "rec_1" })).rejects.toThrow(
      "missing chunk 1",
    );

    expect(mockUploadFile).not.toHaveBeenCalled();
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        failureReason: expect.stringContaining("missing chunk 1"),
      }),
    );
    expect(mockReconcileMeetingOnRecordingFailed).toHaveBeenCalledWith({
      recordingId: "rec_1",
      ownerEmail: "owner@example.com",
    });
    expect(
      mockTrack.mock.calls.filter(
        ([eventName]) => eventName === "clips_upload_blocking_failure",
      ),
    ).toHaveLength(1);
    expect(mockTrack).toHaveBeenCalledWith(
      "clips_upload_blocking_failure",
      expect.objectContaining({
        failure_code: "chunk_assembly_failed",
        upload_mode: "buffered",
      }),
      { userId: "owner@example.com", authUserId: "better-auth-user-1" },
    );
  });

  it("does not track or persist a chunk failure after cancellation wins", async () => {
    mockState.existingRecording.uploadAttemptId = "attempt-1";
    mockState.selectRows = [
      [{ ...mockState.existingRecording }],
      [
        {
          status: "processing",
          uploadAttemptId: "attempt-1",
          uploadGenerationId: null,
        },
      ],
    ];
    mockUpdateReturning
      .mockResolvedValueOnce([{ id: "rec_1" }])
      .mockResolvedValueOnce([]);

    await expect(finalizeRecording.run({ id: "rec_1" })).rejects.toThrow(
      "No chunks found for recording rec_1",
    );

    expect(mockTrack).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalledWith(
      "recording-upload-rec_1",
      expect.objectContaining({ status: "failed" }),
    );
  });

  it("preserves cancellation when buffered assembly failure loses its app-state CAS", async () => {
    mockState.chunkRows = [];
    mockState.selectRows = [
      [{ ...mockState.existingRecording }],
      [
        {
          status: "processing",
          uploadAttemptId: null,
          uploadGenerationId: null,
        },
      ],
    ];
    mockUpdateReturning
      .mockResolvedValueOnce([{ id: "rec_1" }])
      .mockResolvedValueOnce([
        {
          id: "rec_1",
          uploadAttemptId: null,
          recordingPlatform: "web",
        },
      ]);
    mockCompareAndSetAppState
      .mockResolvedValueOnce(true)
      .mockImplementationOnce(async () => {
        mockState.uploadState = {
          status: "failed",
          aborted: true,
          failureCode: "user_cancelled",
        };
        return false;
      });

    await expect(finalizeRecording.run({ id: "rec_1" })).rejects.toThrow(
      "No chunks found for recording rec_1",
    );

    expect(mockCompareAndSetAppState).toHaveBeenLastCalledWith(
      "recording-upload-rec_1",
      expect.objectContaining({ status: "processing" }),
      expect.objectContaining({
        status: "failed",
        failureReason: "No chunks found for recording rec_1",
      }),
    );
    expect(mockState.uploadState).toEqual(
      expect.objectContaining({
        aborted: true,
        failureCode: "user_cancelled",
      }),
    );
    expect(mockWriteAppState).not.toHaveBeenCalledWith(
      "recording-upload-rec_1",
      expect.objectContaining({ status: "failed" }),
    );
  });

  it("records an oversized assembled upload as recording_too_large", async () => {
    const key = "recording-chunks-rec_1-000000";
    const data = Buffer.from("0123456789abcdefg").toString("base64");
    mockState.uploadState = {
      expectedDataChunks: 1,
      mimeType: "video/webm",
    };
    mockState.chunkRows = [{ key }];
    mockState.selectRows = [
      [{ ...mockState.existingRecording }],
      [
        {
          status: "processing",
          uploadAttemptId: null,
          uploadGenerationId: null,
        },
      ],
    ];
    mockReadAppState.mockImplementation(async (stateKey: string) =>
      stateKey === "recording-upload-rec_1"
        ? mockState.uploadState
        : stateKey === key
          ? { data, bytes: 17, index: 0 }
          : null,
    );

    await expect(finalizeRecording.run({ id: "rec_1" })).rejects.toThrow(
      /too large to process/i,
    );

    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({ failureCode: "recording_too_large" }),
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_failed",
      expect.objectContaining({ failure_code: "recording_too_large" }),
      { userId: "owner@example.com" },
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "clips_upload_blocking_failure",
      expect.objectContaining({
        stage: "finalize_recording",
        failure_code: "recording_too_large",
        failure_type: "size_limit",
        upload_mode: "buffered",
      }),
      { userId: "owner@example.com" },
    );
  });

  it("fails before upload when final metadata expects more chunks", async () => {
    mockState.chunkRows = [
      { key: "recording-chunks-rec_1-000000" },
      { key: "recording-chunks-rec_1-000001" },
    ];
    mockState.selectRows = [
      [{ ...mockState.existingRecording }],
      [
        {
          status: "processing",
          uploadAttemptId: null,
          uploadGenerationId: null,
        },
      ],
    ];

    await expect(finalizeRecording.run({ id: "rec_1" })).rejects.toThrow(
      "2 of 3 chunks received",
    );

    expect(mockUploadFile).not.toHaveBeenCalled();
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        failureReason: expect.stringContaining("2 of 3 chunks received"),
      }),
    );
  });
});

function seedBufferedRecording() {
  mockCompareAndSetAppState.mockResolvedValue(true);
  const chunkKeys = [
    "recording-chunks-rec_1-000000",
    "recording-chunks-rec_1-000001",
  ];
  const chunks = new Map([
    [chunkKeys[0], Buffer.from("video-").toString("base64")],
    [chunkKeys[1], Buffer.from("bytes").toString("base64")],
  ]);
  mockState.uploadState = {
    expectedDataChunks: 2,
    mimeType: "video/webm",
    durationMs: 1234,
    width: 1280,
    height: 720,
    hasAudio: true,
    hasCamera: false,
  };
  mockState.chunkRows = chunkKeys.map((key) => ({ key }));
  mockState.selectRows = [
    [{ ...mockState.existingRecording }],
    [
      {
        status: "processing",
        uploadAttemptId: mockState.existingRecording.uploadAttemptId,
        uploadGenerationId: mockState.existingRecording.uploadGenerationId,
      },
    ],
    [],
  ];
  mockReadAppState.mockImplementation(async (key: string) => {
    if (key === "recording-upload-rec_1") return mockState.uploadState;
    if (key === "recording-compression-rec_1") return null;
    const data = chunks.get(key);
    if (!data) return null;
    return {
      data,
      bytes: Buffer.from(data, "base64").byteLength,
      index: chunkKeys.indexOf(key),
    };
  });
  mockDbExecute.mockImplementation(async () => ({
    rows: mockState.chunkRows,
    rowsAffected: 0,
  }));
  return chunkKeys;
}

describe("finalize-recording media serve verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.uploadState = null;
    mockState.chunkRows = [];
    mockState.selectRows = [];
    mockState.transcriptRows = null;
    mockWriteAppState.mockResolvedValue(undefined);
    mockDeleteAppState.mockResolvedValue(undefined);
    mockClearSeekableRepairPending.mockResolvedValue(undefined);
    mockMarkSeekableRepairPending.mockResolvedValue(undefined);
    mockEnsureRecordingThumbnail.mockClear();
    mockEnsureRecordingThumbnail.mockResolvedValue({
      recordingId: "rec_1",
      status: "already-set",
      changed: false,
      thumbnailUrl: null,
    });
    mockCompareAndSetAppState.mockResolvedValue(true);
    mockCompareAndSetManyAppState.mockResolvedValue(true);
    mockUpdateWhere.mockImplementation(() => ({
      returning: mockUpdateReturning,
    }));
    mockState.existingRecording.status = "uploading";
    mockState.existingRecording.uploadAttemptId = null;
    mockState.existingRecording.uploadGenerationId = null;
    mockState.existingRecording.storageMode = null;
    mockState.existingRecording.videoUrl = null;
    mockState.existingRecording.videoSizeBytes = 0;
    mockHostedMaxClipBytes.value = 16;
    mockUploadFile.mockResolvedValue({
      url: "https://cdn.builder.io/api/v1/file/assets%2Forg%2Frec_1",
    });
    mockFetchS3ObjectByUrl.mockResolvedValue(null);
    mockConsumeHostedClipRecording.mockResolvedValue({ ok: true });
    mockReleaseHostedClipRecording.mockResolvedValue(undefined);
    vi.stubGlobal("fetch", vi.fn());
  });

  it("returns an explicit abort signal when cancellation wins the ready race", async () => {
    seedBufferedRecording();
    mockState.uploadState = { ...mockState.uploadState, aborted: true };
    mockState.selectRows[1] = [
      {
        status: "processing",
        uploadAttemptId: null,
        uploadGenerationId: null,
      },
    ];
    mockState.selectRows[2] = [
      {
        status: "failed",
        uploadAttemptId: null,
        uploadGenerationId: null,
      },
    ];
    mockUpdateReturning
      .mockResolvedValueOnce([{ id: "rec_1" }])
      .mockResolvedValueOnce([]);

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({
        id: "rec_1",
        status: "failed",
        aborted: true,
      }),
    );
  });

  it("does not publish buffered processing state when cancellation wins the CAS", async () => {
    seedBufferedRecording();
    mockCompareAndSetAppState.mockImplementationOnce(
      async (
        _key: string,
        _expected: unknown,
        next: Record<string, unknown>,
      ) => {
        mockState.uploadState = {
          ...next,
          status: "failed",
          aborted: true,
          failureCode: "user_cancelled",
        };
        return false;
      },
    );

    await expect(finalizeRecording.run({ id: "rec_1" })).rejects.toThrow(
      "Upload changed before buffered state was published",
    );

    expect(mockCompareAndSetAppState).toHaveBeenCalledWith(
      "recording-upload-rec_1",
      expect.objectContaining({ expectedDataChunks: 2 }),
      expect.objectContaining({ status: "processing" }),
    );
    expect(mockUploadFile).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalledWith(
      "recording-upload-rec_1",
      expect.objectContaining({ status: "processing" }),
    );
  });

  it("does not promote a stale attempt or publish its URL", async () => {
    seedBufferedRecording();
    mockState.existingRecording = {
      ...mockState.existingRecording,
      status: "processing",
      uploadAttemptId: "attempt-old",
    };
    mockState.selectRows[0] = [{ ...mockState.existingRecording }];
    mockState.selectRows[1] = [
      {
        status: "processing",
        uploadAttemptId: "attempt-old",
        uploadGenerationId: null,
      },
    ];
    mockState.selectRows[2] = [
      {
        status: "ready",
        uploadAttemptId: "attempt-new",
        uploadGenerationId: "generation-new",
        videoUrl: "https://cdn.example.com/new-generation.webm",
      },
    ];
    mockUpdateReturning
      .mockResolvedValueOnce([{ id: "rec_1" }])
      .mockResolvedValueOnce([]);
    vi.mocked(fetch).mockResolvedValue(
      new Response("ok", {
        status: 206,
        headers: { "content-range": "bytes 0-1/11" },
      }),
    );

    const result = await finalizeRecording.run({ id: "rec_1" });
    expect(result).toMatchObject({
      status: "failed",
      transitionedToReady: false,
    });
    expect(result).not.toHaveProperty("videoUrl");
    expect(mockUpdateWhere.mock.calls[1]?.[0]).toContainEqual({
      column: "recordings.uploadAttemptId",
      value: "attempt-old",
    });
    expect(mockUpdateWhere.mock.calls[1]?.[0]).toContainEqual({
      column: "recordings.uploadGenerationId",
      kind: "isNull",
    });
    expect(mockTrack).not.toHaveBeenCalledWith(
      "recording_ready",
      expect.anything(),
      expect.anything(),
    );
    expect(mockWriteAppState).not.toHaveBeenCalledWith(
      "recording-upload-rec_1",
      expect.objectContaining({ status: "ready" }),
    );
  });

  it("verifies private S3 uploads with scoped credentials instead of the public URL", async () => {
    mockGetRequestContext.mockReturnValue({
      authUserId: "better-auth-user-1",
    });
    seedBufferedRecording();
    const videoUrl =
      "https://clips.example.com/api/storage/clips/recording.webm";
    mockUploadFile.mockResolvedValue({ url: videoUrl, provider: "s3" });
    mockFetchS3ObjectByUrl.mockResolvedValue(
      new Response("ok", {
        status: 206,
        headers: { "content-range": "bytes 0-1/11" },
      }),
    );
    vi.mocked(fetch).mockRejectedValue(new TypeError("public read blocked"));

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({
        id: "rec_1",
        status: "ready",
        videoUrl,
        videoSizeBytes: 11,
      }),
    );
    expect(mockMarkSeekableRepairPending).toHaveBeenCalledWith({
      recordingId: "rec_1",
      videoUrl,
    });
    expect(mockFetchS3ObjectByUrl).toHaveBeenCalledWith(videoUrl, {
      range: "bytes=0-1023",
      timeoutMs: 8_000,
      recordingId: "rec_1",
      storageMode: "own",
      allowLegacyObjectKey: true,
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_ready",
      expect.objectContaining({
        app_name: "clips",
        output_id: "rec_1",
        output_type: "clip",
        recording_attempt_id: "rec_1",
        duration_s: 1,
        video_format: "webm",
        has_audio: true,
        has_camera: false,
      }),
      { userId: "owner@example.com", authUserId: "better-auth-user-1" },
    );
  });

  it("uses the hosted provider and persisted hosted byte cap for buffered uploads", async () => {
    mockState.existingRecording.storageMode = "hosted";
    mockHostedMaxClipBytes.value = 20;
    seedBufferedRecording();
    const videoUrl = "https://clips.example.com/api/storage/clips/rec_1.webm";
    mockHostedUploadFile.mockResolvedValue({ url: videoUrl, provider: "s3" });
    mockFetchS3ObjectByUrl.mockResolvedValue(
      new Response("ok", {
        status: 206,
        headers: { "content-range": "bytes 0-1/11" },
      }),
    );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toMatchObject({ status: "ready", videoUrl });
    expect(mockHostedUploadFile).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: "rec_1.webm",
        ownerEmail: "owner@example.com",
      }),
    );
    expect(mockUploadFile).not.toHaveBeenCalled();
    expect(mockConsumeHostedClipRecording).toHaveBeenCalledWith(
      expect.objectContaining({ recordingId: "rec_1", actualBytes: 11 }),
    );
  });

  it("fails buffered hosted uploads at their persisted hosted byte cap", async () => {
    mockState.existingRecording.storageMode = "hosted";
    mockHostedMaxClipBytes.value = 10;
    seedBufferedRecording();

    await expect(
      finalizeRecording.run({ id: "rec_1", mimeType: "video/webm" }),
    ).rejects.toThrow(/size limit/);

    expect(mockHostedUploadFile).not.toHaveBeenCalled();
    expect(mockUploadFile).not.toHaveBeenCalled();
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        failureCode: "recording_too_large",
      }),
    );
  });

  it("retains hosted media and its reservation when quota-denial cleanup fails", async () => {
    mockState.existingRecording = {
      ...mockState.existingRecording,
      status: "ready",
      storageMode: "hosted",
      videoUrl: "https://clips.example.com/api/storage/clips/rec_1.webm",
      videoSizeBytes: 11,
    };
    mockConsumeHostedClipRecording.mockResolvedValue({
      ok: false,
      reason: "global_storage_cap",
    });
    mockDeleteS3ObjectByUrl.mockResolvedValue(false);

    const result = await finalizeRecording.run({ id: "rec_1" });

    expect(result).toMatchObject({
      status: "failed",
      failureCode: "global_storage_cap",
    });
    expect(mockDeleteS3ObjectByUrl).toHaveBeenCalledWith(
      mockState.existingRecording.videoUrl,
      { storageMode: "hosted", recordingId: "rec_1" },
    );
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        failureCode: "global_storage_cap",
      }),
    );
    const failedUpdate = mockUpdateSet.mock.calls.find(
      ([set]) =>
        (set as Record<string, unknown>).failureCode === "global_storage_cap",
    )?.[0] as Record<string, unknown> | undefined;
    expect(failedUpdate).not.toHaveProperty("videoUrl");
    expect(failedUpdate).not.toHaveProperty("videoSizeBytes");
    expect(mockReleaseHostedClipRecording).not.toHaveBeenCalled();
  });

  it("falls back to the public URL when signed S3 credentials cannot read", async () => {
    seedBufferedRecording();
    const videoUrl =
      "https://clips.example.com/api/storage/clips/rec_1/video.webm";
    mockUploadFile.mockResolvedValue({ url: videoUrl, provider: "s3" });
    mockFetchS3ObjectByUrl.mockResolvedValue(
      new Response("denied", { status: 403 }),
    );
    vi.mocked(fetch).mockResolvedValue(
      new Response("public media", {
        status: 206,
        headers: { "content-range": "bytes 0-11/12" },
      }),
    );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({
        id: "rec_1",
        status: "ready",
        videoUrl,
        videoSizeBytes: 12,
      }),
    );
    expect(mockFetchS3ObjectByUrl).toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith(
      videoUrl,
      expect.objectContaining({
        method: "GET",
        headers: { Range: "bytes=0-1023" },
      }),
    );
  });

  it("saves the length, size and missing audio an upload left out, from the file", async () => {
    seedBufferedRecording();
    mockState.uploadState = {
      ...mockState.uploadState,
      durationMs: 0,
      width: 0,
      height: 0,
    };
    // A browser's WebM often has no length until the seekable rewrite adds one.
    const rewritten = new Uint8Array([7, 7, 7]);
    mockRemuxWebmToSeekable.mockResolvedValueOnce({
      changed: true,
      bytes: rewritten,
    });
    mockProbeMediaInfo.mockResolvedValueOnce({
      durationMs: 4200,
      width: 320,
      height: 240,
      hasAudio: false,
    });
    mockProbeHasAudioStream.mockResolvedValueOnce(false);
    vi.mocked(fetch).mockResolvedValue(
      new Response("public media", {
        status: 206,
        headers: { "content-range": "bytes 0-11/12" },
      }),
    );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(expect.objectContaining({ status: "ready" }));
    expect(mockProbeMediaInfo).toHaveBeenCalledWith(rewritten, "webm");
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "ready",
        durationMs: 4200,
        width: 320,
        height: 240,
        hasAudio: false,
      }),
    );
  });

  it("still finishes the upload when reading the file fails", async () => {
    seedBufferedRecording();
    mockState.uploadState = {
      ...mockState.uploadState,
      durationMs: 0,
      width: 0,
      height: 0,
    };
    mockProbeMediaInfo.mockRejectedValueOnce(new Error("ENOSPC"));
    vi.mocked(fetch).mockResolvedValue(
      new Response("public media", {
        status: 206,
        headers: { "content-range": "bytes 0-11/12" },
      }),
    );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(expect.objectContaining({ status: "ready" }));
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "ready",
        durationMs: 0,
        width: 0,
        height: 0,
      }),
    );
  });

  it("keeps the length and size an upload gave, without reading the file for them", async () => {
    seedBufferedRecording();
    mockProbeMediaInfo.mockClear();
    vi.mocked(fetch).mockResolvedValue(
      new Response("public media", {
        status: 206,
        headers: { "content-range": "bytes 0-11/12" },
      }),
    );

    await finalizeRecording.run({ id: "rec_1", mimeType: "video/webm" });

    expect(mockProbeMediaInfo).not.toHaveBeenCalled();
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "ready",
        durationMs: 1234,
        width: 1280,
        height: 720,
      }),
    );
  });

  it("tracks ready with the matching upload state's session without request context", async () => {
    mockState.existingRecording.uploadAttemptId = "attempt-1";
    seedBufferedRecording();
    mockState.uploadState = {
      ...mockState.uploadState,
      recordingId: "rec_1",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: null,
      browserSessionId: "browser-session-1",
    };
    vi.mocked(fetch).mockResolvedValue(
      new Response("public media", {
        status: 206,
        headers: { "content-range": "bytes 0-11/12" },
      }),
    );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
      uploadAttemptId: "attempt-1",
    });

    expect(result).toEqual(expect.objectContaining({ status: "ready" }));
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_ready",
      expect.objectContaining({ upload_attempt_id: "attempt-1" }),
      { userId: "owner@example.com", sessionId: "browser-session-1" },
    );
    expect(mockWriteAppState).toHaveBeenCalledWith(
      "recording-upload-rec_1",
      expect.objectContaining({
        uploadAttemptId: "attempt-1",
        uploadGenerationId: null,
        browserSessionId: "browser-session-1",
      }),
    );
  });

  it("keeps the recording processing and schedules durable verification when uploaded media stays unservable", async () => {
    const chunkKeys = seedBufferedRecording();
    mockGetRequestContext.mockReturnValue({
      browserSessionId: "browser-session-1",
    });
    vi.mocked(fetch).mockResolvedValue(new Response("", { status: 500 }));

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({
        id: "rec_1",
        status: "processing",
        verificationPending: true,
      }),
    );
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({ status: "processing" }),
    );
    expect(mockUpdateSet).not.toHaveBeenCalledWith(
      expect.objectContaining({ status: "ready" }),
    );
    expect(mockUpdateSet).not.toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed" }),
    );
    expect(mockCompareAndSetManyAppState).toHaveBeenCalledWith([
      expect.objectContaining({
        key: "recording-upload-rec_1",
        expectedValue: expect.objectContaining({
          status: "processing",
          progress: 100,
        }),
        nextValue: expect.objectContaining({
          recordingId: "rec_1",
          status: "processing",
          pendingMediaVerification: true,
          mediaVerificationAttempt: 0,
          mediaVerificationLastError: expect.stringMatching(
            /stored-but-unservable/i,
          ),
          uploadAttemptId: null,
          uploadGenerationId: null,
          mimeType: "video/webm",
          durationMs: 1234,
          width: 1280,
          height: 720,
          hasAudio: true,
          hasCamera: false,
        }),
      }),
      expect.objectContaining({
        key: "recording-media-verification-rec_1",
        expectedValue: null,
        nextValue: expect.objectContaining({
          recordingId: "rec_1",
          status: "pending",
          completedAttempts: 0,
          leaseUntil: null,
          uploadAttemptId: null,
          uploadGenerationId: null,
          browserSessionId: "browser-session-1",
        }),
      }),
    ]);
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
      recordingId: "rec_1",
      kind: "media-ready",
      delayMs: 5_000,
      retryAttempt: 1,
      uploadAttemptId: null,
      uploadGenerationId: null,
      requireAccepted: true,
    });
    const markerWriteIndex = mockCompareAndSetManyAppState.mock.calls.findIndex(
      ([operations]) =>
        (operations as Array<{ key: string }>).some(
          ({ key }) => key === "recording-media-verification-rec_1",
        ),
    );
    expect(markerWriteIndex).toBeGreaterThanOrEqual(0);
    const markerWriteOrder =
      mockCompareAndSetManyAppState.mock.invocationCallOrder[markerWriteIndex];
    for (const key of chunkKeys) {
      expect(mockDeleteAppState).toHaveBeenCalledWith(key);
      const deleteIndex = mockDeleteAppState.mock.calls.findIndex(
        ([deletedKey]) => deletedKey === key,
      );
      expect(markerWriteOrder).toBeLessThan(
        mockDeleteAppState.mock.invocationCallOrder[deleteIndex],
      );
    }
  });

  it("keeps upload-time session attribution through a context-free terminal verification", async () => {
    mockState.existingRecording.uploadAttemptId = "attempt-1";
    seedBufferedRecording();
    mockState.uploadState = {
      ...mockState.uploadState,
      recordingId: "rec_1",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: null,
      browserSessionId: "browser-session-1",
    };
    vi.mocked(fetch).mockResolvedValue(new Response("", { status: 500 }));

    const queued = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
      uploadAttemptId: "attempt-1",
    });

    expect(queued).toEqual(
      expect.objectContaining({
        status: "processing",
        verificationPending: true,
      }),
    );
    const published = mockCompareAndSetManyAppState.mock.calls
      .map(([operations]) => operations as Array<Record<string, any>>)
      .find((operations) =>
        operations.some(
          ({ key }) => key === "recording-media-verification-rec_1",
        ),
      );
    const publishedUploadState = published?.find(
      ({ key }) => key === "recording-upload-rec_1",
    )?.nextValue;
    const publishedVerification = published?.find(
      ({ key }) => key === "recording-media-verification-rec_1",
    )?.nextValue;
    expect(publishedUploadState).toEqual(
      expect.objectContaining({ browserSessionId: "browser-session-1" }),
    );
    expect(publishedVerification).toEqual(
      expect.objectContaining({ browserSessionId: "browser-session-1" }),
    );

    mockState.existingRecording = {
      ...mockState.existingRecording,
      status: "processing",
      videoUrl: publishedUploadState.videoUrl,
    };
    mockState.selectRows = [[{ ...mockState.existingRecording }]];
    mockState.uploadState = {
      ...publishedUploadState,
      mediaVerificationAttempt: 9,
    };
    const terminalVerification = {
      ...publishedVerification,
      completedAttempts: 9,
      nextAttemptAt: new Date(Date.now() - 1_000).toISOString(),
      leaseUntil: null,
    };
    mockReadAppState.mockImplementation(async (key: string) => {
      if (key === "recording-upload-rec_1") return mockState.uploadState;
      if (key === "recording-media-verification-rec_1") {
        return terminalVerification;
      }
      return null;
    });
    mockUpdateReturning.mockResolvedValue([
      { id: "rec_1", uploadAttemptId: "attempt-1" },
    ]);

    const terminal = await finalizeRecording.run({
      id: "rec_1",
      mediaVerificationRetryAttempt: 10,
      uploadAttemptId: "attempt-1",
      uploadGenerationId: null,
    });

    expect(terminal).toEqual(expect.objectContaining({ status: "failed" }));
    expect(mockGetRequestContext()).toBeUndefined();
    expect(mockTrack).toHaveBeenCalledWith(
      "clips_upload_blocking_failure",
      expect.objectContaining({
        stage: "media_verification",
        failure_code: "media_verification_failed",
        upload_attempt_id: "attempt-1",
      }),
      { userId: "owner@example.com", sessionId: "browser-session-1" },
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_failed",
      expect.objectContaining({
        failure_code: "media_verification_failed",
        upload_attempt_id: "attempt-1",
      }),
      { userId: "owner@example.com", sessionId: "browser-session-1" },
    );
  });

  it("keeps a stored Motion take Motion when a later finalize declares Normal", async () => {
    seedBufferedRecording();
    const stored = JSON.stringify({ captureMode: "motion" });
    mockState.selectRows[0] = [
      { ...mockState.existingRecording, captureMetadataJson: stored },
    ];
    vi.mocked(fetch).mockResolvedValue(
      new Response("public media", {
        status: 206,
        headers: { "content-range": "bytes 0-11/12" },
      }),
    );

    await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
      captureMetadata: {
        captureMode: "normal",
        requestedFrameRate: 24,
        trackReportedFrameRate: 24,
        observedFrameRate: null,
        width: 1280,
        height: 720,
        startedAtMs: null,
        startUncertaintyMs: null,
        startClockSource: null,
      },
    });

    expect(mockRemuxWebmToSeekable).toHaveBeenCalledWith(
      expect.any(Uint8Array),
      { preserveTimestamps: true },
    );
    expect(mockUpdateSet).toHaveBeenCalled();
    for (const [values] of mockUpdateSet.mock.calls) {
      expect(values).not.toHaveProperty("captureMetadataJson");
    }
  });

  it("writes a Motion take's capture metadata when a deferred verification marks it ready", async () => {
    const captureMetadata = {
      captureMode: "motion" as const,
      requestedFrameRate: 60,
      trackReportedFrameRate: 60,
      observedFrameRate: null,
      width: 1280,
      height: 720,
      startedAtMs: 1_790_000_000_000,
      startUncertaintyMs: 4,
      startClockSource: "media-recorder-start-event" as const,
    };
    const captureMetadataJson = JSON.stringify(captureMetadata);
    seedBufferedRecording();
    vi.mocked(fetch).mockResolvedValue(new Response("", { status: 500 }));

    await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
      captureMetadata,
    });

    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({ status: "processing", captureMetadataJson }),
    );
    const published = mockCompareAndSetManyAppState.mock.calls
      .map(
        ([operations]) =>
          operations as Array<{
            key: string;
            nextValue: Record<string, unknown>;
          }>,
      )
      .find((operations) =>
        operations.some(
          ({ key }) => key === "recording-media-verification-rec_1",
        ),
      );
    const publishedUploadState = published?.find(
      ({ key }) => key === "recording-upload-rec_1",
    )?.nextValue;
    expect(publishedUploadState).toEqual(
      expect.objectContaining({ captureMetadataJson }),
    );

    mockUpdateSet.mockClear();
    Object.assign(mockState.existingRecording, {
      status: "processing",
      videoUrl: publishedUploadState?.videoUrl,
    });
    mockState.selectRows = [[{ ...mockState.existingRecording }]];
    mockState.uploadState = publishedUploadState ?? null;
    const verification = {
      ...published?.find(
        ({ key }) => key === "recording-media-verification-rec_1",
      )?.nextValue,
      nextAttemptAt: new Date(Date.now() - 1_000).toISOString(),
      leaseUntil: null,
    };
    mockReadAppState.mockImplementation(async (key: string) => {
      if (key === "recording-upload-rec_1") return mockState.uploadState;
      if (key === "recording-media-verification-rec_1") return verification;
      return null;
    });
    mockUpdateReturning.mockResolvedValue([{ id: "rec_1" }]);
    vi.mocked(fetch).mockResolvedValue(
      new Response("ok", {
        status: 206,
        headers: { "content-range": "bytes 0-1/11" },
      }),
    );

    await finalizeRecording.run({
      id: "rec_1",
      mediaVerificationRetryAttempt: 1,
      uploadGenerationId: null,
    });

    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({ status: "ready", captureMetadataJson }),
    );
  });

  it("schedules durable verification when content-length exists without readable media bytes", async () => {
    const chunkKeys = seedBufferedRecording();
    vi.mocked(fetch).mockResolvedValue(
      new Response("", {
        status: 206,
        headers: { "content-length": "1024" },
      }),
    );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({
        status: "processing",
        verificationPending: true,
      }),
    );
    expect(mockUpdateSet).not.toHaveBeenCalledWith(
      expect.objectContaining({ status: "ready" }),
    );
    for (const key of chunkKeys) {
      expect(mockDeleteAppState).toHaveBeenCalledWith(key);
    }
  });

  it("accepts a readable provider generation that is smaller than the uploaded source", async () => {
    seedBufferedRecording();
    vi.mocked(fetch).mockResolvedValue(
      new Response("ok", {
        status: 206,
        headers: { "content-range": "bytes 0-1/2" },
      }),
    );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({
        status: "ready",
        sourceSizeBytes: 11,
        videoSizeBytes: 2,
      }),
    );
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({ status: "ready", videoSizeBytes: 2 }),
    );
    expect(mockUpdateSet).toHaveBeenCalledWith({ thumbnailStatus: "pending" });
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
      recordingId: "rec_1",
      kind: "thumbnail",
      requireAccepted: true,
    });
  });

  it("keeps verification pending when storage omits a determinate byte count", async () => {
    const chunkKeys = seedBufferedRecording();
    vi.mocked(fetch).mockResolvedValue(new Response("ok", { status: 206 }));

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({
        id: "rec_1",
        status: "processing",
        verificationPending: true,
      }),
    );
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(mockUpdateSet).not.toHaveBeenCalledWith(
      expect.objectContaining({ status: "ready" }),
    );
    expect(mockCompareAndSetManyAppState).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          key: "recording-upload-rec_1",
          nextValue: expect.objectContaining({
            pendingMediaVerification: true,
            mediaVerificationLastError: expect.stringMatching(/byte count/i),
          }),
        }),
      ]),
    );
    for (const key of chunkKeys) {
      expect(mockDeleteAppState).toHaveBeenCalledWith(key);
    }
  });

  it("does not retry a smaller readable provider generation", async () => {
    const chunkKeys = seedBufferedRecording();
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response("ok", {
          status: 206,
          headers: { "content-range": "bytes 0-1/2" },
        }),
      )
      .mockResolvedValueOnce(
        new Response("ok", {
          status: 206,
          headers: { "content-range": "bytes 0-1/11" },
        }),
      );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({ id: "rec_1", status: "ready" }),
    );
    expect(fetch).toHaveBeenCalledTimes(1);
    for (const key of chunkKeys) {
      expect(mockDeleteAppState).toHaveBeenCalledWith(key);
    }
  });

  it("only reads one probe chunk when a server ignores the range request", async () => {
    const chunkKeys = seedBufferedRecording();
    let reads = 0;
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        reads += 1;
        controller.enqueue(new TextEncoder().encode("ok"));
      },
      cancel() {
        cancelled = true;
      },
    });
    vi.mocked(fetch).mockResolvedValue(
      new Response(stream, {
        status: 200,
        headers: { "content-length": "11" },
      }),
    );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({
        id: "rec_1",
        status: "ready",
        sourceSizeBytes: 11,
      }),
    );
    expect(reads).toBe(1);
    expect(cancelled).toBe(true);
    for (const key of chunkKeys) {
      expect(mockDeleteAppState).toHaveBeenCalledWith(key);
    }
  });

  it("marks ready when media verification gets one 500 and then succeeds", async () => {
    const chunkKeys = seedBufferedRecording();
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response("", { status: 500 }))
      .mockResolvedValueOnce(
        new Response("ok", {
          status: 206,
          headers: { "content-range": "bytes 0-1/11" },
        }),
      );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({ id: "rec_1", status: "ready" }),
    );
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({ status: "ready" }),
    );
    for (const key of chunkKeys) {
      expect(mockDeleteAppState).toHaveBeenCalledWith(key);
    }
  });

  it("publishes a terminal media failure before surfacing meeting dispatch errors", async () => {
    mockState.existingRecording.status = "processing";
    mockState.existingRecording.uploadAttemptId = "attempt-1";
    mockState.uploadState = {
      recordingId: "rec_1",
      status: "processing",
      pendingMediaVerification: true,
      mediaVerificationAttempt: 9,
      uploadAttemptId: "attempt-1",
      uploadGenerationId: null,
      videoUrl: "https://cdn.example.com/rec_1",
      videoSizeBytes: 11,
      sourceSizeBytes: 11,
      videoFormat: "webm",
      durationMs: 1234,
      width: 1280,
      height: 720,
      hasAudio: true,
      hasCamera: false,
      mimeType: "video/webm",
    };
    mockState.selectRows = [[{ ...mockState.existingRecording }]];
    mockReadAppState.mockImplementation(async (key: string) => {
      if (key === "recording-upload-rec_1") return mockState.uploadState;
      if (key === "recording-media-verification-rec_1") {
        return {
          recordingId: "rec_1",
          status: "pending",
          completedAttempts: 9,
          nextAttemptAt: new Date(Date.now() - 1_000).toISOString(),
          leaseUntil: null,
          uploadAttemptId: "attempt-1",
          uploadGenerationId: null,
          browserSessionId: "browser-session-1",
          updatedAt: new Date(Date.now() - 2_000).toISOString(),
        };
      }
      return null;
    });
    mockCompareAndSetAppState.mockResolvedValue(true);
    const dispatchError = new Error("meeting finalization dispatch failed");
    mockReconcileMeetingOnRecordingFailed.mockRejectedValueOnce(dispatchError);
    mockUpdateReturning.mockResolvedValueOnce([
      { id: "rec_1", uploadAttemptId: "attempt-1" },
    ]);
    vi.mocked(fetch).mockResolvedValue(new Response("", { status: 500 }));

    await expect(
      finalizeRecording.run({
        id: "rec_1",
        mediaVerificationRetryAttempt: 10,
        uploadAttemptId: "attempt-1",
        uploadGenerationId: null,
      }),
    ).rejects.toBe(dispatchError);

    expect(mockCompareAndSetManyAppState).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          key: "recording-upload-rec_1",
          nextValue: expect.objectContaining({
            status: "failed",
            pendingMediaVerification: false,
          }),
        }),
      ]),
    );
    expect(mockWriteAppState).toHaveBeenCalledWith(
      "refresh-signal",
      expect.objectContaining({ ts: expect.any(Number) }),
    );
    expect(mockWriteAppState.mock.invocationCallOrder[0]).toBeLessThan(
      mockReconcileMeetingOnRecordingFailed.mock.invocationCallOrder[0],
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "clips_upload_blocking_failure",
      expect.objectContaining({
        stage: "media_verification",
        failure_code: "media_verification_failed",
        recording_attempt_id: "rec_1",
        upload_attempt_id: "attempt-1",
      }),
      { userId: "owner@example.com", sessionId: "browser-session-1" },
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_failed",
      expect.objectContaining({
        recording_attempt_id: "rec_1",
        upload_attempt_id: "attempt-1",
        recording_platform: "unknown",
        failure_code: "media_verification_failed",
      }),
      { userId: "owner@example.com", sessionId: "browser-session-1" },
    );
  });

  it.each([1, 10])(
    "does not persist stale media verification attempt %i after reset",
    async (retryAttempt) => {
      const oldRecording = {
        ...mockState.existingRecording,
        status: "processing",
        uploadAttemptId: "attempt-old",
        uploadGenerationId: "generation-old",
        videoUrl: "https://cdn.example.com/old-generation.webm",
      };
      mockState.existingRecording = oldRecording;
      mockState.uploadState = {
        recordingId: "rec_1",
        status: "processing",
        pendingMediaVerification: true,
        mediaVerificationAttempt: retryAttempt - 1,
        uploadAttemptId: "attempt-old",
        uploadGenerationId: "generation-old",
        videoUrl: oldRecording.videoUrl,
        videoSizeBytes: 11,
        sourceSizeBytes: 11,
        videoFormat: "webm",
        durationMs: 1234,
        width: 1280,
        height: 720,
        hasAudio: true,
        hasCamera: false,
        mimeType: "video/webm",
      };
      const marker = {
        recordingId: "rec_1",
        status: "pending",
        completedAttempts: retryAttempt - 1,
        nextAttemptAt: new Date(Date.now() - 1_000).toISOString(),
        leaseUntil: null,
        uploadAttemptId: "attempt-old",
        uploadGenerationId: "generation-old",
        updatedAt: new Date(Date.now() - 2_000).toISOString(),
      };
      mockState.selectRows = [
        [{ ...oldRecording }],
        [{ ...oldRecording }],
        [
          {
            status: "processing",
            uploadAttemptId: "attempt-new",
            uploadGenerationId: "generation-new",
            videoUrl: "https://cdn.example.com/new-generation.webm",
          },
        ],
      ];
      mockReadAppState.mockImplementation(async (key: string) => {
        if (key === "recording-upload-rec_1") return mockState.uploadState;
        if (key === "recording-media-verification-rec_1") return marker;
        return null;
      });
      mockUpdateReturning.mockResolvedValueOnce([]);

      let resolveFetch!: (response: Response) => void;
      let markFetchStarted!: () => void;
      const fetchStarted = new Promise<void>((resolve) => {
        markFetchStarted = resolve;
      });
      const fetchResponse = new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      });
      vi.mocked(fetch).mockImplementation(() => {
        markFetchStarted();
        return fetchResponse;
      });

      const verification = finalizeRecording.run({
        id: "rec_1",
        mediaVerificationRetryAttempt: retryAttempt,
        uploadAttemptId: "attempt-old",
        uploadGenerationId: "generation-old",
      });
      await fetchStarted;

      mockState.existingRecording = {
        ...oldRecording,
        uploadAttemptId: "attempt-new",
        uploadGenerationId: "generation-new",
        videoUrl: "https://cdn.example.com/new-generation.webm",
      };
      mockState.uploadState = {
        recordingId: "rec_1",
        status: "processing",
        uploadAttemptId: "attempt-new",
        uploadGenerationId: "generation-new",
        failureCode: "new_generation_failure",
      };
      resolveFetch(new Response("", { status: 404 }));

      await verification;

      expect(mockUpdateWhere).toHaveBeenCalledWith(
        expect.arrayContaining([
          { column: "recordings.uploadAttemptId", value: "attempt-old" },
          {
            column: "recordings.uploadGenerationId",
            value: "generation-old",
          },
        ]),
      );
      expect(mockCompareAndSetManyAppState).not.toHaveBeenCalled();
      expect(mockWriteAppState).not.toHaveBeenCalledWith(
        "recording-upload-rec_1",
        expect.anything(),
      );
      expect(mockTrack).not.toHaveBeenCalledWith(
        "clips_upload_blocking_failure",
        expect.anything(),
        expect.anything(),
      );
    },
  );

  it("publishes the received source bytes before any follow-up work can fail", async () => {
    seedBufferedRecording();
    mockUploadFile.mockResolvedValue({ url: "/api/uploads/rec_1/blob" });
    mockTrack.mockImplementation((event: string) => {
      if (event === "recording_ready") throw new Error("analytics down");
    });

    await finalizeRecording
      .run({ id: "rec_1", mimeType: "video/webm" })
      .catch(() => undefined);

    expect(mockWriteAppState).toHaveBeenCalledWith(
      "recording-upload-rec_1",
      expect.objectContaining({
        status: "ready",
        sourceSizeBytes: expect.any(Number),
      }),
    );
    mockTrack.mockReset();
  });

  it("surfaces a rejected ready-time meeting dispatch after publishing the recording", async () => {
    seedBufferedRecording();
    mockUploadFile.mockResolvedValue({ url: "/api/uploads/rec_1/blob" });
    mockReconcileMeetingOnRecordingReady.mockRejectedValueOnce(
      new Error("meeting worker dispatch unavailable"),
    );

    await expect(
      finalizeRecording.run({ id: "rec_1", mimeType: "video/webm" }),
    ).rejects.toThrow("meeting worker dispatch unavailable");

    expect(mockWriteAppState).toHaveBeenCalledWith(
      "recording-upload-rec_1",
      expect.objectContaining({ status: "ready" }),
    );
  });

  it("replays ready bookkeeping before retrying meeting dispatch for an already-ready recording", async () => {
    mockState.existingRecording.status = "ready";
    mockState.existingRecording.videoUrl = "/api/uploads/rec_1/blob";
    mockState.transcriptRows = [];
    mockDeleteAppState.mockResolvedValue(undefined);
    mockWriteAppState.mockResolvedValue(undefined);
    const assertReadyBookkeeping = () => {
      expect(mockWriteAppState).toHaveBeenCalledWith(
        "recording-upload-rec_1",
        expect.objectContaining({ status: "ready" }),
      );
      expect(mockInsertValues).toHaveBeenCalledWith(
        expect.objectContaining({ recordingId: "rec_1", status: "pending" }),
      );
      expect(mockDeleteAppState).toHaveBeenCalledWith(
        "recording-media-verification-rec_1",
      );
      expect(mockWriteAppState).toHaveBeenCalledWith(
        "refresh-signal",
        expect.any(Object),
      );
      expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith(
        expect.objectContaining({ recordingId: "rec_1", kind: "seekable" }),
      );
    };
    mockReconcileMeetingOnRecordingReady
      .mockImplementationOnce(async () => {
        assertReadyBookkeeping();
        throw new Error("meeting worker dispatch unavailable");
      })
      .mockImplementationOnce(async () => {
        assertReadyBookkeeping();
      });

    await expect(finalizeRecording.run({ id: "rec_1" })).rejects.toThrow(
      "meeting worker dispatch unavailable",
    );
    await expect(finalizeRecording.run({ id: "rec_1" })).resolves.toEqual(
      expect.objectContaining({ status: "ready" }),
    );
    expect(mockReconcileMeetingOnRecordingReady).toHaveBeenCalledWith(
      expect.objectContaining({ recordingId: "rec_1" }),
    );
    expect(mockReconcileMeetingOnRecordingReady).toHaveBeenCalledTimes(2);
    expect(
      mockDispatchPostFinalizeJob.mock.calls.filter(
        ([job]) => (job as { kind?: string }).kind === "transcript",
      ),
    ).toHaveLength(1);
  });

  it("does not dispatch another transcript while the existing request is fresh", async () => {
    mockState.existingRecording.status = "ready";
    mockState.existingRecording.videoUrl = "/api/uploads/rec_1/blob";
    mockState.transcriptRows = [
      {
        recordingId: "rec_1",
        status: "pending",
        updatedAt: new Date().toISOString(),
        fullText: "",
        source: null,
      },
    ];
    mockDeleteAppState.mockResolvedValue(undefined);
    mockWriteAppState.mockResolvedValue(undefined);

    await finalizeRecording.run({ id: "rec_1" });

    expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalledWith(
      expect.objectContaining({ kind: "transcript" }),
    );
  });

  it("reclaims a failed transcript request when ready bookkeeping replays", async () => {
    mockState.existingRecording.status = "ready";
    mockState.existingRecording.videoUrl = "/api/uploads/rec_1/blob";
    mockState.transcriptRows = [
      {
        recordingId: "rec_1",
        status: "failed",
        updatedAt: new Date(Date.now() - 60_000).toISOString(),
        fullText: "",
        source: null,
      },
    ];
    mockDeleteAppState.mockResolvedValue(undefined);
    mockWriteAppState.mockResolvedValue(undefined);

    await finalizeRecording.run({ id: "rec_1" });

    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({ status: "pending", failureReason: null }),
    );
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "rec_1",
        kind: "transcript",
        requireAccepted: true,
      }),
    );
  });

  it("records NO_AUDIO_SAVED without dispatching transcription when finalized recording has no audio", async () => {
    mockState.existingRecording.status = "ready";
    mockState.existingRecording.videoUrl = "/api/uploads/rec_1/blob";
    mockState.existingRecording.hasAudio = false;
    mockState.transcriptRows = [];
    mockDeleteAppState.mockResolvedValue(undefined);
    mockWriteAppState.mockResolvedValue(undefined);

    await finalizeRecording.run({ id: "rec_1" });

    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "rec_1",
        status: "failed",
      }),
    );
    expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalledWith(
      expect.objectContaining({ kind: "transcript" }),
    );
  });

  it("marks the pending transcript failed when durable transcript dispatch rejects", async () => {
    mockState.existingRecording.status = "ready";
    mockState.existingRecording.videoUrl = "/api/uploads/rec_1/blob";
    mockState.existingRecording.hasAudio = true;
    mockState.transcriptRows = [];
    mockDeleteAppState.mockResolvedValue(undefined);
    mockWriteAppState.mockResolvedValue(undefined);
    mockDispatchPostFinalizeJob.mockImplementation(
      async (arg: { kind?: string }) => {
        if (arg.kind === "transcript") {
          throw new Error("Post-finalize transcript worker returned HTTP 502");
        }
      },
    );

    try {
      await finalizeRecording.run({ id: "rec_1" });
    } finally {
      mockDispatchPostFinalizeJob.mockResolvedValue(undefined);
    }

    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
      }),
    );
  });

  it("completes ready bookkeeping when another finalizer wins the ready transition", async () => {
    seedBufferedRecording();
    mockState.transcriptRows = [];
    mockUploadFile.mockResolvedValue({ url: "/api/uploads/rec_1/blob" });
    mockUpdateReturning
      .mockResolvedValueOnce([{ id: "rec_1" }])
      .mockResolvedValueOnce([]);
    mockState.selectRows[2] = [
      {
        status: "ready",
        uploadAttemptId: null,
        uploadGenerationId: null,
      },
    ];
    mockReconcileMeetingOnRecordingReady.mockImplementationOnce(async () => {
      expect(mockWriteAppState).toHaveBeenCalledWith(
        "recording-upload-rec_1",
        expect.objectContaining({ status: "ready" }),
      );
      expect(mockInsertValues).toHaveBeenCalledWith(
        expect.objectContaining({ recordingId: "rec_1", status: "pending" }),
      );
      expect(mockDeleteAppState).toHaveBeenCalledWith(
        "recording-media-verification-rec_1",
      );
    });

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(expect.objectContaining({ status: "ready" }));
    expect(mockReconcileMeetingOnRecordingReady).toHaveBeenCalledOnce();
  });

  it("skips verification for app-relative dev media URLs", async () => {
    const chunkKeys = seedBufferedRecording();
    mockUploadFile.mockResolvedValue({ url: "/api/uploads/rec_1/blob" });

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({
        id: "rec_1",
        status: "ready",
        videoUrl: "/api/uploads/rec_1/blob",
      }),
    );
    expect(fetch).not.toHaveBeenCalled();
    for (const key of chunkKeys) {
      expect(mockDeleteAppState).toHaveBeenCalledWith(key);
    }
  });

  it("creates the pending transcript row without failing when an import created it first", async () => {
    seedBufferedRecording();
    mockUploadFile.mockResolvedValue({ url: "/api/uploads/rec_1/blob" });
    mockState.transcriptRows = [];

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(expect.objectContaining({ status: "ready" }));
    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({ recordingId: "rec_1", status: "pending" }),
    );
    expect(mockInsertOnConflictDoNothing).toHaveBeenCalledWith({
      target: "recordingTranscripts.recordingId",
    });
  });

  it("records the setup-needed failure instead of a pending row when no Builder credential is connected", async () => {
    const { resolveHasBuilderGatewayCredential } =
      await import("@agent-native/core/server");
    vi.mocked(resolveHasBuilderGatewayCredential).mockResolvedValueOnce(false);
    seedBufferedRecording();
    mockUploadFile.mockResolvedValue({ url: "/api/uploads/rec_1/blob" });
    mockState.transcriptRows = [];

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(expect.objectContaining({ status: "ready" }));
    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({ recordingId: "rec_1", status: "failed" }),
    );
    expect(mockInsertValues).not.toHaveBeenCalledWith(
      expect.objectContaining({ recordingId: "rec_1", status: "pending" }),
    );
    expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalledWith(
      expect.objectContaining({ kind: "transcript" }),
    );
  });

  it("queues the transcript job behind a pending row when the Builder credential lookup is unavailable", async () => {
    const { resolveHasBuilderGatewayCredential, BuilderCredentialLookupError } =
      await import("@agent-native/core/server");
    vi.mocked(resolveHasBuilderGatewayCredential).mockRejectedValueOnce(
      new BuilderCredentialLookupError(),
    );
    seedBufferedRecording();
    mockUploadFile.mockResolvedValue({ url: "/api/uploads/rec_1/blob" });
    mockState.transcriptRows = [];

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(expect.objectContaining({ status: "ready" }));
    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({ recordingId: "rec_1", status: "pending" }),
    );
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith(
      expect.objectContaining({ recordingId: "rec_1", kind: "transcript" }),
    );
  });

  it("fails finalization on an unexpected credential error", async () => {
    const { resolveHasBuilderGatewayCredential } =
      await import("@agent-native/core/server");
    vi.mocked(resolveHasBuilderGatewayCredential).mockRejectedValueOnce(
      new Error("unexpected"),
    );
    seedBufferedRecording();
    mockUploadFile.mockResolvedValue({ url: "/api/uploads/rec_1/blob" });
    mockState.transcriptRows = [];

    await expect(
      finalizeRecording.run({ id: "rec_1", mimeType: "video/webm" }),
    ).rejects.toThrow("unexpected");
  });

  it("parks a recording waiting for storage on a days-long lease", async () => {
    seedBufferedRecording();
    mockUploadFile.mockResolvedValue(null);
    const before = Date.now();

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({ id: "rec_1", status: "waiting_storage" }),
    );
    const parked = mockUpdateSet.mock.calls
      .map(([values]) => values as Record<string, unknown>)
      .find((values) => values.failureReason === "Storage required");
    expect(parked).toMatchObject({ status: "uploading" });
    expect(
      Date.parse(String(parked?.uploadLeaseExpiresAt)) - before,
    ).toBeGreaterThanOrEqual(WAITING_STORAGE_LEASE_MS);
    const waitingStorageOperations = mockCompareAndSetManyAppState.mock.calls
      .map(([operations]) => operations as Array<Record<string, unknown>>)
      .find((operations) =>
        operations.some(
          (operation) =>
            operation.key === "recording-upload-rec_1" &&
            (operation.nextValue as Record<string, unknown> | undefined)
              ?.status === "waiting_storage",
        ),
      );
    expect(waitingStorageOperations).toHaveLength(1);
  });

  it("clears an existing media verification marker when storage is unavailable", async () => {
    const marker = { recordingId: "rec_1", status: "pending" };
    seedBufferedRecording();
    const readBufferedState = mockReadAppState.getMockImplementation();
    mockReadAppState.mockImplementation(async (key: string) => {
      if (key === "recording-media-verification-rec_1") return marker;
      return (await readBufferedState?.(key)) ?? null;
    });
    mockUploadFile.mockResolvedValue(null);

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(result).toEqual(
      expect.objectContaining({ id: "rec_1", status: "waiting_storage" }),
    );
    const waitingStorageOperations = mockCompareAndSetManyAppState.mock.calls
      .map(([operations]) => operations as Array<Record<string, unknown>>)
      .find((operations) =>
        operations.some(
          (operation) =>
            operation.key === "recording-upload-rec_1" &&
            (operation.nextValue as Record<string, unknown> | undefined)
              ?.status === "waiting_storage",
        ),
      );
    expect(waitingStorageOperations).toHaveLength(2);
    expect(waitingStorageOperations?.[1]).toEqual({
      key: "recording-media-verification-rec_1",
      expectedValue: marker,
      nextValue: null,
    });
  });

  it("claims a due durable verification before promoting the recording", async () => {
    const marker = {
      recordingId: "rec_1",
      status: "pending",
      completedAttempts: 0,
      nextAttemptAt: new Date(Date.now() - 1_000).toISOString(),
      leaseUntil: null,
      browserSessionId: "browser-session-1",
      updatedAt: new Date(Date.now() - 2_000).toISOString(),
    };
    mockState.uploadState = {
      pendingMediaVerification: true,
      mediaVerificationAttempt: 0,
      mediaVerificationNextAttemptAt: "2026-10-16T17:00:00.000Z",
      mediaVerificationLastError: "previous verification failure",
      videoUrl: "https://cdn.example.com/rec_1",
      videoSizeBytes: 11,
      sourceSizeBytes: 11,
      videoFormat: "webm",
      durationMs: 1234,
      width: 1280,
      height: 720,
      hasAudio: true,
      hasCamera: false,
      mimeType: "video/webm",
    };
    mockState.selectRows = [
      [
        {
          ...mockState.existingRecording,
          status: "processing",
          videoUrl: "https://cdn.example.com/rec_1",
        },
      ],
      [
        {
          status: "processing",
          videoUrl: "https://cdn.example.com/rec_1",
        },
      ],
      [],
    ];
    mockReadAppState.mockImplementation(async (key: string) => {
      if (key === "recording-upload-rec_1") return mockState.uploadState;
      if (key === "recording-media-verification-rec_1") return marker;
      return null;
    });
    vi.mocked(fetch).mockResolvedValue(
      new Response("ok", {
        status: 206,
        headers: { "content-range": "bytes 0-1/11" },
      }),
    );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mediaVerificationRetryAttempt: 1,
    });

    expect(result).toEqual(expect.objectContaining({ status: "ready" }));
    const readyUploadWrite = mockWriteAppState.mock.calls.find(
      ([key, value]) =>
        key === "recording-upload-rec_1" &&
        (value as Record<string, unknown>).status === "ready",
    )?.[1] as Record<string, unknown> | undefined;
    expect(readyUploadWrite).toMatchObject({
      status: "ready",
      pendingMediaVerification: false,
    });
    expect(readyUploadWrite).not.toHaveProperty("mediaVerificationAttempt");
    expect(readyUploadWrite).not.toHaveProperty(
      "mediaVerificationNextAttemptAt",
    );
    expect(readyUploadWrite).not.toHaveProperty("mediaVerificationLastError");
    expect(mockCompareAndSetAppState).toHaveBeenCalledWith(
      "recording-media-verification-rec_1",
      marker,
      expect.objectContaining({
        status: "leased",
        leaseUntil: expect.any(String),
      }),
    );
    expect(mockDeleteAppState).toHaveBeenCalledWith(
      "recording-media-verification-rec_1",
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_ready",
      expect.any(Object),
      { userId: "owner@example.com", sessionId: "browser-session-1" },
    );
  });

  it("leaves a duplicate durable worker pending when it loses the lease", async () => {
    const marker = {
      recordingId: "rec_1",
      status: "pending",
      completedAttempts: 0,
      nextAttemptAt: new Date(Date.now() - 1_000).toISOString(),
      leaseUntil: null,
      updatedAt: new Date(Date.now() - 2_000).toISOString(),
    };
    mockState.uploadState = {
      pendingMediaVerification: true,
      mediaVerificationAttempt: 0,
      videoUrl: "https://cdn.example.com/rec_1",
      videoSizeBytes: 11,
      sourceSizeBytes: 11,
      videoFormat: "webm",
      durationMs: 1234,
    };
    mockState.selectRows = [
      [
        {
          ...mockState.existingRecording,
          status: "processing",
          videoUrl: "https://cdn.example.com/rec_1",
        },
      ],
    ];
    mockReadAppState.mockImplementation(async (key: string) => {
      if (key === "recording-upload-rec_1") return mockState.uploadState;
      if (key === "recording-media-verification-rec_1") return marker;
      return null;
    });
    mockCompareAndSetAppState.mockResolvedValue(false);

    const result = await finalizeRecording.run({
      id: "rec_1",
      mediaVerificationRetryAttempt: 1,
    });

    expect(result).toEqual(
      expect.objectContaining({
        status: "processing",
        verificationPending: true,
      }),
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("finalize-recording resumable recovery", () => {
  it("fails a confirmed empty hosted session before releasing its allowance", async () => {
    vi.clearAllMocks();
    const { getResumableSession } =
      await import("../server/lib/resumable-session.js");
    const { resolveResumableUploadProvider } =
      await import("../server/lib/resumable-upload-provider.js");
    const abortSession = vi.fn(async () => undefined);
    vi.mocked(getResumableSession).mockResolvedValue({
      providerId: "clips-hosted",
      sessionId: "hosted-empty-upload",
      meta: { filename: "rec_1.webm", objectKey: "clips/rec_1.webm" },
      bytesUploaded: 0,
    });
    vi.mocked(resolveResumableUploadProvider).mockResolvedValue({
      id: "clips-hosted",
      name: "Hosted Clips storage",
      isConfigured: () => true,
      upload: vi.fn(),
      resumable: {
        startSession: vi.fn(),
        relayChunk: vi.fn(),
        completeSession: vi.fn(),
        abortSession,
      },
    });
    mockState.existingRecording = {
      ...mockState.existingRecording,
      status: "uploading",
      storageMode: "hosted",
      uploadGenerationId: null,
    };
    mockState.uploadState = { status: "uploading", mimeType: "video/webm" };
    mockReadAppState.mockImplementation(async (key: string) =>
      key === "recording-upload-rec_1" ? mockState.uploadState : null,
    );

    await expect(finalizeRecording.run({ id: "rec_1" })).rejects.toThrow(
      "Upload completion failed: Recording upload contained no video bytes",
    );

    expect(abortSession).toHaveBeenCalledOnce();
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        failureCode: "empty_upload",
      }),
    );
    expect(mockCompareAndSetAppState).toHaveBeenCalledWith(
      "recording-upload-rec_1",
      mockState.uploadState,
      expect.objectContaining({
        status: "failed",
        retryableInterruption: true,
      }),
    );
    expect(mockMarkHostedCleanupConfirmed).toHaveBeenCalledWith(
      "rec_1",
      "owner@example.com",
    );
    expect(
      mockReleaseHostedClipRecording.mock.invocationCallOrder[0],
    ).toBeGreaterThan(
      mockMarkHostedCleanupConfirmed.mock.invocationCallOrder[0]!,
    );
    mockState.existingRecording.status = "uploading";
    mockState.existingRecording.storageMode = null;
    mockState.existingRecording.failureCode = null;
    mockState.existingRecording.uploadAttemptId = null;
    mockState.existingRecording.uploadGenerationId = null;
  });

  it("retries a stored-but-unservable completion and retires its session after persistence", async () => {
    vi.clearAllMocks();
    mockState.existingRecording.storageMode = null;
    const { deleteResumableSession, getResumableSession } =
      await import("../server/lib/resumable-session.js");
    const { resolveResumableUploadProvider } =
      await import("../server/lib/resumable-upload-provider.js");
    const completeSession = vi.fn(async () => "https://cdn.example.com/rec_1");
    vi.mocked(getResumableSession).mockResolvedValue({
      providerId: "s3",
      sessionId: "upload-example",
      meta: {
        filename: "rec_1.webm",
        objectKey: "clips/rec_1.webm",
      },
      bytesUploaded: 3,
    });
    vi.mocked(resolveResumableUploadProvider).mockResolvedValue({
      id: "s3",
      name: "S3",
      isConfigured: () => true,
      upload: vi.fn(),
      resumable: {
        startSession: vi.fn(),
        relayChunk: vi.fn(),
        completeSession,
      },
    });
    mockState.uploadState = {
      mimeType: "video/webm",
      durationMs: 1234,
      width: 1280,
      height: 720,
      hasAudio: true,
      hasCamera: false,
    };
    mockState.selectRows = [
      [
        {
          ...mockState.existingRecording,
          status: "failed",
          failureReason:
            "Upload was stored-but-unservable: media URL timed out",
        },
      ],
      [
        {
          status: "processing",
          uploadAttemptId: null,
          uploadGenerationId: null,
        },
      ],
      [],
    ];
    mockReadAppState.mockImplementation(async (key: string) =>
      key === "recording-upload-rec_1" ? mockState.uploadState : null,
    );
    mockWriteAppState.mockResolvedValue(undefined);
    mockUpdateWhere.mockImplementation(() => ({
      returning: mockUpdateReturning,
    }));
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("ok", {
            status: 206,
            headers: { "content-range": "bytes 0-1/3" },
          }),
      ),
    );

    const result = await finalizeRecording.run({
      id: "rec_1",
      mimeType: "video/webm",
    });

    expect(completeSession).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: "upload-example" }),
      "rec_1.webm",
      { stableUrl: true, recordAsset: false },
    );
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "processing",
        failureReason: null,
      }),
    );
    expect(mockCompareAndSetAppState).toHaveBeenCalledWith(
      "recording-upload-rec_1",
      mockState.uploadState,
      expect.objectContaining({ status: "processing" }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        id: "rec_1",
        status: "ready",
        videoUrl: "https://cdn.example.com/rec_1",
      }),
    );
    expect(deleteResumableSession).toHaveBeenCalledWith("rec_1", null);
  });

  it("does not overwrite app state when cancellation wins recovery publication", async () => {
    const { getResumableSession } =
      await import("../server/lib/resumable-session.js");
    vi.mocked(getResumableSession).mockResolvedValue({
      providerId: "s3",
      sessionId: "upload-example",
      meta: { filename: "rec_1.webm", objectKey: "clips/rec_1.webm" },
      bytesUploaded: 3,
    });
    const failed = {
      ...mockState.existingRecording,
      status: "failed",
      failureReason: "Upload was stored-but-unservable: media URL timed out",
    };
    mockState.existingRecording.status = "failed";
    mockState.uploadState = {
      status: "failed",
      failureReason: failed.failureReason,
    };
    mockState.selectRows = [
      [failed],
      [
        {
          status: "processing",
          uploadAttemptId: null,
          uploadGenerationId: null,
        },
      ],
    ];
    mockReadAppState.mockImplementation(async (key: string) =>
      key === "recording-upload-rec_1" ? mockState.uploadState : null,
    );
    mockUpdateWhere.mockImplementation(() => ({
      returning: mockUpdateReturning,
    }));
    mockCompareAndSetAppState.mockResolvedValue(false);

    await expect(
      finalizeRecording.run({ id: "rec_1", mimeType: "video/webm" }),
    ).rejects.toThrow("Upload changed before finalize state was published");

    expect(mockCompareAndSetAppState).toHaveBeenCalledWith(
      "recording-upload-rec_1",
      mockState.uploadState,
      expect.objectContaining({ status: "processing" }),
    );
    expect(mockWriteAppState).not.toHaveBeenCalledWith(
      "recording-upload-rec_1",
      expect.objectContaining({ status: "processing" }),
    );
  });

  it("does not publish recovery state after cancellation wins the database race", async () => {
    const { getResumableSession } =
      await import("../server/lib/resumable-session.js");
    vi.mocked(getResumableSession).mockResolvedValue({
      providerId: "s3",
      sessionId: "upload-example",
      meta: { filename: "rec_1.webm", objectKey: "clips/rec_1.webm" },
      bytesUploaded: 3,
    });
    const failureReason =
      "Upload was stored-but-unservable: media URL timed out";
    const failed = {
      ...mockState.existingRecording,
      status: "failed",
      uploadAttemptId: null,
      uploadGenerationId: null,
      failureReason,
    };
    mockState.existingRecording = failed;
    mockState.uploadState = { status: "failed", failureReason };
    mockState.selectRows = [
      [failed],
      [
        {
          status: "failed",
          uploadAttemptId: null,
          uploadGenerationId: null,
        },
      ],
    ];
    mockReadAppState.mockImplementation(async (key: string) =>
      key === "recording-upload-rec_1" ? mockState.uploadState : null,
    );
    mockCompareAndSetAppState.mockClear();

    await expect(
      finalizeRecording.run({ id: "rec_1", mimeType: "video/webm" }),
    ).rejects.toThrow("Upload changed before finalize state was published");

    expect(mockCompareAndSetAppState).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalledWith(
      "recording-upload-rec_1",
      expect.objectContaining({ status: "processing" }),
    );
  });

  it("aborts the provider session and preserves the real completion error", async () => {
    vi.clearAllMocks();
    mockState.existingRecording.storageMode = null;
    const { deleteResumableSession, getResumableSession } =
      await import("../server/lib/resumable-session.js");
    const { resolveResumableUploadProvider } =
      await import("../server/lib/resumable-upload-provider.js");
    const completeSession = vi.fn(async () => {
      throw new Error("S3 CompleteMultipartUpload failed (500): R2 failure");
    });
    const abortSession = vi.fn(async () => undefined);
    vi.mocked(getResumableSession).mockResolvedValue({
      providerId: "s3",
      sessionId: "upload-failed",
      meta: {
        filename: "rec_1.webm",
        objectKey: "clips/rec_1.webm",
      },
      bytesUploaded: 157_500_000,
    });
    vi.mocked(resolveResumableUploadProvider).mockResolvedValue({
      id: "s3",
      name: "S3",
      isConfigured: () => true,
      upload: vi.fn(),
      resumable: {
        startSession: vi.fn(),
        relayChunk: vi.fn(),
        completeSession,
        abortSession,
      },
    });
    mockState.uploadState = {
      mimeType: "video/webm",
      durationMs: 1234,
      width: 1280,
      height: 720,
      hasAudio: true,
      hasCamera: false,
    };
    mockState.existingRecording.status = "uploading";
    mockState.existingRecording.uploadGenerationId = null;
    mockState.selectRows = [];
    mockState.transcriptRows = null;
    mockReadAppState.mockImplementation(async (key: string) =>
      key === "recording-upload-rec_1" ? mockState.uploadState : null,
    );
    mockUpdateWhere.mockImplementation(() => ({
      returning: mockUpdateReturning,
    }));

    await expect(
      finalizeRecording.run({
        id: "rec_1",
        mimeType: "video/webm",
      }),
    ).rejects.toThrow(
      "Upload completion failed: S3 CompleteMultipartUpload failed (500): R2 failure",
    );

    expect(abortSession).toHaveBeenCalledWith({
      sessionId: "upload-failed",
      meta: {
        filename: "rec_1.webm",
        objectKey: "clips/rec_1.webm",
      },
    });
    expect(deleteResumableSession).toHaveBeenCalledWith("rec_1", null);
  });

  it("retains hosted reservation state after an ambiguous completion error", async () => {
    vi.clearAllMocks();
    const { deleteResumableSession, getResumableSession } =
      await import("../server/lib/resumable-session.js");
    const { resolveResumableUploadProvider } =
      await import("../server/lib/resumable-upload-provider.js");
    const completeSession = vi.fn(async () => {
      throw new Error("S3 CompleteMultipartUpload failed (500): R2 failure");
    });
    const abortSession = vi.fn(async () => undefined);
    vi.mocked(getResumableSession).mockResolvedValue({
      providerId: "clips-hosted",
      sessionId: "hosted-upload-failed",
      meta: {
        filename: "rec_1.webm",
        objectKey: "clips/rec_1.webm",
      },
      bytesUploaded: 157_500_000,
    });
    vi.mocked(resolveResumableUploadProvider).mockResolvedValue({
      id: "clips-hosted",
      name: "Hosted Clips storage",
      isConfigured: () => true,
      upload: vi.fn(),
      resumable: {
        startSession: vi.fn(),
        relayChunk: vi.fn(),
        completeSession,
        abortSession,
      },
    });
    mockState.uploadState = {
      mimeType: "video/webm",
      durationMs: 1234,
      width: 1280,
      height: 720,
      hasAudio: true,
      hasCamera: false,
    };
    mockState.existingRecording = {
      ...mockState.existingRecording,
      status: "uploading",
      storageMode: "hosted",
      uploadGenerationId: null,
    };
    mockState.selectRows = [];
    mockReadAppState.mockImplementation(async (key: string) =>
      key === "recording-upload-rec_1" ? mockState.uploadState : null,
    );
    mockUpdateWhere.mockImplementation(() => ({
      returning: mockUpdateReturning,
    }));

    await expect(
      finalizeRecording.run({ id: "rec_1", mimeType: "video/webm" }),
    ).rejects.toThrow(
      "Upload completion failed: S3 CompleteMultipartUpload failed (500): R2 failure",
    );

    expect(abortSession).toHaveBeenCalledWith({
      sessionId: "hosted-upload-failed",
      meta: { filename: "rec_1.webm", objectKey: "clips/rec_1.webm" },
    });
    expect(deleteResumableSession).not.toHaveBeenCalled();
    expect(mockDeleteS3ObjectByUrl).not.toHaveBeenCalled();
    expect(mockReleaseHostedClipRecording).not.toHaveBeenCalled();
  });

  it("persists and reports hosted provider auth failures during completion", async () => {
    vi.clearAllMocks();
    const { deleteResumableSession, getResumableSession } =
      await import("../server/lib/resumable-session.js");
    const { resolveResumableUploadProvider } =
      await import("../server/lib/resumable-upload-provider.js");
    const completeSession = vi.fn(async () => {
      throw Object.assign(new Error("provider denied multipart completion"), {
        statusCode: 403,
      });
    });
    vi.mocked(getResumableSession).mockResolvedValue({
      providerId: "clips-hosted",
      sessionId: "hosted-upload-denied",
      meta: {
        filename: "rec_1.webm",
        objectKey: "clips/rec_1.webm",
      },
      bytesUploaded: 157_500_000,
    });
    vi.mocked(resolveResumableUploadProvider).mockResolvedValue({
      id: "clips-hosted",
      name: "Hosted Clips storage",
      isConfigured: () => true,
      upload: vi.fn(),
      resumable: {
        startSession: vi.fn(),
        relayChunk: vi.fn(),
        completeSession,
        abortSession: vi.fn(async () => undefined),
      },
    });
    mockState.uploadState = {
      mimeType: "video/webm",
      durationMs: 1234,
      width: 1280,
      height: 720,
      hasAudio: true,
      hasCamera: false,
    };
    mockState.existingRecording = {
      ...mockState.existingRecording,
      status: "uploading",
      storageMode: "hosted",
      uploadGenerationId: null,
    };
    mockState.selectRows = [];
    mockReadAppState.mockImplementation(async (key: string) =>
      key === "recording-upload-rec_1" ? mockState.uploadState : null,
    );
    mockUpdateWhere.mockImplementation(() => ({
      returning: mockUpdateReturning,
    }));

    await expect(
      finalizeRecording.run({ id: "rec_1", mimeType: "video/webm" }),
    ).rejects.toMatchObject({
      errorCode: "hosted_storage_unavailable",
      statusCode: 503,
      message:
        "Clips hosted storage is temporarily unavailable. Try again later.",
    });

    expect(mockUpdateSet).toHaveBeenCalledWith(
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
    expect(deleteResumableSession).not.toHaveBeenCalled();
    expect(mockReleaseHostedClipRecording).not.toHaveBeenCalled();
  });
});
vi.mock("../server/lib/recording-media-lifecycle.js", () => ({
  beginMediaProduction: vi.fn(async () => "fake-producer"),
  finishMediaProduction: vi.fn(async () => undefined),
  withRecordingMediaProduction: async (
    _input: unknown,
    produce: () => Promise<unknown>,
  ) => produce(),
}));
