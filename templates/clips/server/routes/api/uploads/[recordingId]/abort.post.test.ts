import type { H3Event } from "h3";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockWriteAppState = vi.hoisted(() => vi.fn());
const mockReadAppState = vi.hoisted(() => vi.fn());
const mockCompareAndSetManyAppState = vi.hoisted(() => vi.fn());
const mockCompareAndSetAppState = vi.hoisted(() => vi.fn());
const mockTrack = vi.hoisted(() => vi.fn());
const mockDeleteRecordingChunks = vi.hoisted(() => vi.fn());
const mockGetRouterParam = vi.hoisted(() => vi.fn());
const mockReadBody = vi.hoisted(() => vi.fn());
const mockSetResponseStatus = vi.hoisted(() => vi.fn());
const mockGetEventOwnerContext = vi.hoisted(() => vi.fn());
const mockOwnerEmailMatches = vi.hoisted(() => vi.fn());
const mockDeleteResumableSession = vi.hoisted(() => vi.fn());
const mockGetResumableSession = vi.hoisted(() => vi.fn());
const mockAbortSession = vi.hoisted(() => vi.fn());
const mockResolveResumableUploadProvider = vi.hoisted(() => vi.fn());
const mockReconcileMeetingOnRecordingFailed = vi.hoisted(() => vi.fn());
const mockDeleteStoredMediaUrl = vi.hoisted(() => vi.fn());
const mockReleaseHostedClipRecording = vi.hoisted(() => vi.fn());
const mockDiscardTrackUploads = vi.hoisted(() => vi.fn());
const mockUpdateSets = vi.hoisted(() => [] as Record<string, unknown>[]);
const mockEqCalls = vi.hoisted(() => [] as unknown[][]);
const mockUpdateRows = vi.hoisted(() => ({
  rows: [{ id: "rec-1" }] as Array<{
    id: string;
    uploadGenerationId?: string;
  }>,
}));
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
      returning: vi.fn(async () => mockUpdateRows.rows),
    };
    return builder;
  }),
}));

vi.mock("../../../../lib/recording-state-org.js", () => ({
  recordingStateOrgId: async (
    _recordingId: string,
    _ownerEmail: string,
    requestOrgId: string | undefined,
  ) => requestOrgId,
}));

vi.mock("@agent-native/core/application-state", () => ({
  compareAndSetAppState: (...args: unknown[]) =>
    mockCompareAndSetAppState(...args),
  compareAndSetManyAppState: (...args: unknown[]) =>
    mockCompareAndSetManyAppState(...args),
  readAppState: (...args: unknown[]) => mockReadAppState(...args),
  writeAppState: (...args: unknown[]) => mockWriteAppState(...args),
}));

vi.mock("@agent-native/core/server", () => ({
  runWithRequestContext: (_ctx: unknown, fn: () => unknown) => fn(),
}));

vi.mock("@agent-native/core/tracking", () => ({
  track: (...args: unknown[]) => mockTrack(...args),
}));

vi.mock("drizzle-orm", () => ({
  and: vi.fn(() => "and"),
  eq: (...args: unknown[]) => {
    mockEqCalls.push(args);
    return "eq";
  },
  isNull: vi.fn(() => "is-null"),
  sql: (...args: unknown[]) => args,
}));

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getRouterParam: (...args: unknown[]) => mockGetRouterParam(...args),
  readBody: (...args: unknown[]) => mockReadBody(...args),
  setResponseStatus: (...args: unknown[]) => mockSetResponseStatus(...args),
}));

vi.mock("../../../../db/index.js", () => ({
  getDb: () => mockDb,
  schema: {
    recordings: {
      id: "recordings.id",
      ownerEmail: "recordings.ownerEmail",
      status: "recordings.status",
      videoUrl: "recordings.videoUrl",
      failureReason: "recordings.failureReason",
      uploadAttemptId: "recordings.uploadAttemptId",
      uploadGenerationId: "recordings.uploadGenerationId",
      storageMode: "recordings.storageMode",
    },
  },
}));

vi.mock("../../../../lib/recording-media-cleanup.js", () => ({
  deleteStoredMediaUrl: (...args: unknown[]) =>
    mockDeleteStoredMediaUrl(...args),
}));

vi.mock("../../../../lib/video-storage.js", () => ({
  releaseHostedClipRecording: (...args: unknown[]) =>
    mockReleaseHostedClipRecording(...args),
}));

vi.mock("../../../../lib/recordings.js", () => ({
  getEventOwnerContext: (...args: unknown[]) =>
    mockGetEventOwnerContext(...args),
  ownerEmailMatches: (...args: unknown[]) => mockOwnerEmailMatches(...args),
}));
vi.mock("../../../../lib/reconcile-meeting-on-finalize.js", () => ({
  reconcileMeetingOnRecordingFailed: (...args: unknown[]) =>
    mockReconcileMeetingOnRecordingFailed(...args),
}));

vi.mock("../../../../lib/upload-lease.js", () => ({
  isParkedForStorage: (row: {
    status: string;
    failureReason?: string | null;
  }) => row.status === "uploading" && Boolean(row.failureReason),
}));

vi.mock("../../../../lib/recording-upload-state.js", () => ({
  deleteRecordingChunks: (...args: unknown[]) =>
    mockDeleteRecordingChunks(...args),
}));

vi.mock("../../../../lib/resumable-session.js", () => ({
  deleteResumableSession: (...args: unknown[]) =>
    mockDeleteResumableSession(...args),
  getResumableSession: (...args: unknown[]) => mockGetResumableSession(...args),
}));

vi.mock("../../../../lib/recording-tracks.js", () => ({
  discardTrackUploads: (...args: unknown[]) => mockDiscardTrackUploads(...args),
}));

vi.mock("../../../../lib/resumable-upload-provider.js", () => ({
  resolveResumableUploadProvider: (...args: unknown[]) =>
    mockResolveResumableUploadProvider(...args),
}));

import handler, { handleAbortRecordingUpload } from "./abort.post";

describe("/api/uploads/:recordingId/abort route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "failed",
        videoUrl: null,
        failureReason: "Upload was stored-but-unservable: media URL timed out",
      },
    ];
    mockUpdateSets.length = 0;
    mockEqCalls.length = 0;
    mockUpdateRows.rows = [{ id: "rec-1" }];
    mockGetRouterParam.mockReturnValue("rec-1");
    mockReadBody.mockResolvedValue({
      reason: "Upload was stored-but-unservable: media URL timed out",
    });
    mockGetEventOwnerContext.mockResolvedValue({
      userEmail: "owner@example.com",
      orgId: "org-1",
    });
    mockOwnerEmailMatches.mockReturnValue("owner-match");
    mockDeleteRecordingChunks.mockResolvedValue(2);
    mockCompareAndSetManyAppState.mockResolvedValue(true);
    mockCompareAndSetAppState.mockResolvedValue(true);
    mockDeleteResumableSession.mockResolvedValue(undefined);
    mockGetResumableSession.mockResolvedValue(null);
    mockAbortSession.mockResolvedValue(undefined);
    mockDeleteStoredMediaUrl.mockResolvedValue(false);
    mockReleaseHostedClipRecording.mockResolvedValue({ ok: true });
    mockDiscardTrackUploads.mockResolvedValue([]);
    mockResolveResumableUploadProvider.mockResolvedValue({
      resumable: { abortSession: mockAbortSession },
    });
    mockReadAppState.mockImplementation(async (key: string) =>
      key === "recording-media-verification-rec-1"
        ? null
        : {
            recordingId: "rec-1",
            status: "uploading",
            mimeType: "video/mp4",
            durationMs: 1234,
            width: 1280,
            height: 720,
            hasAudio: true,
            hasCamera: false,
          },
    );
    mockWriteAppState.mockResolvedValue(undefined);
  });

  it("preserves buffered chunks after stored-but-unservable finalize failures", async () => {
    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      recordingId: "rec-1",
      chunksCleared: 0,
    });

    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
    expect(mockDiscardTrackUploads).not.toHaveBeenCalled();
    expect(mockCompareAndSetManyAppState).toHaveBeenCalledWith([
      expect.objectContaining({
        key: "recording-upload-rec-1",
        nextValue: expect.objectContaining({
          recordingId: "rec-1",
          status: "failed",
          mimeType: "video/mp4",
          durationMs: 1234,
          width: 1280,
          height: 720,
          hasAudio: true,
          hasCamera: false,
        }),
      }),
    ]);
    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          status: "failed",
          failureReason:
            "Upload was stored-but-unservable: media URL timed out",
        }),
      ]),
    );
    expect(mockReconcileMeetingOnRecordingFailed).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "rec-1",
        ownerEmail: "owner@example.com",
      }),
    );
  });

  it("classifies aborts without a normalized cause as upload-aborted", async () => {
    mockReadBody.mockResolvedValue({});

    await handler({} as any);

    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          status: "failed",
          failureCode: "upload_aborted",
          failureReason: "unknown",
        }),
      ]),
    );
  });

  it.each([
    "Recording cancelled by user",
    "Recording cancelled during countdown",
    "Upload cancelled",
  ])("maps the legacy cancellation reason %s", async (reason) => {
    mockReadBody.mockResolvedValue({ reason });

    await handler({} as any);

    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ failureCode: "user_cancelled" }),
      ]),
    );
  });

  it("does not treat the ambiguous legacy abort message as a cancellation", async () => {
    mockReadBody.mockResolvedValue({ reason: "Upload aborted by user" });

    await handler({} as any);

    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ failureCode: "upload_aborted" }),
      ]),
    );
  });

  it("classifies a legacy interruption as recording-interrupted", async () => {
    mockReadBody.mockResolvedValue({
      reason: "Recording interruption has unknown cause",
      failureCode: "unknown",
    });

    await handler({} as any);

    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ failureCode: "recording_interrupted" }),
      ]),
    );
  });

  it("keeps user cancellation distinct from upload failure", async () => {
    mockReadBody.mockResolvedValue({
      reason: "user_cancelled",
      failureCode: "user_cancelled",
    });

    await handler({} as any);

    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ failureCode: "user_cancelled" }),
      ]),
    );
  });

  it("keeps a storage-parked upload intact after a generic interruption abort", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: "Waiting for storage setup",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Upload failed (503)",
      failureCode: "upload_interrupted",
      attemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      recordingId: "rec-1",
      status: "uploading",
      parkedForStorage: true,
    });

    expect(mockUpdateSets).toHaveLength(0);
    expect(mockCompareAndSetManyAppState).not.toHaveBeenCalled();
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
    expect(mockGetResumableSession).not.toHaveBeenCalled();
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
  });

  it("rejects a stale interruption abort for a storage-parked upload", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: "Waiting for storage setup",
        uploadAttemptId: "attempt-2",
        uploadGenerationId: "generation-2",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Upload failed (503)",
      failureCode: "upload_interrupted",
      attemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });

    await expect(handler({} as any)).resolves.toEqual({
      error: "A newer upload retry is already active.",
      staleAttempt: true,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith(expect.anything(), 409);
    expect(mockUpdateSets).toHaveLength(0);
    expect(mockCompareAndSetManyAppState).not.toHaveBeenCalled();
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
    expect(mockGetResumableSession).not.toHaveBeenCalled();
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
  });

  it("allows an explicit user cancellation to cancel a storage-parked upload", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: "Waiting for storage setup",
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Upload cancelled",
      failureCode: "user_cancelled",
      attemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });

    await handler({} as any);

    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          status: "failed",
          failureCode: "user_cancelled",
        }),
      ]),
    );
  });

  it("preserves a specific server failure during later abort cleanup", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "failed",
        videoUrl: null,
        failureCode: "finalize_failed",
        failureReason: "Finalization failed after upload",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Upload failed",
      failureCode: "upload_failed",
    });

    await handler({} as any);

    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          failureCode: "finalize_failed",
          failureReason: "Finalization failed after upload",
        }),
      ]),
    );
    expect(mockCompareAndSetManyAppState).toHaveBeenCalledWith([
      expect.objectContaining({
        nextValue: expect.objectContaining({
          failureReason: "Finalization failed after upload",
        }),
      }),
    ]);
  });

  it("rejects an abort from an older generation with the same attempt ID", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        failureCode: null,
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-current",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Upload failed",
      failureCode: "upload_failed",
      attemptId: "attempt-1",
      uploadGenerationId: "generation-old",
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      error: "A newer upload retry is already active.",
      staleAttempt: true,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith(expect.anything(), 409);
    expect(mockCompareAndSetManyAppState).not.toHaveBeenCalled();
    expect(mockDb.update).not.toHaveBeenCalled();
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
  });

  it("allows same-attempt cancellation after reset advances the generation", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        failureCode: null,
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-current",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Recording cancelled by user",
      failureCode: "user_cancelled",
      attemptId: "attempt-1",
      uploadGenerationId: "generation-before-reset",
    });

    await expect(handler({} as any)).resolves.toMatchObject({ ok: true });

    expect(mockEqCalls).toContainEqual([
      "recordings.uploadAttemptId",
      "attempt-1",
    ]);
    expect(mockEqCalls).not.toContainEqual([
      "recordings.uploadGenerationId",
      "generation-current",
    ]);
    expect(mockGetResumableSession).toHaveBeenCalledWith(
      "rec-1",
      "generation-current",
    );
    expect(mockDeleteRecordingChunks).toHaveBeenCalledWith(
      { ownerEmail: "owner@example.com", orgId: "org-1" },
      "rec-1",
      "generation-current",
    );
  });

  it("fences the update by generation even when an attempt ID is present", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        failureCode: null,
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-current",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Upload failed",
      failureCode: "upload_failed",
      attemptId: "attempt-1",
      uploadGenerationId: "generation-current",
    });

    await handler({} as any);

    expect(mockEqCalls).toContainEqual([
      "recordings.uploadAttemptId",
      "attempt-1",
    ]);
    expect(mockEqCalls).toContainEqual([
      "recordings.uploadGenerationId",
      "generation-current",
    ]);
  });

  it("accepts only bounded stage and HTTP status diagnostics", async () => {
    mockReadBody.mockResolvedValue({
      reason: "chunk upload returned an HTML error response",
      failureCode: "chunk_html_error",
      failureStage: "chunk_upload",
      httpStatus: 502,
    });

    await handler({} as any);

    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ failureCode: "chunk_html_error" }),
      ]),
    );
  });

  it("classifies legacy reset-chunks HTML errors and records their stage", async () => {
    mockReadBody.mockResolvedValue({
      reason:
        "Couldn't prepare the recording for re-upload (reset-chunks 2). <!DOCTYPE html><html>",
      failureCode: "upload_failed",
    });

    await handler({} as any);

    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          failureCode: "chunk_html_error",
          failureReason: "Upload returned an HTML error response.",
        }),
      ]),
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_failed",
      expect.objectContaining({
        failure_code: "chunk_html_error",
        failure_stage: "reset_chunks",
      }),
      { userId: "owner@example.com" },
    );
    expect(mockTrack.mock.calls[0]?.[1]).not.toHaveProperty("failure_reason");
    expect(JSON.stringify(mockTrack.mock.calls[0]?.[1])).not.toContain(
      "<!DOCTYPE html>",
    );
    expect(JSON.stringify(mockUpdateSets)).not.toContain("<!DOCTYPE html>");
  });

  it("reports the stage a take was abandoned in", async () => {
    mockReadBody.mockResolvedValue({
      reason: "The recorder page closed before the recording finished saving.",
      failureCode: "recording_interrupted",
      recorderStage: "pickingSources",
    });

    await handler({} as Parameters<typeof handler>[0]);

    expect(mockTrack).toHaveBeenCalledTimes(1);
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_failed",
      expect.objectContaining({
        failure_code: "recording_interrupted",
        recorder_stage: "pickingSources",
      }),
      { userId: "owner@example.com" },
    );
  });

  it("leaves out a stage it cannot read", async () => {
    mockReadBody.mockResolvedValue({
      failureCode: "recording_interrupted",
      recorderStage: "tab-closed",
    });

    await handler({} as Parameters<typeof handler>[0]);

    const props = mockTrack.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(props.failure_code).toBe("recording_interrupted");
    expect(props).not.toHaveProperty("recorder_stage");
  });

  it("keeps HTML responses classified when the abort payload has no useful code", async () => {
    mockReadBody.mockResolvedValue({
      reason: "Upload failed: <!DOCTYPE html><html>",
      failureCode: "unknown",
    });

    await handler({} as any);

    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ failureCode: "chunk_html_error" }),
      ]),
    );
  });

  it("does not let an older client abort durable media verification", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "processing",
        videoUrl: "https://cdn.example.com/rec-1",
        failureReason: null,
      },
    ];
    mockReadAppState.mockResolvedValue({
      recordingId: "rec-1",
      status: "processing",
      pendingMediaVerification: true,
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      recordingId: "rec-1",
      verificationPending: true,
      chunksCleared: 0,
    });

    expect(mockDb.update).not.toHaveBeenCalled();
    expect(mockCompareAndSetManyAppState).not.toHaveBeenCalled();
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
  });

  it("clears buffered chunks for ordinary abort failures", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
      },
    ];
    mockReadBody.mockResolvedValue({ reason: "Network upload failed" });

    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      recordingId: "rec-1",
      chunksCleared: 2,
    });

    expect(mockDeleteRecordingChunks).toHaveBeenCalledWith(
      { ownerEmail: "owner@example.com", orgId: "org-1" },
      "rec-1",
      null,
    );
    expect(mockDeleteResumableSession).toHaveBeenCalledWith("rec-1", null);
  });

  it("binds hosted media cleanup to the recording being aborted", async () => {
    const videoUrl = "https://storage.example.com/clips/rec-1/clip.webm";
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl,
        failureReason: null,
        storageMode: "hosted",
      },
    ];
    mockReadBody.mockResolvedValue({ reason: "Cancelled" });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      recordingId: "rec-1",
    });

    expect(mockDeleteStoredMediaUrl).toHaveBeenCalledWith(videoUrl, {
      storageMode: "hosted",
      recordingId: "rec-1",
    });
  });

  it("keeps the hosted reservation and session when the provider could not abort the session", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        storageMode: "hosted",
      },
    ];
    mockReadBody.mockResolvedValue({ reason: "Cancelled" });
    mockGetResumableSession.mockResolvedValue({
      providerId: "clips-hosted",
      sessionId: "upload-example",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 123,
    });
    mockAbortSession.mockRejectedValue(new Error("provider unavailable"));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    await handler({} as any);

    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
    expect(mockReleaseHostedClipRecording).not.toHaveBeenCalled();
  });

  it("releases the hosted reservation once the session abort is confirmed", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        storageMode: "hosted",
      },
    ];
    mockReadBody.mockResolvedValue({ reason: "Cancelled" });
    mockGetResumableSession.mockResolvedValue({
      providerId: "clips-hosted",
      sessionId: "upload-example",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 123,
    });

    await handler({} as any);

    expect(mockDeleteResumableSession).toHaveBeenCalled();
    expect(mockReleaseHostedClipRecording).toHaveBeenCalledWith(
      expect.objectContaining({ recordingId: "rec-1" }),
    );
  });

  it("cancels the recording's separate track uploads too", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        storageMode: "hosted",
      },
    ];
    mockReadBody.mockResolvedValue({ reason: "Cancelled" });

    await handler({} as H3Event);

    expect(mockDiscardTrackUploads).toHaveBeenCalledWith({
      id: "rec-1",
      ownerEmail: "owner@example.com",
      orgId: "org-1",
      storageMode: "hosted",
    });
    expect(mockReleaseHostedClipRecording).toHaveBeenCalled();
  });

  it.each([
    [
      "storage didn't confirm",
      () =>
        mockDiscardTrackUploads.mockResolvedValue([
          "unfinished screen track upload of rec-1",
        ]),
    ],
    [
      "the uploads couldn't be read",
      () =>
        mockDiscardTrackUploads.mockRejectedValue(
          new Error("app state unavailable"),
        ),
    ],
  ])(
    "keeps the hosted reservation while a track upload is left because %s",
    async (_why, arrange) => {
      mockSelectRows.rows = [
        {
          id: "rec-1",
          status: "uploading",
          videoUrl: null,
          failureReason: null,
          storageMode: "hosted",
        },
      ];
      mockReadBody.mockResolvedValue({ reason: "Cancelled" });
      arrange();
      const warn = vi
        .spyOn(console, "warn")
        .mockImplementation(() => undefined);
      vi.spyOn(console, "error").mockImplementation(() => undefined);

      await expect(handler({} as H3Event)).resolves.toMatchObject({
        ok: true,
      });

      expect(mockReleaseHostedClipRecording).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("[abort] not cancelled:"),
      );
    },
  );

  it("takes the request from a caller that read it, and releases the hosted clip", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
        storageMode: "hosted",
      },
    ];
    mockReadAppState.mockResolvedValue({
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockGetResumableSession.mockResolvedValue({
      providerId: "clips-hosted",
      sessionId: "upload-example",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 123,
    });

    await expect(
      handleAbortRecordingUpload({} as H3Event, {
        recordingId: "rec-1",
        ownerEmail: "owner@example.com",
        orgId: "org-1",
        authUserId: "user-1",
        body: {
          failureCode: "upload_aborted",
          reason: "The Content page gave up this upload.",
          attemptId: "attempt-1",
          uploadGenerationId: "generation-1",
        },
      }),
    ).resolves.toMatchObject({ ok: true, recordingId: "rec-1" });

    expect(mockReadBody).not.toHaveBeenCalled();
    expect(mockGetEventOwnerContext).not.toHaveBeenCalled();
    expect(mockUpdateSets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          status: "failed",
          failureCode: "upload_aborted",
          failureReason: "The Content page gave up this upload.",
        }),
      ]),
    );
    expect(mockReleaseHostedClipRecording).toHaveBeenCalledWith(
      expect.objectContaining({ recordingId: "rec-1" }),
    );
  });

  describe("for Content's cancel, which changes only an upload still uploading", () => {
    const uploading = {
      id: "rec-1",
      status: "uploading",
      videoUrl: null,
      failureReason: null,
      failureCode: null,
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    const uploadState = {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    // What a final chunk holds from before it takes the bytes until it has
    // recorded where the upload went.
    const claim = {
      claimId: "claim-1",
      claimedAt: new Date().toISOString(),
    };
    const claimKey = "recording-upload-final-chunk-rec-1";

    function contentCancel() {
      return handleAbortRecordingUpload({} as H3Event, {
        recordingId: "rec-1",
        ownerEmail: "owner@example.com",
        orgId: "org-1",
        onlyWhileUploading: true,
        body: {
          failureCode: "upload_aborted",
          reason: "The Content page gave up this upload.",
          attemptId: "attempt-1",
          uploadGenerationId: "generation-1",
        },
      });
    }

    /** Each read takes the next value, and the last one stays. */
    function readStates(
      states: Array<Record<string, unknown>>,
      claims: Array<Record<string, unknown> | null> = [null],
    ) {
      const next = <T>(values: T[]) =>
        values.length > 1 ? values.shift() : values[0];
      mockReadAppState.mockImplementation(async (key: string) =>
        key === "recording-media-verification-rec-1"
          ? null
          : key === claimKey
            ? (next(claims) ?? null)
            : next(states),
      );
    }

    it("changes nothing while a final chunk holds the upload", async () => {
      mockSelectRows.rows = [uploading];
      readStates([uploadState], [claim]);

      await expect(contentCancel()).resolves.toEqual({
        ok: true,
        recordingId: "rec-1",
        phase: "finishing",
        chunksCleared: 0,
      });

      expect(mockCompareAndSetAppState).not.toHaveBeenCalled();
      expect(mockCompareAndSetManyAppState).not.toHaveBeenCalled();
      expect(mockDb.update).not.toHaveBeenCalled();
      expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
    });

    it("changes nothing once a final chunk claims the upload between the cancel's read and its own claim", async () => {
      mockSelectRows.rows = [uploading];
      readStates(
        [uploadState, { ...uploadState, finalChunkClaimedAt: claim.claimedAt }],
        [null, claim],
      );
      mockCompareAndSetManyAppState.mockResolvedValueOnce(false);

      await expect(contentCancel()).resolves.toEqual({
        ok: true,
        recordingId: "rec-1",
        phase: "finishing",
        chunksCleared: 0,
      });

      expect(mockCompareAndSetManyAppState).toHaveBeenCalledTimes(1);
      expect(mockDb.update).not.toHaveBeenCalled();
    });

    it("cancels an upload whose final chunk claim is older than the chunk's longest run", async () => {
      mockSelectRows.rows = [uploading];
      readStates(
        [{ ...uploadState, finalChunkClaimedAt: "2026-10-24T00:00:00.000Z" }],
        [{ claimId: "claim-1", claimedAt: "2026-10-24T00:00:00.000Z" }],
      );

      await expect(contentCancel()).resolves.toMatchObject({
        ok: true,
        recordingId: "rec-1",
        chunksCleared: 2,
      });

      expect(mockUpdateSets).toEqual(
        expect.arrayContaining([expect.objectContaining({ status: "failed" })]),
      );
    });

    it("cancels an upload whose final chunk failed, whatever its state said meanwhile", async () => {
      mockSelectRows.rows = [uploading];
      readStates([{ ...uploadState, status: "processing" }]);

      await expect(contentCancel()).resolves.toMatchObject({
        ok: true,
        recordingId: "rec-1",
        chunksCleared: 2,
      });

      expect(mockUpdateSets).toEqual(
        expect.arrayContaining([expect.objectContaining({ status: "failed" })]),
      );
    });

    it("leaves a recording that finalization moved on before verification starts", async () => {
      mockSelectRows.rows = [{ ...uploading, status: "processing" }];
      readStates([uploadState]);

      await expect(contentCancel()).resolves.toEqual({
        ok: true,
        recordingId: "rec-1",
        phase: "finished",
        chunksCleared: 0,
      });

      expect(mockCompareAndSetManyAppState).not.toHaveBeenCalled();
      expect(mockDb.update).not.toHaveBeenCalled();
    });

    it("still cancels while the final chunk isn't in", async () => {
      mockSelectRows.rows = [uploading];
      readStates([uploadState]);

      await expect(contentCancel()).resolves.toMatchObject({
        ok: true,
        recordingId: "rec-1",
      });

      expect(mockEqCalls).toContainEqual(["recordings.status", "uploading"]);
      expect(mockUpdateSets).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            status: "failed",
            failureCode: "upload_aborted",
          }),
        ]),
      );
    });
  });

  it("aborts provider storage before deleting a resumable session", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
      },
    ];
    mockReadBody.mockResolvedValue({ reason: "Cancelled" });
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "upload-example",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 123,
    });

    await handler({} as any);

    expect(mockResolveResumableUploadProvider).toHaveBeenCalledWith("s3");
    expect(mockAbortSession).toHaveBeenCalledWith({
      sessionId: "upload-example",
      meta: { objectKey: "clips/rec-1.webm" },
    });
    expect(mockAbortSession.mock.invocationCallOrder[0]).toBeLessThan(
      mockDeleteResumableSession.mock.invocationCallOrder[0],
    );
  });

  it("addresses the active generation-scoped session on abort", async () => {
    // A reset moved the row on to generation-2, but the cancel still carries
    // the pre-reset generation. Cleanup must follow the row's generation, so
    // the request's value and the row's value are deliberately different.
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        failureCode: null,
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-2",
      },
    ];
    mockUpdateRows.rows = [{ id: "rec-1", uploadGenerationId: "generation-2" }];
    mockReadBody.mockResolvedValue({
      reason: "Recording cancelled by user",
      failureCode: "user_cancelled",
      attemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockGetResumableSession.mockImplementation(
      async (_recordingId: string, generationId: string) =>
        generationId === "generation-2"
          ? {
              providerId: "s3",
              sessionId: "upload-example",
              meta: {},
              bytesUploaded: 123,
            }
          : null,
    );

    await handler({} as any);

    expect(mockGetResumableSession).toHaveBeenCalledWith(
      "rec-1",
      "generation-2",
    );
    expect(mockGetResumableSession).not.toHaveBeenCalledWith(
      "rec-1",
      "generation-1",
    );
    expect(mockAbortSession).toHaveBeenCalledWith({
      sessionId: "upload-example",
      meta: {},
    });
    expect(mockDeleteResumableSession).toHaveBeenCalledWith(
      "rec-1",
      "generation-2",
    );
    expect(mockDeleteResumableSession).not.toHaveBeenCalledWith(
      "rec-1",
      "generation-1",
    );
  });

  it("cleans a provider session created after the abort preflight read", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        uploadAttemptId: null,
        uploadGenerationId: "generation-1",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Cancelled",
      uploadGenerationId: "generation-1",
    });
    mockGetResumableSession.mockResolvedValueOnce(null).mockResolvedValueOnce({
      providerId: "s3",
      sessionId: "late-session",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 0,
    });

    await expect(handler({} as any)).resolves.toEqual(
      expect.objectContaining({ ok: true }),
    );

    expect(mockAbortSession).toHaveBeenCalledWith({
      sessionId: "late-session",
      meta: { objectKey: "clips/rec-1.webm" },
    });
    expect(mockDeleteResumableSession).toHaveBeenCalledWith(
      "rec-1",
      "generation-1",
    );
  });

  it("does not clean up when a replacement generation wins the abort CAS", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        uploadAttemptId: null,
        uploadGenerationId: "generation-1",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Cancelled",
      uploadGenerationId: "generation-1",
    });
    mockUpdateRows.rows = [];

    await expect(handler({} as any)).resolves.toEqual({
      error: "A newer upload retry is already active.",
      staleAttempt: true,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith(expect.anything(), 409);
    expect(mockWriteAppState).not.toHaveBeenCalled();
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
    expect(mockGetResumableSession).toHaveBeenCalledWith(
      "rec-1",
      "generation-1",
    );
  });

  it("retries cancellation when finalization wins the state publication CAS", async () => {
    const uploading = {
      id: "rec-1",
      status: "uploading",
      videoUrl: null,
      failureReason: null,
      failureCode: null,
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    const processing = { ...uploading, status: "processing" };
    mockSelectRows.rows = [uploading];
    mockReadBody.mockResolvedValue({
      reason: "Network request failed",
      failureCode: "upload_failed",
      attemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    const uploadState = {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    const finalizedUploadState = {
      recordingId: "rec-1",
      status: "processing",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    const uploadStates = [uploadState, finalizedUploadState];
    mockReadAppState.mockImplementation(async (key: string) =>
      key === "recording-media-verification-rec-1"
        ? null
        : uploadStates.shift(),
    );
    mockCompareAndSetManyAppState.mockImplementationOnce(async () => {
      mockSelectRows.rows = [processing];
      return false;
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      recordingId: "rec-1",
      chunksCleared: 2,
    });

    expect(mockCompareAndSetManyAppState).toHaveBeenNthCalledWith(1, [
      expect.objectContaining({
        key: "recording-upload-rec-1",
        expectedValue: uploadState,
        nextValue: expect.objectContaining({ status: "failed" }),
      }),
    ]);
    expect(mockCompareAndSetManyAppState).toHaveBeenNthCalledWith(2, [
      expect.objectContaining({
        key: "recording-upload-rec-1",
        expectedValue: expect.objectContaining({ status: "processing" }),
        nextValue: expect.objectContaining({ status: "failed" }),
      }),
    ]);
    expect(mockEqCalls).toContainEqual(["recordings.status", "processing"]);
    expect(mockEqCalls).toContainEqual([
      "recordings.uploadAttemptId",
      "attempt-1",
    ]);
    expect(mockEqCalls).toContainEqual([
      "recordings.uploadGenerationId",
      "generation-1",
    ]);
    expect(mockDeleteRecordingChunks).toHaveBeenCalledWith(
      { ownerEmail: "owner@example.com", orgId: "org-1" },
      "rec-1",
      "generation-1",
    );
  });

  it("aborts the SQL retry after reset leaves the previous app state published", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        failureCode: null,
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-2",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Recording cancelled by user",
      failureCode: "user_cancelled",
      attemptId: "attempt-1",
      uploadGenerationId: "generation-2",
    });
    const previousGenerationState = {
      recordingId: "rec-1",
      status: "uploading",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    };
    mockReadAppState.mockImplementation(async (key: string) =>
      key === "recording-media-verification-rec-1"
        ? null
        : previousGenerationState,
    );

    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      recordingId: "rec-1",
      chunksCleared: 2,
    });

    expect(mockCompareAndSetManyAppState).toHaveBeenCalledWith([
      expect.objectContaining({
        key: "recording-upload-rec-1",
        expectedValue: previousGenerationState,
        nextValue: expect.objectContaining({
          status: "failed",
          uploadAttemptId: "attempt-1",
          uploadGenerationId: "generation-2",
        }),
      }),
    ]);
    expect(mockDeleteRecordingChunks).toHaveBeenCalledWith(
      { ownerEmail: "owner@example.com", orgId: "org-1" },
      "rec-1",
      "generation-2",
    );
  });

  it("rejects a legacy abort for an older generation", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        uploadAttemptId: null,
        uploadGenerationId: "generation-2",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Cancelled",
      uploadGenerationId: "generation-1",
    });

    await expect(handler({} as any)).resolves.toEqual({
      error: "A newer upload retry is already active.",
      staleAttempt: true,
    });

    expect(mockSetResponseStatus).toHaveBeenCalledWith(expect.anything(), 409);
    expect(mockDb.update).not.toHaveBeenCalled();
  });

  it("cancels a reset generation that keeps the same upload attempt", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        uploadAttemptId: "attempt-1",
        uploadGenerationId: "generation-1",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Cancelled",
      attemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockUpdateRows.rows = [{ id: "rec-1", uploadGenerationId: "generation-2" }];

    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      recordingId: "rec-1",
      chunksCleared: 2,
    });

    expect(mockGetResumableSession).toHaveBeenLastCalledWith(
      "rec-1",
      "generation-2",
    );
    expect(mockDeleteRecordingChunks).toHaveBeenCalledWith(
      { ownerEmail: "owner@example.com", orgId: "org-1" },
      "rec-1",
      "generation-2",
    );
  });

  it("preserves replacement auxiliary state that changes after the abort CAS", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        uploadAttemptId: null,
        uploadGenerationId: "generation-1",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Cancelled",
      uploadGenerationId: "generation-1",
    });
    mockReadAppState
      .mockResolvedValueOnce({
        recordingId: "rec-1",
        status: "uploading",
        uploadGenerationId: "generation-1",
      })
      .mockResolvedValueOnce({
        recordingId: "rec-1",
        pendingMediaVerification: true,
      });
    mockCompareAndSetManyAppState
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const consoleInfo = vi
      .spyOn(console, "info")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: true,
        recordingId: "rec-1",
        chunksCleared: 2,
      });
    } finally {
      consoleInfo.mockRestore();
    }

    expect(mockCompareAndSetManyAppState).toHaveBeenNthCalledWith(1, [
      {
        key: "recording-upload-rec-1",
        expectedValue: {
          recordingId: "rec-1",
          status: "uploading",
          uploadGenerationId: "generation-1",
        },
        nextValue: expect.objectContaining({ status: "failed" }),
      },
    ]);
    expect(mockCompareAndSetManyAppState).toHaveBeenNthCalledWith(2, [
      {
        key: "recording-media-verification-rec-1",
        expectedValue: {
          recordingId: "rec-1",
          pendingMediaVerification: true,
        },
        nextValue: null,
      },
    ]);
    expect(mockWriteAppState).toHaveBeenCalledTimes(1);
    expect(mockWriteAppState).toHaveBeenCalledWith("refresh-signal", {
      ts: expect.any(Number),
    });
  });

  it("surfaces upload-state claim failures before claiming the row", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        uploadAttemptId: null,
        uploadGenerationId: null,
      },
    ];
    mockReadBody.mockResolvedValue({ reason: "Cancelled" });
    mockCompareAndSetManyAppState.mockRejectedValue(
      new Error("application state unavailable"),
    );

    await expect(handler({} as any)).rejects.toThrow(
      "application state unavailable",
    );

    expect(mockDb.update).not.toHaveBeenCalled();
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
    expect(mockWriteAppState).not.toHaveBeenCalled();
  });

  it("fails before claiming the row when resumable state is unreadable", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        uploadAttemptId: null,
        uploadGenerationId: "generation-1",
      },
    ];
    mockReadBody.mockResolvedValue({
      reason: "Cancelled",
      uploadGenerationId: "generation-1",
    });
    mockGetResumableSession.mockRejectedValue(
      new Error("session store unavailable"),
    );

    await expect(handler({} as any)).rejects.toThrow(
      "session store unavailable",
    );

    expect(mockDb.update).not.toHaveBeenCalled();
    expect(mockCompareAndSetManyAppState).not.toHaveBeenCalled();
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
  });

  it("retries exact cleanup after an auxiliary-state failure", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
        uploadAttemptId: null,
        uploadGenerationId: null,
      },
    ];
    mockReadBody.mockResolvedValue({ reason: "Cancelled" });
    mockCompareAndSetManyAppState
      .mockRejectedValueOnce(new Error("application state unavailable"))
      .mockResolvedValueOnce(true);

    await expect(handler({} as any)).rejects.toThrow(
      "application state unavailable",
    );
    expect(mockDeleteRecordingChunks).not.toHaveBeenCalled();

    mockSelectRows.rows[0]!.status = "failed";
    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      recordingId: "rec-1",
      chunksCleared: 2,
    });

    expect(mockCompareAndSetManyAppState).toHaveBeenCalledTimes(2);
    expect(mockDeleteRecordingChunks).toHaveBeenCalledWith(
      { ownerEmail: "owner@example.com", orgId: "org-1" },
      "rec-1",
      null,
    );
  });

  it("preserves the resumable session when provider abort cleanup fails", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "uploading",
        videoUrl: null,
        failureReason: null,
      },
    ];
    mockReadBody.mockResolvedValue({ reason: "Cancelled" });
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "upload-example",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 123,
    });
    mockAbortSession.mockRejectedValue(new Error("S3 unavailable"));
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      await expect(handler({} as any)).resolves.toEqual({
        ok: true,
        recordingId: "rec-1",
        chunksCleared: 2,
      });
    } finally {
      consoleWarn.mockRestore();
    }

    expect(mockAbortSession).toHaveBeenCalled();
    expect(mockDeleteResumableSession).not.toHaveBeenCalled();
  });

  it("retries retained provider cleanup for an already-failed recording", async () => {
    mockSelectRows.rows = [
      {
        id: "rec-1",
        status: "failed",
        videoUrl: null,
        failureReason: "Cancelled",
      },
    ];
    mockReadBody.mockResolvedValue({ reason: "Cancelled" });
    mockGetResumableSession.mockResolvedValue({
      providerId: "s3",
      sessionId: "upload-example",
      meta: { objectKey: "clips/rec-1.webm" },
      bytesUploaded: 123,
    });

    await expect(handler({} as any)).resolves.toEqual({
      ok: true,
      recordingId: "rec-1",
      chunksCleared: 2,
    });

    expect(mockAbortSession).toHaveBeenCalledWith({
      sessionId: "upload-example",
      meta: { objectKey: "clips/rec-1.webm" },
    });
    expect(mockDeleteResumableSession).toHaveBeenCalledWith("rec-1", null);
  });
});
