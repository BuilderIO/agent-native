import { describe, expect, it } from "vitest";

import { nextBuildLanding, readyTickKey } from "./build-landing";

const landed = { batchId: "batch-1", building: false, ticks: 3 };

describe("nextBuildLanding", () => {
  it("waits for a ready message after the build's batch is first seen", () => {
    const first = nextBuildLanding(
      null,
      { batchId: "batch-1", running: false },
      3,
    );
    expect(first).toEqual({ seen: landed, refresh: false });
    expect(
      nextBuildLanding(first.seen, { batchId: "batch-1", running: false }, 3)
        .refresh,
    ).toBe(false);
    expect(
      nextBuildLanding(first.seen, { batchId: "batch-1", running: false }, 4)
        .refresh,
    ).toBe(true);
  });

  it("still refreshes when the ready arrived before the batch id was known", () => {
    const running = nextBuildLanding(
      landed,
      { batchId: undefined, running: true },
      3,
    );
    const ready = nextBuildLanding(
      running.seen,
      { batchId: undefined, running: true },
      4,
    );
    expect(
      nextBuildLanding(ready.seen, { batchId: "batch-2", running: false }, 4)
        .refresh,
    ).toBe(true);
  });

  it("forgets the batch once no sent changes remain", () => {
    expect(
      nextBuildLanding(landed, { batchId: undefined, running: false }, 9),
    ).toEqual({ seen: null, refresh: false });
  });
});

describe("readyTickKey", () => {
  it("matches a ready only on the frame's own route, ignoring the query", () => {
    expect(readyTickKey("f1", "/pricing?tab=a")).toBe(
      readyTickKey("f1", "/pricing"),
    );
    expect(readyTickKey("f1", "/pricing")).not.toBe(
      readyTickKey("f1", "/about"),
    );
  });
});
