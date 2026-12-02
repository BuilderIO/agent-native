import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  select: vi.fn(),
}));

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("../db/index.js", () => ({
  getDb: () => ({ select: mocks.select, selectDistinctOn: mocks.select }),
  schema: { designFrameCaptures: {}, designAppRuns: {} },
}));

import { codeChangedFor, readFrameStatuses } from "./frame-status.js";

describe("frame status", () => {
  const anchors = new Set(["webpack:///./src/components/Card.tsx"]);

  it("marks a frame when a run changed its file, a shared style, or files it can't list", () => {
    expect(
      codeChangedFor(anchors, [{ changedFiles: ["src/components/Card.tsx"] }]),
    ).toBe(true);
    expect(
      codeChangedFor(anchors, [{ changedFiles: ["app/globals.css"] }]),
    ).toBe(true);
    expect(codeChangedFor(anchors, [{ changedFiles: null }])).toBe(true);
  });

  it("leaves a frame alone when runs only touched other files", () => {
    expect(
      codeChangedFor(anchors, [
        { changedFiles: ["src/components/Header.tsx", "src/Card.tsx.bak"] },
        { changedFiles: [] },
      ]),
    ).toBe(false);
  });

  it("refuses a caller without access to the design", async () => {
    mocks.assertAccess.mockRejectedValueOnce(
      Object.assign(new Error("Forbidden"), { statusCode: 403 }),
    );
    await expect(readFrameStatuses("design-1")).rejects.toMatchObject({
      statusCode: 403,
    });
    expect(mocks.select).not.toHaveBeenCalled();
  });
});
