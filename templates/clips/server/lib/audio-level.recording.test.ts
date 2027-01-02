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
const mockWithRemuxSlot = vi.hoisted(() => vi.fn());
const mockUploadRecordingMedia = vi.hoisted(() => vi.fn());
const mockNoteCompressedCopyRewritten = vi.hoisted(() => vi.fn());
const mockQueueBuilderMediaCompression = vi.hoisted(() => vi.fn());
const leveledUrl = "https://storage.example.com/clips/rec-1-leveled.mp4";

vi.mock("drizzle-orm", () => ({
  and: vi.fn((...args: unknown[]) => args),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
}));

vi.mock("../db/index.js", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({ where: async () => [{ ...recording }] }),
    }),
    update: () => ({
      set: () => ({
        where: () => ({ returning: async () => [{ videoUrl: leveledUrl }] }),
      }),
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

vi.mock("./builder-media-compression.js", () => ({
  noteCompressedCopyRewritten: (...args: unknown[]) =>
    mockNoteCompressedCopyRewritten(...args),
  queueBuilderMediaCompression: (...args: unknown[]) =>
    mockQueueBuilderMediaCompression(...args),
}));

vi.mock("./recording-media-cleanup.js", () => ({
  deleteRecordingMediaObjects: vi.fn(),
  deleteStoredMediaUrl: vi.fn(async () => true),
  deleteSupersededHostedMedia: vi.fn(),
}));

vi.mock("./recordings.js", () => ({
  ownerEmailMatches: (column: unknown, email: string) => ({ column, email }),
}));

vi.mock("./upload-recording-media.js", () => ({
  uploadRecordingMedia: (...args: unknown[]) =>
    mockUploadRecordingMedia(...args),
}));

vi.mock("./video-remux.js", () => ({
  isFfmpegAvailable: vi.fn(() => true),
  resolveFfmpegCommand: () => "ffmpeg",
  withRemuxSlot: (...args: unknown[]) => mockWithRemuxSlot(...args),
}));

import { clearAudioLevelRepairPending } from "./audio-level-repair-state.js";
import { ensureRecordingAudioLevel } from "./audio-level.js";
import { isFfmpegAvailable } from "./video-remux.js";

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
    mockNoteCompressedCopyRewritten.mockResolvedValue(true);
    mockQueueBuilderMediaCompression.mockResolvedValue({ queued: true });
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

  function prepareBoost() {
    mockFetchProviderBytes.mockResolvedValue({
      ok: true,
      bytes: new Uint8Array([1, 2, 3]),
    });
    mockWithRemuxSlot.mockResolvedValue({
      changed: true,
      bytes: new Uint8Array([4, 5, 6]),
      measurement: { integratedLufs: -40, samplePeakDbfs: -20 },
      gainDb: 24,
    });
    mockUploadRecordingMedia.mockResolvedValue({
      url: leveledUrl,
      provider: "builder",
      id: "asset-1",
    });
  }

  it("keeps the repair pending until a retry with ffmpeg succeeds", async () => {
    const request = { recordingId: "rec-1", ownerEmail: "owner@example.test" };
    vi.mocked(isFfmpegAvailable).mockReturnValueOnce(false);
    await expect(ensureRecordingAudioLevel(request)).resolves.toMatchObject({
      status: "skipped-no-ffmpeg",
      changed: false,
    });
    expect(mockFetchProviderBytes).not.toHaveBeenCalled();
    expect(clearAudioLevelRepairPending).not.toHaveBeenCalled();

    prepareBoost();
    await expect(ensureRecordingAudioLevel(request)).resolves.toMatchObject({
      status: "boosted",
      changed: true,
    });
    expect(clearAudioLevelRepairPending).toHaveBeenCalledTimes(1);
    expect(clearAudioLevelRepairPending).toHaveBeenCalledWith("rec-1");
  });

  it("records the leveled file for Builder compression", async () => {
    prepareBoost();
    const result = await ensureRecordingAudioLevel({
      recordingId: "rec-1",
      ownerEmail: "owner@example.test",
    });

    expect(result).toMatchObject({ status: "boosted", changed: true });
    expect(mockNoteCompressedCopyRewritten).toHaveBeenCalledWith({
      recordingId: "rec-1",
      ownerEmail: "owner@example.test",
      fromUrl: recording.videoUrl,
      toUrl: leveledUrl,
    });
    expect(mockQueueBuilderMediaCompression).toHaveBeenCalledWith({
      recordingId: "rec-1",
      ownerEmail: "owner@example.test",
      videoUrl: leveledUrl,
      mimeType: "video/mp4",
      providerId: "builder",
      assetDbId: "asset-1",
      sourceSizeBytes: 3,
    });
  });
});
