import { describe, expect, it } from "vitest";

import {
  buildStatusView,
  isAlreadyBuilt,
  newestStatusByKey,
} from "./build-status.js";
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
  it("maps sent rows to building and missed rows to missed", () => {
    const sent = change("a");
    const missed = change("b");
    const rows = [
      { key: changeKey(sent), frameId: "f1", status: "sent" as const },
      { key: changeKey(missed), frameId: "f1", status: "missed" as const },
    ];
    // oracle-change: frames no longer carry a building or build-failed badge
    const view = buildStatusView(rows, false);
    expect(view.stateOf(sent)).toBe("building");
    expect(view.stateOf(missed)).toBe("missed");
    expect(view.stateOf(change("unbuilt"))).toBe("queued");
  });
});

describe("isAlreadyBuilt", () => {
  it("holds a running build's unconfirmed changes and frees them once it ends", () => {
    expect(isAlreadyBuilt("sent", false)).toBe(true);
    expect(isAlreadyBuilt("unconfirmed", true)).toBe(true);
    expect(isAlreadyBuilt("unconfirmed", false)).toBe(false);
    expect(isAlreadyBuilt("missed", true)).toBe(false);
  });
});

describe("newestStatusByKey", () => {
  it("drops a value a later build of the same slot replaced", () => {
    const first = change("a");
    const second = { ...first, after: "green" };
    const byKey = newestStatusByKey([
      { change: first, status: "sent" },
      { change: second, status: "sent" },
    ]);
    expect(byKey.has(changeKey(first))).toBe(false);
    expect(byKey.get(changeKey(second))).toBe("sent");
  });
});
