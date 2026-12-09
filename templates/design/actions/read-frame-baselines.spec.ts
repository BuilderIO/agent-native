import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  enabled: vi.fn(),
  read: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
}));
vi.mock("../server/lib/an-studio.js", () => ({
  requireAnStudio: async () => {
    if (!(await mocks.enabled())) {
      throw Object.assign(new Error("off"), {
        errorCode: "an_studio_disabled",
      });
    }
  },
}));
vi.mock("../server/lib/frame-captures.js", () => ({
  readFrameCapture: mocks.read,
}));

import action from "./read-frame-baselines.js";

const anchor = { file: "src/Card.tsx", line: 1, column: 1 };

describe("read-frame-baselines", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.enabled.mockResolvedValue(true);
  });

  it("returns the baseline of each captured frame and leaves out the rest", async () => {
    mocks.read.mockImplementation(async (_designId: string, frameId: string) =>
      frameId === "captured"
        ? { html: "<p>x</p>", capture: { elements: { a: { anchor } } } }
        : null,
    );
    await expect(
      action.run({ designId: "d1", frameIds: ["captured", "plain"] }, {}),
    ).resolves.toEqual({
      baselines: {
        captured: { html: "<p>x</p>", elements: { a: { anchor } } },
      },
    });
  });

  it("refuses when an-studio is off, when access is denied, and past 50 frames", async () => {
    mocks.enabled.mockResolvedValue(false);
    await expect(
      action.run({ designId: "d1", frameIds: ["f"] }, {}),
    ).rejects.toMatchObject({ errorCode: "an_studio_disabled" });

    mocks.enabled.mockResolvedValue(true);
    mocks.read.mockRejectedValue(new Error("forbidden"));
    await expect(
      action.run({ designId: "d1", frameIds: ["f"] }, {}),
    ).rejects.toThrow("forbidden");

    const tooMany = Array.from({ length: 51 }, (_, index) => `f${index}`);
    expect(
      action.schema.safeParse({ designId: "d1", frameIds: tooMany }).success,
    ).toBe(false);
  });
});
