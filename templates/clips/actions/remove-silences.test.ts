import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  recording: null as {
    id: string;
    durationMs: number;
    editsJson: string | null;
  } | null,
  transcript: null as {
    status: string;
    segmentsJson: string;
    updatedAt?: string;
  } | null,
  writes: [] as Array<Record<string, unknown>>,
  refresh: vi.fn(async () => undefined),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (options: unknown) => options,
  fail: (message: string, details: Record<string, unknown>) => {
    throw Object.assign(new Error(message), details);
  },
}));
vi.mock("@agent-native/core/application-state", () => ({
  writeAppState: state.refresh,
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: vi.fn(async () => ({
    role: "editor",
    resource: { expiresAt: null, ownerEmail: "owner@example.com" },
  })),
}));
vi.mock("drizzle-orm", () => ({
  and: (...args: unknown[]) => args,
  eq: (column: unknown, value: unknown) => ({ column, value }),
  isNull: (column: unknown) => ({ column, isNull: true }),
}));
vi.mock("../server/db/index.js", () => ({
  getDb: () => ({
    select: () => ({
      from: (table: { recordingId?: string; id?: string }) => ({
        where: () => ({
          limit: async () =>
            table.recordingId === "transcripts.recordingId"
              ? state.transcript
                ? [{ ...state.transcript }]
                : []
              : state.recording
                ? [{ ...state.recording }]
                : [],
        }),
      }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => {
        state.writes.push(values);
        return {
          where: () => ({
            returning: async () => {
              if (state.recording) {
                state.recording.editsJson = String(values.editsJson);
                return [{ id: state.recording.id }];
              }
              return [];
            },
          }),
        };
      },
    }),
  }),
  schema: {
    recordingTranscripts: { recordingId: "transcripts.recordingId" },
    recordings: { id: "recordings.id", editsJson: "recordings.editsJson" },
  },
}));
vi.mock("./lib/native-media.js", () => ({
  assertNativeRecordingMedia: () => undefined,
}));

import { findSilenceTrimRanges } from "./lib/silence-trim-ranges.js";
import removeSilences from "./remove-silences.js";

const segments = [
  { startMs: 0, endMs: 1_000, text: "First." },
  { startMs: 3_000, endMs: 4_000, text: "Second." },
  { startMs: 6_000, endMs: 6_500, text: "Third." },
];

const invalidTimestampCases: Array<[string, string]> = [
  [
    "null start",
    JSON.stringify([
      segments[0],
      { startMs: null, endMs: 2_000, text: "Middle." },
    ]),
  ],
  [
    "empty end",
    JSON.stringify([
      segments[0],
      { startMs: 2_000, endMs: "", text: "Middle." },
    ]),
  ],
  [
    "string timestamp",
    JSON.stringify([
      segments[0],
      { startMs: "2_000", endMs: 3_000, text: "Middle." },
    ]),
  ],
  [
    "missing timestamp",
    JSON.stringify([segments[0], { startMs: 2_000, text: "Middle." }]),
  ],
  [
    "non-finite timestamp",
    `[${JSON.stringify(segments[0])},{"startMs":2000,"endMs":1e999,"text":"Middle."}]`,
  ],
];

const malformedStoredEditCases: Array<[string, string]> = [
  [
    "trim has a negative start time",
    JSON.stringify({ trims: [{ startMs: -1, endMs: 200, excluded: true }] }),
  ],
  ["trims is not an array", JSON.stringify({ trims: "bad" })],
  [
    "trim entry has invalid shape",
    JSON.stringify({
      trims: [{ startMs: 100, endMs: 200, excluded: "true" }],
    }),
  ],
  ["blurs is not an array", JSON.stringify({ blurs: "bad" })],
  [
    "blur entry has invalid shape",
    JSON.stringify({
      blurs: [
        {
          id: "blur-1",
          startMs: 0,
          endMs: 1_000,
          x: 0,
          y: 0,
          w: 1.1,
          h: 1,
          intensity: "strong",
        },
      ],
    }),
  ],
  [
    "blur coordinates are outside normalized bounds",
    JSON.stringify({
      blurs: [
        {
          id: "blur-1",
          startMs: 0,
          endMs: 1_000,
          x: -0.1,
          y: 0,
          w: 0.5,
          h: 0.5,
          intensity: 1,
        },
      ],
    }),
  ],
  ["stitchedFrom is not an array", JSON.stringify({ stitchedFrom: "bad" })],
];

beforeEach(() => {
  state.recording = {
    id: "rec_1",
    durationMs: 10_000,
    editsJson: JSON.stringify({
      version: 1,
      trims: [{ startMs: 7_500, endMs: 7_500, excluded: false }],
      blurs: [],
    }),
  };
  state.transcript = {
    status: "ready",
    segmentsJson: JSON.stringify(segments),
  };
  state.writes = [];
  state.refresh.mockClear();
});

describe("remove-silences", () => {
  it.each([
    ["pending", "transcript_pending"],
    ["failed", "transcript_not_ready"],
  ])(
    "returns a typed prerequisite error for a %s transcript",
    async (status, errorCode) => {
      state.transcript = {
        status,
        segmentsJson: JSON.stringify(segments),
        ...(status === "pending"
          ? { updatedAt: new Date().toISOString() }
          : {}),
      };
      const args = removeSilences.schema.parse({
        recordingId: "rec_1",
        thresholdMs: 1_200,
      });

      await expect(removeSilences.run(args)).rejects.toMatchObject({
        errorCode,
        statusCode: 409,
      });
      expect(state.writes).toHaveLength(0);
    },
  );

  it("treats a stale pending transcript as unavailable", async () => {
    state.transcript = {
      status: "pending",
      updatedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      segmentsJson: JSON.stringify(segments),
    };
    const args = removeSilences.schema.parse({
      recordingId: "rec_1",
      thresholdMs: 1_200,
    });

    await expect(removeSilences.run(args)).rejects.toMatchObject({
      errorCode: "transcript_not_ready",
      statusCode: 409,
    });
    expect(state.writes).toHaveLength(0);
  });

  it("returns a typed prerequisite error when no transcript exists", async () => {
    state.transcript = null;
    const args = removeSilences.schema.parse({
      recordingId: "rec_1",
      thresholdMs: 1_200,
    });

    await expect(removeSilences.run(args)).rejects.toMatchObject({
      errorCode: "transcript_not_ready",
      statusCode: 409,
    });
    expect(state.writes).toHaveLength(0);
  });

  it("derives buffered cuts from ordered transcript gaps", () => {
    expect(
      findSilenceTrimRanges(JSON.stringify(segments), 1_200, 10_000),
    ).toEqual([
      { startMs: 1_200, endMs: 2_800 },
      { startMs: 4_200, endMs: 5_800 },
    ]);
  });

  it("ignores gaps at the threshold and speech overlaps", () => {
    const mixed = [
      { startMs: 2_000, endMs: 3_000, text: "Later." },
      { startMs: 0, endMs: 1_000, text: "First." },
      { startMs: 2_200, endMs: 2_500, text: "Overlap." },
    ];
    expect(findSilenceTrimRanges(JSON.stringify(mixed), 1_000)).toEqual([]);
  });

  it("fails on unreadable or untimed transcript data instead of reporting success", () => {
    expect(() => findSilenceTrimRanges("not-json", 1_200)).toThrow(
      "Transcript segments are unreadable",
    );
    expect(() => findSilenceTrimRanges("[]", 1_200)).toThrow(
      "Timestamped transcript segments are required",
    );
  });

  it.each(invalidTimestampCases)(
    "rejects %s timestamps before normalization",
    (_description, rawSegments) => {
      expect(() => findSilenceTrimRanges(rawSegments, 1_200)).toThrow(
        "Timestamped transcript segments are required",
      );
    },
  );

  it("uses valid timestamps even when transcript text is blank", () => {
    const timedSegments = [
      { startMs: 0, endMs: 1_000, text: "" },
      { startMs: 3_000, endMs: 4_000, text: "   " },
    ];

    expect(findSilenceTrimRanges(JSON.stringify(timedSegments), 1_200)).toEqual(
      [{ startMs: 1_200, endMs: 2_800 }],
    );
  });

  it.each(["{not json", "null", "[]"])(
    "does not overwrite unreadable stored edits (%s)",
    async (editsJson) => {
      state.recording!.editsJson = editsJson;
      const args = removeSilences.schema.parse({
        recordingId: "rec_1",
        thresholdMs: 1_200,
      });

      await expect(removeSilences.run(args)).rejects.toThrow(
        "Saved recording edits are unreadable",
      );
      expect(state.writes).toHaveLength(0);
      expect(state.recording?.editsJson).toBe(editsJson);
    },
  );

  it("does not treat an empty edits value as a default document", async () => {
    state.recording!.editsJson = "";
    const args = removeSilences.schema.parse({
      recordingId: "rec_1",
      thresholdMs: 1_200,
    });

    await expect(removeSilences.run(args)).rejects.toThrow(
      "Saved recording edits are unreadable",
    );
    expect(state.writes).toHaveLength(0);
    expect(state.recording?.editsJson).toBe("");
  });

  it.each(malformedStoredEditCases)(
    "does not overwrite stored edits when %s",
    async (_description, editsJson) => {
      state.recording!.editsJson = editsJson;
      const args = removeSilences.schema.parse({
        recordingId: "rec_1",
        thresholdMs: 1_200,
      });

      await expect(removeSilences.run(args)).rejects.toThrow(
        "Saved recording edits are unreadable or malformed",
      );
      expect(state.writes).toHaveLength(0);
      expect(state.recording?.editsJson).toBe(editsJson);
    },
  );

  it("applies every detected trim in one recording update and preserves split markers", async () => {
    const args = removeSilences.schema.parse({
      recordingId: "rec_1",
      thresholdMs: 1_200,
    });

    await expect(removeSilences.run(args)).resolves.toMatchObject({
      status: "completed",
      removedRangeCount: 2,
      trimCount: 2,
    });

    const saved = JSON.parse(String(state.recording?.editsJson));
    expect(
      saved.trims.map(({ id: _id, ...trim }: Record<string, unknown>) => trim),
    ).toEqual([
      { startMs: 1_200, endMs: 2_800, excluded: true },
      { startMs: 4_200, endMs: 5_800, excluded: true },
      { startMs: 7_500, endMs: 7_500, excluded: false },
    ]);
    expect(state.writes).toHaveLength(1);
    expect(state.refresh).toHaveBeenCalledWith("refresh-signal", {
      ts: expect.any(Number),
    });
  });
});
