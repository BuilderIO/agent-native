import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchServerUploadStatus: vi.fn(),
  trashStaleServerRecordings: vi.fn(async () => {}),
}));

vi.mock("@/lib/local-recording-upload", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/local-recording-upload")>()),
  fetchServerUploadStatus: mocks.fetchServerUploadStatus,
  trashStaleServerRecordings: mocks.trashStaleServerRecordings,
}));

import {
  getRecordingBackupMeta,
  putRecordingBackupChunk,
  putRecordingBackupMeta,
  updateRecordingBackupMeta,
} from "@/lib/recording-backup";
import { FakeLockManager } from "@/lib/testing/fake-lock-manager";

import { findLocalRecordingsToFinish } from "./use-local-recording-recovery";

async function saveCopy(): Promise<void> {
  await putRecordingBackupChunk("reconciled", 0, new Blob(["data"]));
  await putRecordingBackupMeta({
    recordingId: "reconciled",
    mimeType: "video/webm",
    durationMs: 4_000,
    width: 1,
    height: 1,
    hasAudio: true,
    hasCamera: false,
    bytes: 4,
    chunkCount: 1,
    savedAt: "2026-10-01T10:00:00.000Z",
    completedAt: "2026-10-01T10:00:04.000Z",
    uploadedAt: "2026-10-01T10:00:05.000Z",
    ownerEmail: "me@example.com",
    state: "uploaded",
    serverRecordingId: "srv-reconciled",
    localOnly: false,
  });
}

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("IDBKeyRange", IDBKeyRange);
  vi.stubGlobal("navigator", { locks: new FakeLockManager() });
  mocks.fetchServerUploadStatus.mockResolvedValue({
    found: true,
    status: "ready",
    verificationPending: false,
    sourceSizeBytes: null,
    durationMs: 4_000,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("reconciling ready local copies", () => {
  it("does not overwrite a retry completed during the server status lookup", async () => {
    await saveCopy();
    mocks.fetchServerUploadStatus.mockImplementationOnce(async () => {
      await updateRecordingBackupMeta("reconciled", {
        state: "recorded-local",
        keptAfterUpload: null,
        keptAfterUploadAt: null,
        serverRecordingId: "retry-server-id",
      });
      return {
        found: true,
        status: "ready",
        verificationPending: false,
        sourceSizeBytes: null,
        durationMs: 4_000,
      };
    });

    const scan = await findLocalRecordingsToFinish("me@example.com");

    expect(scan.pending[0]).toMatchObject({
      state: "recorded-local",
      keptAfterUpload: null,
      keptAfterUploadAt: null,
      serverRecordingId: "retry-server-id",
    });
    expect(scan.waitingOnServer).toBe(1);
    expect(await getRecordingBackupMeta("reconciled")).toMatchObject({
      state: "recorded-local",
      keptAfterUpload: null,
      keptAfterUploadAt: null,
      serverRecordingId: "retry-server-id",
    });
  });

  it("starts reminder age when a processing copy becomes unverified", async () => {
    await saveCopy();
    const retainedAtMs = Date.parse("2026-12-10T10:00:00.000Z");

    const firstScan = await findLocalRecordingsToFinish(
      "me@example.com",
      retainedAtMs,
    );
    const retained = await getRecordingBackupMeta("reconciled");

    expect(firstScan.pending.map((copy) => copy.recordingId)).toEqual([
      "reconciled",
    ]);
    expect(retained).toMatchObject({
      keptAfterUpload: "unverified",
      keptAfterUploadAt: new Date(retainedAtMs).toISOString(),
    });

    const afterRetentionAge = await findLocalRecordingsToFinish(
      "me@example.com",
      retainedAtMs + 8 * 24 * 60 * 60_000,
    );
    const explicitRecovery = await findLocalRecordingsToFinish(
      "me@example.com",
      retainedAtMs + 8 * 24 * 60 * 60_000,
      true,
    );

    expect(afterRetentionAge.pending).toEqual([]);
    expect(explicitRecovery.pending.map((copy) => copy.recordingId)).toEqual([
      "reconciled",
    ]);
    expect(await getRecordingBackupMeta("reconciled")).not.toBeNull();
  });
});
