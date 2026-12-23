import { beforeEach, describe, expect, it, vi } from "vitest";

const selectResults = vi.hoisted(() => ({ queue: [] as unknown[][] }));
const updated = vi.hoisted(() => ({
  set: null as Record<string, unknown> | null,
  rows: [{ id: "stitched-upload" }] as unknown[],
}));
const insertValues = vi.hoisted(() => vi.fn());

vi.mock("../server/db/index.js", async () => ({
  schema: await vi.importActual("../server/db/schema.js"),
  getDb: () => ({
    select: () => ({
      from: () => ({ where: async () => selectResults.queue.shift() ?? [] }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => {
        updated.set = values;
        return { where: () => ({ returning: async () => updated.rows }) };
      },
    }),
    insert: () => ({ values: insertValues }),
  }),
}));
vi.mock("../server/lib/recordings.js", () => ({
  getCurrentOwnerEmail: () => "owner@example.com",
  getDefaultRecordingVisibility: async () => "public",
  ownerEmailMatches: () => undefined,
}));
vi.mock("@agent-native/core/application-state", () => ({
  writeAppState: vi.fn(async () => {}),
}));
vi.mock("../server/lib/post-finalize-dispatch.js", () => ({
  dispatchPostFinalizeJob: vi.fn(),
}));
vi.mock("../server/lib/s3-upload-provider.js", () => ({
  isS3ObjectUrlBoundToRecording: vi.fn(async () => null),
}));

import action from "./stitch-recordings.js";

const sourceRecordingIds = ["recording-one", "recording-two"];

describe("stitch-recordings schema", () => {
  it("keeps recordingId optional for existing action callers", () => {
    const parsed = action.schema.parse({ sourceRecordingIds });

    expect(parsed.recordingId).toBeUndefined();
  });

  it("accepts a pre-reserved recordingId for recording-bound uploads", () => {
    const parsed = action.schema.parse({
      recordingId: "reserved-recording-id",
      sourceRecordingIds,
    });

    expect(parsed.recordingId).toBe("reserved-recording-id");
  });
});

const redactionBox = {
  id: "box-1",
  kind: "redact",
  startMs: 0,
  endMs: 1000,
  keys: [{ atMs: 0, x: 0.1, y: 0.1, w: 0.3, h: 0.3 }],
};

function source(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    organizationId: "org-1",
    visibility: "public",
    editsJson: "{}",
    mediaUpdatedAt: "rev-1",
    videoUrl: `/api/video/${id}`,
    durationMs: 5000,
    ...extra,
  };
}

function snapshots(mediaUpdatedAt = "rev-1") {
  return sourceRecordingIds.map((recordingId) => ({
    recordingId,
    mediaUpdatedAt,
  }));
}

function run(args: Record<string, unknown> = {}) {
  return action.run(
    action.schema.parse({
      recordingId: "stitched-upload",
      sourceRecordingIds,
      sourceSnapshots: snapshots(),
      ...args,
    }),
    undefined as never,
  );
}

describe("stitch-recordings provenance", () => {
  beforeEach(() => {
    selectResults.queue = [];
    updated.set = null;
    updated.rows = [{ id: "stitched-upload" }];
    insertValues.mockClear();
  });

  it("records the ordered sources on the uploaded recording without replacing its edits", async () => {
    selectResults.queue = [
      [source("recording-two"), source("recording-one")],
      [
        {
          id: "stitched-upload",
          organizationId: "org-1",
          status: "uploading",
          editsJson: JSON.stringify({
            version: 1,
            trims: [{ startMs: 1, endMs: 2, excluded: true }],
            blurs: [],
          }),
        },
      ],
    ];

    await expect(run()).resolves.toMatchObject({
      id: "stitched-upload",
      sourceRecordingIds,
      status: "uploading",
    });

    expect(JSON.parse(String(updated.set?.editsJson))).toMatchObject({
      stitchedFrom: sourceRecordingIds,
      trims: [{ startMs: 1, endMs: 2, excluded: true }],
    });
    expect(insertValues).not.toHaveBeenCalled();
  });

  it.each([
    [{ visibility: "private" }, { visibility: "private" }],
    [{ visibility: "private" }, { visibility: "public" }],
    [{ visibility: "org" }, { visibility: "private" }],
    [{ visibility: "public" }, { visibility: "org" }],
    [{ visibility: "public" }, { password: "set" }],
    [{ visibility: "public" }, { expiresAt: "2030-01-01" }],
  ])(
    "keeps %o plus %o private for both reserved uploads and direct action calls",
    async (first, second) => {
      const sources = [
        source("recording-one", first),
        source("recording-two", second),
      ];
      selectResults.queue = [
        sources,
        [
          {
            id: "stitched-upload",
            organizationId: "org-1",
            status: "uploading",
            visibility: "public",
            editsJson: "{}",
          },
        ],
      ];
      await run();
      expect(updated.set).toMatchObject({ visibility: "private" });
      selectResults.queue = [sources];
      await run({
        visibility: "public",
        videoUrl: "https://example.test/join.mp4",
      });
      expect(insertValues).toHaveBeenCalledWith(
        expect.objectContaining({ visibility: "private" }),
      );
    },
  );
  it("preserves the usual default for two public sources", async () => {
    selectResults.queue = [[source("recording-one"), source("recording-two")]];
    await run({ videoUrl: "https://example.test/join.mp4" });
    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ visibility: "public" }),
    );
  });
  it("rechecks cuts when the source file itself has not changed", async () => {
    const cut = { startMs: 1000, endMs: 2000 };
    const sources = [
      source("recording-one"),
      source("recording-two", {
        editsJson: JSON.stringify({
          viewerCopyId: "revision-2",
          trims: [{ ...cut, excluded: true }],
        }),
      }),
    ];
    const upload = [
      {
        id: "stitched-upload",
        organizationId: "org-1",
        status: "uploading",
        editsJson: "{}",
      },
    ];
    selectResults.queue = [sources, upload];
    await expect(run()).rejects.toMatchObject({
      errorCode: "stitch_source_changed",
    });
    selectResults.queue = [sources, upload];
    await expect(
      run({
        sourceSnapshots: snapshots().map((s, i) => ({
          ...s,
          cuts: i ? [cut] : [],
        })),
      }),
    ).resolves.toMatchObject({ id: "stitched-upload" });
    selectResults.queue = [sources];
    await expect(
      run({ videoUrl: "https://example.test/old.mp4" }),
    ).rejects.toMatchObject({ errorCode: "stitch_source_revisions_required" });
  });
  it("refuses malformed cut ranges", async () => {
    selectResults.queue = [
      [
        source("recording-one"),
        source("recording-two", { editsJson: '{"trims":[{"startMs":200}]}' }),
      ],
    ];
    await expect(run()).rejects.toMatchObject({
      errorCode: "stitch_edits_unreadable",
    });
  });

  it("refuses a source that still has pending redaction boxes", async () => {
    selectResults.queue = [
      [
        source("recording-one"),
        source("recording-two", {
          editsJson: JSON.stringify({ overlays: [redactionBox] }),
        }),
      ],
    ];

    await expect(run()).rejects.toMatchObject({
      errorCode: "redactions_pending",
    });
    expect(updated.set).toBeNull();
    expect(insertValues).not.toHaveBeenCalled();
  });

  it("refuses sources whose media was replaced after the export snapshot", async () => {
    selectResults.queue = [
      [
        source("recording-one"),
        source("recording-two", { mediaUpdatedAt: "rev-2" }),
      ],
      [
        {
          id: "stitched-upload",
          organizationId: "org-1",
          status: "uploading",
          editsJson: "{}",
        },
      ],
    ];

    await expect(run()).rejects.toMatchObject({
      errorCode: "stitch_source_changed",
    });
    expect(updated.set).toBeNull();
    expect(insertValues).not.toHaveBeenCalled();
  });

  it.each([
    ["missing", { sourceSnapshots: undefined }],
    ["incomplete", { sourceSnapshots: snapshots().slice(0, 1) }],
    ["duplicated", { sourceSnapshots: [snapshots()[0], snapshots()[0]] }],
    [
      "for other recordings",
      {
        sourceSnapshots: [
          snapshots()[0],
          { recordingId: "recording-three", mediaUpdatedAt: "rev-1" },
        ],
      },
    ],
  ])("refuses an upload when the source snapshots are %s", async (_, args) => {
    selectResults.queue = [
      [source("recording-one"), source("recording-two")],
      [
        {
          id: "stitched-upload",
          organizationId: "org-1",
          status: "uploading",
          editsJson: "{}",
        },
      ],
    ];

    await expect(run(args)).rejects.toMatchObject({
      errorCode: "stitch_source_revisions_required",
    });
    expect(updated.set).toBeNull();
  });

  it("refuses a source whose edits cannot be read", async () => {
    selectResults.queue = [
      [source("recording-one"), source("recording-two", { editsJson: "{" })],
    ];

    await expect(run()).rejects.toMatchObject({
      errorCode: "redactions_pending",
    });
  });

  it("refuses sources from another organization than the upload", async () => {
    selectResults.queue = [
      [source("recording-one"), source("recording-two")],
      [
        {
          id: "stitched-upload",
          organizationId: "org-2",
          status: "uploading",
          editsJson: "{}",
        },
      ],
    ];

    await expect(run()).rejects.toMatchObject({
      errorCode: "stitch_organization_mismatch",
    });
    expect(updated.set).toBeNull();
  });

  it("does not rewrite provenance already recorded from other sources", async () => {
    selectResults.queue = [
      [source("recording-one"), source("recording-two")],
      [
        {
          id: "stitched-upload",
          organizationId: "org-1",
          status: "ready",
          editsJson: JSON.stringify({ stitchedFrom: ["other-a", "other-b"] }),
        },
      ],
    ];

    await expect(run()).rejects.toMatchObject({
      errorCode: "stitch_sources_conflict",
    });
    expect(updated.set).toBeNull();
  });

  it("does not recreate a missing destination after export", async () => {
    selectResults.queue = [
      [source("recording-one"), source("recording-two")],
      [],
    ];
    await expect(run()).rejects.toMatchObject({
      errorCode: "stitch_upload_unavailable",
    });
    expect(insertValues).not.toHaveBeenCalled();
  });

  it("reports an update that did not land", async () => {
    updated.rows = [];
    selectResults.queue = [
      [source("recording-one"), source("recording-two")],
      [
        {
          id: "stitched-upload",
          organizationId: "org-1",
          status: "uploading",
          editsJson: "{}",
        },
      ],
    ];

    await expect(run()).rejects.toMatchObject({
      errorCode: "stitch_update_failed",
    });
  });
});
