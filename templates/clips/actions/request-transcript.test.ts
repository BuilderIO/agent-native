import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockSelectRows = vi.hoisted(() => ({
  queue: [] as Array<Array<Record<string, unknown>>>,
  lockedRows: null as Array<Array<Record<string, unknown>>> | null,
  lockedWhereConditions: [] as unknown[],
}));
const mockInsertReturning = vi.hoisted(() =>
  vi.fn(async () => [{ recordingId: "rec_native" }]),
);
const mockInsertOnConflict = vi.hoisted(() =>
  vi.fn(() => ({ returning: mockInsertReturning })),
);
const mockInsertOnConflictDoNothing = vi.hoisted(() =>
  vi.fn(() => ({ returning: mockInsertReturning })),
);
const mockInsertValues = vi.hoisted(() =>
  vi.fn(() => ({
    onConflictDoUpdate: mockInsertOnConflict,
    onConflictDoNothing: mockInsertOnConflictDoNothing,
  })),
);
const mockUpdateReturning = vi.hoisted(() =>
  vi.fn(async () => [{ recordingId: "rec_native" }]),
);
const mockUpdateWhere = vi.hoisted(() =>
  vi.fn(() => ({ returning: mockUpdateReturning })),
);
const mockUpdateSet = vi.hoisted(() =>
  vi.fn(() => ({ where: mockUpdateWhere })),
);
const mockDb = vi.hoisted(() => ({
  select: vi.fn(() => ({
    from: vi.fn((table: Record<string, unknown>) => {
      let whereCondition: unknown;
      const queryResult = {
        limit: vi.fn(async () => mockSelectRows.queue.shift() ?? []),
        for: vi.fn(async () => {
          if (!("mediaUpdatedAt" in table))
            return mockSelectRows.queue.shift() ?? [];
          mockSelectRows.lockedWhereConditions.push(whereCondition);
          return mockSelectRows.lockedRows === null
            ? [{ id: "rec_native" }]
            : (mockSelectRows.lockedRows.shift() ?? []);
        }),
      };
      return {
        where: vi.fn((condition: unknown) => {
          whereCondition = condition;
          return queryResult;
        }),
        leftJoin: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn(async () => {
              const rows = mockSelectRows.queue.shift() ?? [];
              return rows.length
                ? rows.map((row) => ({
                    mediaUpdatedAt: "media-1",
                    ...row,
                  }))
                : [{ mediaUpdatedAt: "media-1" }];
            }),
          })),
        })),
      };
    }),
  })),
  insert: vi.fn(() => ({
    values: mockInsertValues,
  })),
  update: vi.fn(() => ({
    set: mockUpdateSet,
  })),
  transaction: vi.fn(async (run: (tx: any) => Promise<unknown>) => run(mockDb)),
}));
const mockLayout = vi.hoisted(() =>
  vi.fn(async (): Promise<Record<string, unknown> | null> => null),
);
const mockWriteAppState = vi.hoisted(() => vi.fn());
const mockFetchLoomTranscript = vi.hoisted(() => vi.fn());
const mockExportToBrainRun = vi.hoisted(() => vi.fn());
const mockRegenerateTitleRun = vi.hoisted(() => vi.fn());
const mockRegenerateSummaryRun = vi.hoisted(() => vi.fn());
const mockQueueTitleRegenerationRequest = vi.hoisted(() => vi.fn());
const mockResolveHasBuilderGatewayCredential = vi.hoisted(() => vi.fn());
const mockTranscribeWithBuilder = vi.hoisted(() => vi.fn());
const mockPrepareRecordingTranscriptionAudio = vi.hoisted(() => vi.fn());
const mockAssertAccess = vi.hoisted(() => vi.fn());
const mockDispatchPostFinalizeJob = vi.hoisted(() =>
  vi.fn(async () => undefined),
);
const mockFinalizeEndedMeetingsForRecording = vi.hoisted(() => vi.fn());
const mockTrack = vi.hoisted(() => vi.fn());
const mockSaveTranscriptVersion = vi.hoisted(() =>
  vi.fn(async () => "version_1"),
);

vi.mock("@agent-native/core", () => ({
  defineAction: (options: unknown) => options,
}));

vi.mock("@agent-native/core/application-state", () => ({
  readAppState: vi.fn(),
  appStateGet: mockLayout,
  writeAppState: (...args: unknown[]) => mockWriteAppState(...args),
}));

vi.mock("@agent-native/core/credentials", () => ({
  resolveCredential: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  resolveHasBuilderGatewayCredential: (...args: unknown[]) =>
    mockResolveHasBuilderGatewayCredential(...args),
  BuilderCredentialLookupError: class BuilderCredentialLookupError extends Error {},
}));

vi.mock("@agent-native/core/transcription/builder", () => ({
  transcribeWithBuilder: (...args: unknown[]) =>
    mockTranscribeWithBuilder(...args),
}));

vi.mock("@agent-native/core/sharing", async (original) => ({
  ...(await original<typeof import("@agent-native/core/sharing")>()),
  assertAccess: (...args: unknown[]) => mockAssertAccess(...args),
}));

vi.mock("@agent-native/core/tracking", () => ({
  track: (...args: unknown[]) => mockTrack(...args),
}));

vi.mock("drizzle-orm", async (original) => ({
  ...(await original<typeof import("drizzle-orm")>()),
  and: vi.fn((...args: unknown[]) => args),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  isNull: vi.fn((column: unknown) => ({ isNull: column })),
  ne: vi.fn((column: unknown, value: unknown) => ({ ne: [column, value] })),
  or: vi.fn((...args: unknown[]) => ({ or: args })),
}));

vi.mock("../server/db/index.js", () => ({
  getDb: () => mockDb,
  schema: {
    recordings: {
      id: "recordings.id",
      ownerEmail: "recordings.ownerEmail",
      mediaUpdatedAt: "recordings.mediaUpdatedAt",
      title: "recordings.title",
      titleSource: "recordings.titleSource",
      description: "recordings.description",
      durationMs: "recordings.durationMs",
      videoUrl: "recordings.videoUrl",
      videoFormat: "recordings.videoFormat",
      videoSizeBytes: "recordings.videoSizeBytes",
      hasAudio: "recordings.hasAudio",
      sourceAppName: "recordings.sourceAppName",
      sourceWindowTitle: "recordings.sourceWindowTitle",
      storageMode: "recordings.storageMode",
    },
    recordingTranscripts: {
      recordingId: "recordingTranscripts.recordingId",
      status: "recordingTranscripts.status",
      fullText: "recordingTranscripts.fullText",
      segmentsJson: "recordingTranscripts.segmentsJson",
      updatedAt: "recordingTranscripts.updatedAt",
      language: "recordingTranscripts.language",
      retryCount: "recordingTranscripts.retryCount",
      source: "recordingTranscripts.source",
      importId: "recordingTranscripts.importId",
    },
  },
}));

vi.mock("../server/lib/transcript-versions.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/lib/transcript-versions.js")
  >()),
  saveTranscriptVersion: (...args: unknown[]) =>
    mockSaveTranscriptVersion(...args),
}));

vi.mock("../server/lib/recordings.js", () => ({
  getCurrentOwnerEmail: vi.fn(() => "owner@example.com"),
  ownerEmailMatches: (column: unknown, email: string) => ({
    column,
    email,
    kind: "ownerEmailMatches",
  }),
}));

vi.mock("../server/lib/post-finalize-dispatch.js", () => ({
  dispatchPostFinalizeJob: mockDispatchPostFinalizeJob,
}));

vi.mock("./regenerate-title.js", () => ({
  default: { run: (...args: unknown[]) => mockRegenerateTitleRun(...args) },
  queueTitleRegenerationRequest: (...args: unknown[]) =>
    mockQueueTitleRegenerationRequest(...args),
}));

vi.mock("./regenerate-summary.js", () => ({
  default: { run: (...args: unknown[]) => mockRegenerateSummaryRun(...args) },
}));

vi.mock("./export-to-brain.js", () => ({
  default: { run: (...args: unknown[]) => mockExportToBrainRun(...args) },
}));

vi.mock("./lib/audio-only-transcription.js", () => ({
  AudioOnlyExtractionError: class AudioOnlyExtractionError extends Error {},
  assertAudioHasAudibleSignal: vi.fn(),
  isNoExtractableAudioError: vi.fn(() => false),
  isTransientExtractionError: vi.fn(() => false),
  audioExtractionTimeoutMs: vi.fn(() => 30_000),
  extractAudioOnlyWithFfmpeg: vi.fn(),
}));

vi.mock("./lib/recording-audio-source.js", () => ({
  prepareRecordingTranscriptionAudio: (...args: unknown[]) =>
    mockPrepareRecordingTranscriptionAudio(...args),
}));

vi.mock("./lib/loom-transcript.js", () => ({
  fetchLoomTranscript: (...args: unknown[]) => mockFetchLoomTranscript(...args),
  loomTranscriptUnavailableMessage: () => "Loom transcript unavailable.",
}));

vi.mock("./lib/finalize-ended-meetings.js", () => ({
  finalizeEndedMeetingsForRecording: (...args: unknown[]) =>
    mockFinalizeEndedMeetingsForRecording(...args),
}));

import { PENDING_TRANSCRIPT_HEARTBEAT_MS } from "../shared/transcript-status";
import {
  builderTranscriptionTimeoutMs,
  importLoomTranscriptForRecording,
  isSafeTranscriptCleanupReplacement,
  recordingMediaFetchTimeoutMs,
  resolveCleanupSegmentsJson,
  transcribeWithBuilderModelFallback,
} from "./request-transcript";
import requestTranscript from "./request-transcript";

const existingSegments = JSON.stringify([
  { startMs: 0, endMs: 1200, text: "Saved transcript." },
]);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("resolveCleanupSegmentsJson", () => {
  const measured = JSON.stringify([
    { startMs: 0, endMs: 1_200, text: "hello there" },
    { startMs: 1_200, endMs: 2_400, text: "second cue" },
  ]);

  it("keeps measured timings rather than re-synthesizing them", () => {
    const cleaned = JSON.parse(
      resolveCleanupSegmentsJson(measured, "Hello there. Second cue.", 120_000),
    );
    expect(cleaned).toEqual([
      { startMs: 0, endMs: 1_200, text: "Hello there." },
      { startMs: 1_200, endMs: 2_400, text: "Second cue." },
    ]);
  });

  it("rewrites sequence-preserving cleanup while retaining attribution", () => {
    const attributed = JSON.stringify([
      {
        startMs: 0,
        endMs: 900,
        text: "old mic words",
        source: "mic",
        speaker: "Me",
      },
      {
        startMs: 900,
        endMs: 1_800,
        text: "old system words",
        source: "system",
        speaker: "Them",
      },
    ]);
    const cleaned = JSON.parse(
      resolveCleanupSegmentsJson(
        attributed,
        "Old mic words. Old system words.",
        120_000,
      ),
    );

    expect(cleaned).toEqual([
      {
        startMs: 0,
        endMs: 900,
        text: "Old mic words.",
        source: "mic",
        speaker: "Me",
      },
      {
        startMs: 900,
        endMs: 1_800,
        text: "Old system words.",
        source: "system",
        speaker: "Them",
      },
    ]);
  });

  it("keeps the original when cleanup cannot preserve speaker boundaries", () => {
    const attributed = JSON.stringify([
      {
        startMs: 0,
        endMs: 900,
        text: "old mic words",
        source: "mic",
        speaker: "Me",
      },
      {
        startMs: 900,
        endMs: 1_800,
        text: "old system words",
        source: "system",
        speaker: "Them",
      },
    ]);

    expect(
      resolveCleanupSegmentsJson(
        attributed,
        "Cleaned transcript text",
        120_000,
      ),
    ).toBeNull();
  });

  it("applies shorter cleanup output to unattributed measured cues", () => {
    const measured = JSON.stringify([
      { startMs: 0, endMs: 900, text: "filler one" },
      { startMs: 900, endMs: 1_800, text: "filler two" },
      { startMs: 1_800, endMs: 2_700, text: "keep this" },
    ]);
    const cleaned = JSON.parse(
      resolveCleanupSegmentsJson(measured, "keep this", 120_000),
    );

    expect(cleaned.map((segment: { text: string }) => segment.text)).toEqual([
      "keep",
      "this",
    ]);
    expect(
      cleaned.map((segment: { startMs: number; endMs: number }) => [
        segment.startMs,
        segment.endMs,
      ]),
    ).toEqual([
      [900, 1_800],
      [1_800, 2_700],
    ]);
  });

  it("synthesizes cues only when no measured timings exist", () => {
    for (const empty of [null, undefined, "", "[]"]) {
      const out = JSON.parse(
        resolveCleanupSegmentsJson(empty, "one two three four", 120_000),
      );
      expect(out.length).toBeGreaterThan(0);
      expect(out[0].text).toBe("one two three four");
    }
  });

  it("does not stretch a sparse transcript across the whole recording", () => {
    const sparse = JSON.stringify([
      { startMs: 0, endMs: 900, text: "I'm in the Builder desktop app," },
      { startMs: 900, endMs: 1_800, text: "and I zipped a PNG file and" },
    ]);
    const kept = JSON.parse(
      resolveCleanupSegmentsJson(sparse, "cleaned up text here", 135_000),
    );
    expect(kept[kept.length - 1].endMs).toBe(1_800);
    expect(kept.map((segment: { text: string }) => segment.text)).toEqual([
      "cleaned up",
      "text here",
    ]);
  });

  it("does not rewrite no-space speaker cues without a safe alignment", () => {
    const measured = JSON.stringify([
      {
        startMs: 0,
        endMs: 900,
        text: "古い字幕",
        source: "system",
        speaker: "Them",
      },
      {
        startMs: 900,
        endMs: 1_800,
        text: "を確認",
        source: "mic",
        speaker: "Me",
      },
    ]);
    const cleanedText = "新しい日本語の字幕です";
    expect(
      resolveCleanupSegmentsJson(measured, cleanedText, 120_000),
    ).toBeNull();
  });
});

describe("builderTranscriptionTimeoutMs", () => {
  it("keeps short or unknown recordings on the historical timeout", () => {
    expect(builderTranscriptionTimeoutMs(null)).toBe(45_000);
    expect(builderTranscriptionTimeoutMs(30_000)).toBe(45_000);
  });

  it("scales longer recordings without exceeding the Netlify function budget", () => {
    expect(builderTranscriptionTimeoutMs(15 * 60_000)).toBe(65_000);
  });

  it("allows an operator override while preserving safety bounds", () => {
    vi.stubEnv("CLIPS_BUILDER_TRANSCRIPTION_TIMEOUT_MS", "120000");
    expect(builderTranscriptionTimeoutMs(60_000)).toBe(65_000);

    vi.stubEnv("CLIPS_BUILDER_TRANSCRIPTION_TIMEOUT_MS", "50000");
    expect(builderTranscriptionTimeoutMs(60_000)).toBe(50_000);
  });
});

describe("recordingMediaFetchTimeoutMs", () => {
  it("gives long recordings enough time to download before extraction", () => {
    expect(recordingMediaFetchTimeoutMs(null, null)).toBe(45_000);
    expect(recordingMediaFetchTimeoutMs(250 * 1024 * 1024, null)).toBe(80_000);
    expect(recordingMediaFetchTimeoutMs(null, 55 * 60_000)).toBe(90_000);
  });

  it("budgets for the larger of the stored size and the duration estimate", () => {
    // A small stored size can describe the compressed copy while the CDN
    // still serves the original upload.
    expect(recordingMediaFetchTimeoutMs(10 * 1024 * 1024, 55 * 60_000)).toBe(
      90_000,
    );
    expect(recordingMediaFetchTimeoutMs(250 * 1024 * 1024, 60_000)).toBe(
      80_000,
    );
  });

  it("allows a bounded operator override", () => {
    vi.stubEnv("CLIPS_TRANSCRIPTION_MEDIA_FETCH_TIMEOUT_MS", "100000");
    expect(recordingMediaFetchTimeoutMs(null, null)).toBe(100_000);

    vi.stubEnv("CLIPS_TRANSCRIPTION_MEDIA_FETCH_TIMEOUT_MS", "300000");
    expect(recordingMediaFetchTimeoutMs(null, null)).toBe(120_000);
  });
});

describe("isSafeTranscriptCleanupReplacement", () => {
  it("keeps complete cleanups and rejects destructive truncation", () => {
    const source = "a".repeat(28_445);

    expect(isSafeTranscriptCleanupReplacement(source, "b".repeat(27_000))).toBe(
      true,
    );
    expect(isSafeTranscriptCleanupReplacement(source, "b".repeat(171))).toBe(
      false,
    );
  });
});

describe("Builder model fallback", () => {
  const options = {
    audioBytes: new Uint8Array([1, 2, 3]),
    mimeType: "audio/webm",
    diarize: true,
  };

  beforeEach(() => {
    mockTranscribeWithBuilder.mockReset();
  });

  it("retries with the Builder gateway default when the selected model is unavailable", async () => {
    const fallbackResult = {
      text: "Recovered transcript.",
      language: "en",
      durationSeconds: 1,
      segments: [],
    };
    mockTranscribeWithBuilder
      .mockRejectedValueOnce(
        new Error("Required AI model is not available in your region"),
      )
      .mockResolvedValueOnce(fallbackResult);

    await expect(transcribeWithBuilderModelFallback(options)).resolves.toEqual(
      fallbackResult,
    );
    expect(mockTranscribeWithBuilder).toHaveBeenNthCalledWith(1, {
      ...options,
      model: "gemini-3-1-flash-lite",
    });
    expect(mockTranscribeWithBuilder).toHaveBeenNthCalledWith(2, options);
  });

  it("does not duplicate non-model failures", async () => {
    const error = new Error("Builder transcription timed out after 45 seconds");
    mockTranscribeWithBuilder.mockRejectedValueOnce(error);

    await expect(transcribeWithBuilderModelFallback(options)).rejects.toBe(
      error,
    );
    expect(mockTranscribeWithBuilder).toHaveBeenCalledTimes(1);
  });
});

describe("requestTranscript regeneration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelectRows.queue = [];
    mockSelectRows.lockedRows = null;
    mockSelectRows.lockedWhereConditions = [];
    mockResolveHasBuilderGatewayCredential.mockResolvedValue(true);
    mockAssertAccess.mockResolvedValue({
      role: "editor",
      resource: { expiresAt: null, ownerEmail: "owner@example.com" },
    });
    mockPrepareRecordingTranscriptionAudio.mockResolvedValue({
      mimeType: "audio/mp4",
      maxVolumeDb: -12,
      chunks: [
        { audioBytes: new Uint8Array([1, 2, 3]), startMs: 0, durationMs: 1200 },
      ],
    });
    mockTranscribeWithBuilder.mockResolvedValue({
      text: "Fresh transcript.",
      language: "en",
      segments: [{ startMs: 0, endMs: 1200, text: "Fresh transcript." }],
    });
    mockExportToBrainRun.mockResolvedValue({ status: "skipped" });
    mockRegenerateSummaryRun.mockResolvedValue({ queued: true });
  });

  it("completes transcript-backed title and summary handoff before returning", async () => {
    mockRegenerateTitleRun.mockResolvedValue({
      updated: true,
      summaryQueued: true,
    });
    mockSelectRows.queue = [
      [
        {
          status: "ready",
          fullText: "Opening filler before the actual product feedback.",
          segmentsJson: JSON.stringify([
            {
              startMs: 0,
              endMs: 1200,
              text: "Opening filler before the actual product feedback.",
            },
          ]),
          updatedAt: "2026-07-09T00:00:00.000Z",
          language: "en",
          retryCount: 0,
        },
      ],
      [
        {
          title: "Untitled recording",
          titleSource: "default",
          description: "",
          durationMs: 1200,
        },
      ],
    ];

    const result = await requestTranscript.run({
      recordingId: "rec_native",
    });

    expect(mockRegenerateTitleRun).toHaveBeenCalledWith({
      recordingId: "rec_native",
      transcriptText: "Opening filler before the actual product feedback.",
      includeSummary: true,
      automatic: true,
    });
    expect(result).toMatchObject({
      recordingId: "rec_native",
      status: "ready",
      cleanupQueued: false,
      titleQueued: true,
      summaryQueued: true,
    });
  });

  it("does not run automatic transcript cleanup", async () => {
    mockSelectRows.queue = [
      [
        {
          status: "ready",
          fullText: "Saved transcript.",
          segmentsJson: existingSegments,
          updatedAt: "2026-07-09T00:00:00.000Z",
          language: "en",
          retryCount: 0,
        },
      ],
      [
        {
          title: "Human title",
          titleSource: "manual",
          description: "Saved",
          durationMs: 1200,
        },
      ],
    ];

    const result = await requestTranscript.run({ recordingId: "rec_native" });

    expect(result).toMatchObject({
      recordingId: "rec_native",
      status: "ready",
      cleanupQueued: false,
    });
    expect(mockTrack).not.toHaveBeenCalled();
  });

  it("tracks terminal cloud transcription failure without user content", async () => {
    mockTranscribeWithBuilder.mockRejectedValue(new Error("private detail"));
    mockSelectRows.queue = [
      [{ status: "failed", retryCount: 0 }],
      [],
      [
        {
          videoUrl: "https://cdn.example.com/recording.webm",
          videoFormat: "webm",
          hasAudio: true,
          durationMs: 1200,
          title: "Private title",
        },
      ],
      [],
    ];

    const result = await requestTranscript.run({ recordingId: "rec_failed" });

    expect(result).toMatchObject({
      recordingId: "rec_failed",
      status: "failed",
    });
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_transcription_failed",
      {
        failure_code: "CLOUD_FAILED",
        stage: "transcription",
        retryable: false,
        output_id: "rec_failed",
        output_type: "clip",
      },
      { userId: "owner@example.com" },
    );
    expect(JSON.stringify(mockTrack.mock.calls)).not.toContain(
      "private detail",
    );
    expect(JSON.stringify(mockTrack.mock.calls)).not.toContain("Private title");
  });

  it("does not save a transcript generated from media replaced during transcription", async () => {
    mockSelectRows.queue = [
      [{ status: "failed", retryCount: 0 }],
      [{ recordingId: "rec_native" }],
      [
        {
          mediaUpdatedAt: "media-1",
          videoUrl: "https://cdn.example.com/recording.webm",
          videoFormat: "webm",
          hasAudio: true,
          durationMs: 1200,
          title: "Clip",
        },
      ],
      [],
      [{ mediaUpdatedAt: "media-2" }],
      [{ recordingId: "rec_native" }],
    ];
    mockSelectRows.lockedRows = [[{ id: "rec_native" }], [], []];

    await expect(
      requestTranscript.run({ recordingId: "rec_native" }),
    ).rejects.toMatchObject({ errorCode: "recording_media_changed" });

    expect(mockTranscribeWithBuilder).toHaveBeenCalledOnce();
    expect(mockInsertValues).not.toHaveBeenCalled();
    expect(
      mockUpdateSet.mock.calls.some(([row]) => (row as any).status === "ready"),
    ).toBe(false);
    expect(
      mockUpdateSet.mock.calls.some(
        ([row]) => (row as any).status === "failed",
      ),
    ).toBe(false);
    expect(mockSelectRows.lockedWhereConditions.at(-1)).toContainEqual({
      column: "recordings.mediaUpdatedAt",
      value: "media-1",
    });
  });

  it("fails a multi-part recording as CHUNK_FAILED without saving a partial transcript", async () => {
    mockPrepareRecordingTranscriptionAudio.mockResolvedValue({
      mimeType: "audio/mp4",
      maxVolumeDb: -12,
      chunks: [
        { audioBytes: new Uint8Array([1, 2]), startMs: 0, durationMs: 480_000 },
        {
          audioBytes: new Uint8Array([3, 4]),
          startMs: 480_000,
          durationMs: 60_000,
        },
      ],
    });
    mockTranscribeWithBuilder
      .mockResolvedValueOnce({
        text: "First part.",
        language: "en",
        segments: [{ startMs: 0, endMs: 1000, text: "First part." }],
      })
      .mockRejectedValue(new Error("Gemini returned malformed JSON"));
    mockSelectRows.queue = [
      [{ status: "failed", retryCount: 0 }],
      [],
      [
        {
          videoUrl: "https://cdn.builder.io/o/recording",
          videoFormat: "mp4",
          hasAudio: true,
          durationMs: 540_000,
          title: "Long talk",
        },
      ],
      [],
    ];

    const result = await requestTranscript.run({ recordingId: "rec_long" });

    expect(result).toMatchObject({ recordingId: "rec_long", status: "failed" });
    expect(mockTranscribeWithBuilder).toHaveBeenCalledTimes(2);
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_transcription_failed",
      expect.objectContaining({ failure_code: "CHUNK_FAILED" }),
      expect.anything(),
    );
    expect(mockWriteAppState).toHaveBeenCalledWith(
      "transcript-cleanup-rec_long",
      expect.objectContaining({
        status: "builder-transcription-failed",
        chunkIndex: 1,
        chunkCount: 2,
      }),
    );
    const savedRows = [
      ...mockInsertValues.mock.calls.map(([row]) => row),
      ...mockUpdateSet.mock.calls.map(([row]) => row),
    ] as Array<Record<string, unknown>>;
    expect(savedRows.some((row) => row.status === "ready")).toBe(false);
    expect(savedRows).toContainEqual(
      expect.objectContaining({
        status: "failed",
        failureCode: "CHUNK_FAILED",
      }),
    );
  });

  it.each(["ready", "pending", "rewind"])(
    "saves named audio over the live draft even if a final flush changed its timestamp (%s)",
    async (status) => {
      const earlier =
        status === "rewind"
          ? [
              {
                startMs: 0,
                endMs: 5000,
                source: "system",
                text: "Earlier.",
                recovered: true,
              },
            ]
          : [];
      const offset = earlier.length ? 5000 : 0;
      const draft = {
        recordingId: "rec_ready",
        ownerEmail: "owner@example.com",
        status: "ready",
        fullText: "Live draft",
        segmentsJson: JSON.stringify(earlier),
        source: null,
        updatedAt: "earlier",
      };
      mockLayout.mockResolvedValueOnce({ layout: "mic-left-system-right" });
      mockSelectRows.queue = [
        [status === "pending" ? { status, fullText: "" } : draft],
        [
          {
            videoUrl: "/api/uploads/rec_ready/blob",
            hasAudio: true,
            durationMs: 1200,
          },
        ],
        [{ ...draft, updatedAt: "later" }],
        [{ title: "Human title", titleSource: "manual" }],
      ];
      mockPrepareRecordingTranscriptionAudio.mockResolvedValueOnce({
        mimeType: "audio/mp4",
        maxVolumeDb: -12,
        chunks: [
          { audioBytes: new Uint8Array([1]), startMs: 0, durationMs: 1200 },
        ],
        channelLevels: { windowMs: 600, left: [-20, -90], right: [-90, -20] },
      });
      mockTranscribeWithBuilder.mockResolvedValueOnce({
        text: "Speaker A: Hello. Speaker B: Hi.",
        segments: [
          { startMs: 0, endMs: 600, text: "Hello.", speakerLabel: "A" },
          { startMs: 600, endMs: 1200, text: "Hi.", speakerLabel: "B" },
        ],
      });
      await requestTranscript.run({
        recordingId: "rec_ready",
        force: true,
        regenerate: true,
        replaceImportId: null,
      });
      expect(mockUpdateSet).not.toHaveBeenCalledWith(
        expect.objectContaining({ status: "pending" }),
      );
      expect(mockLayout).toHaveBeenCalledWith(
        "owner@example.com",
        "meeting-audio-layout-rec_ready",
      );
      expect(mockPrepareRecordingTranscriptionAudio).toHaveBeenCalledWith(
        expect.objectContaining({ extractor: expect.any(Function) }),
      );
      expect(mockUpdateSet).toHaveBeenCalledWith(
        expect.objectContaining({
          source: "meeting-audio",
          status: "ready",
          fullText:
            (offset ? "Them: Earlier.\n\n" : "") + "owner: Hello.\n\nB: Hi.",
          segmentsJson: JSON.stringify([
            ...earlier,
            {
              startMs: offset,
              endMs: offset + 600,
              text: "Hello.",
              speaker: "owner",
              source: "mic",
            },
            {
              startMs: offset + 600,
              endMs: offset + 1200,
              text: "Hi.",
              speaker: "B",
              source: "system",
            },
          ]),
        }),
      );
      expect(mockUpdateWhere).not.toHaveBeenCalledWith(
        expect.arrayContaining([
          { column: "recordingTranscripts.updatedAt", value: "earlier" },
        ]),
      );
    },
  );

  it("replaces a ready transcript when regeneration is explicitly requested", async () => {
    const oldTranscript = {
      recordingId: "rec_ready",
      ownerEmail: "owner@example.com",
      status: "ready",
      fullText: "Old transcript.",
      segmentsJson: JSON.stringify([
        { startMs: 0, endMs: 1200, text: "Old transcript." },
      ]),
      updatedAt: "2026-07-09T00:00:00.000Z",
      language: "en",
      retryCount: 0,
      source: null,
      importId: null,
    };
    mockSelectRows.queue = [
      [oldTranscript],
      [
        {
          videoUrl: "https://private-storage.example.test/clips/rec_ready",
          storageMode: "hosted",
          videoFormat: "webm",
          hasAudio: true,
          durationMs: 1200,
          title: "Human title",
        },
      ],
      [oldTranscript],
      [{ title: "Human title", titleSource: "manual" }],
    ];

    const result = await requestTranscript.run({
      recordingId: "rec_ready",
      force: true,
      regenerate: true,
    });

    expect(mockAssertAccess).toHaveBeenCalledWith(
      "recording",
      "rec_ready",
      "editor",
    );
    expect(mockPrepareRecordingTranscriptionAudio).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "rec_ready",
        videoUrl: "https://private-storage.example.test/clips/rec_ready",
        storageMode: "hosted",
      }),
    );
    expect(result).toMatchObject({
      recordingId: "rec_ready",
      status: "ready",
      provider: "builder",
    });
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "ready",
        fullText: "Fresh transcript.",
        failureReason: null,
      }),
    );
    expect(
      mockUpdateSet.mock.calls.some(
        ([patch]) => (patch as { status?: string }).status === "pending",
      ),
    ).toBe(false);
    expect(mockRegenerateSummaryRun).toHaveBeenCalledWith({
      recordingId: "rec_ready",
    });
    expect(mockSaveTranscriptVersion).toHaveBeenCalledTimes(1);
    expect(mockSaveTranscriptVersion).toHaveBeenCalledWith(
      mockDb,
      oldTranscript,
      { reason: "regenerate", replacedBy: null },
    );
  });

  it.each(["tool", "frontend"] as const)(
    "queues %s retries in the post-finalize worker",
    async (caller) => {
      const result = await requestTranscript.run(
        {
          recordingId: "rec_ready",
          force: true,
          regenerate: true,
        },
        { caller } as any,
      );

      expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
        recordingId: "rec_ready",
        kind: "transcript",
        regenerate: true,
        replaceImportId: null,
      });
      expect(result).toEqual({
        recordingId: "rec_ready",
        status: "pending",
        queued: true,
        regenerate: true,
        provider: "background",
      });
      expect(mockSelectRows.queue).toHaveLength(0);
    },
  );

  it("does not queue a duplicate agent retry while a transcript is pending", async () => {
    mockSelectRows.queue = [
      [
        {
          status: "pending",
          updatedAt: new Date().toISOString(),
        },
      ],
    ];

    const result = await requestTranscript.run(
      { recordingId: "rec_ready", force: true },
      { caller: "tool" } as any,
    );

    expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalled();
    expect(result).toEqual({
      recordingId: "rec_ready",
      status: "pending",
      skipped: true,
      reason: "already-pending",
    });
  });

  it("reports an unavailable AI model instead of queuing a regeneration", async () => {
    mockResolveHasBuilderGatewayCredential.mockResolvedValue(false);
    mockSelectRows.queue = [
      [{ status: "ready", updatedAt: new Date().toISOString() }],
    ];

    await expect(
      requestTranscript.run(
        { recordingId: "rec_ready", force: true, regenerate: true },
        { caller: "frontend" } as Parameters<typeof requestTranscript.run>[1],
      ),
    ).rejects.toMatchObject({
      errorCode: "ai_model_unavailable",
      statusCode: 409,
    });
    expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalled();
  });

  it("reports a retryable error when the Builder connection can't be checked", async () => {
    const { BuilderCredentialLookupError } =
      await import("@agent-native/core/server");
    mockResolveHasBuilderGatewayCredential.mockRejectedValue(
      new BuilderCredentialLookupError(),
    );
    mockSelectRows.queue = [
      [{ status: "failed", updatedAt: new Date().toISOString() }],
    ];

    await expect(
      requestTranscript.run({ recordingId: "rec_ready", force: true }, {
        caller: "frontend",
      } as Parameters<typeof requestTranscript.run>[1]),
    ).rejects.toMatchObject({
      errorCode: "ai_model_lookup_unavailable",
      statusCode: 503,
    });
    expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalled();
  });

  it("still queues a forced request for a ready transcript without an AI model", async () => {
    mockResolveHasBuilderGatewayCredential.mockResolvedValue(false);
    mockSelectRows.queue = [
      [{ status: "ready", updatedAt: new Date().toISOString() }],
    ];

    await requestTranscript.run({ recordingId: "rec_ready", force: true }, {
      caller: "frontend",
    } as Parameters<typeof requestTranscript.run>[1]);

    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledTimes(1);
  });

  it("keeps the ready transcript when regeneration fails", async () => {
    mockTranscribeWithBuilder.mockRejectedValue(
      new Error("Builder transcription failed (503 Service Unavailable)"),
    );
    mockSelectRows.queue = [
      [
        {
          status: "ready",
          fullText: "Saved transcript.",
          segmentsJson: existingSegments,
          updatedAt: "2026-07-09T00:00:00.000Z",
          language: "en",
          retryCount: 0,
        },
      ],
      [
        {
          videoUrl: "https://cdn.example.com/recording.webm",
          videoFormat: "webm",
          hasAudio: true,
          durationMs: 1200,
          title: "Human title",
        },
      ],
      [
        {
          status: "ready",
          fullText: "Saved transcript.",
          segmentsJson: existingSegments,
          language: "en",
        },
      ],
      [
        {
          title: "Human title",
          titleSource: "manual",
          durationMs: 1200,
        },
      ],
    ];

    const result = await requestTranscript.run({
      recordingId: "rec_ready",
      force: true,
      regenerate: true,
    });

    expect(result).toMatchObject({
      recordingId: "rec_ready",
      status: "ready",
      provider: "existing",
      preserved: true,
    });
    expect(mockUpdateSet).not.toHaveBeenCalled();
    expect(mockTrack).not.toHaveBeenCalled();
  });

  it("records a retryable failure and schedules a retry when the Builder credential lookup is unavailable", async () => {
    const { BuilderCredentialLookupError } =
      await import("@agent-native/core/server");
    mockResolveHasBuilderGatewayCredential.mockRejectedValue(
      new BuilderCredentialLookupError(),
    );
    mockSelectRows.queue = [[]];

    const result = await requestTranscript.run({ recordingId: "rec_new" });

    expect(result).toMatchObject({ recordingId: "rec_new", status: "failed" });
    expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "rec_new",
        kind: "transcript",
        retryAttempt: 1,
      }),
    );
  });

  it("falls back to Builder when native transcription is unavailable", async () => {
    mockTranscribeWithBuilder.mockResolvedValue({
      text: "Recovered from the spoken recording.",
      language: "en",
      segments: [
        {
          startMs: 0,
          endMs: 1200,
          text: "Recovered from the spoken recording.",
          speakerLabel: "Speaker 1",
        },
      ],
    });
    mockSelectRows.queue = [
      [
        {
          status: "failed",
          fullText: "",
          segmentsJson: "[]",
          updatedAt: "2026-07-09T00:00:00.000Z",
          language: "en",
          retryCount: 0,
        },
      ],
      [{ recordingId: "rec_empty" }],
      [
        {
          videoUrl: "https://cdn.example.com/recording.webm",
          videoFormat: "webm",
          hasAudio: true,
          durationMs: 1200,
          title: "Human title",
        },
      ],
      [{ status: "pending", fullText: "", segmentsJson: "[]" }],
      [{ recordingId: "rec_empty" }],
      [{ title: "Human title", titleSource: "manual", description: "Saved" }],
    ];

    const result = await requestTranscript.run({
      recordingId: "rec_empty",
      force: true,
    });

    expect(result).toMatchObject({
      recordingId: "rec_empty",
      status: "ready",
      provider: "builder",
    });
    expect(mockTranscribeWithBuilder).toHaveBeenCalledTimes(1);
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "ready",
        fullText: "Recovered from the spoken recording.",
        failureReason: null,
        segmentsJson: JSON.stringify([
          {
            startMs: 0,
            endMs: 1200,
            text: "Recovered from the spoken recording.",
            speaker: "Speaker 1",
          },
        ]),
      }),
    );
    expect(mockTranscribeWithBuilder).toHaveBeenCalledWith(
      expect.objectContaining({ diarize: true }),
    );
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_completed",
      expect.objectContaining({
        recording_attempt_id: "rec_empty",
        output_id: "rec_empty",
      }),
      expect.anything(),
    );
  });

  it("saves a recording with no speech as ready with an empty transcript", async () => {
    mockTranscribeWithBuilder.mockResolvedValue({
      text: "",
      language: "en",
      segments: [],
    });
    mockSelectRows.queue = [
      [
        {
          status: "failed",
          fullText: "",
          segmentsJson: "[]",
          updatedAt: "2026-07-09T00:00:00.000Z",
          language: "en",
          retryCount: 0,
        },
      ],
      [{ recordingId: "rec_silent" }],
      [
        {
          videoUrl: "https://cdn.example.com/recording.webm",
          videoFormat: "webm",
          hasAudio: true,
          durationMs: 1200,
          title: "Human title",
        },
      ],
      [{ status: "pending", fullText: "", segmentsJson: "[]" }],
      [{ recordingId: "rec_silent" }],
    ];

    const result = await requestTranscript.run({
      recordingId: "rec_silent",
      force: true,
    });

    expect(result).toMatchObject({
      recordingId: "rec_silent",
      status: "ready",
      segments: 0,
      provider: "builder",
    });
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "ready",
        fullText: "",
        failureReason: null,
        failureCode: null,
        segmentsJson: "[]",
      }),
    );
    expect(mockUpdateSet).not.toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed" }),
    );
    expect(mockRegenerateSummaryRun).not.toHaveBeenCalled();
    expect(mockTrack).toHaveBeenCalledWith(
      "recording_completed",
      expect.objectContaining({
        recording_attempt_id: "rec_silent",
        has_transcript: false,
      }),
      expect.anything(),
    );
    expect(mockTrack).not.toHaveBeenCalledWith(
      "recording_transcription_failed",
      expect.anything(),
      expect.anything(),
    );
  });

  it("keeps the ready transcript when a regeneration finds no speech", async () => {
    mockTranscribeWithBuilder.mockResolvedValue({
      text: "",
      language: "en",
      segments: [],
    });
    mockSelectRows.queue = [
      [
        {
          status: "ready",
          fullText: "Saved transcript.",
          segmentsJson: existingSegments,
          updatedAt: "2026-07-09T00:00:00.000Z",
          language: "en",
          retryCount: 0,
        },
      ],
      [
        {
          videoUrl: "https://cdn.example.com/recording.webm",
          videoFormat: "webm",
          hasAudio: true,
          durationMs: 1200,
          title: "Human title",
        },
      ],
      [
        {
          status: "ready",
          fullText: "Saved transcript.",
          segmentsJson: existingSegments,
          language: "en",
        },
      ],
      [
        {
          title: "Human title",
          titleSource: "manual",
          durationMs: 1200,
        },
      ],
    ];

    const result = await requestTranscript.run({
      recordingId: "rec_ready",
      force: true,
      regenerate: true,
    });

    expect(result).toMatchObject({
      recordingId: "rec_ready",
      status: "ready",
      provider: "existing",
      preserved: true,
    });
    expect(mockUpdateSet).not.toHaveBeenCalled();
  });

  it("keeps a language-mismatched ready transcript when its retry finds no speech", async () => {
    mockTranscribeWithBuilder.mockResolvedValue({
      text: "",
      language: "en",
      segments: [],
    });
    const mismatched = {
      status: "ready",
      fullText: "这是一个用于测试的转录文本内容",
      segmentsJson: "[]",
      language: "en",
    };
    mockSelectRows.queue = [
      [{ ...mismatched, updatedAt: "2026-07-09T00:00:00.000Z", retryCount: 0 }],
      [{ recordingId: "rec_mismatch" }],
      [
        {
          videoUrl: "https://cdn.example.com/recording.webm",
          videoFormat: "webm",
          hasAudio: true,
          durationMs: 1200,
          title: "Human title",
        },
      ],
      [mismatched],
      [mismatched],
      [{ title: "Human title", titleSource: "manual", durationMs: 1200 }],
    ];

    const result = await requestTranscript.run({
      recordingId: "rec_mismatch",
      force: true,
    });

    expect(result).toMatchObject({
      recordingId: "rec_mismatch",
      status: "ready",
      provider: "existing",
      preserved: true,
    });
    expect(mockUpdateSet).not.toHaveBeenCalledWith(
      expect.objectContaining({ fullText: "" }),
    );
    expect(mockUpdateSet).not.toHaveBeenCalledWith(
      expect.objectContaining({ status: "ready" }),
    );
    expect(mockUpdateSet).not.toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed" }),
    );
  });

  it("does not transcribe a settled no-speech recording again on an unforced request", async () => {
    mockSelectRows.queue = [
      [
        {
          status: "ready",
          fullText: "",
          segmentsJson: "[]",
          updatedAt: "2026-07-09T00:00:00.000Z",
          language: "en",
          retryCount: 0,
        },
      ],
    ];

    const result = await requestTranscript.run({ recordingId: "rec_silent" });

    expect(result).toMatchObject({
      recordingId: "rec_silent",
      status: "ready",
      skipped: true,
      reason: "no-speech",
    });
    expect(mockTranscribeWithBuilder).not.toHaveBeenCalled();
    expect(mockUpdateSet).not.toHaveBeenCalled();
  });

  it("transcribes a no-speech recording again when the user retries", async () => {
    mockSelectRows.queue = [
      [
        {
          status: "ready",
          fullText: "",
          segmentsJson: "[]",
          updatedAt: "2026-07-09T00:00:00.000Z",
          language: "en",
          retryCount: 0,
        },
      ],
      [{ recordingId: "rec_silent" }],
      [
        {
          videoUrl: "https://cdn.example.com/recording.webm",
          videoFormat: "webm",
          hasAudio: true,
          durationMs: 1200,
          title: "Human title",
        },
      ],
      [{ status: "pending", fullText: "", segmentsJson: "[]" }],
      [{ recordingId: "rec_silent" }],
      [{ title: "Human title", titleSource: "manual", description: "Saved" }],
    ];

    const result = await requestTranscript.run({
      recordingId: "rec_silent",
      force: true,
    });

    expect(result).toMatchObject({ status: "ready", provider: "builder" });
    expect(mockTranscribeWithBuilder).toHaveBeenCalledTimes(1);
  });

  it("keeps a still-running transcription marked live instead of going stale", async () => {
    vi.useFakeTimers();
    try {
      let finishBuilder: (() => void) | undefined;
      mockTranscribeWithBuilder.mockImplementation(
        () =>
          new Promise((resolve) => {
            finishBuilder = () =>
              resolve({
                text: "Long recording transcript.",
                language: "en",
                segments: [
                  {
                    startMs: 0,
                    endMs: 1200,
                    text: "Long recording transcript.",
                  },
                ],
              });
          }),
      );
      mockSelectRows.queue = [
        [
          {
            status: "failed",
            fullText: "",
            segmentsJson: "[]",
            updatedAt: "2026-07-09T00:00:00.000Z",
            language: "en",
            retryCount: 0,
          },
        ],
        [{ recordingId: "rec_slow" }],
        [
          {
            videoUrl: "https://cdn.example.com/recording.webm",
            videoFormat: "webm",
            hasAudio: true,
            durationMs: 45 * 60_000,
            title: "Human title",
          },
        ],
        [{ status: "pending", fullText: "", segmentsJson: "[]" }],
        [{ recordingId: "rec_slow" }],
        [{ title: "Human title", titleSource: "manual", description: "Saved" }],
      ];

      const runPromise = requestTranscript.run({
        recordingId: "rec_slow",
        force: true,
      });

      await vi.advanceTimersByTimeAsync(
        PENDING_TRANSCRIPT_HEARTBEAT_MS + 1_000,
      );

      expect(finishBuilder).toBeDefined();
      expect(
        mockUpdateSet.mock.calls.some(([patch]) => {
          const keys = Object.keys(patch as Record<string, unknown>);
          return keys.length === 1 && keys[0] === "updatedAt";
        }),
      ).toBe(true);

      finishBuilder?.();
      await runPromise;
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([false, true])(
    "rechecks expiry after provider work (owner=%s)",
    async (owner) => {
      mockAssertAccess.mockResolvedValue({
        role: owner ? "owner" : "editor",
        resource: {
          expiresAt: null,
          ownerEmail: owner ? "owner@example.com" : "other-owner@example.test",
        },
      });
      mockSelectRows.queue = [
        [
          {
            status: "ready",
            fullText: "Fake prior transcript",
            segmentsJson: "[]",
            updatedAt: "2026-07-09T00:00:00.000Z",
            language: "en",
            importId: null,
          },
        ],
        [
          {
            mediaUpdatedAt: "media-1",
            videoUrl: "https://example.test/fake.webm",
            videoFormat: "webm",
            hasAudio: true,
            durationMs: 1200,
            title: "Fake Clip",
          },
        ],
        [
          {
            status: "ready",
            fullText: "Fake prior transcript",
            segmentsJson: "[]",
            importId: null,
          },
        ],
      ];
      mockTranscribeWithBuilder.mockImplementationOnce(async () => {
        mockSelectRows.lockedRows = [
          [
            {
              id: "rec_native",
              ownerEmail: owner
                ? "owner@example.com"
                : "other-owner@example.test",
              expiresAt: "2000-01-01T00:00:00Z",
            },
          ],
        ];
        return {
          text: "Fake delayed transcript",
          language: "en",
          segments: [
            { startMs: 0, endMs: 1200, text: "Fake delayed transcript" },
          ],
        };
      });
      const pending = requestTranscript.run({
        recordingId: "rec_native",
        regenerate: true,
      });
      if (owner)
        await expect(pending).resolves.toMatchObject({ status: "ready" });
      else {
        await expect(pending).rejects.toMatchObject({ statusCode: 403 });
        expect(
          mockUpdateSet.mock.calls.some(
            ([row]) =>
              (row as { fullText?: string }).fullText ===
              "Fake delayed transcript",
          ),
        ).toBe(false);
        expect(mockSaveTranscriptVersion).not.toHaveBeenCalled();
      }
      expect(mockTranscribeWithBuilder).toHaveBeenCalledOnce();
    },
  );

  describe("with an imported transcript", () => {
    const pendingRow = {
      status: "pending",
      fullText: "",
      segmentsJson: "[]",
      updatedAt: "2026-07-09T00:00:00.000Z",
      language: "en",
      retryCount: 0,
      source: null,
    };
    // Mostly CJK text under the default "en" language: an automatic
    // transcript like this would be retried as language-mismatched.
    const importedRow = {
      status: "ready",
      fullText: "このプルリクエストはチャートの不具合を三つ直します。",
      segmentsJson: JSON.stringify([
        {
          startMs: 0,
          endMs: 4000,
          text: "このプルリクエストはチャートの不具合を三つ直します。",
        },
      ]),
      language: "en",
      source: "imported",
      importId: "import_1",
    };
    const recordingRow = {
      mediaUpdatedAt: "media-1",
      videoUrl: "https://cdn.example.com/recording.mp4",
      videoFormat: "mp4",
      hasAudio: true,
      durationMs: 4000,
      title: "PR 7419",
    };
    const titleRow = {
      title: "PR 7419",
      titleSource: "manual",
      description: "Saved",
      durationMs: 4000,
    };
    const cloudTextWrites = () =>
      mockUpdateSet.mock.calls.filter(
        ([values]) =>
          (values as { fullText?: string }).fullText === "Fresh transcript.",
      );

    it("keeps an import that finished before the job started", async () => {
      mockSelectRows.queue = [[importedRow], [titleRow]];

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
      });

      expect(result).toMatchObject({ status: "ready", provider: "existing" });
      expect(mockTranscribeWithBuilder).not.toHaveBeenCalled();
      expect(cloudTextWrites()).toHaveLength(0);
    });

    it("keeps an imported cue as written instead of rechunking it", async () => {
      const longCue = "One imported cue that runs well past seven words long.";
      mockSelectRows.queue = [
        [
          {
            ...importedRow,
            fullText: longCue,
            segmentsJson: JSON.stringify([
              { startMs: 0, endMs: 4000, text: longCue },
            ]),
          },
        ],
        [titleRow],
      ];

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
      });

      expect(result).toMatchObject({ status: "ready", provider: "existing" });
      expect(mockUpdateSet).not.toHaveBeenCalled();
      expect(mockInsertValues).not.toHaveBeenCalled();
    });

    it("titles the clip from an import that lands while a ready transcript is rechunked", async () => {
      const untitledRow = {
        ...titleRow,
        title: "Untitled recording",
        titleSource: "default",
      };
      mockRegenerateTitleRun.mockResolvedValue({ updated: true });
      mockSelectRows.queue = [
        [
          {
            ...pendingRow,
            status: "ready",
            fullText: "Automatic words with no segments yet.",
          },
        ],
        [untitledRow],
        [{ language: "en" }],
        [
          {
            recordingId: "rec_imported",
            segmentsJson: pendingRow.segmentsJson,
          },
        ],
        [importedRow],
        [untitledRow],
      ];
      mockUpdateReturning.mockResolvedValueOnce([]);

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
      });

      expect(mockRegenerateTitleRun).toHaveBeenCalledTimes(1);
      expect(mockRegenerateTitleRun).toHaveBeenCalledWith(
        expect.objectContaining({ transcriptText: importedRow.fullText }),
      );
      expect(result).toMatchObject({ status: "ready", preserved: true });
    });

    it("keeps no version when rechunking only reshapes the same words", async () => {
      const readyRow = {
        ...pendingRow,
        recordingId: "rec_imported",
        ownerEmail: "owner@example.com",
        status: "ready",
        fullText: "Automatic words with no segments yet.",
        importId: null,
      };
      mockSelectRows.queue = [
        [readyRow],
        [titleRow],
        [{ language: "en" }],
        [readyRow],
        [titleRow],
      ];

      await requestTranscript.run({ recordingId: "rec_imported", force: true });

      expect(mockUpdateSet).toHaveBeenCalledWith(
        expect.objectContaining({
          fullText: readyRow.fullText,
          segmentsJson: expect.stringContaining("Automatic words"),
        }),
      );
      expect(mockSaveTranscriptVersion).not.toHaveBeenCalled();
    });

    describe("with audio recovered from before recording started", () => {
      const markedSegments = JSON.stringify([
        {
          startMs: 0,
          endMs: 20_000,
          text: "This long sentence was recovered from before the user started recording the meeting today.",
          recovered: true,
        },
      ]);
      const markedRow = {
        ...pendingRow,
        recordingId: "rec_imported",
        ownerEmail: "owner@example.com",
        status: "ready",
        fullText: "This long sentence was recovered.",
        segmentsJson: markedSegments,
        importId: null,
      };

      it("keeps the mark when the post-meeting job rechunks the transcript", async () => {
        mockSelectRows.queue = [
          [markedRow],
          [titleRow],
          [{ language: "en" }],
          [markedRow],
          [titleRow],
        ];

        await requestTranscript.run({
          recordingId: "rec_imported",
          force: true,
        });

        const [patch] = mockUpdateSet.mock.calls.map(
          ([set]) => set as { segmentsJson?: string },
        );
        const written = JSON.parse(patch.segmentsJson ?? "[]") as Array<{
          recovered?: true;
        }>;
        expect(written.length).toBeGreaterThan(1);
        expect(written.every((cue) => cue.recovered === true)).toBe(true);
      });

      it("won't write a rechunk over a transcript that changed since it was read", async () => {
        const removedRow = {
          ...markedRow,
          fullText: "Me: the meeting itself",
          segmentsJson: JSON.stringify([
            { startMs: 20_000, endMs: 21_000, text: "the meeting itself" },
          ]),
        };
        const untitledRow = {
          ...titleRow,
          title: "Untitled recording",
          titleSource: "default",
        };
        mockRegenerateTitleRun.mockResolvedValue({ updated: true });
        mockSelectRows.queue = [
          [markedRow],
          [untitledRow],
          [{ language: "en" }],
          [removedRow],
          [removedRow],
          [untitledRow],
        ];

        const result = await requestTranscript.run({
          recordingId: "rec_imported",
          force: true,
        });

        expect(mockUpdateSet).not.toHaveBeenCalled();
        expect(mockRegenerateTitleRun).toHaveBeenCalledWith(
          expect.objectContaining({ transcriptText: removedRow.fullText }),
        );
        expect(result).toMatchObject({ status: "ready", preserved: true });
      });
    });

    it("keeps an import that lands while cloud transcription runs", async () => {
      mockSelectRows.queue = [
        [pendingRow],
        [{ recordingId: "rec_imported" }],
        [recordingRow],
        [importedRow],
        [titleRow],
      ];

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
      });

      expect(mockTranscribeWithBuilder).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({ status: "ready", preserved: true });
      expect(cloudTextWrites()).toHaveLength(0);
    });

    it("lets a regenerate replace an import with the Loom transcript", async () => {
      const startedFrom = {
        ...importedRow,
        updatedAt: "2026-07-09T00:00:00.000Z",
      };
      mockFetchLoomTranscript.mockResolvedValueOnce({
        language: "en",
        segments: [{ startMs: 0, endMs: 4000, text: "Loom words." }],
        fullText: "Loom words.",
      });
      mockSelectRows.queue = [
        [startedFrom],
        [
          {
            ...recordingRow,
            videoUrl: "https://www.loom.com/embed/abcDEF_123456",
            sourceAppName: "Loom",
            sourceWindowTitle: "https://www.loom.com/share/abcDEF_123456",
          },
        ],
        [{ recordingId: "rec_imported" }],
      ];

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
        regenerate: true,
      });

      const loomWrite = mockUpdateSet.mock.calls.findIndex(
        ([values]) =>
          (values as { fullText?: string }).fullText === "Loom words.",
      );
      expect(mockUpdateSet.mock.calls[loomWrite][0]).toMatchObject({
        source: null,
        importId: null,
      });
      expect(mockUpdateWhere.mock.calls[loomWrite][0]).toContainEqual({
        or: [
          {
            or: [
              { isNull: "recordingTranscripts.source" },
              { ne: ["recordingTranscripts.source", "imported"] },
            ],
          },
          {
            column: "recordingTranscripts.importId",
            value: startedFrom.importId,
          },
        ],
      });
      expect(result).toMatchObject({ status: "ready", provider: "loom" });
    });

    it("keeps the import a regenerate replaces even when the words match", async () => {
      const startedFrom = {
        ...importedRow,
        updatedAt: "2026-07-09T00:00:00.000Z",
      };
      mockFetchLoomTranscript.mockResolvedValueOnce({
        language: "ja",
        segments: [{ startMs: 0, endMs: 9000, text: importedRow.fullText }],
        fullText: importedRow.fullText,
      });
      mockSelectRows.queue = [
        [startedFrom],
        [
          {
            ...recordingRow,
            videoUrl: "https://www.loom.com/embed/abcDEF_123456",
            sourceAppName: "Loom",
            sourceWindowTitle: "https://www.loom.com/share/abcDEF_123456",
          },
        ],
        [startedFrom],
      ];

      await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
        regenerate: true,
      });

      expect(mockSaveTranscriptVersion).toHaveBeenCalledTimes(1);
      expect(mockSaveTranscriptVersion).toHaveBeenCalledWith(
        mockDb,
        startedFrom,
        { reason: "regenerate", replacedBy: null },
      );
    });

    it("keeps a restored import when an earlier regeneration finishes", async () => {
      const startedFrom = {
        ...importedRow,
        updatedAt: "2026-07-09T00:00:00.000Z",
      };
      const restored = {
        ...startedFrom,
        updatedAt: "2026-07-09T00:01:00.000Z",
      };
      mockSelectRows.queue = [
        [startedFrom],
        [recordingRow],
        [{ recordingId: "rec_imported" }],
        [restored],
        [titleRow],
      ];
      mockUpdateReturning.mockImplementationOnce(async () => {
        const calls = mockUpdateWhere.mock.calls;
        const conditions = calls[calls.length - 1][0] as Array<{
          column?: string;
          value?: unknown;
        }>;
        const revision = conditions.find(
          (condition) => condition?.column === "recordingTranscripts.updatedAt",
        );
        return !revision || revision.value === restored.updatedAt
          ? [{ recordingId: "rec_imported" }]
          : [];
      });

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
        regenerate: true,
      });

      expect(result).toMatchObject({ status: "ready", preserved: true });
      expect(mockSaveTranscriptVersion).not.toHaveBeenCalled();
    });

    it("lets a regenerate replace only the import it started from, not an identical re-import", async () => {
      const startedFrom = {
        ...importedRow,
        updatedAt: "2026-07-09T00:00:00.000Z",
      };
      mockSelectRows.queue = [
        [startedFrom],
        [recordingRow],
        [{ recordingId: "rec_imported" }],
        [{ ...startedFrom, importId: "import_2" }],
        [titleRow],
      ];
      mockUpdateReturning.mockResolvedValueOnce([]);

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
        regenerate: true,
      });

      const [cloudWrite] = cloudTextWrites();
      expect(cloudWrite[0]).toMatchObject({ source: null, importId: null });
      const cloudWriteIndex = mockUpdateSet.mock.calls.indexOf(cloudWrite);
      expect(mockUpdateWhere.mock.calls[cloudWriteIndex][0]).toContainEqual({
        or: [
          {
            or: [
              { isNull: "recordingTranscripts.source" },
              { ne: ["recordingTranscripts.source", "imported"] },
            ],
          },
          {
            column: "recordingTranscripts.importId",
            value: startedFrom.importId,
          },
        ],
      });
      expect(result).toMatchObject({ status: "ready", preserved: true });
    });

    it.each([
      ["the import current when it is accepted", undefined, "import_1"],
      ["the import the user agreed to replace", "import_0", "import_0"],
      ["no import when the user saw an automatic transcript", null, null],
    ])(
      "queues a regenerate pinned to %s",
      async (_, replaceImportId, pinned) => {
        mockSelectRows.queue = [
          [{ ...importedRow, updatedAt: "2026-07-09T00:00:00.000Z" }],
        ];

        await requestTranscript.run(
          {
            recordingId: "rec_imported",
            regenerate: true,
            ...(replaceImportId !== undefined ? { replaceImportId } : {}),
          },
          { caller: "frontend" } as any,
        );

        expect(mockDispatchPostFinalizeJob).toHaveBeenCalledWith({
          recordingId: "rec_imported",
          kind: "transcript",
          regenerate: true,
          replaceImportId: pinned,
        });
      },
    );

    it("keeps an import that lands while a queued regenerate waits", async () => {
      const newerImport = {
        ...importedRow,
        importId: "import_2",
        updatedAt: "2026-07-09T00:00:00.000Z",
      };
      mockSelectRows.queue = [
        [newerImport],
        [recordingRow],
        [{ recordingId: "rec_imported" }],
        [newerImport],
        [titleRow],
      ];
      mockUpdateReturning.mockResolvedValueOnce([]);

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
        regenerate: true,
        replaceImportId: "import_1",
      });

      const [cloudWrite] = cloudTextWrites();
      const cloudWriteIndex = mockUpdateSet.mock.calls.indexOf(cloudWrite);
      expect(mockUpdateWhere.mock.calls[cloudWriteIndex][0]).toContainEqual({
        or: [
          {
            or: [
              { isNull: "recordingTranscripts.source" },
              { ne: ["recordingTranscripts.source", "imported"] },
            ],
          },
          { column: "recordingTranscripts.importId", value: "import_1" },
        ],
      });
      expect(result).toMatchObject({ status: "ready", preserved: true });
    });

    it("keeps any import when a queued regenerate started from an automatic transcript", async () => {
      mockSelectRows.queue = [
        [importedRow],
        [recordingRow],
        [{ recordingId: "rec_imported" }],
        [importedRow],
        [titleRow],
      ];
      mockUpdateReturning.mockResolvedValueOnce([]);

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
        regenerate: true,
        replaceImportId: null,
      });

      const [cloudWrite] = cloudTextWrites();
      const cloudWriteIndex = mockUpdateSet.mock.calls.indexOf(cloudWrite);
      expect(mockUpdateWhere.mock.calls[cloudWriteIndex][0]).toContainEqual({
        or: [
          { isNull: "recordingTranscripts.source" },
          { ne: ["recordingTranscripts.source", "imported"] },
        ],
      });
      expect(
        JSON.stringify(mockUpdateWhere.mock.calls[cloudWriteIndex][0]),
      ).not.toContain("recordingTranscripts.importId");
      expect(result).toMatchObject({ status: "ready", preserved: true });
    });

    it("never writes the cloud result over an import that lands just before the write", async () => {
      mockSelectRows.queue = [
        [pendingRow],
        [{ recordingId: "rec_imported" }],
        [recordingRow],
        [pendingRow],
        [{ recordingId: "rec_imported" }],
        [importedRow],
        [titleRow],
      ];
      mockUpdateReturning
        .mockResolvedValueOnce([{ recordingId: "rec_imported" }])
        .mockResolvedValueOnce([]);

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
      });

      const [cloudWrite] = cloudTextWrites();
      expect(cloudWrite).toBeDefined();
      const cloudWriteIndex = mockUpdateSet.mock.calls.indexOf(cloudWrite);
      expect(mockUpdateWhere.mock.calls[cloudWriteIndex][0]).toContainEqual({
        or: [
          { isNull: "recordingTranscripts.source" },
          { ne: ["recordingTranscripts.source", "imported"] },
        ],
      });
      expect(result).toMatchObject({ status: "ready", preserved: true });
      expect(mockTrack).not.toHaveBeenCalledWith(
        "recording_completed",
        expect.anything(),
        expect.anything(),
      );
    });

    it("stops before transcribing when an import lands just before the pending write", async () => {
      mockSelectRows.queue = [
        [pendingRow],
        [{ recordingId: "rec_imported" }],
        [importedRow],
        [titleRow],
      ];
      mockUpdateReturning.mockResolvedValueOnce([]);

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
      });

      expect(mockUpdateSet).toHaveBeenCalledWith(
        expect.objectContaining({ status: "pending" }),
      );
      expect(mockTranscribeWithBuilder).not.toHaveBeenCalled();
      expect(result).toMatchObject({ status: "ready", preserved: true });
    });

    it("fails rather than transcribing when the row is deleted before the pending write", async () => {
      mockSelectRows.queue = [
        [pendingRow],
        [{ recordingId: "rec_imported" }],
        [],
      ];
      mockUpdateReturning.mockResolvedValueOnce([]);

      await expect(
        requestTranscript.run({ recordingId: "rec_imported", force: true }),
      ).rejects.toThrow("was removed while saving");
      expect(mockTranscribeWithBuilder).not.toHaveBeenCalled();
    });

    it("reports an import that lands just before a failure write, not the failure", async () => {
      mockTranscribeWithBuilder.mockRejectedValue(new Error("provider down"));
      mockSelectRows.queue = [
        [pendingRow],
        [{ recordingId: "rec_imported" }],
        [recordingRow],
        [pendingRow],
        [{ recordingId: "rec_imported" }],
        [importedRow],
        [titleRow],
      ];
      mockUpdateReturning
        .mockResolvedValueOnce([{ recordingId: "rec_imported" }])
        .mockResolvedValueOnce([]);

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
      });

      const failureWrite = mockUpdateSet.mock.calls.findIndex(
        ([values]) => (values as { status?: string }).status === "failed",
      );
      expect(mockUpdateWhere.mock.calls[failureWrite][0]).toContainEqual({
        or: [
          { isNull: "recordingTranscripts.source" },
          { ne: ["recordingTranscripts.source", "imported"] },
        ],
      });
      expect(result).toMatchObject({ status: "ready", preserved: true });
      expect(mockTrack).not.toHaveBeenCalledWith(
        "recording_transcription_failed",
        expect.anything(),
        expect.anything(),
      );
    });

    it("keeps an import that creates the row just before the first insert", async () => {
      mockTranscribeWithBuilder.mockRejectedValue(new Error("provider down"));
      mockSelectRows.queue = [
        [pendingRow],
        [{ recordingId: "rec_imported" }],
        [recordingRow],
        [pendingRow],
        [],
        [importedRow],
        [importedRow],
        [titleRow],
      ];
      mockInsertReturning.mockResolvedValueOnce([]);
      // The pending write lands; the failed write meets the import.
      mockUpdateReturning
        .mockResolvedValueOnce([{ recordingId: "rec_imported" }])
        .mockResolvedValueOnce([]);

      const result = await requestTranscript.run({
        recordingId: "rec_imported",
        force: true,
      });

      expect(mockInsertValues).toHaveBeenCalledWith(
        expect.objectContaining({ status: "failed" }),
      );
      expect(mockInsertOnConflictDoNothing).toHaveBeenCalled();
      expect(mockUpdateSet).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: "failed" }),
      );
      expect(mockUpdateWhere).toHaveBeenLastCalledWith(
        expect.arrayContaining([
          {
            or: [
              { isNull: "recordingTranscripts.source" },
              { ne: ["recordingTranscripts.source", "imported"] },
            ],
          },
        ]),
      );
      expect(mockSaveTranscriptVersion).not.toHaveBeenCalled();
      expect(result).toMatchObject({ status: "ready", preserved: true });
    });
  });
});

describe("importLoomTranscriptForRecording", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelectRows.queue = [];
    mockSelectRows.lockedRows = null;
    mockFetchLoomTranscript.mockRejectedValue(
      new Error("temporary Loom error"),
    );
    mockExportToBrainRun.mockResolvedValue({ status: "skipped" });
  });

  it("preserves an existing ready transcript when Loom refresh fails", async () => {
    mockSelectRows.queue = [
      [
        {
          status: "ready",
          fullText: "Saved transcript.",
          segmentsJson: existingSegments,
        },
      ],
      [
        {
          title: "Human title",
          titleSource: "manual",
          durationMs: 1200,
        },
      ],
    ];

    const result = await importLoomTranscriptForRecording({
      db: mockDb as any,
      recordingId: "rec_loom",
      ownerEmail: "owner@example.com",
      recording: {
        mediaUpdatedAt: "media-1",
        videoUrl: "https://www.loom.com/embed/abcDEF_123456",
        sourceAppName: "Loom",
        sourceWindowTitle: "https://www.loom.com/share/abcDEF_123456",
        durationMs: 1200,
      },
      now: "2026-06-19T12:00:00.000Z",
    });

    expect(result).toMatchObject({
      recordingId: "rec_loom",
      status: "ready",
      provider: "existing",
      preserved: true,
    });
    expect(mockFetchLoomTranscript).toHaveBeenCalledWith({
      shareUrl: "https://www.loom.com/share/abcDEF_123456",
      durationMs: 1200,
    });
    expect(mockInsertValues).not.toHaveBeenCalled();
    expect(mockUpdateSet).not.toHaveBeenCalled();
  });

  it("still records a failed Loom transcript when there is nothing ready to preserve", async () => {
    mockSelectRows.queue = [[], []];

    const result = await importLoomTranscriptForRecording({
      db: mockDb as any,
      recordingId: "rec_loom",
      ownerEmail: "owner@example.com",
      recording: {
        mediaUpdatedAt: "media-1",
        videoUrl: "https://www.loom.com/embed/abcDEF_123456",
        sourceAppName: "Loom",
        sourceWindowTitle: "https://www.loom.com/share/abcDEF_123456",
        durationMs: 1200,
      },
      now: "2026-06-19T12:00:00.000Z",
    });

    expect(result).toMatchObject({
      recordingId: "rec_loom",
      status: "failed",
      provider: "loom",
      failureReason: "Loom transcript unavailable.",
    });
    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        recordingId: "rec_loom",
        status: "failed",
        fullText: "",
        segmentsJson: "[]",
      }),
    );
  });
});

describe("requestTranscript for a YouTube clip", () => {
  it("refuses before queueing work, since Clips has no copy of the audio", async () => {
    vi.clearAllMocks();
    mockSelectRows.queue = [];
    mockAssertAccess.mockResolvedValue({
      role: "editor",
      resource: {
        sourceAppName: "YouTube",
        sourceWindowTitle: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
        videoUrl: "https://www.youtube.com/embed/jNQXAC9IVRw",
      },
    });

    await expect(
      requestTranscript.run({ recordingId: "rec_youtube" }, {
        caller: "tool",
      } as any),
    ).rejects.toMatchObject({
      errorCode: "native_media_required",
      statusCode: 422,
    });
    expect(mockDispatchPostFinalizeJob).not.toHaveBeenCalled();
    expect(mockDb.select).not.toHaveBeenCalled();
  });

  it("finishes the follow-up job for an imported transcript", async () => {
    vi.clearAllMocks();
    mockAssertAccess.mockResolvedValue({
      role: "editor",
      resource: {
        sourceAppName: "YouTube",
        sourceWindowTitle: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
        videoUrl: "https://www.youtube.com/embed/jNQXAC9IVRw",
      },
    });
    mockSelectRows.queue = [
      [
        {
          status: "ready",
          fullText: "All right, so here we are in front of the elephants.",
          segmentsJson: JSON.stringify([
            {
              startMs: 0,
              endMs: 4000,
              text: "All right, so here we are in front of the elephants.",
            },
          ]),
          language: "en",
          source: "imported",
          importId: "import_1",
        },
      ],
      [
        {
          title: "Me at the zoo",
          titleSource: "manual",
          description: "",
          durationMs: 19_000,
        },
      ],
    ];

    const result = await requestTranscript.run({
      recordingId: "rec_youtube",
      force: true,
    });

    expect(result).toMatchObject({ status: "ready", provider: "existing" });
    expect(mockTranscribeWithBuilder).not.toHaveBeenCalled();
  });

  it("refuses the job when there is no transcript to keep", async () => {
    vi.clearAllMocks();
    mockAssertAccess.mockResolvedValue({
      role: "editor",
      resource: {
        sourceAppName: "YouTube",
        sourceWindowTitle: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
        videoUrl: "https://www.youtube.com/embed/jNQXAC9IVRw",
      },
    });
    mockSelectRows.queue = [[{ mediaUpdatedAt: null, status: null }]];

    await expect(
      requestTranscript.run({ recordingId: "rec_youtube", force: true }),
    ).rejects.toMatchObject({
      errorCode: "native_media_required",
      statusCode: 422,
    });
    expect(mockTranscribeWithBuilder).not.toHaveBeenCalled();
  });
});
