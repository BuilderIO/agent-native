import { describe, expect, it } from "vitest";

import { hasTimedOutBuild, isBuildSettled } from "./build-status.js";

const rows = [
  { key: "a", frameId: "frame-1", status: "sent" as const },
  { key: "b", frameId: "frame-2", status: "unconfirmed" as const },
];

describe("how a build ended", () => {
  it("is timed out only once the run itself ended unconfirmed", () => {
    expect(isBuildSettled(false, "unconfirmed", rows)).toBe(true);
    expect(hasTimedOutBuild("unconfirmed", rows)).toBe(true);
  });

  // Rows are unconfirmed both before the run is recorded and after it finishes.
  it("waits in the gaps before the run exists and before its rows are marked", () => {
    for (const outcome of [null, "completed", "failed"] as const) {
      expect(isBuildSettled(false, outcome, rows)).toBe(false);
      expect(hasTimedOutBuild(outcome, rows)).toBe(false);
    }
  });
});
