import { beforeEach, describe, expect, it, vi } from "vitest";

const recording = vi.hoisted(() => ({
  id: "rec-1",
  status: "ready",
  kind: "screen",
  hasAudio: true,
  videoUrl: "https://storage.example.com/clips/rec-1.mp4",
  videoFormat: "mp4",
  storageMode: "own" as "own" | "hosted" | null,
  sourceAppName: null,
  mediaUpdatedAt: "2026-12-01T00:00:00.000Z",
  videoSizeBytes: 1024,
  editsJson: null as string | null,
  captureMetadataJson: null as string | null,
}));
const mockFetchProviderBytes = vi.hoisted(() => vi.fn());

vi.mock("drizzle-orm", () => ({
  and: vi.fn((...args: unknown[]) => args),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
}));

vi.mock("../db/index.js", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({ where: async () => [{ ...recording }] }),
    }),
  }),
  schema: {
    recordings: new Proxy({}, { get: (_target, key) => String(key) }),
  },
}));

vi.mock("@agent-native/core/application-state", () => ({
  readAppState: vi.fn(async () => null),
  writeAppState: vi.fn(async () => {}),
  deleteAppState: vi.fn(async () => {}),
}));

vi.mock("../../actions/lib/ensure-seekable-video.js", () => ({
  fetchProviderBytes: (...args: unknown[]) => mockFetchProviderBytes(...args),
  isRemoteProviderUrl: (url: string | null) =>
    typeof url === "string" && url.startsWith("https://"),
}));

vi.mock("./audio-level-repair-state.js", () => ({
  clearAudioLevelRepairPending: vi.fn(async () => {}),
}));

vi.mock("./recording-media-cleanup.js", () => ({
  deleteRecordingMediaObjects: vi.fn(),
  deleteStoredMediaUrl: vi.fn(),
  deleteSupersededHostedMedia: vi.fn(),
}));

vi.mock("./recordings.js", () => ({
  ownerEmailMatches: (column: unknown, email: string) => ({ column, email }),
}));

vi.mock("./upload-recording-media.js", () => ({
  uploadRecordingMedia: vi.fn(),
}));

vi.mock("./video-remux.js", () => ({
  isFfmpegAvailable: () => true,
  resolveFfmpegCommand: () => "ffmpeg",
  withRemuxSlot: <T>(run: () => Promise<T>) => run(),
}));

import { ensureRecordingAudioLevel } from "./audio-level.js";

describe("ensureRecordingAudioLevel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    recording.storageMode = "own";
    recording.editsJson = null;
    recording.captureMetadataJson = null;
    mockFetchProviderBytes.mockResolvedValue({
      ok: false,
      reason: "skipped-fetch-failed",
    });
  });

  it("leaves a Motion clip untouched without downloading it", async () => {
    recording.captureMetadataJson = JSON.stringify({ captureMode: "motion" });

    const result = await ensureRecordingAudioLevel({
      recordingId: "rec-1",
      ownerEmail: "owner@example.test",
    });

    expect(result).toEqual({
      recordingId: "rec-1",
      status: "skipped-authoritative-source",
      changed: false,
    });
    expect(mockFetchProviderBytes).not.toHaveBeenCalled();
  });

  it("reads a self-hosted file through the signed reader, legacy keys included", async () => {
    await ensureRecordingAudioLevel({
      recordingId: "rec-1",
      ownerEmail: "owner@example.test",
    });

    expect(mockFetchProviderBytes).toHaveBeenCalledWith(recording.videoUrl, {
      recordingId: "rec-1",
      storageMode: "own",
      allowLegacyObjectKey: true,
      maxBytes: 1024 * 1024 * 1024,
    });
  });

  it("refuses the legacy key for media stored outside the app's layout", async () => {
    recording.editsJson = JSON.stringify({ mediaStorageLayout: "external" });

    await ensureRecordingAudioLevel({
      recordingId: "rec-1",
      ownerEmail: "owner@example.test",
    });

    expect(mockFetchProviderBytes).toHaveBeenCalledWith(
      recording.videoUrl,
      expect.objectContaining({ allowLegacyObjectKey: false }),
    );
  });
});
