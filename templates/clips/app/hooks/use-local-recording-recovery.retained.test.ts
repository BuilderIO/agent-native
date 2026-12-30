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
  getRecordingBackupChunks,
} from "@/lib/recording-backup";
import { FakeLockManager } from "@/lib/testing/fake-lock-manager";

import { meta, saveCopy } from "./local-recording-recovery.fixture";
import { findLocalRecordingsToFinish } from "./use-local-recording-recovery";

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("IDBKeyRange", IDBKeyRange);
  vi.stubGlobal("navigator", { locks: new FakeLockManager() });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("retained copies without a ready server recording", () => {
  it.each(["failed", "missing", "unreachable"] as const)(
    "keeps an old retained copy visible when its server row is %s",
    async (serverStatus) => {
      const oldDate = "2026-10-01T10:00:00.000Z";
      await saveCopy(
        meta("old-retained", {
          savedAt: oldDate,
          completedAt: oldDate,
          uploadedAt: oldDate,
          state: "uploaded",
          keptAfterUpload: "unverified",
          keptAfterUploadAt: oldDate,
          serverRecordingId: "srv-old-retained",
        }),
      );
      if (serverStatus === "failed") {
        mocks.fetchServerUploadStatus.mockResolvedValue({
          found: true,
          status: "failed",
          verificationPending: false,
          sourceSizeBytes: null,
          durationMs: null,
        });
      } else if (serverStatus === "missing") {
        mocks.fetchServerUploadStatus.mockResolvedValue({ found: false });
      } else {
        mocks.fetchServerUploadStatus.mockRejectedValue(
          new Error("status unavailable"),
        );
      }

      const scan = await findLocalRecordingsToFinish(
        "me@example.com",
        Date.parse("2026-12-10T10:00:00.000Z"),
      );

      expect(scan.pending.map((copy) => copy.recordingId)).toEqual([
        "old-retained",
      ]);
      expect(await getRecordingBackupMeta("old-retained")).not.toBeNull();
      expect(await getRecordingBackupChunks("old-retained")).toHaveLength(2);
    },
  );
});
