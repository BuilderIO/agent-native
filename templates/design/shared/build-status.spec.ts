import { describe, expect, it } from "vitest";

import { hasTimedOutBuild } from "./build-status.js";

describe("hasTimedOutBuild", () => {
  it("flags a build whose row was never confirmed, so the editor shows the timed-out toast", () => {
    expect(
      hasTimedOutBuild([
        { key: "a", frameId: "frame-1", status: "sent" },
        { key: "b", frameId: "frame-2", status: "unconfirmed" },
      ]),
    ).toBe(true);
    expect(
      hasTimedOutBuild([{ key: "a", frameId: "frame-1", status: "landed" }]),
    ).toBe(false);
  });
});
