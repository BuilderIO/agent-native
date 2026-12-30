import {
  putRecordingBackupChunk,
  putRecordingBackupMeta,
  type RecordingBackupMeta,
} from "@/lib/recording-backup";

export function meta(
  recordingId: string,
  overrides: Partial<RecordingBackupMeta> = {},
): RecordingBackupMeta {
  return {
    recordingId,
    mimeType: "video/webm",
    durationMs: 4_000,
    width: 1,
    height: 1,
    hasAudio: true,
    hasCamera: false,
    bytes: 4,
    chunkCount: 2,
    savedAt: "2026-10-01T10:00:00.000Z",
    completedAt: "2026-10-01T10:00:04.000Z",
    ownerEmail: "me@example.com",
    ...overrides,
  };
}

export async function saveCopy(m: RecordingBackupMeta) {
  await putRecordingBackupChunk(m.recordingId, 0, new Blob(["ab"]));
  await putRecordingBackupChunk(m.recordingId, 1, new Blob(["cd"]));
  await putRecordingBackupMeta(m);
}
