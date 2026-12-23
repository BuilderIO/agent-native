import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../../a2a/test-pglite.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
const notifyReviewCommentWithReceipt = vi.hoisted(() =>
  vi.fn(async () => null),
);
const notifyReviewComment = vi.hoisted(() => vi.fn(async () => ({ sent: [] })));

const rawClient = {
  execute: vi.fn(async (input: string | { sql: string; args?: unknown[] }) => {
    if (typeof input === "string") {
      await pglite.exec(input);
      return { rows: [], rowsAffected: 0 };
    }
    const stmt = await pglite.prepare(input.sql);
    const args = (input.args ?? []) as unknown[];
    if (/^\s*(select|with)/i.test(input.sql)) {
      return { rows: await stmt.all(...args), rowsAffected: 0 };
    }
    // A write that returns rows reports them, as the real clients do.
    if (/\breturning\b/i.test(input.sql)) {
      const rows = await stmt.all(...args);
      return { rows, rowsAffected: rows.length };
    }
    const info = await stmt.run(...args);
    if (
      input.sql.includes("UPDATE agent_review_comments") &&
      input.sql.includes("revision = revision + 1")
    ) {
      const run = afterReviewCommentUpdate.run;
      afterReviewCommentUpdate.run = null;
      await run?.();
    }
    return { rows: [], rowsAffected: info.changes };
  }),
};

vi.mock("../../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => rawClient,
  isProductionServerlessFunctionRuntime: () => false,
}));

vi.mock("../notifications.js", () => ({
  notifyReviewComment,
  notifyReviewCommentWithReceipt,
}));

// No upload provider: Builder's image CDN is the one source images come from.
vi.mock("../../file-upload/registry.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../file-upload/registry.js")>()),
  getActiveFileUploadProviderForRequest: vi.fn(async () => null),
}));

// Runs once after an action reads a comment, as a write landing between that
// read and the action's save would.
const afterCommentRead = vi.hoisted(() => ({
  run: null as null | (() => Promise<void>),
}));
const afterReviewCommentUpdate = vi.hoisted(() => ({
  run: null as null | (() => Promise<void>),
}));
vi.mock("../store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../store.js")>();
  return {
    ...actual,
    getReviewCommentById: async (
      ...args: Parameters<typeof actual.getReviewCommentById>
    ) => {
      const comment = await actual.getReviewCommentById(...args);
      const run = afterCommentRead.run;
      afterCommentRead.run = null;
      await run?.();
      return comment;
    },
  };
});

const createReviewCommentAction = (await import("./create-review-comment.js"))
  .default;
const getReviewFeedbackAction = (await import("./get-review-feedback.js"))
  .default;
const listReviewCommentsAction = (await import("./list-review-comments.js"))
  .default;
const reactToReviewCommentAction = (
  await import("./react-to-review-comment.js")
).default;
const setReviewThreadUnreadAction = (
  await import("./set-review-thread-unread.js")
).default;
const setReviewThreadsUnreadAction = (
  await import("./set-review-threads-unread.js")
).default;
const setReviewThreadMutedAction = (
  await import("./set-review-thread-muted.js")
).default;
const replyReviewCommentAction = (await import("./reply-review-comment.js"))
  .default;
const resolveReviewThreadAction = (await import("./resolve-review-thread.js"))
  .default;
const updateReviewCommentAction = (await import("./update-review-comment.js"))
  .default;
const updateReviewCommentAnchorAction = (
  await import("./update-review-comment-anchor.js")
).default;
const deleteReviewCommentAction = (await import("./delete-review-comment.js"))
  .default;
const sendReviewThreadToAgentAction = (
  await import("./send-review-thread-to-agent.js")
).default;
const { __resetReviewableResourcesForTests, registerReviewableResource } =
  await import("../registry.js");
const {
  __resetReviewInitForTests,
  claimReviewNotificationDelivery,
  consumeReviewFeedback,
  deleteReviewComment,
  ensureReviewTables,
  getReviewCommentById,
  insertReviewComment,
  insertReviewReply,
  finishReviewNotificationDelivery,
  queryReviewComments,
  resolveReviewThread,
  setReviewCommentReaction,
  upsertReviewStatus,
} = await import("../store.js");

const OWNER_EMAIL = "owner@example.com";
const EDITOR_EMAIL = "editor@example.com";
const COMMENTER_EMAIL = "commenter@example.com";

const { __resetStoreLedgerSnapshotForTests } =
  await import("../../db/store-registry.js");

beforeEach(async () => {
  afterCommentRead.run = null;
  afterReviewCommentUpdate.run = null;
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  __resetStoreLedgerSnapshotForTests();
  rawClient.execute.mockClear();
  __resetReviewInitForTests();
  __resetReviewableResourcesForTests();
  registerReviewableResource({
    type: "doc",
    resolveAccess: (resourceId, ctx) => {
      if (ctx?.userEmail === EDITOR_EMAIL) {
        return {
          role: "editor",
          ownerEmail: OWNER_EMAIL,
          orgId: resourceId === "org" ? "org-1" : null,
          visibility:
            resourceId === "public"
              ? "public"
              : resourceId === "org"
                ? "org"
                : "private",
        };
      }
      if (ctx?.userEmail === COMMENTER_EMAIL) {
        return {
          role: "commenter",
          ownerEmail: OWNER_EMAIL,
          orgId: "owner-org",
          visibility: "public",
        };
      }
      if (resourceId === "public") {
        return {
          role: "viewer",
          ownerEmail: OWNER_EMAIL,
          orgId: "owner-org",
          visibility: "public",
        };
      }
      if (resourceId === "org" && ctx?.orgId === "org-1") {
        return {
          role: "viewer",
          ownerEmail: OWNER_EMAIL,
          orgId: "org-1",
          visibility: "org",
        };
      }
      return null;
    },
  });
  await ensureReviewTables();
});

it("denies discussion tool writes without resource access or against deleted comments", async () => {
  const root = await insertReviewComment({
    resourceType: "doc",
    resourceId: "private",
    body: "Review",
    ownerEmail: OWNER_EMAIL,
  });
  const resource = { resourceType: "doc", resourceId: "private" };
  const calls = [
    (ctx: { userEmail: string }) =>
      reactToReviewCommentAction.run(
        { ...resource, commentId: root.id, reaction: "👍", active: true },
        ctx,
      ),
    (ctx: { userEmail: string }) =>
      setReviewThreadMutedAction.run(
        { ...resource, threadId: root.threadId, muted: true },
        ctx,
      ),
    (ctx: { userEmail: string }) =>
      setReviewThreadUnreadAction.run(
        { ...resource, threadId: root.threadId, unread: true },
        ctx,
      ),
  ];
  for (const call of calls)
    await expect(call({ userEmail: "outsider@example.com" })).rejects.toThrow();
  await rawClient.execute({
    sql: "UPDATE agent_review_comments SET status = ? WHERE id = ?",
    args: ["deleted", root.id],
  });
  for (const call of calls)
    await expect(call({ userEmail: EDITOR_EMAIL })).rejects.toThrow(
      /not found/,
    );
  const counts = await rawClient.execute({
    sql: "SELECT (SELECT COUNT(*) FROM agent_review_comment_reactions) AS reactions, (SELECT COUNT(*) FROM agent_review_thread_preferences) AS preferences",
    args: [],
  });
  expect(Number(counts.rows[0].reactions)).toBe(0);
  expect(Number(counts.rows[0].preferences)).toBe(0);
});

it("uses current resource access for reaction and preference tools on decided threads", async () => {
  const root = await insertReviewComment({
    resourceType: "doc",
    resourceId: "private",
    body: "Review",
    ownerEmail: OWNER_EMAIL,
  });
  const context = { userEmail: EDITOR_EMAIL, caller: "frontend" };
  const resource = { resourceType: "doc", resourceId: "private" };
  await resolveReviewThreadAction.run(
    { ...resource, threadId: root.threadId },
    context,
  );
  await reactToReviewCommentAction.run(
    { ...resource, commentId: root.id, reaction: "👍", active: true },
    context,
  );
  await setReviewThreadUnreadAction.run(
    { ...resource, threadId: root.threadId, unread: true },
    context,
  );
  await setReviewThreadMutedAction.run(
    { ...resource, threadId: root.threadId, muted: true },
    context,
  );
  const result = await listReviewCommentsAction.run(
    { ...resource, includeResolved: true },
    context,
  );
  expect(result.discussion).toMatchObject({
    canReact: true,
    canSetThreadPreferences: true,
    reactions: { [root.id]: [{ reaction: "👍", count: 1, reactedByMe: true }] },
    threadPreferences: { [root.threadId]: { muted: true, unread: true } },
  });
  await expect(
    reactToReviewCommentAction.run(
      {
        ...resource,
        resourceId: "other",
        commentId: root.id,
        reaction: "👍",
        active: true,
      },
      context,
    ),
  ).rejects.toThrow("Review comment not found");
  await expect(
    setReviewThreadMutedAction.run(
      {
        ...resource,
        resourceId: "other",
        threadId: root.threadId,
        muted: true,
      },
      context,
    ),
  ).rejects.toThrow("Review thread not found");
  const publicRoot = await insertReviewComment({
    resourceType: "doc",
    resourceId: "public",
    body: "Public review",
    ownerEmail: OWNER_EMAIL,
    visibility: "public",
  });
  await expect(
    reactToReviewCommentAction.run(
      {
        ...resource,
        resourceId: "public",
        commentId: publicRoot.id,
        reaction: "👍",
        active: true,
      },
      { userEmail: "viewer@example.com" },
    ),
  ).rejects.toThrow();
  await setReviewThreadMutedAction.run(
    {
      ...resource,
      resourceId: "public",
      threadId: publicRoot.threadId,
      muted: true,
    },
    { userEmail: "viewer@example.com" },
  );
  await expect(
    setReviewThreadMutedAction.run({
      ...resource,
      resourceId: "public",
      threadId: publicRoot.threadId,
      muted: true,
    }),
  ).rejects.toThrow("A signed-in user is required");
  const publicResult = await listReviewCommentsAction.run({
    resourceType: "doc",
    resourceId: "public",
  });
  expect(publicResult.discussion.canReact).toBe(false);
  expect(publicResult.discussion.canSetThreadPreferences).toBe(false);
  expect(
    publicResult.discussion.threadPreferences[publicRoot.threadId],
  ).toEqual({ muted: false, unread: false });
});

afterEach(async () => {
  vi.useRealTimers();
  __resetReviewableResourcesForTests();
  await pglite.close();
  vi.clearAllMocks();
});

it("keeps the agent's reactions apart from the person it works for", async () => {
  const root = await insertReviewComment({
    resourceType: "doc",
    resourceId: "private",
    body: "Review",
    ownerEmail: OWNER_EMAIL,
  });
  const resource = { resourceType: "doc", resourceId: "private" };
  const person = { userEmail: EDITOR_EMAIL, caller: "frontend" };
  const agent = { userEmail: EDITOR_EMAIL, caller: "tool" };
  const react = (ctx: typeof person, active: boolean) =>
    reactToReviewCommentAction.run(
      { ...resource, commentId: root.id, reaction: "👍", active },
      ctx,
    );

  await react(person, true);
  await react(agent, true);
  await react(person, false);

  const asPerson = await listReviewCommentsAction.run(resource, person);
  expect(asPerson.discussion.reactions[root.id]).toEqual([
    { reaction: "👍", count: 1, reactedByMe: false },
  ]);
  const asAgent = await listReviewCommentsAction.run(resource, agent);
  expect(asAgent.discussion.reactions[root.id]).toEqual([
    { reaction: "👍", count: 1, reactedByMe: true },
  ]);
});

it("toggles a reaction when active is left out, whatever the case of the email", async () => {
  const root = await insertReviewComment({
    resourceType: "doc",
    resourceId: "private",
    body: "Review",
    ownerEmail: OWNER_EMAIL,
  });
  const resource = { resourceType: "doc", resourceId: "private" };
  const person = { userEmail: EDITOR_EMAIL, caller: "frontend" };
  await setReviewCommentReaction({
    commentId: root.id,
    actorEmail: "Editor@Example.com",
    reaction: "👍",
    active: true,
  });
  const toggle = () =>
    reactToReviewCommentAction.run(
      { ...resource, commentId: root.id, reaction: "👍" },
      person,
    );

  const listed = await listReviewCommentsAction.run(resource, person);
  expect(listed.discussion.reactions[root.id]).toEqual([
    { reaction: "👍", count: 1, reactedByMe: true },
  ]);
  expect(await toggle()).toMatchObject({ active: false });
  expect(
    (await listReviewCommentsAction.run(resource, person)).discussion.reactions[
      root.id
    ],
  ).toEqual([]);
  expect(await toggle()).toMatchObject({ active: true });
  expect(await toggle()).toMatchObject({ active: false });
});

it("adds a reaction once whatever the case of the email it was saved under", async () => {
  const root = await insertReviewComment({
    resourceType: "doc",
    resourceId: "private",
    body: "Review",
    ownerEmail: OWNER_EMAIL,
  });
  const react = (actorEmail: string) =>
    setReviewCommentReaction({
      commentId: root.id,
      actorEmail,
      reaction: "👍",
      active: true,
    });
  await react("Editor@Example.com");
  await react(EDITOR_EMAIL);
  const { rows } = await pglite.query(
    "SELECT actor_email FROM agent_review_comment_reactions WHERE comment_id = $1",
    [root.id],
  );
  expect(rows).toEqual([{ actor_email: "Editor@Example.com" }]);
});

it("lets a resource choose who may resolve its threads", async () => {
  registerReviewableResource({
    type: "deck",
    resolveAccess: () => ({
      role: "commenter",
      ownerEmail: OWNER_EMAIL,
      orgId: null,
      visibility: "private",
    }),
    comments: { resolveRole: "commenter" },
  });
  const commenter = { userEmail: COMMENTER_EMAIL, caller: "frontend" };
  const onDoc = await insertReviewComment({
    resourceType: "doc",
    resourceId: "private",
    body: "Review",
    ownerEmail: OWNER_EMAIL,
  });
  const onDeck = await insertReviewComment({
    resourceType: "deck",
    resourceId: "deck-1",
    body: "Review",
    ownerEmail: OWNER_EMAIL,
  });

  await expect(
    resolveReviewThreadAction.run(
      { resourceType: "doc", resourceId: "private", threadId: onDoc.threadId },
      commenter,
    ),
  ).rejects.toThrow();
  await expect(
    resolveReviewThreadAction.run(
      { resourceType: "deck", resourceId: "deck-1", threadId: onDeck.threadId },
      commenter,
    ),
  ).resolves.toMatchObject({ resolved: true });
});

it("refuses to resolve a thread on a resource whose comments the app writes", async () => {
  const message = "Deck comments are written with the deck's own actions.";
  registerReviewableResource({
    type: "deck",
    resolveAccess: () => ({
      role: "owner",
      ownerEmail: OWNER_EMAIL,
      orgId: null,
      visibility: "private",
    }),
    comments: { resolveRole: "viewer" },
    commentsWrittenByApp: message,
  });
  const onDeck = await insertReviewComment({
    resourceType: "deck",
    resourceId: "deck-1",
    body: "Review",
    ownerEmail: OWNER_EMAIL,
  });

  await expect(
    resolveReviewThreadAction.run(
      { resourceType: "deck", resourceId: "deck-1", threadId: onDeck.threadId },
      { userEmail: OWNER_EMAIL, caller: "frontend" },
    ),
  ).rejects.toThrow(message);
  const { rows } = await pglite.query(
    "SELECT status FROM agent_review_comments WHERE id = $1",
    [onDeck.id],
  );
  expect(rows).toEqual([{ status: "open" }]);
});

describe("review actions", () => {
  it("claims a notification recipient once across concurrent retries", async () => {
    const [first, second] = await Promise.all([
      claimReviewNotificationDelivery("comment-1", OWNER_EMAIL),
      claimReviewNotificationDelivery("comment-1", OWNER_EMAIL),
    ]);
    expect([first.status, second.status].sort()).toEqual(["busy", "claimed"]);
    const claimed = first.status === "claimed" ? first : second;
    if (claimed.status !== "claimed") throw new Error("Missing claim");
    await finishReviewNotificationDelivery(
      "comment-1",
      OWNER_EMAIL,
      claimed.token,
    );
    expect(
      (await claimReviewNotificationDelivery("comment-1", OWNER_EMAIL)).status,
    ).toBe("sent");
  });

  it("replays after display name and resource access snapshots change", async () => {
    const rootArgs = {
      resourceType: "doc",
      resourceId: "private",
      body: "Stable request",
      clientOperationId: "00000000-0000-4000-8000-000000000011",
    };
    const root = await createReviewCommentAction.run(rootArgs, {
      userEmail: EDITOR_EMAIL,
      userName: "Old Name",
    });
    __resetReviewableResourcesForTests();
    registerReviewableResource({
      type: "doc",
      resolveAccess: () => ({
        role: "editor",
        ownerEmail: "new-owner@example.com",
        orgId: "new-org",
        visibility: "org",
      }),
    });
    const replay = await createReviewCommentAction.run(rootArgs, {
      userEmail: EDITOR_EMAIL,
      userName: "New Name",
    });
    expect(replay).toMatchObject({
      id: root.id,
      replayed: true,
      authorName: "Old Name",
      ownerEmail: OWNER_EMAIL,
    });
  });

  it("replays client-identified comments and replies without duplicate notifications", async () => {
    notifyReviewCommentWithReceipt.mockClear();
    const createOperationId = "00000000-0000-4000-8000-000000000001";
    const root = await createReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        body: "Retry this comment",
        clientOperationId: createOperationId,
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    const replayedRoot = await createReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        body: "Retry this comment",
        clientOperationId: createOperationId,
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    expect(replayedRoot).toMatchObject({
      id: root.id,
      replayed: true,
      notified: null,
    });

    const replyOperationId = "00000000-0000-4000-8000-000000000002";
    const reply = await replyReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        commentId: root.id,
        body: "Retry this reply",
        resolutionTarget: "human",
        clientOperationId: replyOperationId,
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    await resolveReviewThreadAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        threadId: root.threadId,
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    const replayedReply = await replyReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        commentId: root.id,
        body: "Retry this reply",
        resolutionTarget: "human",
        clientOperationId: replyOperationId,
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    expect(replayedReply).toMatchObject({
      id: reply.id,
      replayed: true,
      notified: null,
    });
    await expect(
      replyReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "private",
          commentId: root.id,
          body: "Retry this reply",
          resolutionTarget: "agent",
          clientOperationId: replyOperationId,
        },
        { userEmail: EDITOR_EMAIL, caller: "frontend" },
      ),
    ).rejects.toThrow("submission ID conflicts");
    await pglite.query(
      "UPDATE agent_review_comments SET reply_route_target = 'legacy' WHERE id = $1",
      [reply.id],
    );
    await expect(
      replyReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "private",
          commentId: root.id,
          body: "Retry this reply",
          resolutionTarget: "human",
          clientOperationId: replyOperationId,
        },
        { userEmail: EDITOR_EMAIL, caller: "frontend" },
      ),
    ).rejects.toThrow("submission ID conflicts");
    expect(notifyReviewCommentWithReceipt).toHaveBeenCalledTimes(4);

    const comments = await queryReviewComments({
      resourceType: "doc",
      resourceId: "private",
      scope: { userEmail: OWNER_EMAIL },
      includeResolved: true,
    });
    expect(comments.map((comment) => comment.id)).toEqual([root.id, reply.id]);
  });

  it("rejects a reused client operation ID with a different comment payload or parent", async () => {
    const operationId = "00000000-0000-4000-8000-000000000003";
    await createReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        body: "Original payload",
        clientOperationId: operationId,
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    await expect(
      createReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "private",
          body: "Different payload",
          clientOperationId: operationId,
        },
        { userEmail: EDITOR_EMAIL, caller: "frontend" },
      ),
    ).rejects.toThrow("submission ID conflicts");

    const firstRoot = await createReviewCommentAction.run(
      { resourceType: "doc", resourceId: "private", body: "First root" },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    const secondRoot = await createReviewCommentAction.run(
      { resourceType: "doc", resourceId: "private", body: "Second root" },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    const replyOperationId = "00000000-0000-4000-8000-000000000004";
    await replyReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        commentId: firstRoot.id,
        body: "Reply payload",
        clientOperationId: replyOperationId,
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    await expect(
      replyReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "private",
          commentId: secondRoot.id,
          body: "Reply payload",
          clientOperationId: replyOperationId,
        },
        { userEmail: EDITOR_EMAIL, caller: "frontend" },
      ),
    ).rejects.toThrow("submission ID conflicts");
  });

  it("returns not_found for missing and wrong-resource comments", async () => {
    const comment = await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "Review",
      authorEmail: COMMENTER_EMAIL,
      visibility: "public",
    });
    const edit = (commentId: string, resourceId: string) =>
      updateReviewCommentAction.run(
        { resourceType: "doc", resourceId, commentId, body: "Updated" },
        { userEmail: EDITOR_EMAIL },
      );

    await expect(edit("missing-comment", "private")).rejects.toMatchObject({
      statusCode: 404,
      errorCode: "not_found",
    });
    await expect(edit(comment.id, "private")).rejects.toMatchObject({
      statusCode: 404,
      errorCode: "not_found",
    });
  });

  it("returns not_found when a comment disappears after its update", async () => {
    const comment = await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "Review",
      authorEmail: COMMENTER_EMAIL,
      visibility: "public",
    });
    afterReviewCommentUpdate.run = async () => {
      await rawClient.execute({
        sql: "DELETE FROM agent_review_comments WHERE id = ?",
        args: [comment.id],
      });
    };

    await expect(
      updateReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "public",
          commentId: comment.id,
          body: "Updated",
        },
        { userEmail: COMMENTER_EMAIL },
      ),
    ).rejects.toMatchObject({
      statusCode: 404,
      errorCode: "not_found",
    });
  });

  it("lets authors edit bodies and editors move anchors within the resource", async () => {
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "Original",
      authorEmail: COMMENTER_EMAIL,
      visibility: "public",
    });
    const updated = await updateReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "public",
        commentId: root.id,
        body: "Updated @Owner",
        mentions: [{ label: "Owner", email: "owner@example.com" }],
      },
      { userEmail: COMMENTER_EMAIL },
    );
    expect(updated.body).toBe("Updated @Owner");
    expect(updated.mentions).toEqual([
      { label: "Owner", email: "owner@example.com", id: null },
    ]);

    const moved = await updateReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "public",
        commentId: root.id,
        anchor: { point: { xPct: 40, yPct: 60 } },
      },
      { userEmail: EDITOR_EMAIL },
    );
    expect(moved.anchor).toEqual({ point: { xPct: 40, yPct: 60 } });
    await expect(
      updateReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "public",
          commentId: root.id,
          body: "Editor overwrite",
        },
        { userEmail: EDITOR_EMAIL },
      ),
    ).rejects.toThrow(/Not allowed/);
    await expect(
      updateReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "public",
          commentId: root.id,
          body: "Nope",
        },
        { userEmail: "outsider@example.com" },
      ),
    ).rejects.toThrow();
  });

  it("takes a comment or reply that's only an image, and refuses one with nothing in it", async () => {
    const image = {
      url: "https://cdn.builder.io/api/v1/image/shot",
      name: "shot.png",
      contentType: "image/png",
    };
    const root = await createReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "public",
        body: "",
        metadata: { attachments: [image] },
      },
      { userEmail: COMMENTER_EMAIL },
    );
    expect(root.body).toBe("");
    expect(root.metadata).toEqual({ attachments: [image] });
    const reply = await replyReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "public",
        commentId: root.id,
        body: "  ",
        metadata: { attachments: [image] },
      },
      { userEmail: COMMENTER_EMAIL },
    );
    expect(reply.metadata).toEqual({ attachments: [image] });

    // An image the checks drop leaves nothing to send.
    await expect(
      createReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "public",
          body: " ",
          metadata: {
            attachments: [
              {
                url: "https://tracker.example/pixel.png",
                name: "pixel.png",
                contentType: "image/png",
              },
            ],
          },
        },
        { userEmail: COMMENTER_EMAIL },
      ),
    ).rejects.toMatchObject({ statusCode: 400, errorCode: "empty_comment" });
    await expect(
      replyReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "public",
          commentId: root.id,
          body: "",
        },
        { userEmail: COMMENTER_EMAIL },
      ),
    ).rejects.toMatchObject({ errorCode: "empty_comment" });
  });

  it("keeps the default upload provider check on new comments, replies and edits", async () => {
    const resource = { resourceType: "doc", resourceId: "public" };
    const ctx = { userEmail: COMMENTER_EMAIL };
    const attachments = [
      { url: "https://cdn.builder.io/frame", provider: "builder" },
    ];
    const root = await createReviewCommentAction.run(
      { ...resource, body: "Caption", metadata: { attachments } },
      ctx,
    );
    expect(root.metadata?.attachments).toBeUndefined();
    const edit = { ...resource, commentId: root.id, body: "" };
    await expect(
      replyReviewCommentAction.run({ ...edit, metadata: { attachments } }, ctx),
    ).rejects.toMatchObject({ errorCode: "empty_comment" });
    await expect(
      updateReviewCommentAction.run({ ...edit, attachments }, ctx),
    ).rejects.toMatchObject({ errorCode: "empty_comment" });
  });

  function registerStrictImages() {
    registerReviewableResource({
      type: "recording",
      resolveAccess: () => ({
        role: "commenter",
        ownerEmail: OWNER_EMAIL,
        orgId: null,
        visibility: "private",
      }),
      comments: { invalidImages: "reject" },
    });
    return { resourceType: "recording", resourceId: "clip" };
  }

  it("rejects malformed image fields in strict comment and reply metadata", async () => {
    const resource = registerStrictImages();
    const ctx = { userEmail: COMMENTER_EMAIL };
    const root = await createReviewCommentAction.run(
      { ...resource, body: "Caption" },
      ctx,
    );
    for (const field of ["contentType", "provider", "name"]) {
      const metadata = {
        attachments: [{ url: "https://cdn.builder.io/frame", [field]: 42 }],
      };
      const args = { ...resource, body: "Another caption", metadata };
      await expect(
        createReviewCommentAction.run(args, ctx),
      ).rejects.toMatchObject({ errorCode: "invalid_comment_image" });
      await expect(
        replyReviewCommentAction.run({ ...args, commentId: root.id }, ctx),
      ).rejects.toMatchObject({ errorCode: "invalid_comment_image" });
    }
    const listed = await listReviewCommentsAction.run(resource, ctx);
    expect(listed.comments).toHaveLength(1);
  });

  it("refuses a caption removal when another edit removed the last visible image", async () => {
    const resource = registerStrictImages();
    const ctx = { userEmail: COMMENTER_EMAIL };
    const hidden = { url: "https://uploads.example.com/old.png", name: "Old" };
    const visible = { url: "https://cdn.builder.io/frame", name: "Frame" };
    const root = await insertReviewComment({
      ...resource,
      body: "Caption",
      authorEmail: COMMENTER_EMAIL,
      metadata: { attachments: [hidden, visible] },
    });
    const edit = { ...resource, commentId: root.id };
    afterCommentRead.run = async () => {
      await updateReviewCommentAction.run({ ...edit, attachments: [] }, ctx);
    };
    await expect(
      updateReviewCommentAction.run({ ...edit, body: "" }, ctx),
    ).rejects.toMatchObject({ errorCode: "revision_conflict" });
    const saved = await getReviewCommentById(root.id, ctx, {
      bypassScope: true,
    });
    expect(saved).toMatchObject({
      body: "Caption",
      metadata: { attachments: [hidden] },
    });
  });

  it("lets an author change a comment's images, keeping the rest of its metadata", async () => {
    const first = {
      url: "https://cdn.builder.io/api/v1/image/first",
      name: "first.png",
      contentType: "image/png",
    };
    const second = {
      url: "https://cdn.builder.io/api/v1/image/second",
      name: "second.png",
    };
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "Look",
      authorEmail: COMMENTER_EMAIL,
      visibility: "public",
      metadata: { layerName: "Hero", attachments: [first] },
    });
    const edit = (
      args: Partial<Parameters<typeof updateReviewCommentAction.run>[0]>,
      userEmail = COMMENTER_EMAIL,
    ) =>
      updateReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "public",
          commentId: root.id,
          ...args,
        },
        { userEmail },
      );

    const swapped = await edit({
      attachments: [
        second,
        { url: "https://tracker.example/pixel.png", name: "pixel.png" },
      ],
    });
    expect(swapped.body).toBe("Look");
    expect(swapped.metadata).toEqual({
      layerName: "Hero",
      attachments: [second],
    });

    // With an image left, the text can go.
    const imageOnly = await edit({ body: "" });
    expect(imageOnly.body).toBe("");

    await expect(edit({ attachments: [] })).rejects.toMatchObject({
      errorCode: "empty_comment",
    });
    const textOnly = await edit({ body: "Look again", attachments: [] });
    expect(textOnly.metadata).toEqual({ layerName: "Hero" });

    // Images are the author's to change, as the text is.
    await expect(edit({ attachments: [first] }, EDITOR_EMAIL)).rejects.toThrow(
      /Not allowed/,
    );
  });

  it("keeps an image the comment already has when no upload provider would accept it now", async () => {
    // Stored while an S3 provider was set up, which this server no longer has.
    const stored = {
      url: "https://uploads.s3.amazonaws.com/review/stored.png",
      name: "stored.png",
      contentType: "image/png",
      provider: "s3",
    };
    const added = {
      url: "https://cdn.builder.io/api/v1/image/added",
      name: "added.png",
      contentType: "image/png",
    };
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "Look",
      authorEmail: COMMENTER_EMAIL,
      visibility: "public",
      metadata: {
        attachments: [
          stored,
          {
            url: "https://cdn.builder.io/api/v1/image/old",
            name: "old.png",
          },
        ],
      },
    });

    const edited = await updateReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "public",
        commentId: root.id,
        attachments: [
          stored,
          added,
          // A new one from that provider is still checked, and refused.
          {
            url: "https://uploads.s3.amazonaws.com/review/new.png",
            name: "new.png",
            provider: "s3",
          },
        ],
      },
      { userEmail: COMMENTER_EMAIL },
    );
    expect(edited.metadata).toEqual({ attachments: [stored, added] });
  });

  it("keeps an image no comment list shows when an edit changes the others, counting it toward five", async () => {
    // Stored under an upload provider this server no longer has, so the list
    // leaves it out and no editor has it to send back.
    const unseen = {
      url: "https://uploads.s3.amazonaws.com/review/unseen.png",
      name: "unseen.png",
      contentType: "image/png",
      provider: "s3",
    };
    const shown = {
      url: "https://cdn.builder.io/api/v1/image/shown",
      name: "shown.png",
      contentType: "image/png",
    };
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "Look",
      authorEmail: COMMENTER_EMAIL,
      visibility: "public",
      metadata: { attachments: [unseen, shown] },
    });
    const edit = (attachments: { url: string; name: string }[]) =>
      updateReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "public",
          commentId: root.id,
          attachments,
        },
        { userEmail: COMMENTER_EMAIL },
      );

    const edited = await edit([]);
    expect(edited.metadata).toEqual({ attachments: [unseen] });

    await expect(
      edit(
        Array.from({ length: 5 }, (_, index) => ({
          url: `https://cdn.builder.io/api/v1/image/${index}`,
          name: `${index}.png`,
        })),
      ),
    ).rejects.toMatchObject({ statusCode: 400, errorCode: "too_many_images" });
  });

  it("refuses an image edit sent with no revision when another edit lands before it saves", async () => {
    const image = (name: string) => ({
      url: `https://cdn.builder.io/api/v1/image/${name}`,
      name: `${name}.png`,
    });
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "Look",
      authorEmail: COMMENTER_EMAIL,
      visibility: "public",
      metadata: { attachments: [image("first")] },
    });
    const edit = (attachments: { url: string; name: string }[]) =>
      updateReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "public",
          commentId: root.id,
          attachments,
        },
        { userEmail: COMMENTER_EMAIL },
      );
    // Another tab adds an image after this edit has read the comment.
    afterCommentRead.run = async () => {
      await edit([image("first"), image("meanwhile")]);
    };

    await expect(edit([image("first"), image("mine")])).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "revision_conflict",
    });
    const saved = await getReviewCommentById(
      root.id,
      { userEmail: COMMENTER_EMAIL },
      { bypassScope: true },
    );
    expect(saved?.metadata).toEqual({
      attachments: [image("first"), image("meanwhile")],
    });
  });

  it("refuses an edit with more images than a comment keeps, before checking any", () => {
    const images = (count: number) =>
      Array.from({ length: count }, (_, index) => ({
        url: `https://cdn.builder.io/api/v1/image/${index}`,
        name: `${index}.png`,
      }));
    const args = (count: number) => ({
      resourceType: "doc",
      resourceId: "public",
      commentId: "comment-1",
      attachments: images(count),
    });
    expect(updateReviewCommentAction.schema.safeParse(args(5)).success).toBe(
      true,
    );
    expect(updateReviewCommentAction.schema.safeParse(args(6)).success).toBe(
      false,
    );
  });

  it("moves a pin at the revision its mover read", async () => {
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "Pinned",
      anchor: { point: { xPct: 10, yPct: 10 } },
      authorEmail: COMMENTER_EMAIL,
      visibility: "public",
    });
    const move = (
      userEmail: string,
      xPct: number,
      expectedRevision?: number,
      commentId = root.id,
    ) =>
      updateReviewCommentAnchorAction.run(
        {
          resourceType: "doc",
          resourceId: "public",
          commentId,
          anchor: { point: { xPct, yPct: 50 } },
          ...(expectedRevision === undefined ? {} : { expectedRevision }),
        },
        { userEmail },
      );

    await expect(move(COMMENTER_EMAIL, 20, 1)).resolves.toEqual({
      commentId: root.id,
      anchor: { point: { xPct: 20, yPct: 50 } },
      anchorKind: null,
      anchorVersion: null,
      revision: 2,
      updatedCount: 1,
    });
    await expect(move(EDITOR_EMAIL, 30, 1)).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "revision_conflict",
    });
    await expect(move(EDITOR_EMAIL, 30)).resolves.toMatchObject({
      anchor: { point: { xPct: 30, yPct: 50 } },
      revision: 3,
    });
    await expect(move("outsider@example.com", 40)).rejects.toThrow(
      "Not allowed to move this review comment",
    );
    await expect(move("", 40)).rejects.toMatchObject({ statusCode: 401 });
    await expect(move(EDITOR_EMAIL, 40, undefined, "missing")).rejects.toThrow(
      "Review comment not found",
    );
  });

  it("lets authors and editors delete a comment, which clears its text", async () => {
    expect(deleteReviewCommentAction.tool.description).toContain(
      "clearing its text, mentions, anchor, image attachments and any resolution note",
    );
    expect(deleteReviewCommentAction.tool.description).toContain(
      "deleting a reply removes only that reply",
    );
    const insert = (body: string) =>
      insertReviewComment({
        resourceType: "doc",
        resourceId: "public",
        body,
        authorEmail: COMMENTER_EMAIL,
        visibility: "public",
      });
    const remove = (commentId: string, userEmail: string) =>
      deleteReviewCommentAction.run(
        { resourceType: "doc", resourceId: "public", commentId },
        { userEmail },
      );

    const byAuthor = await insert("Mine to remove");
    await expect(remove(byAuthor.id, COMMENTER_EMAIL)).resolves.toEqual({
      commentId: byAuthor.id,
      deleted: true,
      updatedCount: 1,
    });
    const [stored] = await queryReviewComments({
      resourceType: "doc",
      resourceId: "public",
      bypassScope: true,
      includeDeleted: true,
    });
    expect(stored).toMatchObject({ id: byAuthor.id, status: "deleted" });
    expect(stored?.body).toBe("");

    const byEditor = await insert("An editor may remove this");
    await expect(remove(byEditor.id, EDITOR_EMAIL)).resolves.toMatchObject({
      deleted: true,
    });

    const notYours = await insert("Only the author or an editor");
    await expect(remove(notYours.id, "outsider@example.com")).rejects.toThrow(
      /Not allowed/,
    );
    await expect(
      deleteReviewCommentAction.run(
        { resourceType: "doc", resourceId: "other", commentId: notYours.id },
        { userEmail: EDITOR_EMAIL },
      ),
    ).rejects.toThrow("Review comment not found");
  });

  it("refuses a delete that would take someone else's comment when asked to, checking again as the thread locks", async () => {
    const resource = { resourceType: "doc", resourceId: "private" };
    const agent = { userEmail: EDITOR_EMAIL, caller: "tool" };
    const insert = (
      body: string,
      authorEmail: string,
      root?: { id: string; threadId: string },
    ) =>
      insertReviewComment({
        ...resource,
        ...(root ? { threadId: root.threadId, parentCommentId: root.id } : {}),
        body,
        authorEmail,
        ownerEmail: OWNER_EMAIL,
      });
    const remove = (commentId: string, onlyOwnComments?: boolean) =>
      deleteReviewCommentAction.run(
        {
          ...resource,
          commentId,
          ...(onlyOwnComments ? { onlyOwnComments } : {}),
        },
        agent,
      );

    const theirs = await insert("Someone else's", OWNER_EMAIL);
    await expect(remove(theirs.id, true)).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "approval_required",
    });

    const own = await insert("The agent's", EDITOR_EMAIL);
    afterCommentRead.run = async () => {
      await insert("A late reply", OWNER_EMAIL, own);
    };
    await expect(remove(own.id, true)).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "approval_required",
    });
    expect(
      (await getReviewCommentById(own.id, {}, { bypassScope: true }))?.status,
    ).toBe("open");

    await expect(remove(own.id)).resolves.toMatchObject({ deleted: true });
    expect(
      (await getReviewCommentById(theirs.id, {}, { bypassScope: true }))
        ?.status,
    ).toBe("open");
  });

  it("asks an agent for approval before it deletes anyone else's comment where the policy says so", async () => {
    registerReviewableResource({
      type: "deck",
      resolveAccess: () => ({
        role: "editor",
        ownerEmail: OWNER_EMAIL,
        orgId: null,
        visibility: "private",
      }),
      comments: { agentDeleteApproval: true },
    });
    const resource = { resourceType: "deck", resourceId: "deck-1" };
    const insert = (
      body: string,
      authorEmail: string,
      root?: { id: string; threadId: string },
    ) =>
      insertReviewComment({
        ...resource,
        ...(root ? { threadId: root.threadId, parentCommentId: root.id } : {}),
        body,
        authorEmail,
        ownerEmail: OWNER_EMAIL,
      });
    const agent = { userEmail: EDITOR_EMAIL, caller: "tool" };
    const person = { userEmail: EDITOR_EMAIL, caller: "frontend" };
    const args = (commentId: string) => ({ ...resource, commentId });
    const needsApproval = deleteReviewCommentAction.needsApproval as (
      args: unknown,
      ctx: unknown,
    ) => Promise<boolean>;

    const theirs = await insert("Someone else's", OWNER_EMAIL);
    const own = await insert("The agent's", EDITOR_EMAIL);
    const answered = await insert("The agent's, answered", EDITOR_EMAIL);
    await insert("Someone else's reply", OWNER_EMAIL, answered);

    await expect(needsApproval(args(theirs.id), agent)).resolves.toBe(true);
    await expect(needsApproval(args(answered.id), agent)).resolves.toBe(true);
    await expect(needsApproval(args(own.id), agent)).resolves.toBe(false);
    await expect(needsApproval(args(theirs.id), person)).resolves.toBe(false);
    await expect(
      needsApproval(
        { resourceType: "doc", resourceId: "private", commentId: theirs.id },
        agent,
      ),
    ).resolves.toBe(false);

    for (const comment of [theirs, answered]) {
      await expect(
        deleteReviewCommentAction.run(args(comment.id), agent),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: "approval_required",
      });
    }
    await expect(
      deleteReviewCommentAction.run(args(own.id), agent),
    ).resolves.toMatchObject({ deleted: true });
    await expect(
      deleteReviewCommentAction.run(args(theirs.id), {
        ...agent,
        approvedToolCallKey: "approved-1",
      }),
    ).resolves.toMatchObject({ deleted: true });
    await expect(
      deleteReviewCommentAction.run(args(answered.id), person),
    ).resolves.toMatchObject({ deleted: true });
  });

  it("marks multiple review threads read in one authorized action", async () => {
    const first = await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "First",
      authorEmail: COMMENTER_EMAIL,
      visibility: "public",
    });
    const second = await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "Second",
      authorEmail: COMMENTER_EMAIL,
      visibility: "public",
    });
    const result = await setReviewThreadsUnreadAction.run(
      {
        resourceType: "doc",
        resourceId: "public",
        threadIds: [first.threadId, second.threadId],
        unread: false,
      },
      { userEmail: EDITOR_EMAIL },
    );
    expect(result).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ threadId: first.threadId, unread: false }),
        expect.objectContaining({ threadId: second.threadId, unread: false }),
      ]),
    );
  });

  it("returns a typed not-found error when a bulk thread is outside the resource", async () => {
    await expect(
      setReviewThreadsUnreadAction.run(
        {
          resourceType: "doc",
          resourceId: "public",
          threadIds: ["missing-thread"],
          unread: false,
        },
        { userEmail: EDITOR_EMAIL },
      ),
    ).rejects.toMatchObject({ statusCode: 404, errorCode: "not_found" });
  });

  it("allows anonymous public reads and redacts ownership and identity metadata", async () => {
    expect(listReviewCommentsAction.requiresAuth).toBe(false);
    await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "Public feedback",
      authorEmail: OWNER_EMAIL,
      authorName: "Alice Reviewer",
      mentions: [
        {
          label: "Bob Reviewer",
          email: "bob@example.com",
          id: "user-bob",
        },
      ],
      ownerEmail: OWNER_EMAIL,
      orgId: "owner-org",
      visibility: "public",
      metadata: {
        ownerEmail: OWNER_EMAIL,
        orgId: "owner-org",
        nested: {
          email: "bob@example.com",
          assignee: "bob@example.com",
          preserve: "visible",
        },
      },
    });
    await insertReviewComment({
      resourceType: "doc",
      resourceId: "public",
      body: "Legacy email display name",
      authorEmail: OWNER_EMAIL,
      authorName: OWNER_EMAIL,
      ownerEmail: OWNER_EMAIL,
      orgId: "owner-org",
      visibility: "public",
    });
    await upsertReviewStatus({
      resourceType: "doc",
      resourceId: "public",
      status: "in_review",
      updatedBy: OWNER_EMAIL,
      ownerEmail: OWNER_EMAIL,
      orgId: "owner-org",
      visibility: "public",
      metadata: { updatedBy: OWNER_EMAIL, preserve: "status metadata" },
    });

    const result = await listReviewCommentsAction.run({
      resourceType: "doc",
      resourceId: "public",
    });

    expect(result.comments).toHaveLength(2);
    expect(result.comments[0]).toMatchObject({
      authorEmail: null,
      authorName: "Alice Reviewer",
      ownerEmail: null,
      orgId: null,
      resolvedBy: null,
      deletedBy: null,
      mentions: [{ label: "Bob Reviewer" }],
      metadata: { nested: { assignee: null, preserve: "visible" } },
    });
    expect(result.comments[0].mentions[0]).not.toHaveProperty("email");
    expect(result.comments[0].mentions[0]).not.toHaveProperty("id");
    expect(result.comments[1].authorName).toBeNull();
    expect(result.reviewStatus).toMatchObject({
      updatedBy: null,
      ownerEmail: null,
      orgId: null,
      metadata: { preserve: "status metadata" },
    });

    const signedPublicResult = await listReviewCommentsAction.run(
      { resourceType: "doc", resourceId: "public" },
      { userEmail: "public-viewer@example.com", caller: "frontend" },
    );
    expect(signedPublicResult.comments[0]).toMatchObject({
      authorEmail: null,
      ownerEmail: null,
      orgId: null,
      canDelete: false,
    });

    await expect(
      createReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "public",
          body: "Viewer feedback must be rejected",
        },
        {
          userEmail: "public-viewer@example.com",
          caller: "frontend",
        },
      ),
    ).rejects.toThrow();

    const ownPublicComment = await createReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "public",
        body: "My public feedback",
      },
      {
        userEmail: COMMENTER_EMAIL,
        userName: "Public Reviewer",
        caller: "frontend",
      },
    );
    const ownPublicResult = await listReviewCommentsAction.run(
      { resourceType: "doc", resourceId: "public" },
      { userEmail: COMMENTER_EMAIL, caller: "frontend" },
    );
    expect(
      ownPublicResult.comments.find(
        (comment) => comment.id === ownPublicComment.id,
      ),
    ).toMatchObject({
      authorEmail: COMMENTER_EMAIL,
      authorName: "Public Reviewer",
      canDelete: true,
    });
  });

  it("denies anonymous private reads while allowing signed-in editors and org members", async () => {
    await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      body: "Private feedback",
      authorEmail: OWNER_EMAIL,
      authorName: "Owner",
      ownerEmail: OWNER_EMAIL,
    });
    await insertReviewComment({
      resourceType: "doc",
      resourceId: "org",
      body: "Org feedback",
      authorEmail: OWNER_EMAIL,
      authorName: "Owner",
      ownerEmail: OWNER_EMAIL,
      orgId: "org-1",
      visibility: "org",
    });

    await expect(
      listReviewCommentsAction.run({
        resourceType: "doc",
        resourceId: "private",
      }),
    ).rejects.toThrow(/Not allowed/);

    const editorResult = await listReviewCommentsAction.run(
      { resourceType: "doc", resourceId: "private" },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    expect(editorResult.comments[0]).toMatchObject({
      authorEmail: OWNER_EMAIL,
      ownerEmail: OWNER_EMAIL,
    });

    const memberResult = await listReviewCommentsAction.run(
      { resourceType: "doc", resourceId: "org" },
      {
        userEmail: "member@example.com",
        orgId: "org-1",
        caller: "frontend",
      },
    );
    expect(memberResult.comments[0].body).toBe("Org feedback");
  });

  it("returns untruncated root-thread counts alongside a bounded comment page", async () => {
    for (let index = 0; index < 500; index += 1) {
      await insertReviewComment({
        resourceType: "doc",
        resourceId: "private",
        body: `Human feedback ${index}`,
        resolutionTarget: "human",
        ownerEmail: OWNER_EMAIL,
      });
    }
    await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      body: "Queued feedback beyond the first page",
      resolutionTarget: "agent",
      ownerEmail: OWNER_EMAIL,
    });

    const result = await listReviewCommentsAction.run(
      { resourceType: "doc", resourceId: "private", limit: 1 },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );

    expect(result.comments).toHaveLength(1);
    expect(result.summary).toEqual({
      openCount: 501,
      agentQueueCount: 1,
    });
  });

  it("routes an agent thread to a human and back to the agent at the root only", async () => {
    const root = await createReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        body: "Please update this",
        resolutionTarget: "agent",
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    expect(root.authorName).toBeNull();
    await consumeReviewFeedback([root.id], "2026-07-10T00:00:00.000Z", {
      resourceType: "doc",
      resourceId: "private",
    });

    const humanReply = await replyReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        commentId: root.id,
        body: "A human should decide this",
        resolutionTarget: "human",
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    expect(humanReply.authorName).toBeNull();
    expect(humanReply.resolutionTarget).toBeNull();

    const humanQueue = await getReviewFeedbackAction.run(
      { resourceType: "doc", resourceId: "private" },
      { userEmail: EDITOR_EMAIL, caller: "tool" },
    );
    expect(humanQueue.comments).toEqual([]);

    const routed = await sendReviewThreadToAgentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        threadId: root.threadId,
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    expect(routed).toMatchObject({
      resourceType: "doc",
      resourceId: "private",
      threadId: root.threadId,
      resolutionTarget: "agent",
      consumedAt: null,
      updatedCount: 1,
      ownerEmail: OWNER_EMAIL,
      visibility: "private",
    });

    const comments = await queryReviewComments({
      resourceType: "doc",
      resourceId: "private",
      scope: { userEmail: OWNER_EMAIL },
    });
    const persistedRoot = comments.find((comment) => comment.id === root.id);
    expect(persistedRoot).toMatchObject({
      resolutionTarget: "agent",
      consumedAt: null,
    });
    expect(
      comments.find((comment) => comment.id === humanReply.id)
        ?.resolutionTarget,
    ).toBeNull();

    const neutralReply = await replyReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        commentId: humanReply.id,
        body: "Thanks for the update",
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    expect(neutralReply.resolutionTarget).toBeNull();

    const agentQueue = await getReviewFeedbackAction.run(
      { resourceType: "doc", resourceId: "private" },
      { userEmail: EDITOR_EMAIL, caller: "tool" },
    );
    expect(agentQueue.comments.map((comment) => comment.id)).toEqual([root.id]);

    const auditTarget = sendReviewThreadToAgentAction.audit?.target?.(
      {
        resourceType: "doc",
        resourceId: "private",
        threadId: root.threadId,
      },
      routed,
      {
        status: "success",
        caller: "frontend",
        userEmail: EDITOR_EMAIL,
        orgId: null,
      },
    );
    expect(auditTarget).toEqual({
      type: "doc",
      id: "private",
      ownerEmail: OWNER_EMAIL,
      orgId: null,
      visibility: "private",
    });
  });

  it("removes a reply when non-transactional root routing fails", async () => {
    await expect(
      insertReviewReply(
        {
          resourceType: "doc",
          resourceId: "private",
          threadId: "missing-thread",
          parentCommentId: "missing-comment",
          body: "This reply must not become an orphan",
          ownerEmail: OWNER_EMAIL,
        },
        "human",
        { resourceType: "doc", resourceId: "private" },
      ),
    ).rejects.toThrow("Open review thread not found");

    const comments = await queryReviewComments({
      resourceType: "doc",
      resourceId: "private",
      scope: { userEmail: OWNER_EMAIL },
    });
    expect(comments).toEqual([]);
  });

  it("leaves no reply behind when a routed reply finds its thread resolved", async () => {
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      body: "Resolved root",
      ownerEmail: OWNER_EMAIL,
    });
    await resolveReviewThread(root.threadId, OWNER_EMAIL, {
      resourceType: "doc",
      resourceId: "private",
    });

    await expect(
      insertReviewReply(
        {
          resourceType: "doc",
          resourceId: "private",
          threadId: root.threadId,
          parentCommentId: root.id,
          body: "This reply must not become an orphan",
          ownerEmail: OWNER_EMAIL,
        },
        "human",
        { resourceType: "doc", resourceId: "private" },
      ),
    ).rejects.toThrow("Review thread is not open");

    const comments = await queryReviewComments({
      resourceType: "doc",
      resourceId: "private",
      scope: { userEmail: OWNER_EMAIL },
      includeResolved: true,
    });
    expect(comments.map((comment) => comment.body)).toEqual(["Resolved root"]);
  });

  it("refuses a reply to a thread that was deleted", async () => {
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      body: "Deleted root",
      ownerEmail: OWNER_EMAIL,
    });
    await deleteReviewComment(root.id, OWNER_EMAIL);

    await expect(
      insertReviewReply(
        {
          resourceType: "doc",
          resourceId: "private",
          threadId: root.threadId,
          parentCommentId: root.id,
          body: "Too late",
          ownerEmail: OWNER_EMAIL,
        },
        null,
        { resourceType: "doc", resourceId: "private" },
      ),
    ).rejects.toThrow("Open review thread not found");

    const comments = await queryReviewComments({
      resourceType: "doc",
      resourceId: "private",
      scope: { userEmail: OWNER_EMAIL },
      includeDeleted: true,
    });
    expect(comments.map((comment) => comment.id)).toEqual([root.id]);
  });

  it("replies on a suggestion's thread, whose first comment has an id of its own", async () => {
    // A suggestion opens its thread with a correction comment, as
    // suggest-document-edit does over MCP.
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      threadId: "suggestion-thread-1",
      targetId: "suggestion-1",
      kind: "correction",
      body: "Say any clip works",
      createdBy: "agent",
      resolutionTarget: "human",
      ownerEmail: OWNER_EMAIL,
    });
    expect(root.id).not.toBe(root.threadId);

    const reply = await replyReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        commentId: root.id,
        body: "This paragraph needs a rewrite",
        clientOperationId: "00000000-0000-4000-8000-000000000010",
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    const routedReply = await replyReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        commentId: root.id,
        body: "Try it as one sentence",
        resolutionTarget: "agent",
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    expect(reply).toMatchObject({
      threadId: "suggestion-thread-1",
      parentCommentId: root.id,
      replayed: false,
    });
    expect(routedReply).toMatchObject({
      threadId: "suggestion-thread-1",
      parentCommentId: root.id,
    });

    const comments = await queryReviewComments({
      resourceType: "doc",
      resourceId: "private",
      scope: { userEmail: OWNER_EMAIL },
    });
    expect(comments.map((comment) => comment.id)).toEqual([
      root.id,
      reply.id,
      routedReply.id,
    ]);
    expect(comments[0]).toMatchObject({ resolutionTarget: "agent" });
  });

  it("refuses a reply to a resolved or deleted thread with a message, not a 500", async () => {
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      threadId: "suggestion-thread-2",
      kind: "correction",
      body: "Resolved suggestion",
      ownerEmail: OWNER_EMAIL,
    });
    const reply = {
      resourceType: "doc",
      resourceId: "private",
      commentId: root.id,
      body: "Too late",
    };
    const ctx = { userEmail: EDITOR_EMAIL, caller: "frontend" } as const;

    await resolveReviewThread(root.threadId, OWNER_EMAIL, {
      resourceType: "doc",
      resourceId: "private",
    });
    await expect(
      replyReviewCommentAction.run(reply, ctx),
    ).rejects.toMatchObject({
      message: "This thread is resolved. Reopen it to reply.",
      statusCode: 409,
      errorCode: "thread_not_open",
    });

    await resolveReviewThread(
      root.threadId,
      OWNER_EMAIL,
      { resourceType: "doc", resourceId: "private" },
      undefined,
      "open",
    );
    await deleteReviewComment(root.id, OWNER_EMAIL);
    await expect(
      replyReviewCommentAction.run(reply, ctx),
    ).rejects.toMatchObject({
      message: "This thread was deleted.",
      statusCode: 404,
      errorCode: "not_found",
    });

    const comments = await queryReviewComments({
      resourceType: "doc",
      resourceId: "private",
      scope: { userEmail: OWNER_EMAIL },
      includeDeleted: true,
      includeResolved: true,
    });
    expect(comments.map((comment) => comment.id)).toEqual([root.id]);
  });

  it("replays a saved reply after the comment it answered is deleted, but not after its thread is", async () => {
    const ctx = { userEmail: EDITOR_EMAIL, caller: "frontend" } as const;
    const anchor = { point: { xPct: 40, yPct: 60 } };
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      body: "Open thread",
      anchor,
      ownerEmail: OWNER_EMAIL,
    });
    const first = await replyReviewCommentAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        commentId: root.id,
        body: "First reply",
      },
      ctx,
    );
    const answer = {
      resourceType: "doc",
      resourceId: "private",
      commentId: first.id,
      body: "Answer to the first reply",
      clientOperationId: "00000000-0000-4000-8000-000000000021",
    };
    const saved = await replyReviewCommentAction.run(answer, ctx);
    expect(saved.anchor).toEqual(anchor);
    // Deleting the comment clears its anchor, which the retry would copy.
    await deleteReviewComment(first.id, EDITOR_EMAIL);

    await expect(
      replyReviewCommentAction.run(answer, ctx),
    ).resolves.toMatchObject({ id: saved.id, replayed: true });
    await expect(
      replyReviewCommentAction.run(
        {
          ...answer,
          clientOperationId: "00000000-0000-4000-8000-000000000022",
        },
        ctx,
      ),
    ).rejects.toMatchObject({
      message: "This comment was deleted.",
      statusCode: 404,
      errorCode: "not_found",
    });

    await deleteReviewComment(root.id, OWNER_EMAIL);
    await expect(
      replyReviewCommentAction.run(answer, ctx),
    ).rejects.toMatchObject({ statusCode: 404, errorCode: "not_found" });
    await expect(
      replyReviewCommentAction.run(
        {
          ...answer,
          clientOperationId: "00000000-0000-4000-8000-000000000023",
        },
        ctx,
      ),
    ).rejects.toMatchObject({
      message: "This thread was deleted.",
      statusCode: 404,
      errorCode: "not_found",
    });
  });

  it("replays a saved reply after the comment it answered moves to a new anchor version", async () => {
    registerReviewableResource({
      type: "pinned",
      resolveAccess: () => ({
        role: "editor",
        ownerEmail: OWNER_EMAIL,
        visibility: "private",
      }),
      anchorKinds: { pin: { version: 2, parse: (anchor) => anchor } },
    });
    const ctx = { userEmail: EDITOR_EMAIL, caller: "frontend" } as const;
    const root = await insertReviewComment({
      resourceType: "pinned",
      resourceId: "private",
      body: "Open thread",
      anchor: { at: 1 },
      anchorKind: "pin",
      anchorVersion: 1,
      ownerEmail: OWNER_EMAIL,
    });
    const answer = {
      resourceType: "pinned",
      resourceId: "private",
      commentId: root.id,
      body: "Answer",
      clientOperationId: "00000000-0000-4000-8000-000000000031",
    };
    const saved = await replyReviewCommentAction.run(answer, ctx);
    expect(saved).toMatchObject({ anchorKind: "pin", anchorVersion: 1 });
    await updateReviewCommentAnchorAction.run(
      {
        resourceType: "pinned",
        resourceId: "private",
        commentId: root.id,
        anchor: { at: 2 },
        anchorVersion: 2,
      },
      ctx,
    );

    // The retry keeps the anchor, kind and version the reply was saved with.
    await expect(
      replyReviewCommentAction.run(answer, ctx),
    ).resolves.toMatchObject({
      id: saved.id,
      replayed: true,
      anchor: { at: 1 },
      anchorKind: "pin",
      anchorVersion: 1,
    });
  });

  it("answers a 404 when a saved reply is deleted before its retry", async () => {
    const ctx = { userEmail: EDITOR_EMAIL, caller: "frontend" } as const;
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      body: "Open thread",
      ownerEmail: OWNER_EMAIL,
    });
    const reply = {
      resourceType: "doc",
      resourceId: "private",
      commentId: root.id,
      body: "Reply deleted before its retry",
      clientOperationId: "00000000-0000-4000-8000-000000000024",
    };
    const saved = await replyReviewCommentAction.run(reply, ctx);
    await deleteReviewComment(saved.id, EDITOR_EMAIL);

    await expect(
      replyReviewCommentAction.run(reply, ctx),
    ).rejects.toMatchObject({
      message: "This reply was deleted.",
      statusCode: 404,
      errorCode: "not_found",
    });
  });

  it("answers a 404 when the thread goes before the reply saves", async () => {
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      threadId: "suggestion-thread-3",
      kind: "correction",
      body: "Suggestion deleted mid-reply",
      ownerEmail: OWNER_EMAIL,
    });
    // The comment still reads as open, but the thread has no live first
    // comment, as when a delete lands between reading it and saving.
    await pglite.query(
      "UPDATE agent_review_comments SET deleted_at = $1 WHERE id = $2",
      [new Date().toISOString(), root.id],
    );

    await expect(
      replyReviewCommentAction.run(
        {
          resourceType: "doc",
          resourceId: "private",
          commentId: root.id,
          body: "Too late",
        },
        { userEmail: EDITOR_EMAIL, caller: "frontend" },
      ),
    ).rejects.toMatchObject({
      message: "This thread was deleted or resolved. Refresh to see it.",
      statusCode: 404,
      errorCode: "not_found",
    });
  });

  it("refuses a reply when the thread is resolved before the reply saves", async () => {
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      threadId: "suggestion-thread-4",
      kind: "correction",
      body: "Suggestion resolved mid-reply",
      ownerEmail: OWNER_EMAIL,
    });
    const earlierReply = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      threadId: root.threadId,
      parentCommentId: root.id,
      body: "Earlier reply",
      ownerEmail: OWNER_EMAIL,
    });
    // The reply being answered still reads as open, but the thread's first
    // comment is resolved, as when a resolve lands between reading it and
    // saving.
    await pglite.query(
      "UPDATE agent_review_comments SET status = 'resolved' WHERE id = $1",
      [root.id],
    );

    for (const clientOperationId of [
      undefined,
      "00000000-0000-4000-8000-000000000011",
    ]) {
      await expect(
        replyReviewCommentAction.run(
          {
            resourceType: "doc",
            resourceId: "private",
            commentId: earlierReply.id,
            body: "Too late",
            clientOperationId,
          },
          { userEmail: EDITOR_EMAIL, caller: "frontend" },
        ),
      ).rejects.toMatchObject({
        message: "This thread is resolved. Reopen it to reply.",
        statusCode: 409,
        errorCode: "thread_not_open",
      });
    }

    const comments = await queryReviewComments({
      resourceType: "doc",
      resourceId: "private",
      scope: { userEmail: OWNER_EMAIL },
      includeResolved: true,
    });
    expect(comments.map((comment) => comment.id)).toEqual([
      root.id,
      earlierReply.id,
    ]);
  });

  it("filters the distinct root queue before limit and returns oldest first", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-01T00:00:00.000Z"));
    for (let index = 0; index < 6; index += 1) {
      await insertReviewComment({
        resourceType: "doc",
        resourceId: "private",
        body: `Human-only ${index}`,
        resolutionTarget: "human",
        ownerEmail: OWNER_EMAIL,
      });
      vi.advanceTimersByTime(1_000);
    }
    const consumed = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      body: "Already consumed",
      resolutionTarget: "agent",
      ownerEmail: OWNER_EMAIL,
    });
    await consumeReviewFeedback([consumed.id], "2026-07-01T00:00:06.500Z", {
      resourceType: "doc",
      resourceId: "private",
    });
    vi.advanceTimersByTime(1_000);
    const oldest = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      body: "Oldest queued root",
      resolutionTarget: "agent",
      ownerEmail: OWNER_EMAIL,
    });
    vi.advanceTimersByTime(1_000);
    await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      threadId: oldest.threadId,
      body: "Duplicate malformed root",
      resolutionTarget: "agent",
      ownerEmail: OWNER_EMAIL,
    });
    await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      threadId: oldest.threadId,
      parentCommentId: oldest.id,
      body: "Legacy agent-targeted reply",
      resolutionTarget: "agent",
      ownerEmail: OWNER_EMAIL,
    });
    vi.advanceTimersByTime(1_000);
    const newer = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      body: "Newer queued root",
      resolutionTarget: null,
      ownerEmail: OWNER_EMAIL,
    });

    const result = await getReviewFeedbackAction.run(
      { resourceType: "doc", resourceId: "private", limit: 2 },
      { userEmail: EDITOR_EMAIL, caller: "tool" },
    );

    expect(result.comments.map((comment) => comment.id)).toEqual([
      oldest.id,
      newer.id,
    ]);
    expect(
      new Set(result.comments.map((comment) => comment.threadId)).size,
    ).toBe(2);
    expect(result.comments.every((comment) => !comment.parentCommentId)).toBe(
      true,
    );
  });

  it("persists a bounded resolution note on root metadata and returns it", async () => {
    const root = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      body: "Clarify this section",
      resolutionTarget: "agent",
      ownerEmail: OWNER_EMAIL,
      metadata: { severity: "medium" },
    });
    const reply = await insertReviewComment({
      resourceType: "doc",
      resourceId: "private",
      threadId: root.threadId,
      parentCommentId: root.id,
      body: "Additional context",
      ownerEmail: OWNER_EMAIL,
      metadata: { source: "reviewer" },
    });

    const result = await resolveReviewThreadAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        threadId: root.threadId,
        resolutionNote: "Updated the section and verified the example.",
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );

    expect(result).toMatchObject({
      status: "resolved",
      resolved: true,
      updatedCount: 2,
      resolutionNote: "Updated the section and verified the example.",
      comment: {
        id: root.id,
        resolutionNote: "Updated the section and verified the example.",
        metadata: {
          severity: "medium",
          resolutionNote: "Updated the section and verified the example.",
        },
      },
    });

    const persisted = await queryReviewComments({
      resourceType: "doc",
      resourceId: "private",
      scope: { userEmail: OWNER_EMAIL },
      includeResolved: true,
    });
    expect(persisted.find((comment) => comment.id === root.id)).toMatchObject({
      resolutionNote: "Updated the section and verified the example.",
      metadata: {
        severity: "medium",
        resolutionNote: "Updated the section and verified the example.",
      },
    });
    expect(persisted.find((comment) => comment.id === reply.id)).toMatchObject({
      resolutionNote: null,
      metadata: { source: "reviewer" },
    });

    await expect(
      resolveReviewThreadAction.run(
        {
          resourceType: "doc",
          resourceId: "private",
          threadId: root.threadId,
          resolutionNote: "x".repeat(2_001),
        },
        { userEmail: EDITOR_EMAIL, caller: "frontend" },
      ),
    ).rejects.toThrow();

    const reopened = await resolveReviewThreadAction.run(
      {
        resourceType: "doc",
        resourceId: "private",
        threadId: root.threadId,
        status: "open",
      },
      { userEmail: EDITOR_EMAIL, caller: "frontend" },
    );
    expect(reopened).toMatchObject({
      threadId: root.threadId,
      status: "open",
      resolved: false,
      resolutionNote: null,
      comment: { id: root.id, status: "open", resolutionNote: null },
    });
    expect(
      (
        await queryReviewComments({
          resourceType: "doc",
          resourceId: "private",
          scope: { userEmail: OWNER_EMAIL },
          includeResolved: true,
        })
      ).find((comment) => comment.id === root.id),
    ).toMatchObject({
      status: "open",
      resolutionNote: null,
      metadata: { severity: "medium" },
    });

    await expect(
      resolveReviewThreadAction.run(
        {
          resourceType: "doc",
          resourceId: "private",
          threadId: root.threadId,
          status: "open",
          resolutionNote: "Cannot attach a note while reopening.",
        },
        { userEmail: EDITOR_EMAIL, caller: "frontend" },
      ),
    ).rejects.toThrow(/only supported when resolving/);
  });
});
