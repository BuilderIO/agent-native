import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  canApply: true,
  content: "",
  readFails: false,
}));

vi.mock("./review-agent.js", () => ({
  reviewAgentScreenFacts: vi.fn(async () => ({
    screen: null,
    capabilities: mocks.canApply
      ? { canApply: true }
      : { canApply: false, reason: "not_inline" },
  })),
  readScreenFile: vi.fn(async () => ({
    id: "screen-1",
    filename: "home.html",
    content: mocks.content,
  })),
}));
vi.mock("../source-workspace.js", () => ({
  readLiveSourceFile: vi.fn(async () => {
    if (mocks.readFails) throw new Error("unverifiable");
    return { content: mocks.content };
  }),
}));

import { resolveReviewNodes } from "./review-node-status.js";

const design = { id: "design-1", data: "{}" };
const thread = (nodeId: string | null) => ({
  key: nodeId ?? "none",
  screenId: "screen-1",
  anchor: nodeId
    ? { nodeId, point: { xPct: 90, yPct: 5 } }
    : { point: { xPct: 1, yPct: 1 } },
});

describe("resolveReviewNodes", () => {
  beforeEach(() => {
    mocks.canApply = true;
    mocks.readFails = false;
    mocks.content =
      '<main><h1 data-agent-native-node-id="hero">Welcome</h1></main>';
  });

  it("reports a node that is still in the source as present, with its type", async () => {
    const result = await resolveReviewNodes(design, [thread("hero")]);
    expect(result.get("hero")).toMatchObject({ status: "present", type: "h1" });
  });

  it("reports a deleted node as missing", async () => {
    mocks.content = "<main></main>";
    const result = await resolveReviewNodes(design, [thread("hero")]);
    expect(result.get("hero")?.status).toBe("missing");
  });

  it("never calls an unreadable screen's node missing", async () => {
    mocks.readFails = true;
    expect(
      (await resolveReviewNodes(design, [thread("hero")])).get("hero")?.status,
    ).toBe("unknown");
    mocks.readFails = false;
    mocks.canApply = false;
    expect(
      (await resolveReviewNodes(design, [thread("hero")])).get("hero")?.status,
    ).toBe("unknown");
  });

  it("has no node status for a thread dropped on empty canvas", async () => {
    const result = await resolveReviewNodes(design, [thread(null)]);
    expect(result.get("none")?.status).toBe("unknown");
  });
});
