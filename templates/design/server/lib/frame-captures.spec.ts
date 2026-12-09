import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const capture = {
    id: "capture-2",
    html: "<html><body>Orders</body></html>",
    location: { route: "/orders", width: 1280 },
    scope: "page",
    capturedAt: "2026-12-01T00:00:02.000Z",
    capturedAfterRunId: null,
    elements: {},
  };
  const query = {
    from: () => query,
    where: () => query,
    orderBy: () => query,
    offset: () => ({ limit: async () => [{ id: "capture-1" }] }),
    limit: async () => [capture],
  };
  return {
    assertAccess: vi.fn(),
    uploadFile: vi.fn(),
    db: { select: () => query },
  };
});

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("@agent-native/core/file-upload", () => ({
  uploadFile: mocks.uploadFile,
}));
vi.mock("../db/index.js", () => ({
  getDb: () => mocks.db,
  schema: { designFrameCaptures: {}, designAppRuns: {} },
}));

import {
  CaptureResourceTypeRefusedError,
  moveDataUrlsToFiles,
  readFrameCapture,
} from "./frame-captures.js";

describe("frame captures", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertAccess.mockResolvedValue(undefined);
  });

  it("reads a frame's current capture and earlier ones for someone who can view the design", async () => {
    const read = await readFrameCapture("design-1", "frame-1");
    expect(mocks.assertAccess).toHaveBeenCalledWith(
      "design",
      "design-1",
      "viewer",
    );
    expect(read?.capture).toMatchObject({
      currentCaptureId: "capture-2",
      earlierCaptureIds: ["capture-1"],
    });
  });

  it("refuses to read a capture without access to the design", async () => {
    mocks.assertAccess.mockRejectedValue(new Error("Forbidden"));
    await expect(readFrameCapture("design-1", "frame-1")).rejects.toThrow(
      "Forbidden",
    );
  });

  it("refuses to store an embedded resource that is not an image or font", async () => {
    await expect(
      moveDataUrlsToFiles(
        '<html><body><img src="data:text/html;base64,PGI+"></body></html>',
        "owner@example.com",
      ),
    ).rejects.toBeInstanceOf(CaptureResourceTypeRefusedError);
    expect(mocks.uploadFile).not.toHaveBeenCalled();
  });
});
