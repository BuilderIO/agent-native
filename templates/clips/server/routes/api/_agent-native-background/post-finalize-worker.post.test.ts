import { randomUUID } from "node:crypto";

import {
  signShortLivedToken,
  verifyShortLivedToken,
} from "@agent-native/core/server/short-lived-token";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockReadBody = vi.hoisted(() => vi.fn());
const mockSetResponseStatus = vi.hoisted(() => vi.fn());
const mockDispatchPostFinalizeJob = vi.hoisted(() => vi.fn());
const mockRunWithRequestContext = vi.hoisted(() => vi.fn());
const mockVerifyShortLivedToken = vi.hoisted(() => vi.fn());
const mockRunLoomImportJob = vi.hoisted(() => vi.fn());
const mockFinalizeRun = vi.hoisted(() => vi.fn());
const mockFinalizeEndedMeetingsForRecording = vi.hoisted(() => vi.fn());
const mockEnsureRecordingThumbnail = vi.hoisted(() => vi.fn());
const mockMarkThumbnailFailed = vi.hoisted(() => vi.fn());
const mockEnsureRecordingSeekable = vi.hoisted(() => vi.fn());
const mockEnsureRecordingAudioLevel = vi.hoisted(() => vi.fn());
const mockUpdateReturning = vi.hoisted(() =>
  vi.fn(async () => [{ id: "rec-1" }]),
);
const mockNe = vi.hoisted(() => vi.fn((..._args: unknown[]) => "ne"));
const mockDb = vi.hoisted(() => ({
  select: vi.fn(() => {
    const builder = {
      from: vi.fn(() => builder),
      where: vi.fn(() => builder),
      limit: vi.fn(async () => [
        {
          id: "rec-1",
          ownerEmail: "owner@example.test",
          orgId: "org-1",
          status: "processing",
          uploadAttemptId: "attempt-1",
          uploadGenerationId: "generation-1",
        },
      ]),
    };
    return builder;
  }),
  update: vi.fn(() => ({
    set: vi.fn(() => ({
      where: vi.fn(() => ({ returning: mockUpdateReturning })),
    })),
  })),
}));

function mockRecordingWithStatus(status: string) {
  mockDb.select.mockImplementationOnce(() => {
    const builder = {
      from: vi.fn(() => builder),
      where: vi.fn(() => builder),
      limit: vi.fn(async () => [
        {
          id: "rec-1",
          ownerEmail: "owner@example.test",
          orgId: "org-1",
          status,
          uploadAttemptId: null,
          uploadGenerationId: null,
        },
      ]),
    };
    return builder;
  });
}

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  readBody: (...args: unknown[]) => mockReadBody(...args),
  setResponseStatus: (...args: unknown[]) => mockSetResponseStatus(...args),
}));

vi.mock("drizzle-orm", () => ({
  and: vi.fn(() => "and"),
  eq: vi.fn(() => "eq"),
  isNull: vi.fn(() => "isNull"),
  lt: vi.fn(() => "lt"),
  ne: (...args: unknown[]) => mockNe(...args),
  or: vi.fn(() => "or"),
}));

vi.mock("@agent-native/core/server", () => ({
  runWithRequestContext: (...args: unknown[]) =>
    mockRunWithRequestContext(...args),
  scopedAgentAccessResourceId: (kind: string, id: string) => `${kind}:${id}`,
  verifyShortLivedToken: (...args: unknown[]) =>
    mockVerifyShortLivedToken(...args),
}));

vi.mock("../../../../actions/finalize-recording.js", () => ({
  default: { run: (...args: unknown[]) => mockFinalizeRun(...args) },
}));

vi.mock("../../../../actions/lib/finalize-ended-meetings.js", () => ({
  finalizeEndedMeetingsForRecording: (...args: unknown[]) =>
    mockFinalizeEndedMeetingsForRecording(...args),
}));

vi.mock("../../../../actions/lib/ensure-seekable-video.js", () => ({
  ensureRecordingSeekable: (...args: unknown[]) =>
    mockEnsureRecordingSeekable(...args),
}));

vi.mock("../../../lib/audio-level.js", () => ({
  ensureRecordingAudioLevel: (...args: unknown[]) =>
    mockEnsureRecordingAudioLevel(...args),
  isRetryableAudioLevelStatus: (status: string) =>
    [
      "skipped-fetch-failed",
      "skipped-measure-failed",
      "skipped-upload-failed",
    ].includes(status),
}));

vi.mock("../../../lib/ensure-recording-thumbnail.js", () => ({
  ensureRecordingThumbnail: (...args: unknown[]) =>
    mockEnsureRecordingThumbnail(...args),
  isRetryableRecordingThumbnailStatus: (status: string) =>
    [
      "skipped-media-fetch",
      "skipped-frame-extraction",
      "skipped-upload-failed",
      "skipped-race",
      "skipped-lease",
    ].includes(status),
  markThumbnailFailed: (...args: unknown[]) => mockMarkThumbnailFailed(...args),
}));

vi.mock("../../../../actions/request-transcript.js", () => ({
  default: { run: vi.fn() },
}));

vi.mock("../../../db/index.js", () => ({
  getDb: () => mockDb,
  schema: {
    recordings: {
      id: "recordings.id",
      ownerEmail: "recordings.ownerEmail",
      orgId: "recordings.orgId",
      status: "recordings.status",
      failureCode: "recordings.failureCode",
      uploadAttemptId: "recordings.uploadAttemptId",
      uploadGenerationId: "recordings.uploadGenerationId",
      loomImportClaimId: "recordings.loomImportClaimId",
      loomImportClaimedAt: "recordings.loomImportClaimedAt",
    },
  },
}));

vi.mock("../../../../actions/lib/loom-import-job.js", () => ({
  runLoomImportJob: (...args: unknown[]) => mockRunLoomImportJob(...args),
}));

vi.mock("../../../lib/post-finalize-dispatch.js", async (original) => ({
  ...(await original<
    typeof import("../../../lib/post-finalize-dispatch.js")
  >()),
  dispatchPostFinalizeJob: (...args: unknown[]) =>
    mockDispatchPostFinalizeJob(...args),
}));

vi.mock("../../../../actions/export-to-brain.js", () => ({
  default: { run: vi.fn() },
}));

import exportToBrain from "../../../../actions/export-to-brain.js";
import requestTranscript from "../../../../actions/request-transcript.js";
import handler from "./post-finalize-worker.post";

const mockRenderViewer = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/viewer-copy.js", () => ({
  runViewerCopy: mockRenderViewer,
}));
describe("post-finalize worker", () => {
  it.each([undefined, 3])(
    "marks Brain deliveries as automatic (%s)",
    async (retryAttempt) => {
      mockReadBody.mockResolvedValue({
        recordingId: "rec-1",
        kind: "brain-export",
        token: "valid-token",
        retryAttempt,
      });
      mockRecordingWithStatus("ready");
      await handler({} as Parameters<typeof handler>[0]);
      expect(exportToBrain.run).toHaveBeenCalledWith({
        recordingId: "rec-1",
        retryAttempt: retryAttempt ?? 1,
      });
    },
  );

  it("awaits the signed viewer job in the recording owner context", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "viewer-copy",
      token: "valid-token",
    });
    mockRecordingWithStatus("ready");
    await expect(
      handler({} as Parameters<typeof handler>[0]),
    ).resolves.toMatchObject({ ok: true, kind: "viewer-copy" });
    expect(mockRenderViewer).toHaveBeenCalledWith(
      "rec-1",
      "owner@example.test",
    );
  });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    mockFinalizeEndedMeetingsForRecording.mockReset();
    mockFinalizeEndedMeetingsForRecording.mockResolvedValue(undefined);
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "media-ready",
      token: "valid-token",
      delayMs: 1_000,
      retryAttempt: 2,
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockVerifyShortLivedToken.mockReturnValue({ ok: true });
    mockRunWithRequestContext.mockImplementation(
      (_context: unknown, callback: () => unknown) => callback(),
    );
    mockDispatchPostFinalizeJob.mockResolvedValue({ accepted: true });
    mockFinalizeRun.mockResolvedValue({ status: "processing" });
    mockEnsureRecordingThumbnail.mockResolvedValue({
      recordingId: "rec-1",
      status: "generated",
      changed: true,
      thumbnailUrl: "https://cdn.example.test/thumb.jpg",
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("requires acceptance when re-dispatching delayed media verification", async () => {
    const pending = handler({} as any);
    await vi.advanceTimersByTimeAsync(1_000);

    await expect(pending).resolves.toMatchObject({
      ok: true,
      kind: "media-ready",
      retryAttempt: 2,
    });
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
      recordingId: "rec-1",
      kind: "media-ready",
      retryAttempt: 2,
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
      regenerate: undefined,
      requireAccepted: true,
    });
  });

  it("requires acceptance when re-dispatching delayed thumbnail work", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "thumbnail",
      token: "valid-token",
      delayMs: 1_000,
      retryAttempt: 1,
    });
    mockDb.select.mockImplementationOnce(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => [
          {
            id: "rec-1",
            ownerEmail: "owner@example.test",
            orgId: "org-1",
            status: "ready",
            uploadGenerationId: null,
          },
        ]),
      };
      return builder;
    });

    const pending = handler({} as any);
    await vi.advanceTimersByTimeAsync(1_000);

    await expect(pending).resolves.toMatchObject({
      ok: true,
      kind: "thumbnail",
      retryAttempt: 1,
    });
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
      recordingId: "rec-1",
      kind: "thumbnail",
      retryAttempt: 1,
      regenerate: undefined,
      requireAccepted: true,
    });
  });

  it.each([
    undefined,
    "owner@example.test",
    "other-editor@example.test",
    "editor@example.test",
  ])(
    "verifies the real caller-bound signature (body caller=%s)",
    async (requestedByEmail) => {
      vi.stubEnv("OAUTH_STATE_SECRET", randomUUID());
      const token = signShortLivedToken({
        resourceId:
          "clips-post-finalize-job:rec-1:transcript:caller:editor%40example.test",
      });
      mockVerifyShortLivedToken.mockImplementation(verifyShortLivedToken);
      mockReadBody.mockResolvedValue({
        recordingId: "rec-1",
        kind: "transcript",
        token,
        ...(requestedByEmail ? { requestedByEmail } : {}),
      });
      const selectImplementation = mockDb.select.getMockImplementation();
      if (requestedByEmail === "editor@example.test")
        mockRecordingWithStatus("ready");
      let result: unknown;
      try {
        result = await handler({} as never);
      } finally {
        mockDb.select.mockReset();
        if (selectImplementation)
          mockDb.select.mockImplementation(selectImplementation);
      }
      if (requestedByEmail === "editor@example.test") {
        expect(result).toMatchObject({ ok: true, kind: "transcript" });
        expect(mockRunWithRequestContext).toHaveBeenCalledWith(
          { userEmail: "editor@example.test", orgId: "org-1" },
          expect.any(Function),
        );
      } else {
        expect(result).toMatchObject({ ok: false });
        expect(mockSetResponseStatus).toHaveBeenCalledWith(
          expect.anything(),
          401,
        );
        expect(mockRunWithRequestContext).not.toHaveBeenCalled();
      }
    },
  );

  it("restores the signed meeting-finalize caller instead of the recording owner", async () => {
    vi.stubEnv("OAUTH_STATE_SECRET", randomUUID());
    const token = signShortLivedToken({
      resourceId:
        "clips-post-finalize-job:rec-1:meeting-finalize:caller:editor%40example.test",
    });
    mockVerifyShortLivedToken.mockImplementation(verifyShortLivedToken);
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      token,
      requestedByEmail: "editor@example.test",
    });
    mockRecordingWithStatus("ready");
    await expect(handler({} as never)).resolves.toMatchObject({
      ok: true,
      kind: "meeting-finalize",
    });
    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      { userEmail: "editor@example.test", orgId: "org-1" },
      expect.any(Function),
    );
  });
  it.each(["processing", "ready"])(
    "preserves meeting caller through %s retry scheduling",
    async (status) => {
      mockReadBody.mockResolvedValue({
        recordingId: "rec-1",
        kind: "meeting-finalize",
        token: "caller-bound-token",
        requestedByEmail: "editor@example.test",
      });
      mockRecordingWithStatus(status);
      if (status === "ready")
        mockFinalizeEndedMeetingsForRecording.mockRejectedValueOnce(
          new Error("Fake summary outage"),
        );
      await expect(handler({} as never)).resolves.toMatchObject({
        retryScheduled: true,
      });
      expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: "meeting-finalize",
          requestedByEmail: "editor@example.test",
          retryAttempt: 1,
        }),
      );
    },
  );

  it("preserves the signed initiating caller for transcript execution", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "transcript",
      token: "caller-bound-token",
      requestedByEmail: "editor@example.test",
    });
    mockRecordingWithStatus("ready");
    await handler({} as never);
    expect(mockVerifyShortLivedToken).toHaveBeenCalledWith(
      "caller-bound-token",
      "clips-post-finalize-job:rec-1:transcript:caller:editor%40example.test",
    );
    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      { userEmail: "editor@example.test", orgId: "org-1" },
      expect.any(Function),
    );
  });

  it("hands a regenerate the import it was accepted against", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "transcript",
      token: "valid-token",
      regenerate: true,
      replaceImportId: "import-1",
    });
    mockDb.select.mockImplementationOnce(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => [
          { id: "rec-1", ownerEmail: "owner@example.test", status: "ready" },
        ]),
      };
      return builder;
    });

    await handler({} as any);

    expect(requestTranscript.run).toHaveBeenCalledWith({
      recordingId: "rec-1",
      force: true,
      retryAttempt: undefined,
      regenerate: true,
      replaceImportId: "import-1",
    });
  });

  it("claims a Loom import before running its side effects", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "loom-import",
      token: "valid-token",
    });
    mockRunLoomImportJob.mockResolvedValue({ status: "ready" });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "loom-import",
      result: { status: "ready" },
    });
    expect(mockDb.update).toHaveBeenCalled();
    expect(mockRunLoomImportJob).toHaveBeenCalledWith({
      recordingId: "rec-1",
      ownerEmail: "owner@example.test",
      claimId: expect.any(String),
    });
  });

  it("does not claim a taken-down Loom import", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "loom-import",
      token: "valid-token",
    });
    mockUpdateReturning.mockResolvedValueOnce([]);

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      recordingId: "rec-1",
      kind: "loom-import",
      skipped: true,
      reason: "loom-import-already-running",
    });

    expect(mockNe).toHaveBeenCalledWith("recordings.failureCode", "taken_down");
    expect(mockRunLoomImportJob).not.toHaveBeenCalled();
  });

  it("re-enters finalization with the processing row generation", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "media-ready",
      token: "valid-token",
      retryAttempt: 2,
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "media-ready",
    });
    expect(mockFinalizeRun).toHaveBeenCalledWith({
      id: "rec-1",
      mediaVerificationRetryAttempt: 2,
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
  });

  it("finalizes ended meetings for a ready recording in its owner context", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      token: "valid-token",
    });
    mockRecordingWithStatus("ready");
    mockFinalizeEndedMeetingsForRecording.mockResolvedValue(undefined);

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      recordingId: "rec-1",
      kind: "meeting-finalize",
    });

    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      { userEmail: "owner@example.test", orgId: "org-1" },
      expect.any(Function),
    );
    expect(mockFinalizeEndedMeetingsForRecording).toHaveBeenCalledWith(
      mockDb,
      "rec-1",
      { throwOnFailure: true },
    );
  });

  it("durably retries meeting finalization while the recording is processing", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      token: "valid-token",
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      recordingId: "rec-1",
      kind: "meeting-finalize",
      retryScheduled: true,
      retryAttempt: 1,
      reason: "recording-processing",
    });

    expect(mockRunWithRequestContext).not.toHaveBeenCalled();
    expect(mockFinalizeEndedMeetingsForRecording).not.toHaveBeenCalled();
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      delayMs: 5_000,
      retryAttempt: 1,
      requireAccepted: true,
    });
  });

  it("keeps ready-transition retries active beyond a long upload", async () => {
    const delays: number[] = [];

    for (let retryAttempt = 0; retryAttempt < 7; retryAttempt += 1) {
      mockReadBody.mockResolvedValue({
        recordingId: "rec-1",
        kind: "meeting-finalize",
        token: "valid-token",
        ...(retryAttempt > 0 ? { retryAttempt } : {}),
      });
      mockRecordingWithStatus("processing");

      await expect(handler({} as any)).resolves.toMatchObject({
        ok: true,
        kind: "meeting-finalize",
        retryScheduled: true,
        retryAttempt: retryAttempt + 1,
      });
      const retry = mockDispatchPostFinalizeJob.mock.calls[
        mockDispatchPostFinalizeJob.mock.calls.length - 1
      ]?.[0] as {
        delayMs: number;
      };
      delays.push(retry.delayMs);
    }

    expect(delays.reduce((sum, delay) => sum + delay, 0)).toBeGreaterThan(
      95_000,
    );

    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      token: "valid-token",
      retryAttempt: 7,
    });
    mockRecordingWithStatus("processing");
    await expect(handler({} as any)).rejects.toThrow(
      "Meeting finalization retries exhausted while recording rec-1 remained processing",
    );
  });

  it("keeps stale pending meeting retries alive beyond the two-minute lease", async () => {
    const delays: number[] = [];

    for (let retryAttempt = 0; retryAttempt < 7; retryAttempt += 1) {
      mockReadBody.mockResolvedValue({
        recordingId: "rec-1",
        kind: "meeting-finalize",
        token: "valid-token",
        ...(retryAttempt > 0 ? { retryAttempt } : {}),
      });
      mockRecordingWithStatus("ready");
      mockFinalizeEndedMeetingsForRecording.mockRejectedValueOnce(
        new Error("Meeting finalization was skipped: already-in-progress"),
      );

      await expect(handler({} as any)).resolves.toMatchObject({
        ok: true,
        kind: "meeting-finalize",
        retryScheduled: true,
        retryAttempt: retryAttempt + 1,
      });
      const retry = mockDispatchPostFinalizeJob.mock.calls[
        mockDispatchPostFinalizeJob.mock.calls.length - 1
      ]?.[0] as {
        delayMs: number;
      };
      delays.push(retry.delayMs);
    }

    expect(delays).toEqual([
      5_000, 10_000, 20_000, 30_000, 30_000, 30_000, 30_000,
    ]);
    expect(delays.reduce((sum, delay) => sum + delay, 0)).toBeGreaterThan(
      2 * 60 * 1_000,
    );
  });

  it("re-dispatches delayed meeting finalization while still processing", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      token: "valid-token",
      delayMs: 1_000,
      retryAttempt: 2,
    });

    const pending = handler({} as any);
    await vi.advanceTimersByTimeAsync(1_000);

    await expect(pending).resolves.toMatchObject({
      ok: true,
      recordingId: "rec-1",
      kind: "meeting-finalize",
      retryAttempt: 2,
      dispatchedAfterMs: 1_000,
    });
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      retryAttempt: 2,
      regenerate: undefined,
      replaceImportId: undefined,
      requireAccepted: true,
    });
  });

  it("schedules a durable retry when meeting summary finalization fails", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      token: "valid-token",
    });
    mockRecordingWithStatus("ready");
    mockFinalizeEndedMeetingsForRecording.mockRejectedValueOnce(
      new Error("summary provider unavailable"),
    );

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "meeting-finalize",
      retryScheduled: true,
      retryAttempt: 1,
      error: "summary provider unavailable",
    });
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      delayMs: 5_000,
      retryAttempt: 1,
      requireAccepted: true,
    });
  });

  it("propagates meeting summary failures after durable retries are exhausted", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      token: "valid-token",
      retryAttempt: 7,
    });
    mockRecordingWithStatus("ready");
    mockFinalizeEndedMeetingsForRecording.mockRejectedValueOnce(
      new Error("summary provider unavailable"),
    );

    await expect(handler({} as any)).rejects.toThrow(
      "summary provider unavailable",
    );
    expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalled();
  });

  it("retries failed recordings when meeting transcript finalization is not ready", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      token: "valid-token",
    });
    mockRecordingWithStatus("failed");
    mockFinalizeEndedMeetingsForRecording.mockRejectedValueOnce(
      new Error("Meeting finalization was skipped: no-transcript"),
    );

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      recordingId: "rec-1",
      kind: "meeting-finalize",
      retryScheduled: true,
      retryAttempt: 1,
    });

    expect(mockFinalizeEndedMeetingsForRecording).toHaveBeenCalledWith(
      mockDb,
      "rec-1",
      { throwOnFailure: true },
    );
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      delayMs: 5_000,
      retryAttempt: 1,
      requireAccepted: true,
    });
  });

  it("finalizes a failed recording when its transcript is saved", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "meeting-finalize",
      token: "valid-token",
    });
    mockRecordingWithStatus("failed");
    mockFinalizeEndedMeetingsForRecording.mockResolvedValue(undefined);

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      recordingId: "rec-1",
      kind: "meeting-finalize",
    });
    expect(mockFinalizeEndedMeetingsForRecording).toHaveBeenCalledWith(
      mockDb,
      "rec-1",
      { throwOnFailure: true },
    );
  });

  it("passes captured attempt and generation identities to finalization", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "media-ready",
      token: "valid-token",
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
    mockDb.select.mockImplementationOnce(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => [
          {
            id: "rec-1",
            ownerEmail: "owner@example.test",
            orgId: "org-1",
            status: "processing",
            uploadAttemptId: "attempt-1",
            uploadGenerationId: "generation-1",
          },
        ]),
      };
      return builder;
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "media-ready",
    });

    expect(mockFinalizeRun).toHaveBeenCalledWith({
      id: "rec-1",
      mediaVerificationRetryAttempt: 1,
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
    });
  });

  it("skips media verification jobs for a replaced upload identity", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "media-ready",
      token: "valid-token",
      uploadAttemptId: "attempt-old",
      uploadGenerationId: "generation-old",
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "media-ready",
      skipped: true,
      reason: "upload-identity-changed",
    });

    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("skips media verification jobs without a captured upload identity", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "media-ready",
      token: "valid-token",
      retryAttempt: 2,
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "media-ready",
      skipped: true,
      reason: "upload-identity-missing",
    });
    expect(mockFinalizeRun).not.toHaveBeenCalled();
  });

  it("repairs a missing thumbnail in the owner request context", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "thumbnail",
      token: "valid-token",
    });
    mockDb.select.mockImplementationOnce(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => [
          {
            id: "rec-1",
            ownerEmail: "owner@example.test",
            orgId: "org-1",
            status: "ready",
            uploadGenerationId: null,
          },
        ]),
      };
      return builder;
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "thumbnail",
      result: { status: "generated" },
    });
    expect(mockRunWithRequestContext).toHaveBeenCalledWith(
      { userEmail: "owner@example.test", orgId: "org-1" },
      expect.any(Function),
    );
    expect(mockEnsureRecordingThumbnail).toHaveBeenCalledWith({
      recordingId: "rec-1",
      ownerEmail: "owner@example.test",
    });
  });

  function mockReadyRecordingRow() {
    mockDb.select.mockImplementationOnce(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => [
          {
            id: "rec-1",
            ownerEmail: "owner@example.test",
            orgId: "org-1",
            status: "ready",
            uploadGenerationId: null,
          },
        ]),
      };
      return builder;
    });
  }

  it("levels the audio after the seekable remux in the same job", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "seekable",
      token: "valid-token",
    });
    mockReadyRecordingRow();
    const order: string[] = [];
    mockEnsureRecordingSeekable.mockImplementation(async () => {
      order.push("seekable");
      return { recordingId: "rec-1", status: "optimized", changed: true };
    });
    mockEnsureRecordingAudioLevel.mockImplementation(async () => {
      order.push("audio-level");
      return { recordingId: "rec-1", status: "boosted", changed: true };
    });

    await expect(
      handler({} as Parameters<typeof handler>[0]),
    ).resolves.toMatchObject({
      ok: true,
      kind: "seekable",
      result: { status: "optimized" },
      audioLevel: { status: "boosted" },
    });
    expect(order).toEqual(["seekable", "audio-level"]);
    expect(mockEnsureRecordingAudioLevel).toHaveBeenCalledWith({
      recordingId: "rec-1",
      ownerEmail: "owner@example.test",
    });
  });

  it("keeps the seekable result when audio leveling throws", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "seekable",
      token: "valid-token",
    });
    mockReadyRecordingRow();
    mockEnsureRecordingSeekable.mockResolvedValue({
      recordingId: "rec-1",
      status: "already-optimized",
      changed: false,
    });
    mockEnsureRecordingAudioLevel.mockRejectedValue(new Error("ffmpeg died"));

    await expect(
      handler({} as Parameters<typeof handler>[0]),
    ).resolves.toMatchObject({
      ok: true,
      kind: "seekable",
      result: { status: "already-optimized" },
      audioLevel: { status: "skipped-measure-failed", detail: "ffmpeg died" },
    });
  });

  it("runs a standalone audio-level job for a ready recording", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "audio-level",
      token: "valid-token",
    });
    mockReadyRecordingRow();
    mockEnsureRecordingAudioLevel.mockResolvedValue({
      recordingId: "rec-1",
      status: "already-normal",
      changed: false,
    });

    await expect(
      handler({} as Parameters<typeof handler>[0]),
    ).resolves.toMatchObject({
      ok: true,
      kind: "audio-level",
      result: { status: "already-normal" },
    });
    expect(mockEnsureRecordingSeekable).not.toHaveBeenCalled();
  });

  it("retries a transient audio-level failure as a delayed job", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "audio-level",
      token: "valid-token",
      retryAttempt: 1,
    });
    mockReadyRecordingRow();
    mockEnsureRecordingAudioLevel.mockResolvedValue({
      recordingId: "rec-1",
      status: "skipped-fetch-failed",
      changed: false,
    });

    await expect(
      handler({} as Parameters<typeof handler>[0]),
    ).resolves.toMatchObject({
      ok: true,
      kind: "audio-level",
      retryScheduled: true,
      retryAttempt: 2,
    });
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "rec-1",
        kind: "audio-level",
        retryAttempt: 2,
        requireAccepted: true,
      }),
    );
  });

  it("stops retrying audio leveling after the last attempt", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "audio-level",
      token: "valid-token",
      retryAttempt: 3,
    });
    mockReadyRecordingRow();
    mockEnsureRecordingAudioLevel.mockResolvedValue({
      recordingId: "rec-1",
      status: "skipped-upload-failed",
      changed: false,
    });

    await expect(
      handler({} as Parameters<typeof handler>[0]),
    ).resolves.toMatchObject({ ok: true, retryExhausted: true });
    expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalled();
  });

  it("schedules an audio-level retry when leveling fails inside the seekable job", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "seekable",
      token: "valid-token",
    });
    mockReadyRecordingRow();
    mockEnsureRecordingSeekable.mockResolvedValue({
      recordingId: "rec-1",
      status: "optimized",
      changed: true,
    });
    mockEnsureRecordingAudioLevel.mockRejectedValue(new Error("busy"));

    await expect(
      handler({} as Parameters<typeof handler>[0]),
    ).resolves.toMatchObject({
      kind: "seekable",
      result: { status: "optimized" },
      audioLevelRetryScheduled: true,
    });
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "audio-level", retryAttempt: 1 }),
    );
  });

  it("fails the seekable job when the audio-level retry cannot be dispatched", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "seekable",
      token: "valid-token",
    });
    mockReadyRecordingRow();
    mockEnsureRecordingSeekable.mockResolvedValue({
      recordingId: "rec-1",
      status: "optimized",
      changed: true,
    });
    mockEnsureRecordingAudioLevel.mockResolvedValue({
      recordingId: "rec-1",
      status: "skipped-fetch-failed",
      changed: false,
    });
    mockDispatchPostFinalizeJob.mockRejectedValueOnce(
      new Error("worker unavailable"),
    );

    await expect(handler({} as Parameters<typeof handler>[0])).rejects.toThrow(
      "worker unavailable",
    );
  });

  it("retries transient thumbnail failures with bounded durable delays", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "thumbnail",
      token: "valid-token",
      retryAttempt: 2,
    });
    mockDb.select.mockImplementationOnce(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => [
          {
            id: "rec-1",
            ownerEmail: "owner@example.test",
            orgId: "org-1",
            status: "ready",
            uploadGenerationId: null,
          },
        ]),
      };
      return builder;
    });
    mockEnsureRecordingThumbnail.mockResolvedValue({
      recordingId: "rec-1",
      status: "skipped-media-fetch",
      changed: false,
      detail: "temporary storage outage",
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "thumbnail",
      retryScheduled: true,
      retryAttempt: 3,
    });
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
      recordingId: "rec-1",
      kind: "thumbnail",
      delayMs: 20_000,
      retryAttempt: 3,
      requireAccepted: true,
    });
  });

  it("marks the thumbnail failed once retries are exhausted", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "thumbnail",
      token: "valid-token",
      retryAttempt: 5,
    });
    mockDb.select.mockImplementationOnce(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => [
          {
            id: "rec-1",
            ownerEmail: "owner@example.test",
            orgId: "org-1",
            status: "ready",
            uploadGenerationId: null,
            thumbnailStatus: "pending",
            thumbnailFailureReason: null,
          },
        ]),
      };
      return builder;
    });
    mockEnsureRecordingThumbnail.mockResolvedValue({
      recordingId: "rec-1",
      status: "skipped-media-fetch",
      changed: false,
      detail: "temporary storage outage",
    });

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "thumbnail",
      retryExhausted: true,
    });
    expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalled();
    expect(mockMarkThumbnailFailed).toHaveBeenCalledWith(
      "rec-1",
      "skipped-media-fetch",
      { thumbnailStatus: "pending", thumbnailFailureReason: null },
    );
  });

  it("marks the thumbnail failed once retries are exhausted after an error", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "thumbnail",
      token: "valid-token",
      retryAttempt: 5,
    });
    mockDb.select.mockImplementationOnce(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => [
          {
            id: "rec-1",
            ownerEmail: "owner@example.test",
            orgId: "org-1",
            status: "ready",
            uploadGenerationId: null,
            thumbnailStatus: "pending",
            thumbnailFailureReason: null,
          },
        ]),
      };
      return builder;
    });
    mockEnsureRecordingThumbnail.mockRejectedValueOnce(
      new Error("database unavailable"),
    );

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "thumbnail",
      retryExhausted: true,
      error: "database unavailable",
    });
    expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalled();
    expect(mockMarkThumbnailFailed).toHaveBeenCalledWith(
      "rec-1",
      "database unavailable",
      { thumbnailStatus: "pending", thumbnailFailureReason: null },
    );
  });

  it.each([1, 5])(
    "leaves a recording another run holds to that run, at retry %i",
    async (retryAttempt) => {
      mockReadBody.mockResolvedValue({
        recordingId: "rec-1",
        kind: "thumbnail",
        token: "valid-token",
        retryAttempt,
      });
      mockDb.select.mockImplementationOnce(() => {
        const builder = {
          from: vi.fn(() => builder),
          where: vi.fn(() => builder),
          limit: vi.fn(async () => [
            {
              id: "rec-1",
              ownerEmail: "owner@example.test",
              orgId: "org-1",
              status: "ready",
              uploadGenerationId: null,
              thumbnailStatus: null,
              thumbnailFailureReason: null,
            },
          ]),
        };
        return builder;
      });
      mockEnsureRecordingThumbnail.mockResolvedValue({
        recordingId: "rec-1",
        status: "skipped-lease",
        changed: false,
      });

      const result = await handler({} as Parameters<typeof handler>[0]);

      expect(result).toMatchObject({ ok: true, kind: "thumbnail" });
      expect(result).not.toHaveProperty("retryExhausted");
      expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalled();
      expect(mockMarkThumbnailFailed).not.toHaveBeenCalled();
    },
  );

  it("retries thumbnail jobs when generation throws", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "thumbnail",
      token: "valid-token",
    });
    mockDb.select.mockImplementationOnce(() => {
      const builder = {
        from: vi.fn(() => builder),
        where: vi.fn(() => builder),
        limit: vi.fn(async () => [
          {
            id: "rec-1",
            ownerEmail: "owner@example.test",
            orgId: "org-1",
            status: "ready",
            uploadGenerationId: null,
          },
        ]),
      };
      return builder;
    });
    mockEnsureRecordingThumbnail.mockRejectedValueOnce(
      new Error("database unavailable"),
    );

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "thumbnail",
      retryScheduled: true,
      retryAttempt: 1,
      error: "database unavailable",
    });
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
      recordingId: "rec-1",
      kind: "thumbnail",
      delayMs: 5_000,
      retryAttempt: 1,
      requireAccepted: true,
    });
  });

  it("skips a Loom import when its atomic claim is already held", async () => {
    mockReadBody.mockResolvedValue({
      recordingId: "rec-1",
      kind: "loom-import",
      token: "valid-token",
    });
    mockUpdateReturning.mockResolvedValueOnce([]);

    await expect(handler({} as any)).resolves.toMatchObject({
      ok: true,
      kind: "loom-import",
      skipped: true,
      reason: "loom-import-already-running",
    });
    expect(mockRunLoomImportJob).not.toHaveBeenCalled();
  });
});
