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
  it("shows building only while a run is in flight, and failed frames as build-failed", () => {
    const sent = change("a");
    const missed = change("b");
    const failed = { ...change("c"), frameId: "f3" };
    const rows = [
      { key: changeKey(sent), frameId: "f1", status: "sent" as const },
      { key: changeKey(missed), frameId: "f1", status: "missed" as const },
      { key: changeKey(failed), frameId: "f3", status: "error" as const },
      {
        key: changeKey(change("d")),
        frameId: "f4",
        status: "unconfirmed" as const,
      },
    ];
    const view = buildStatusView(rows, false);
    expect(view.stateOf(sent)).toBe("building");
    expect(view.stateOf(missed)).toBe("missed");
    expect(view.stateOf(change("unbuilt"))).toBe("queued");
    expect(view.frameBadge).toEqual({ f3: "build-failed" });
    expect(buildStatusView(rows, true).frameBadge).toEqual({
      f3: "build-failed",
      f4: "building",
    });
  });
});
