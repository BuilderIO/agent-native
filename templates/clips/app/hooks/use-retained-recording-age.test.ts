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
  type RecordingBackupMeta,
} from "@/lib/recording-backup";
import { FakeLockManager } from "@/lib/testing/fake-lock-manager";

import { findLocalRecordingsToFinish } from "./use-local-recording-recovery";

async function saveCopy(meta: RecordingBackupMeta): Promise<void> {
  await putRecordingBackupChunk(meta.recordingId, 0, new Blob(["data"]));
  await putRecordingBackupMeta(meta);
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

describe("retained recording reminder age", () => {
  it("uses retention time for an old recording kept after upload", async () => {
    await saveCopy({
      recordingId: "recently-kept",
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
      keptAfterUploadAt: "2026-12-10T09:00:00.000Z",
      ownerEmail: "me@example.com",
      state: "uploaded",
      keptAfterUpload: "unverified",
      serverRecordingId: "srv-recently-kept",
      localOnly: false,
    });

    const retainedAtMs = Date.parse("2026-12-10T10:00:00.000Z");
    const scan = await findLocalRecordingsToFinish(
      "me@example.com",
      retainedAtMs,
    );

    expect(scan.pending.map((copy) => copy.recordingId)).toEqual([
      "recently-kept",
    ]);
    expect(await getRecordingBackupMeta("recently-kept")).not.toBeNull();
  });

});
