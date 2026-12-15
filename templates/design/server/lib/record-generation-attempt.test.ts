import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ mutateDesignData: vi.fn() }));

vi.mock("./design-data-mutation.js", () => ({
  mutateDesignData: mocks.mutateDesignData,
}));

import { recordGenerationAttempt } from "./record-generation-attempt.js";

describe("recordGenerationAttempt", () => {
  beforeEach(() => {
    mocks.mutateDesignData.mockReset();
    mocks.mutateDesignData.mockImplementation(async (options) => {
      const current = options.mutate({ existing: true });
      return options.isApplied(current) ? { data: current } : null;
    });
  });

  it("persists and verifies the exact submission token", async () => {
    const generationAttemptId = "attempt_1234567890abcdef";

    await recordGenerationAttempt("design-1", generationAttemptId);

    const [options] = mocks.mutateDesignData.mock.calls[0] ?? [];
    expect(options).toMatchObject({ designId: "design-1" });
    const current = options.mutate({ existing: true });
    expect(current).toMatchObject({
      existing: true,
      lastGenerationAttemptId: generationAttemptId,
    });
    expect(options.isApplied(current)).toBe(true);
    expect(
      options.isApplied({ ...current, lastGenerationAttemptId: "other" }),
    ).toBe(false);
  });
});
