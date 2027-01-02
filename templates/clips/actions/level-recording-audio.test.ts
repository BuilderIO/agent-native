import { isActionExposedToExternalAgents } from "@agent-native/core/action";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockEnsure = vi.hoisted(() => vi.fn());
const mockRows = vi.hoisted(() => ({ value: [] as unknown[] }));
const mockLimit = vi.hoisted(() => vi.fn());
const mockLt = vi.hoisted(() => vi.fn(() => "lt"));
const mockOr = vi.hoisted(() => vi.fn(() => "or"));
const mockListRepairs = vi.hoisted(() => vi.fn());

vi.mock("drizzle-orm", () => ({
  and: vi.fn((...parts: unknown[]) => parts),
  desc: vi.fn(() => "desc"),
  eq: vi.fn(() => "eq"),
  isNotNull: vi.fn(() => "isNotNull"),
  lt: mockLt,
  or: mockOr,
}));

vi.mock("../server/db/index.js", () => {
  const builder = {
    from: () => builder,
    where: () => builder,
    orderBy: () => builder,
    limit: (n: number) => {
      mockLimit(n);
      return Promise.resolve(mockRows.value);
    },
  };
  return {
    getDb: () => ({ select: () => builder }),
    schema: {
      recordings: {
        id: "id",
        createdAt: "createdAt",
        ownerEmail: "ownerEmail",
        status: "status",
        hasAudio: "hasAudio",
        videoUrl: "videoUrl",
      },
    },
  };
});

vi.mock("../server/lib/recordings.js", () => ({
  getCurrentOwnerEmail: () => "owner@example.test",
  ownerEmailMatches: () => "owner",
}));

vi.mock("../server/lib/audio-level-repair-state.js", () => ({
  clearAudioLevelRepairPending: vi.fn(async () => {}),
  listAudioLevelRepairIds: (limit: number) => mockListRepairs(limit),
}));

vi.mock("../server/lib/audio-level.js", () => ({
  AUDIO_LEVEL_QUIET_THRESHOLD_LUFS: -24,
  AUDIO_LEVEL_TARGET_LUFS: -16,
  ensureRecordingAudioLevel: (...args: unknown[]) => mockEnsure(...args),
  isRetryableAudioLevelStatus: (status: string) =>
    [
      "skipped-fetch-failed",
      "skipped-measure-failed",
      "skipped-boost-failed",
      "skipped-upload-failed",
    ].includes(status),
}));

import levelRecordingAudio, {
  decodeSweepCursor,
  encodeSweepCursor,
  isValidSweepCursor,
  LEVEL_CALL_BUDGET_MS,
} from "./level-recording-audio.js";

describe("level-recording-audio", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRows.value = [];
    mockListRepairs.mockResolvedValue({ ids: [], remaining: 0 });
    mockEnsure.mockImplementation(async ({ recordingId }) => ({
      recordingId,
      status: "already-normal",
      changed: false,
    }));
  });

  it("is offered to the app's own agent only, not to outside agents", () => {
    expect(isActionExposedToExternalAgents(levelRecordingAudio)).toBe(false);
  });

  it("refuses more explicit ids than one call processes", async () => {
    const ids = Array.from({ length: 51 }, (_, i) => `rec-${i}`).join(",");
    await expect(levelRecordingAudio.run({ ids })).rejects.toThrow(
      /at most 50/,
    );
    expect(mockEnsure).not.toHaveBeenCalled();
  });

  it("returns a cursor when an all-sweep fills its batch", async () => {
    mockRows.value = [
      { id: "rec-a", createdAt: "2026-11-10T10:00:00.000Z" },
      { id: "rec-b", createdAt: "2026-11-09T10:00:00.000Z" },
    ];
    const result = await levelRecordingAudio.run({ all: true, limit: 2 });
    expect(result).toMatchObject({
      processed: 2,
      nextBefore: "2026-11-09T10:00:00.000Z|rec-b",
    });

    mockRows.value = [{ id: "rec-c", createdAt: "2026-11-08T10:00:00.000Z" }];
    const next = await levelRecordingAudio.run({
      all: true,
      limit: 2,
      before: "2026-11-09T10:00:00.000Z|rec-b",
    });
    // Continue after (createdAt, id), so clips sharing the time are kept.
    expect(mockOr).toHaveBeenCalled();
    expect(mockLt).toHaveBeenCalledWith(
      "createdAt",
      "2026-11-09T10:00:00.000Z",
    );
    expect(mockLt).toHaveBeenCalledWith("id", "rec-b");
    expect(next).toMatchObject({ processed: 1 });
    expect(next).not.toHaveProperty("nextBefore");
  });

  it("shares the 50-clip budget between explicit ids and a sweep", async () => {
    const ids = Array.from({ length: 48 }, (_, i) => `rec-${i}`);
    await levelRecordingAudio.run({ ids, all: true, limit: 20 });
    expect(mockLimit).toHaveBeenCalledWith(2);
  });

  it("round-trips the sweep cursor", () => {
    const cursor = encodeSweepCursor("2026-11-09T10:00:00.000Z", "rec-b");
    expect(decodeSweepCursor(cursor)).toEqual({
      createdAt: "2026-11-09T10:00:00.000Z",
      id: "rec-b",
    });
    expect(decodeSweepCursor("2026-11-09T10:00:00.000Z")).toEqual({
      createdAt: "2026-11-09T10:00:00.000Z",
      id: null,
    });
  });

  it("rejects malformed sweep cursors", async () => {
    expect(isValidSweepCursor("2026-11-09T10:00:00.000Z|rec-b")).toBe(true);
    expect(isValidSweepCursor("2026-11-09T10:00:00.000Z")).toBe(true);
    expect(isValidSweepCursor("")).toBe(false);
    expect(isValidSweepCursor("2026-11-09T10:00:00.000Z|")).toBe(false);
    expect(isValidSweepCursor("yesterday|rec-b")).toBe(false);
    expect(isValidSweepCursor("2026-02-30T10:00:00.000Z|rec-b")).toBe(false);
    expect(isValidSweepCursor("2026-11-09T25:00:00.000Z")).toBe(false);
    expect(isValidSweepCursor("2026-11-09 10:00:00|rec-b")).toBe(true);
    expect(isValidSweepCursor("2026-11-09T10:00:00+02:00|rec-b")).toBe(true);
    expect(isValidSweepCursor("2026-11-09T10:00:00+99:99|rec-b")).toBe(false);
    expect(isValidSweepCursor("0050-03-01T10:00:00.000Z|rec-b")).toBe(true);
    await expect(
      levelRecordingAudio.run({ all: true, before: "not-a-cursor" }),
    ).rejects.toThrow();
    expect(mockLimit).not.toHaveBeenCalled();
  });

  it("stops at the time budget and returns a cursor and the rest", async () => {
    mockRows.value = [
      { id: "rec-a", createdAt: "2026-11-10T10:00:00.000Z" },
      { id: "rec-b", createdAt: "2026-11-09T10:00:00.000Z" },
      { id: "rec-c", createdAt: "2026-11-08T10:00:00.000Z" },
    ];
    let now = 1_000_000;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    mockEnsure.mockImplementation(async ({ recordingId }) => {
      now += LEVEL_CALL_BUDGET_MS + 1;
      return { recordingId, status: "already-normal", changed: false };
    });

    const result = await levelRecordingAudio.run({ all: true, limit: 3 });
    clock.mockRestore();

    expect(mockEnsure).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      processed: 1,
      nextBefore: "2026-11-10T10:00:00.000Z|rec-a",
      unprocessedIds: ["rec-b", "rec-c"],
    });
  });

  it("moves the cursor only through the unbroken processed prefix", async () => {
    mockRows.value = [
      { id: "rec-a", createdAt: "2026-11-10T10:00:00.000Z" },
      { id: "rec-b", createdAt: "2026-11-09T10:00:00.000Z" },
      { id: "rec-c", createdAt: "2026-11-08T10:00:00.000Z" },
    ];
    let now = 1_000_000;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    mockEnsure.mockImplementation(async ({ recordingId }) => {
      now += LEVEL_CALL_BUDGET_MS + 1;
      return { recordingId, status: "already-normal", changed: false };
    });

    // rec-c is asked for explicitly, so it runs first; then time is up.
    const result = await levelRecordingAudio.run({
      ids: ["rec-c"],
      all: true,
      limit: 3,
    });
    clock.mockRestore();

    expect(result).not.toHaveProperty("nextBefore");
    expect(result).toMatchObject({ unprocessedIds: ["rec-a", "rec-b"] });
  });

  it("moves past a retryable failure and lists it for a retry", async () => {
    mockRows.value = [
      { id: "rec-a", createdAt: "2026-11-10T10:00:00.000Z" },
      { id: "rec-b", createdAt: "2026-11-09T10:00:00.000Z" },
    ];
    mockEnsure.mockImplementation(async ({ recordingId }) => ({
      recordingId,
      status: recordingId === "rec-a" ? "skipped-fetch-failed" : "boosted",
      changed: recordingId !== "rec-a",
    }));

    const result = await levelRecordingAudio.run({ all: true, limit: 2 });

    expect(result).toMatchObject({
      processed: 2,
      nextBefore: "2026-11-09T10:00:00.000Z|rec-b",
      retryIds: ["rec-a"],
      moreRemaining: true,
    });
  });

  it("leaves room for the sweep when many repairs are pending", async () => {
    const pending = Array.from({ length: 60 }, (_, i) => `repair-${i}`);
    mockListRepairs.mockImplementation(async (limit: number) => ({
      ids: pending.slice(0, limit),
      remaining: pending.length - Math.min(limit, pending.length),
    }));
    mockEnsure.mockImplementation(async ({ recordingId }) => ({
      recordingId,
      status: "skipped-fetch-failed",
      changed: false,
    }));

    const result = await levelRecordingAudio.run({ all: true });

    expect(mockLimit).toHaveBeenCalledWith(20);
    expect(result).toMatchObject({ repairsRemaining: 60 });
  });

  it("moves the sweep forward before slow repairs use up the time", async () => {
    mockRows.value = [{ id: "rec-a", createdAt: "2026-11-10T10:00:00.000Z" }];
    mockListRepairs.mockResolvedValue({ ids: ["repair-0"], remaining: 0 });
    let now = 1_000_000;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    mockEnsure.mockImplementation(async ({ recordingId }) => {
      now += LEVEL_CALL_BUDGET_MS + 1;
      return { recordingId, status: "skipped-fetch-failed", changed: false };
    });

    const result = await levelRecordingAudio.run({ all: true, limit: 1 });
    clock.mockRestore();

    expect(result).toMatchObject({
      nextBefore: "2026-11-10T10:00:00.000Z|rec-a",
      unprocessedIds: ["repair-0"],
      repairsRemaining: 1,
    });
  });

  it("reports a pending sweep when explicit ids fill the batch", async () => {
    const ids = Array.from({ length: 50 }, (_, i) => `rec-${i}`);
    const result = await levelRecordingAudio.run({ ids, all: true });
    expect(mockLimit).not.toHaveBeenCalled();
    expect(result).toMatchObject({ processed: 50, moreRemaining: true });
  });
});
