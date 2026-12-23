import { beforeEach, expect, it, vi } from "vitest";

const readBlob = vi.hoisted(() => vi.fn());
const writeTempFile = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/application-state", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/application-state")
  >()),
  appStateGet: readBlob,
}));
vi.mock("node:fs/promises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs/promises")>()),
  writeFile: writeTempFile,
}));

import {
  loadRecordingMediaFile,
  type PublicAgentRecording,
} from "./public-agent-context";

const recording = {
  id: "rec-1",
  ownerEmail: "recorder@example.test",
  orgId: null,
  videoFormat: "mp4",
  videoUrl: "/api/video/rec-1",
  videoSizeBytes: 5,
} as PublicAgentRecording;

beforeEach(() => {
  vi.clearAllMocks();
  readBlob.mockResolvedValue({ data: Buffer.from("12345").toString("base64") });
});

it.each(["read", "connect"])(
  "does not report a local blob %s failure as a disk outage",
  async (syscall) => {
    readBlob.mockRejectedValueOnce(
      Object.assign(new Error("internal connection detail"), { syscall }),
    );
    await expect(loadRecordingMediaFile(recording)).rejects.toMatchObject({
      statusCode: 502,
      message: "Recording media could not be fetched.",
    });
    expect(readBlob).toHaveBeenCalledWith(
      expect.any(String),
      "recording-blob-rec-1",
    );
    expect(writeTempFile).not.toHaveBeenCalled();
  },
);

it("reports a failed temp write without exposing the path or requiring a syscall field", async () => {
  writeTempFile.mockRejectedValueOnce(
    new Error("failed to write /private/temp/path"),
  );
  await expect(loadRecordingMediaFile(recording)).rejects.toMatchObject({
    statusCode: 503,
    message: "Recording temporary storage is unavailable.",
  });
  expect(readBlob).toHaveBeenCalledWith(
    expect.any(String),
    "recording-blob-rec-1",
  );
  expect(writeTempFile).toHaveBeenCalledOnce();
});
