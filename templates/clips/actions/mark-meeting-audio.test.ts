import { beforeEach, expect, it, vi } from "vitest";

import { startMeetingAudioUpload } from "../server/lib/meeting-audio-upload.js";
import markMeetingAudio from "./mark-meeting-audio";

const mocks = vi.hoisted(() => ({
  access: vi.fn(async () => ({
    role: "owner",
    resource: { ownerEmail: "owner@example.com", expiresAt: null },
  })),
  put: vi.fn(),
  limit: vi.fn(),
  storage: vi.fn(),
  start: vi.fn(),
  set: vi.fn(),
  claim: vi.fn(),
  save: vi.fn(),
  abort: vi.fn(),
}));

vi.mock("../server/lib/video-storage.js", () => ({
  resolveClipsVideoStorage: mocks.storage,
  allowsSqlRecordingChunkScratch: () => false,
}));
vi.mock("../server/lib/upload-lease.js", () => ({
  uploadLeaseExpiry: () => "lease",
}));
vi.mock("../server/lib/resumable-session.js", () => ({
  setResumableSession: mocks.save,
}));
vi.mock("../server/lib/resumable-upload-cleanup.js", () => ({
  abortResumableUploadSession: mocks.abort,
}));
vi.mock("@agent-native/core/application-state", () => ({
  appStatePut: mocks.put,
}));
vi.mock("@agent-native/core/sharing", () => ({ assertAccess: mocks.access }));
vi.mock("../server/db/index.js", async () => ({
  schema: await import("../server/db/schema.js"),
  getDb: () => ({
    update: () => ({ set: mocks.set }),
    select: () => ({
      from: () => ({
        innerJoin: () => ({ where: () => ({ limit: mocks.limit }) }),
      }),
    }),
  }),
}));

const target = { recordingId: "rec1", meetingId: "meeting1" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.storage.mockResolvedValue({
    mode: "own",
    provider: { id: "configured", resumable: { startSession: mocks.start } },
  });
  mocks.start.mockResolvedValue({ sessionId: "upload", meta: {} });
  mocks.set.mockReturnValue({ where: () => ({ returning: mocks.claim }) });
  mocks.claim.mockResolvedValue([{ id: "rec1" }]);
});

it("requires the owner and a matching uploading meeting before marking the layout", async () => {
  mocks.limit.mockResolvedValueOnce([]);
  await expect(markMeetingAudio.run(target)).rejects.toThrow("No meeting");
  expect(mocks.access).toHaveBeenCalledWith("recording", "rec1", "owner");
  expect(mocks.put).not.toHaveBeenCalled();
  mocks.limit.mockResolvedValueOnce([
    { id: "meeting1", status: "uploading", videoUrl: null },
  ]);
  expect(await markMeetingAudio.run(target)).toEqual({
    ...target,
    layout: "mic-left-system-right",
  });
  expect(mocks.claim).not.toHaveBeenCalled();
  expect(mocks.start).not.toHaveBeenCalled();
  expect(mocks.put).not.toHaveBeenCalled();
});

it("marks the layout when media arrives", async () => {
  mocks.limit.mockResolvedValueOnce([
    { id: "meeting1", status: "uploading", videoUrl: null },
  ]);
  await startMeetingAudioUpload(target);
  expect(mocks.put).toHaveBeenCalledWith(
    "owner@example.com",
    "meeting-audio-layout-rec1",
    expect.objectContaining({ layout: "mic-left-system-right" }),
  );
});

it("starts a resumable upload after web End marks the empty recording ready", async () => {
  mocks.limit.mockResolvedValueOnce([
    { id: "meeting1", status: "ready", videoUrl: null },
  ]);
  await startMeetingAudioUpload(target);
  expect(mocks.storage).toHaveBeenCalledWith({
    intent: "existing",
    recordingId: "rec1",
    email: "owner@example.com",
  });
  expect(mocks.set).toHaveBeenCalledWith(
    expect.objectContaining({
      status: "processing",
      uploadLeaseExpiresAt: "lease",
    }),
  );
  expect(mocks.start).toHaveBeenCalledWith(
    "rec1.mp4",
    "video/mp4",
    expect.any(Number),
  );
  expect(mocks.save).toHaveBeenCalledWith(
    "rec1",
    expect.objectContaining({
      providerId: "configured",
      sessionId: "upload",
      bytesUploaded: 0,
      lastCommittedIndex: -1,
    }),
  );
});

it("refuses existing media and a lost upload claim", async () => {
  mocks.limit.mockResolvedValueOnce([
    { id: "meeting1", status: "ready", videoUrl: "existing" },
  ]);
  await expect(startMeetingAudioUpload(target)).rejects.toThrow("No meeting");
  mocks.limit.mockResolvedValueOnce([
    { id: "meeting1", status: "uploading", videoUrl: null },
  ]);
  mocks.claim.mockResolvedValueOnce([]);
  await expect(startMeetingAudioUpload(target)).rejects.toThrow(
    "recording changed",
  );
  expect(mocks.start).not.toHaveBeenCalled();
});

it("leaves the transcript alone when no resumable storage is available", async () => {
  mocks.limit.mockResolvedValueOnce([
    { id: "meeting1", status: "ready", videoUrl: null },
  ]);
  mocks.storage.mockResolvedValueOnce({ mode: "own", provider: null });
  await expect(startMeetingAudioUpload(target)).rejects.toThrow(
    "requires resumable",
  );
  expect(mocks.set).not.toHaveBeenCalled();
  expect(mocks.put).not.toHaveBeenCalled();
});

it("aborts the provider session and restores ready after a failed setup", async () => {
  mocks.limit.mockResolvedValueOnce([
    { id: "meeting1", status: "ready", videoUrl: null },
  ]);
  mocks.save.mockRejectedValueOnce(new Error("write failed"));
  mocks.abort.mockResolvedValueOnce(true);
  await expect(startMeetingAudioUpload(target)).rejects.toThrow("write failed");
  expect(mocks.abort).toHaveBeenCalledWith(
    expect.objectContaining({ sessionId: "upload" }),
    expect.anything(),
  );
  expect(mocks.set).toHaveBeenLastCalledWith({
    status: "ready",
    uploadLeaseExpiresAt: null,
  });
});
