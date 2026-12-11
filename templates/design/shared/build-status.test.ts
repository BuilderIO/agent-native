import { describe, expect, it } from "vitest";

import { buildStatusView } from "./build-status.js";
import { changeKey, type PendingChange } from "./pending-changes.js";

const change = (nodeId: string): PendingChange => ({
  frameId: "f1",
  nodeId,
  anchor: { file: "src/Card.tsx", line: 1, column: 1 },
  property: "color",
  before: "red",
  after: "blue",
  scope: "all-copies",
});

describe("buildStatusView", () => {
  it("maps sent rows to building, missed rows to missed, and failed frames to build-failed", () => {
    const sent = change("a");
    const missed = change("b");
    const failed = { ...change("c"), frameId: "f3" };
    const view = buildStatusView([
      { key: changeKey(sent), frameId: "f1", status: "sent" },
      { key: changeKey(missed), frameId: "f1", status: "missed" },
      { key: changeKey(failed), frameId: "f3", status: "error" },
      { key: changeKey(change("d")), frameId: "f4", status: "unconfirmed" },
    ]);
    expect(view.stateOf(sent)).toBe("building");
    expect(view.stateOf(missed)).toBe("missed");
    expect(view.stateOf(change("unbuilt"))).toBe("queued");
    expect(view.frameBadge).toEqual({ f1: "building", f3: "build-failed" });
  });
});
