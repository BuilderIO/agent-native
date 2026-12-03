import { describe, expect, it } from "vitest";

import { shouldRecordAudit } from "./config.js";

describe("shouldRecordAudit", () => {
  it("skips the Leave out actions by default, like Context X-Ray's other per-chat actions", () => {
    expect(shouldRecordAudit(undefined, "context-leave-out-list")).toBe(false);
    expect(shouldRecordAudit(undefined, "context-leave-out-set")).toBe(false);
    expect(shouldRecordAudit(undefined, "context-pin")).toBe(false);
  });

  it("records them when the action turns auditing on", () => {
    expect(shouldRecordAudit({ enabled: true }, "context-leave-out-set")).toBe(
      true,
    );
  });
});
