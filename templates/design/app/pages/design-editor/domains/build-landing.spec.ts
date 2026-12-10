import { describe, expect, it } from "vitest";

import { nextBuildLanding } from "./build-landing";

describe("nextBuildLanding", () => {
  it("waits for a ready message after the build's batch is first seen", () => {
    const first = nextBuildLanding(null, "batch-1", 3);
    expect(first).toEqual({
      seen: { batchId: "batch-1", ticks: 3 },
      refresh: false,
    });
    expect(nextBuildLanding(first.seen, "batch-1", 3).refresh).toBe(false);
    expect(nextBuildLanding(first.seen, "batch-1", 4).refresh).toBe(true);
  });

  it("does not refresh again for a batch that already landed", () => {
    const landed = nextBuildLanding(
      { batchId: "batch-1", ticks: 4 },
      "batch-1",
      5,
    );
    expect(landed.refresh).toBe(true);
    expect(nextBuildLanding(landed.seen, "batch-1", 5).refresh).toBe(false);
  });

  it("forgets the batch once no sent changes remain", () => {
    expect(
      nextBuildLanding({ batchId: "batch-1", ticks: 4 }, undefined, 9),
    ).toEqual({
      seen: null,
      refresh: false,
    });
  });
});
