import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const rows = {
    captures: [] as Array<Record<string, unknown>>,
    runs: [] as Array<Record<string, unknown>>,
  };
  const chain = (result: () => unknown[]) => {
    const query = {
      from: () => query,
      where: () => query,
      orderBy: () => query,
      limit: async (count: number) => result().slice(0, count),
    };
    return query;
  };
  return {
    rows,
    assertAccess: vi.fn(),
    anStudio: vi.fn(async () => true),
    selectDistinctOn: vi.fn(() => chain(() => rows.captures)),
    select: vi.fn(() => chain(() => rows.runs)),
  };
});

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  isAnStudioFlagEnabled: mocks.anStudio,
}));
vi.mock("../db/index.js", () => ({
  getDb: () => ({
    select: mocks.select,
    selectDistinctOn: mocks.selectDistinctOn,
  }),
  schema: { designFrameCaptures: {}, designAppRuns: {} },
}));

import readAppFrameStatus from "../../actions/read-app-frame-status.js";
import {
  MAX_STATUS_FRAMES,
  codeChangedFor,
  codeStatusUnknownFor,
  readFrameStatuses,
} from "./frame-status.js";

const CAPTURED_AT = "2026-12-02T10:00:00.000Z";
const NOW = Date.parse("2026-12-02T12:00:00.000Z");

function capture(frameId: string) {
  return {
    frameId,
    capturedAt: CAPTURED_AT,
    anchorFiles: ["src/Card.tsx"],
  };
}

describe("frame status", () => {
  const anchors = new Set(["webpack:///./src/components/Card.tsx"]);

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rows.captures = [capture("frame-1")];
    mocks.rows.runs = [];
  });

  it("marks a frame when a run changed its file or a shared style", () => {
    expect(
      codeChangedFor(anchors, [{ changedFiles: ["src/components/Card.tsx"] }]),
    ).toBe(true);
    expect(
      codeChangedFor(anchors, [{ changedFiles: ["app/globals.css"] }]),
    ).toBe(true);
    expect(codeChangedFor(anchors, [{ changedFiles: null }])).toBe(false);
    expect(codeStatusUnknownFor([{ changedFiles: null }])).toBe(true);
    expect(codeStatusUnknownFor([{ changedFiles: [] }])).toBe(false);
  });

  it("leaves a frame alone when runs only touched other files", () => {
    expect(
      codeChangedFor(anchors, [
        { changedFiles: ["src/components/Header.tsx", "src/Card.tsx.bak"] },
        { changedFiles: [] },
      ]),
    ).toBe(false);
  });

  it("counts a stale unfinished run only if it started after the capture", async () => {
    const staleRun = (startedAt: string) => ({
      startedAt,
      finishedAt: null,
      outcome: "running",
      changedFiles: null,
    });
    mocks.rows.runs = [staleRun("2026-12-02T09:00:00.000Z")];
    expect(await readFrameStatuses("design-1", NOW)).toEqual({
      frames: { "frame-1": { codeChanged: false, statusUnknown: false } },
      truncated: false,
    });
    mocks.rows.runs = [staleRun("2026-12-02T10:30:00.000Z")];
    expect((await readFrameStatuses("design-1", NOW)).frames).toEqual({
      "frame-1": { codeChanged: false, statusUnknown: true },
    });
  });

  it("says when there are more captured frames than it checks", async () => {
    mocks.rows.captures = Array.from(
      { length: MAX_STATUS_FRAMES + 1 },
      (_, index) => capture(`frame-${index}`),
    );
    const statuses = await readFrameStatuses("design-1", NOW);
    expect(statuses.truncated).toBe(true);
    expect(Object.keys(statuses.frames)).toHaveLength(MAX_STATUS_FRAMES);
  });

  it("refuses a caller without access, and refuses with an-studio off", async () => {
    mocks.assertAccess.mockRejectedValueOnce(
      Object.assign(new Error("Forbidden"), { statusCode: 403 }),
    );
    await expect(readFrameStatuses("design-1")).rejects.toMatchObject({
      statusCode: 403,
    });
    mocks.anStudio.mockResolvedValueOnce(false);
    await expect(
      readAppFrameStatus.run({ designId: "design-1" }),
    ).rejects.toMatchObject({ errorCode: "an_studio_disabled" });
    expect(mocks.selectDistinctOn).not.toHaveBeenCalled();
  });
});
