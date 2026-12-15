import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  comments: [] as Array<Record<string, unknown>>,
  statuses: new Map<string, unknown>(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (definition: unknown) => definition,
}));
vi.mock("@agent-native/core/review", () => ({
  queryReviewComments: vi.fn(async () => mocks.comments),
  redactPublicReviewCommentIdentity: (comment: unknown) => comment,
  shouldRedactReviewIdentity: () => false,
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: vi.fn(async () => ({
    role: "viewer",
    resource: { visibility: "private" },
  })),
}));
vi.mock("../server/db/index.js", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [{ id: "design-1", data: "{}" }],
        }),
      }),
    }),
  }),
  schema: { designs: { id: "id", data: "data" } },
}));
vi.mock("../server/lib/review-node-status.js", () => ({
  resolveReviewNodes: vi.fn(async () => mocks.statuses),
}));

import action from "./list-design-comment-threads";

type Run = (
  args: Record<string, unknown>,
  ctx?: unknown,
) => Promise<{
  threads: Array<Record<string, unknown>>;
  truncated: boolean;
}>;
const run = (action as unknown as { run: Run }).run;

const root = (id: string, anchor: unknown, metadata: unknown = {}) => ({
  id,
  threadId: `thread-${id}`,
  parentCommentId: null,
  targetId: "screen-1",
  status: "open",
  body: `Comment ${id}`,
  authorName: "Ada",
  authorEmail: "ada@example.com",
  createdBy: "human",
  anchor,
  metadata,
});

describe("list-design-comment-threads", () => {
  beforeEach(() => {
    mocks.statuses = new Map([
      ["thread-a", { status: "present", name: "Hero", type: "h1" }],
      ["thread-b", { status: "missing", name: null, type: null }],
    ]);
    mocks.comments = [
      root("a", { nodeId: "hero", point: { xPct: 90, yPct: 5 } }),
      root("b", { nodeId: "gone", point: { xPct: 10, yPct: 20 } }),
      root("c", { point: { xPct: 1, yPct: 2 } }),
      {
        ...root("r", null),
        threadId: "thread-a",
        parentCommentId: "a",
      },
    ];
  });

  it("returns each thread with the node it is attached to", async () => {
    const { threads } = await run({ designId: "design-1" });
    expect(threads.map((t) => t.threadId)).toEqual([
      "thread-a",
      "thread-b",
      "thread-c",
    ]);
    expect(threads[0]).toMatchObject({
      targetNodeId: "hero",
      nodeName: "Hero",
      nodeType: "h1",
      screenId: "screen-1",
      nodeStatus: "present",
      replyCount: 1,
    });
    expect(threads[2]).toMatchObject({ targetNodeId: null });
  });

  it("keeps a deleted node's thread and says the node is missing", async () => {
    const { threads } = await run({ designId: "design-1" });
    expect(threads[1]).toMatchObject({
      targetNodeId: "gone",
      nodeStatus: "missing",
      lastKnownPoint: { xPct: 10, yPct: 20 },
    });
  });

  it("filters to one node's threads", async () => {
    const { threads } = await run({ designId: "design-1", nodeId: "hero" });
    expect(threads.map((t) => t.threadId)).toEqual(["thread-a"]);
  });
});
