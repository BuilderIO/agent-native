import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ callAction: vi.fn() }));

vi.mock("@agent-native/core/client/hooks", () => ({
  callAction: mocks.callAction,
}));

import { readGenerationAttemptBaseline } from "./read-generation-attempt-baseline";

describe("readGenerationAttemptBaseline", () => {
  beforeEach(() => mocks.callAction.mockReset());

  it("returns the marker captured from the current server state", async () => {
    mocks.callAction.mockResolvedValue({
      status: "baseline",
      attemptId: "attempt_1234567890abcdef",
    });

    await expect(readGenerationAttemptBaseline("design-1")).resolves.toBe(
      "attempt_1234567890abcdef",
    );
    expect(mocks.callAction).toHaveBeenCalledWith(
      "get-design-generation-output",
      { designId: "design-1", readBaseline: true },
      { method: "GET" },
    );
  });

  it("preserves an empty baseline as null", async () => {
    mocks.callAction.mockResolvedValue({ status: "baseline", attemptId: null });

    await expect(readGenerationAttemptBaseline("design-1")).resolves.toBeNull();
  });

  it("keeps unreadable or failed reads distinct from an empty baseline", async () => {
    mocks.callAction.mockResolvedValue({ status: "unknown" });
    await expect(
      readGenerationAttemptBaseline("design-1"),
    ).resolves.toBeUndefined();

    mocks.callAction.mockImplementationOnce(async () => {
      throw new Error("unavailable");
    });
    await expect(
      readGenerationAttemptBaseline("design-1"),
    ).resolves.toBeUndefined();
  });
});
