import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec } from "@agent-native/core/db";
import { mirrorReviewComments } from "@agent-native/core/review";
import createReviewComment from "@agent-native/core/review/actions/create-review-comment";
import listReviewComments from "@agent-native/core/review/actions/list-review-comments";
import { runWithRequestContext } from "@agent-native/core/server";
import { getSetting, putSetting } from "@agent-native/core/settings";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const addNotionComment = vi.hoisted(() => vi.fn());
const listNotionComments = vi.hoisted(() => vi.fn());

vi.mock("../server/lib/comment-notifications.js", () => ({
  notifyDocumentComment: vi.fn(async () => ({ status: "no-recipients" })),
  notifyEditedCommentMentions: vi.fn(async () => ({ status: "no-recipients" })),
}));
vi.mock("@agent-native/core/user-profile/server", () => ({
  getUserProfiles: vi.fn(async () => new Map()),
}));
vi.mock("../server/lib/notion.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/lib/notion.js")>()),
  getNotionConnectionForOwner: vi.fn(async () => ({ accessToken: "fake" })),
  listNotionComments,
  addNotionComment,
}));

const directory = mkdtempSync(join(tmpdir(), "content-comment-mirror-"));
const OWNER = "mirror-owner@example.com";
const COMMENTER = "mirror-commenter@example.com";
const STRANGER = "mirror-stranger@example.com";

let db: ReturnType<typeof import("../server/db/index.js").getDb>;
let schema: typeof import("../server/db/index.js").schema;
let fixture: typeof import("../server/lib/document-comment-mirror.test-fixture.js");
let mirror: typeof import("../server/lib/document-comment-mirror.js");
let copy: typeof import("../server/lib/document-comment-copy.js");
let addComment: typeof import("./add-comment.js").default;
let updateComment: typeof import("./update-comment.js").default;
let deleteComment: typeof import("./delete-comment.js").default;
let listComments: typeof import("./list-comments.js").default;
let reactToComment: typeof import("./react-to-comment.js").default;
let syncNotionComments: typeof import("./sync-notion-comments.js").default;
let unlinkDocumentFromNotion: typeof import("../server/lib/notion-sync.js").unlinkDocumentFromNotion;
let deleteTrashedDocumentSubtree: typeof import("./delete-document.js").deleteTrashedDocumentSubtree;

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", `pglite:${join(directory, "db")}`);
  const dbModule = await import("../server/db/index.js");
  db = dbModule.getDb();
  schema = dbModule.schema;
  const { runContentMigrations, runContentSourceMigrations } =
    await import("../server/plugins/db.js");
  await runContentMigrations(undefined);
  await runContentSourceMigrations(undefined);
  (await import("../server/plugins/suggested-edits.js")).default();
  fixture =
    await import("../server/lib/document-comment-mirror.test-fixture.js");
  mirror = await import("../server/lib/document-comment-mirror.js");
  copy = await import("../server/lib/document-comment-copy.js");
  addComment = (await import("./add-comment.js")).default;
  updateComment = (await import("./update-comment.js")).default;
  deleteComment = (await import("./delete-comment.js")).default;
  listComments = (await import("./list-comments.js")).default;
  reactToComment = (await import("./react-to-comment.js")).default;
  syncNotionComments = (await import("./sync-notion-comments.js")).default;
  ({ unlinkDocumentFromNotion } = await import("../server/lib/notion-sync.js"));
  ({ deleteTrashedDocumentSubtree } = await import("./delete-document.js"));
});

afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true, force: true });
});

const ctxFor = (userEmail: string) => ({
  caller: "frontend" as const,
  userEmail,
});
const as = <T>(userEmail: string, run: () => Promise<T>) =>
  runWithRequestContext({ userEmail }, run);

let pages = 0;

async function createPage(
  values: Partial<typeof schema.documents.$inferInsert> = {},
) {
  pages += 1;
  const id = values.id ?? `mirror-page-${pages}`;
  await db.insert(schema.documents).values({
    ownerEmail: OWNER,
    title: "Comment copies",
    content: "Keep the plan here.",
    ...values,
    id,
  });
  await db.insert(schema.documentShares).values({
    id: crypto.randomUUID(),
    resourceId: id,
    principalType: "user",
    principalId: COMMENTER,
    role: "commenter",
    createdBy: OWNER,
    createdAt: new Date().toISOString(),
  });
  return id;
}

function comment(
  documentId: string,
  userEmail: string,
  args: { content: string } & Record<string, unknown>,
) {
  return as(userEmail, () =>
    addComment.run({ documentId, ...args } as never, ctxFor(userEmail)),
  );
}

function react(
  documentId: string,
  userEmail: string,
  commentId: string,
  active: boolean,
) {
  return as(userEmail, () =>
    reactToComment.run(
      { documentId, commentId, reaction: "👍", active },
      ctxFor(userEmail),
    ),
  );
}

async function kitReactions(commentId: string) {
  const { rows } = await getDbExec().execute({
    sql: "SELECT actor_email, created_at FROM agent_review_comment_reactions WHERE comment_id = ? ORDER BY actor_email",
    args: [commentId],
  });
  return rows;
}

async function kitReactors(commentId: string) {
  return (await kitReactions(commentId)).map((row) => row.actor_email);
}

async function matches(documentId: string) {
  expect(await fixture.commentCopyDifferences(documentId)).toEqual([]);
}

async function commentFromBeforeCopies(
  documentId: string,
  values: Partial<typeof schema.documentComments.$inferInsert> = {},
) {
  const id = values.id ?? crypto.randomUUID();
  await db.insert(schema.documentComments).values({
    id,
    ownerEmail: OWNER,
    documentId,
    threadId: id,
    content: "An old comment",
    authorEmail: OWNER,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...values,
  });
  return id;
}

describe("each comment write", () => {
  it("copies a new thread, its replies and their edits", async () => {
    const documentId = await createPage();
    const root = await comment(documentId, OWNER, {
      content: "Look at @Sam here",
      mentions: JSON.stringify([{ email: "sam@example.com", name: "Sam" }]),
      quotedText: "the plan",
      anchorPrefix: "Keep ",
      anchorSuffix: " here.",
      anchorStartOffset: 5,
    });
    await matches(documentId);
    expect(await fixture.kitComment(root.id)).toMatchObject({
      resource_type: "document-comments",
      resource_id: documentId,
      anchor_kind: "quote",
      status: "open",
      revision: 1,
    });

    const reply = await comment(documentId, COMMENTER, {
      content: "Looking",
      threadId: root.id,
      parentId: root.id,
    });
    await matches(documentId);

    await as(COMMENTER, () =>
      updateComment.run({ id: reply.id, content: "Looked" }, ctxFor(COMMENTER)),
    );
    await matches(documentId);
    expect((await fixture.kitComment(reply.id))?.body).toBe("Looked");
  });

  it("copies a comment once when its submission is retried", async () => {
    const documentId = await createPage();
    const args = { content: "Once", clientOperationId: crypto.randomUUID() };
    const first = await comment(documentId, OWNER, args);
    const again = await comment(documentId, OWNER, args);

    expect(again).toMatchObject({ id: first.id, replayed: true });
    expect((await fixture.kitComment(first.id))?.revision).toBe(1);
  });

  it("brings back a deleted comment whose submission is retried", async () => {
    const documentId = await createPage();
    const args = { content: "Again", clientOperationId: crypto.randomUUID() };
    const { id } = await comment(documentId, OWNER, args);
    await as(OWNER, () => deleteComment.run({ id }, ctxFor(OWNER)));

    expect(await comment(documentId, OWNER, args)).not.toHaveProperty(
      "replayed",
    );
    await matches(documentId);
    expect(await fixture.kitComment(id)).toMatchObject({
      status: "open",
      body: "Again",
      deleted_at: null,
    });
  });

  it("copies nothing when the comment isn't saved", async () => {
    const documentId = await createPage();
    const root = await comment(documentId, OWNER, { content: "Closed" });
    await as(OWNER, () =>
      updateComment.run({ id: root.id, resolved: true }, ctxFor(OWNER)),
    );
    await expect(
      comment(documentId, COMMENTER, {
        content: "Too late",
        threadId: root.id,
        parentId: root.id,
      }),
    ).rejects.toThrow(/Reopen/);
    await matches(documentId);
  });

  it("copies resolving and reopening to every comment in the thread", async () => {
    const documentId = await createPage();
    const root = await comment(documentId, OWNER, { content: "Thread" });
    const reply = await comment(documentId, OWNER, {
      content: "Reply",
      threadId: root.id,
      parentId: root.id,
    });
    for (const resolved of [true, false]) {
      await as(OWNER, () =>
        updateComment.run({ id: root.id, resolved }, ctxFor(OWNER)),
      );
      await matches(documentId);
      expect((await fixture.kitComment(reply.id))?.status).toBe(
        resolved ? "resolved" : "open",
      );
    }
  });

  it("copies reactions as people add and remove them", async () => {
    const documentId = await createPage();
    const root = await comment(documentId, OWNER, { content: "Nice?" });
    await react(documentId, OWNER, root.id, true);
    await react(documentId, COMMENTER, root.id, true);
    expect(await kitReactors(root.id)).toEqual([COMMENTER, OWNER]);
    const reactions = await kitReactions(root.id);
    await react(documentId, OWNER, root.id, true);
    expect(await kitReactions(root.id)).toEqual(reactions);

    await react(documentId, OWNER, root.id, false);
    expect(await kitReactors(root.id)).toEqual([COMMENTER]);
    await matches(documentId);
  });

  it("deletes the copies of a deleted reply, then of its thread", async () => {
    const documentId = await createPage();
    const root = await comment(documentId, OWNER, { content: "Thread" });
    const reply = await comment(documentId, OWNER, {
      content: "Reply",
      threadId: root.id,
      parentId: root.id,
    });
    await react(documentId, COMMENTER, reply.id, true);
    await as(OWNER, () => deleteComment.run({ id: reply.id }, ctxFor(OWNER)));
    await matches(documentId);
    expect(await kitReactors(reply.id)).toEqual([]);
    expect(await fixture.kitComment(reply.id)).toMatchObject({
      status: "deleted",
      body: "",
      deleted_by: OWNER,
    });

    await as(OWNER, () => deleteComment.run({ id: root.id }, ctxFor(OWNER)));
    await matches(documentId);
    expect((await fixture.kitComment(root.id))?.status).toBe("deleted");
  });

  it("deletes the copies with a Page deleted for good", async () => {
    const documentId = await createPage({
      id: "mirror-trashed-page",
      trashedAt: new Date().toISOString(),
      trashRootId: "mirror-trashed-page",
    });
    const id = await commentFromBeforeCopies(documentId);
    await mirror.copyDocumentComments(documentId);
    expect((await fixture.kitComment(id))?.status).toBe("open");

    await deleteTrashedDocumentSubtree(db, documentId, OWNER, new Set());

    expect(await fixture.kitComment(id)).toMatchObject({
      status: "deleted",
      body: "",
    });
  });
});

describe("Notion comments", () => {
  it("copies what sync brings in and takes out, and what unlinking removes", async () => {
    const documentId = await createPage();
    await db.insert(schema.documentSyncLinks).values({
      documentId,
      ownerEmail: OWNER,
      remotePageId: "notion-page",
    });
    const local = await comment(documentId, OWNER, { content: "From Content" });
    listNotionComments.mockResolvedValue([
      {
        id: "notion-root",
        discussion_id: "notion-root",
        rich_text: [{ plain_text: "From Notion" }],
      },
      {
        id: "notion-reply",
        discussion_id: "notion-root",
        rich_text: [{ plain_text: "A reply in Notion" }],
      },
    ]);
    addNotionComment.mockResolvedValue({
      id: "notion-pushed",
      discussionId: "notion-discussion",
    });

    const synced = await as(OWNER, () =>
      syncNotionComments.run({ documentId }, ctxFor(OWNER)),
    );

    expect(synced).toEqual({ pulled: 2, pushed: 1 });
    await matches(documentId);
    expect(
      JSON.parse(String((await fixture.kitComment(local.id))?.metadata_json)),
    ).toMatchObject({ notionCommentId: "notion-pushed" });

    await as(OWNER, () =>
      unlinkDocumentFromNotion(OWNER, documentId, ctxFor(OWNER)),
    );
    await matches(documentId);
    const { rows } = await getDbExec().execute({
      sql: "SELECT body FROM agent_review_comments WHERE resource_id = ? AND deleted_at IS NULL",
      args: [documentId],
    });
    expect(rows).toEqual([{ body: "From Content" }]);
  });
});

describe("a comment only the review kit holds", () => {
  const forget = (documentId: string) =>
    db
      .delete(schema.documentComments)
      .where(eq(schema.documentComments.documentId, documentId));
  const ownRow = async (id: string) =>
    (
      await db
        .select()
        .from(schema.documentComments)
        .where(eq(schema.documentComments.id, id))
    )[0];

  it("is in Content's own table again after someone edits, resolves or reopens it", async () => {
    const documentId = await createPage();
    const { id } = await comment(documentId, COMMENTER, {
      content: "Thread",
      quotedText: "the plan",
      anchorPrefix: "Keep ",
      anchorSuffix: " here.",
      anchorStartOffset: 5,
    });
    const before = await ownRow(id);
    for (const change of [
      { content: "Edited" },
      { resolved: true },
      { resolved: false },
    ]) {
      await forget(documentId);
      await as(OWNER, () =>
        updateComment.run({ id, ...change }, ctxFor(OWNER)),
      );
      await matches(documentId);
      expect(await ownRow(id)).toEqual({
        ...before,
        content: "Edited",
        resolved: change.resolved ? 1 : 0,
        updatedAt: expect.any(String),
      });
    }
  });

  it("can be answered, reacted to and deleted with its answers", async () => {
    const documentId = await createPage();
    const root = await comment(documentId, OWNER, { content: "Thread" });
    await forget(documentId);
    const reply = await comment(documentId, COMMENTER, {
      content: "Reply",
      threadId: root.id,
      parentId: root.id,
    });
    expect(await ownRow(reply.id)).toMatchObject({
      ownerEmail: OWNER,
      threadId: root.id,
      parentId: root.id,
    });
    await forget(documentId);
    await react(documentId, COMMENTER, reply.id, true);
    await react(documentId, OWNER, reply.id, true);
    await react(documentId, COMMENTER, reply.id, false);
    expect(await kitReactors(reply.id)).toEqual([OWNER]);

    await as(OWNER, () => deleteComment.run({ id: root.id }, ctxFor(OWNER)));
    for (const { id } of [root, reply])
      expect(await fixture.kitComment(id)).toMatchObject({
        status: "deleted",
        deleted_by: OWNER,
      });
  });
});

describe("a comment only Content's own table holds", () => {
  const unmirror = (id: string) =>
    getDbExec().execute({
      sql: "DELETE FROM agent_review_comments WHERE id = ?",
      args: [id],
    });

  it("is replayed or refused, not saved over, when its submission is retried", async () => {
    const documentId = await createPage();
    const submission = {
      content: "First",
      clientOperationId: crypto.randomUUID(),
    };
    const { id } = await comment(documentId, COMMENTER, submission);
    await unmirror(id);
    await expect(
      comment(documentId, COMMENTER, { ...submission, content: "Second" }),
    ).rejects.toMatchObject({ errorCode: "comment_submission_conflict" });

    await unmirror(id);
    expect(await comment(documentId, COMMENTER, submission)).toMatchObject({
      id,
      replayed: true,
    });
    expect((await fixture.kitComment(id))?.body).toBe("First");
    await matches(documentId);
  });

  it("keeps its ID from being used on another Page", async () => {
    const id = crypto.randomUUID();
    await commentFromBeforeCopies(await createPage(), { id });
    const documentId = await createPage();

    await expect(
      comment(documentId, COMMENTER, {
        content: "Somewhere else",
        clientOperationId: id,
      }),
    ).rejects.toMatchObject({ errorCode: "comment_submission_conflict" });

    expect(await fixture.kitComment(id)).toBeUndefined();
    await matches(documentId);
  });

  it("is imported from Notion only once", async () => {
    const documentId = await createPage();
    await db.insert(schema.documentSyncLinks).values({
      ownerEmail: OWNER,
      documentId,
      remotePageId: "notion-page",
    });
    const pulled = {
      id: "nc-uncopied",
      discussion_id: "nc-uncopied",
      rich_text: [{ plain_text: "From Notion" }],
    };
    const sync = () =>
      as(OWNER, () => syncNotionComments.run({ documentId }, ctxFor(OWNER)));
    listNotionComments.mockResolvedValue([pulled]);
    await sync();
    const [imported] = await db
      .select({ id: schema.documentComments.id })
      .from(schema.documentComments)
      .where(eq(schema.documentComments.documentId, documentId));
    await unmirror(imported.id);

    expect(await sync()).toEqual({ pulled: 0, pushed: 0 });
    await matches(documentId);
  });

  it("is copied to the kit before its thread is resolved", async () => {
    const documentId = await createPage();
    const root = await comment(documentId, OWNER, { content: "Thread" });
    const reply = await comment(documentId, COMMENTER, {
      content: "Reply",
      threadId: root.id,
      parentId: root.id,
    });
    await unmirror(reply.id);

    await as(OWNER, () =>
      updateComment.run({ id: root.id, resolved: true }, ctxFor(OWNER)),
    );

    await matches(documentId);
    for (const { id } of [root, reply])
      expect((await fixture.kitComment(id))?.status).toBe("resolved");
  });

  it("keeps a commenter from deleting the thread it answers", async () => {
    const documentId = await createPage();
    const root = await comment(documentId, COMMENTER, { content: "Thread" });
    const reply = await comment(documentId, OWNER, {
      content: "Reply",
      threadId: root.id,
      parentId: root.id,
    });
    await unmirror(reply.id);

    await expect(
      as(COMMENTER, () =>
        deleteComment.run({ id: root.id }, ctxFor(COMMENTER)),
      ),
    ).rejects.toMatchObject({ errorCode: "comment_thread_changed" });

    await as(OWNER, () => deleteComment.run({ id: root.id }, ctxFor(OWNER)));
    await matches(documentId);
  });
});

describe("the review kit's own actions", () => {
  it("can't read or write a Page's comments, even on a public Page", async () => {
    const documentId = await createPage({ visibility: "public" });
    await comment(documentId, OWNER, { content: "Between us" });

    const listed = await as(STRANGER, () =>
      listReviewComments.run(
        { resourceType: "document", resourceId: documentId },
        ctxFor(STRANGER),
      ),
    );
    expect(JSON.stringify(listed)).not.toContain("Between us");
    for (const userEmail of [STRANGER, OWNER]) {
      const target = {
        resourceType: "document-comments",
        resourceId: documentId,
      };
      await expect(
        as(userEmail, () => listReviewComments.run(target, ctxFor(userEmail))),
      ).rejects.toThrow(/Not allowed/);
      await expect(
        as(userEmail, () =>
          createReviewComment.run(
            { ...target, body: "Hi" } as never,
            ctxFor(userEmail),
          ),
        ),
      ).rejects.toThrow(/Not allowed/);
    }
  });
});

describe("reading a Page's comments from the review kit", () => {
  const listed = (documentId: string) =>
    as(OWNER, async () => {
      const { comments } = await listComments.run(
        { documentId },
        ctxFor(OWNER),
      );
      return comments;
    });

  it("gives back everything Content's own table holds, wherever a comment sits", async () => {
    const documentId = await createPage();
    const image = {
      url: "/api/private-media/00000000-0000-4000-8000-000000000000",
      name: "shot.png",
      contentType: "image/png",
    };
    const agent = {
      kind: "agent",
      model: "opus",
      engine: "t3-code",
      name: "Claude",
      thread: "t3-thread",
    };
    const id = (name: string) => `${documentId}-${name}`;
    const at = (minute: number) => `2026-11-01T00:0${minute}:00.000Z`;
    await commentFromBeforeCopies(documentId, {
      id: id("text"),
      quotedText: "plan",
      anchorPrefix: "the ",
      anchorStartOffset: 0,
      fieldId: "tab",
      fieldName: "Notes",
      authorName: "Olive",
      createdAt: at(1),
      updatedAt: at(8),
    });
    await commentFromBeforeCopies(documentId, {
      id: id("reply"),
      threadId: id("text"),
      parentId: id("text"),
      content: "See @Sam and @Claude",
      fieldId: "tab",
      fieldName: "Notes",
      authorEmail: COMMENTER,
      mentionsJson: JSON.stringify([
        { email: "sam@example.com", name: "Sam" },
        agent,
      ]),
      attachmentsJson: JSON.stringify([image]),
      createdAt: at(2),
    });
    await commentFromBeforeCopies(documentId, {
      id: id("block"),
      blockId: "b1",
      blockType: "video",
      mentionsJson: JSON.stringify([{ email: "sam@example.com", name: "Sam" }]),
      createdAt: at(3),
    });
    await commentFromBeforeCopies(documentId, {
      id: id("property"),
      propertyId: "p1",
      propertyName: "Status",
      propertyValue: null,
      resolved: 1,
      createdAt: at(4),
    });
    await commentFromBeforeCopies(documentId, {
      id: id("page"),
      actorKind: "agent",
      submissionSource: "mcp",
      submissionRunId: "run",
      submissionThreadId: "thread",
      authorModel: "opus",
      authorEffort: "high",
      authorClient: "claude-code",
      notionCommentId: "notion",
      createdAt: at(5),
    });
    for (const [minute, [actorEmail, reaction]] of [
      [COMMENTER, "🎉"],
      [OWNER, "👍"],
      [COMMENTER, "👍"],
    ].entries()) {
      await db.insert(schema.documentCommentReactions).values({
        id: crypto.randomUUID(),
        ownerEmail: OWNER,
        documentId,
        commentId: id("reply"),
        actorEmail,
        reaction,
        createdAt: at(minute),
      });
    }
    await mirror.copyDocumentComments(documentId);
    const { commentThreadDigest } = await import("../server/lib/comment-ai.js");
    const { readDocumentCommentRows } =
      await import("../server/lib/document-comment-store.js");
    expect(
      commentThreadDigest(await readDocumentCommentRows(db, { documentId })),
    ).toBe(
      commentThreadDigest(
        await db
          .select()
          .from(schema.documentComments)
          .where(eq(schema.documentComments.documentId, documentId)),
      ),
    );
    await db
      .delete(schema.documentComments)
      .where(eq(schema.documentComments.documentId, documentId));
    await db
      .delete(schema.documentCommentReactions)
      .where(eq(schema.documentCommentReactions.documentId, documentId));

    const plain = {
      document_id: documentId,
      parent_id: null,
      content: "An old comment",
      quoted_text: null,
      anchor_prefix: null,
      anchor_suffix: null,
      anchor_start_offset: null,
      property_id: null,
      property_name: null,
      property_value: null,
      field_id: null,
      field_name: null,
      block_id: null,
      block_type: null,
      mentions: [],
      attachments: [],
      author_email: OWNER,
      submission_source: null,
      submission_run_id: null,
      submission_thread_id: null,
      actor_kind: "human",
      author_model: null,
      author_effort: null,
      author_client: null,
      author_name: null,
      resolved: 0,
      updated_at: at(0),
      notion_comment_id: null,
      reactions: [],
    };
    const root = (name: string) => ({
      ...plain,
      id: id(name),
      thread_id: id(name),
    });
    expect(await listed(documentId)).toEqual([
      {
        ...root("text"),
        quoted_text: "plan",
        anchor_prefix: "the ",
        anchor_start_offset: 0,
        field_id: "tab",
        field_name: "Notes",
        author_name: "Olive",
        created_at: at(1),
        updated_at: at(8),
      },
      {
        ...root("reply"),
        thread_id: id("text"),
        parent_id: id("text"),
        content: "See @Sam and @Claude",
        field_id: "tab",
        field_name: "Notes",
        author_email: COMMENTER,
        mentions: [
          { kind: "person", email: "sam@example.com", name: "Sam" },
          agent,
        ],
        attachments: [image],
        created_at: at(2),
        reactions: [
          { reaction: "🎉", count: 1, reactedByMe: false },
          { reaction: "👍", count: 2, reactedByMe: true },
        ],
      },
      {
        ...root("block"),
        block_id: "b1",
        block_type: "video",
        mentions: [{ kind: "person", email: "sam@example.com", name: "Sam" }],
        created_at: at(3),
      },
      {
        ...root("property"),
        property_id: "p1",
        property_name: "Status",
        resolved: 1,
        created_at: at(4),
      },
      {
        ...root("page"),
        actor_kind: "agent",
        submission_source: "mcp",
        submission_run_id: "run",
        submission_thread_id: "thread",
        author_model: "opus",
        author_effort: "high",
        author_client: "claude-code",
        notion_comment_id: "notion",
        created_at: at(5),
      },
    ]);
  });

  it("leaves out deleted comments and any other kind of comment on the Page", async () => {
    const documentId = await createPage();
    const kept = await comment(documentId, OWNER, { content: "Kept" });
    const gone = await comment(documentId, OWNER, { content: "Gone" });
    await as(OWNER, () => deleteComment.run({ id: gone.id }, ctxFor(OWNER)));
    await mirrorReviewComments(
      { resourceType: "document", resourceId: documentId, ownerEmail: OWNER },
      [
        {
          id: `${documentId}-another-kind`,
          threadId: `${documentId}-another-kind`,
          parentCommentId: null,
          body: "Another kind",
          authorEmail: OWNER,
          authorName: null,
          createdBy: "human",
          resolved: false,
          createdAt: "2026-11-01T00:00:00.000Z",
          updatedAt: "2026-11-01T00:00:00.000Z",
        },
      ],
    );

    expect(await listed(documentId)).toMatchObject([{ id: kept.id }]);
  });

  it("keeps hiding a comment filed under someone other than the Page's owner", async () => {
    const documentId = await createPage();
    const id = await commentFromBeforeCopies(documentId, {
      ownerEmail: STRANGER,
    });
    await mirror.copyDocumentComments(documentId);
    expect((await fixture.kitComment(id))?.status).toBe("open");
    expect(await listed(documentId)).toEqual([]);

    await db
      .update(schema.documentComments)
      .set({ ownerEmail: OWNER })
      .where(eq(schema.documentComments.id, id));
    expect(await listed(documentId)).toMatchObject([{ id }]);
  });
});

describe("the copy made at release", () => {
  it("copies the Pages whose comments changed without their copies, and no others", async () => {
    const pageWith = async (
      values?: Partial<typeof schema.documentComments.$inferInsert>,
    ) => {
      const documentId = await createPage();
      return {
        documentId,
        id: await commentFromBeforeCopies(documentId, values),
      };
    };
    const reaction = (documentId: string, commentId: string) =>
      db.insert(schema.documentCommentReactions).values({
        id: crypto.randomUUID(),
        ownerEmail: OWNER,
        documentId,
        commentId,
        actorEmail: COMMENTER,
        reaction: "👍",
      });
    const untouched = await pageWith();
    const edited = await pageWith();
    const resolved = await pageWith();
    const deleted = await pageWith();
    const reacted = await pageWith();
    const unreacted = await pageWith();
    await reaction(unreacted.documentId, unreacted.id);
    await copy.copyChangedDocumentComments();
    expect(await copy.copyChangedDocumentComments()).toEqual({
      pages: 0,
      failed: [],
    });

    const added = await pageWith();
    const change = (
      id: string,
      values: Partial<typeof schema.documentComments.$inferInsert>,
    ) =>
      db
        .update(schema.documentComments)
        .set(values)
        .where(eq(schema.documentComments.id, id));
    await change(edited.id, {
      content: "Edited",
      updatedAt: "2026-11-02T00:00:00.000Z",
    });
    await change(resolved.id, { resolved: 1 });
    await db
      .delete(schema.documentComments)
      .where(eq(schema.documentComments.id, deleted.id));
    await reaction(reacted.documentId, reacted.id);
    await db
      .delete(schema.documentCommentReactions)
      .where(eq(schema.documentCommentReactions.commentId, unreacted.id));

    expect(await copy.copyChangedDocumentComments()).toEqual({
      pages: 6,
      failed: [],
    });
    for (const { documentId } of [
      untouched,
      edited,
      resolved,
      deleted,
      reacted,
      unreacted,
      added,
    ]) {
      await matches(documentId);
    }
    expect((await fixture.kitComment(edited.id))?.body).toBe("Edited");
    expect((await fixture.kitComment(deleted.id))?.status).toBe("deleted");
  });

  const heldElsewhere = (id: string) =>
    mirrorReviewComments(
      { resourceType: "another", resourceId: "elsewhere", ownerEmail: OWNER },
      [
        {
          id,
          threadId: id,
          parentCommentId: null,
          body: "Held elsewhere",
          authorEmail: OWNER,
          authorName: null,
          createdBy: "human",
          resolved: false,
          createdAt: "2026-11-01T00:00:00.000Z",
          updatedAt: "2026-11-01T00:00:00.000Z",
        },
      ],
    );

  const letGo = (id: string) =>
    getDbExec().execute({
      sql: "DELETE FROM agent_review_comments WHERE id = ?",
      args: [id],
    });

  it("tries again for a Page it couldn't copy", async () => {
    const documentId = await createPage();
    const id = await commentFromBeforeCopies(documentId);
    await heldElsewhere(id);
    const warned = vi.spyOn(console, "warn").mockReturnValue();

    const copied = copy.copyChangedDocumentComments();
    await vi.waitFor(() => expect(warned).toHaveBeenCalled());
    warned.mockRestore();
    await letGo(id);

    expect(await copied).toEqual({ pages: 1, failed: [] });
    await matches(documentId);
  });

  it("copies the rest when a Page still can't be copied, and runs again at the next release", async () => {
    const { runContentMigrations } = await import("../server/plugins/db.js");
    const args = ["content-comments-copy-changed-to-review-kit"];
    const release = async () => {
      await runContentMigrations(undefined);
      const { rows } = await getDbExec().execute({
        sql: "SELECT name FROM content_migrations_named WHERE name = ?",
        args,
      });
      return rows.length === 1;
    };
    const failing = await createPage();
    const id = await commentFromBeforeCopies(failing);
    await heldElsewhere(id);
    const later = await createPage();
    await commentFromBeforeCopies(later);
    await getDbExec().execute({
      sql: "DELETE FROM content_migrations_named WHERE name = ?",
      args,
    });

    expect(await release()).toBe(false);
    await matches(later);

    await letGo(id);
    expect(await release()).toBe(true);
    await matches(failing);
  });
});

describe("documentCommentCopy", () => {
  const row = (
    values: Partial<typeof schema.documentComments.$inferInsert> = {},
  ) =>
    ({
      id: "c",
      ownerEmail: OWNER,
      documentId: "d",
      threadId: "c",
      parentId: null,
      content: "Body",
      quotedText: null,
      anchorPrefix: null,
      anchorSuffix: null,
      anchorStartOffset: null,
      propertyId: null,
      propertyName: null,
      propertyValue: null,
      fieldId: null,
      fieldName: null,
      blockId: null,
      blockType: null,
      mentionsJson: null,
      authorEmail: OWNER,
      authorName: null,
      submissionSource: null,
      submissionRunId: null,
      submissionThreadId: null,
      actorKind: null,
      authorModel: null,
      authorEffort: null,
      authorClient: null,
      attachmentsJson: null,
      resolved: 0,
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-01T00:00:00.000Z",
      notionCommentId: null,
      notionDiscussionId: null,
      ...values,
    }) as typeof schema.documentComments.$inferSelect;

  it.each([
    ["the whole Page", {}, undefined, undefined],
    ["a stored empty quote", { quotedText: "" }, undefined, undefined],
    [
      "text",
      { quotedText: "plan", anchorPrefix: "the ", anchorStartOffset: 4 },
      "quote",
      { quotedText: "plan", prefix: "the ", suffix: null, startOffset: 4 },
    ],
    [
      "a block",
      { blockId: "b1", blockType: "video" },
      "block",
      { blockId: "b1", blockType: "video" },
    ],
    [
      "a Property",
      { propertyId: "p1", propertyName: "Status", propertyValue: "Done" },
      "property",
      { propertyId: "p1", propertyName: "Status", propertyValue: "Done" },
    ],
  ])("places a comment on %s", (_name, values, anchorKind, anchor) => {
    const copied = mirror.documentCommentCopy(row(values), []);
    expect(copied.anchorKind).toBe(anchorKind);
    expect(copied.anchor).toEqual(anchor);
  });

  it.each([
    ["agent", "agent", null],
    ["human", "human", "mcp"],
    ["agent", null, "mcp"],
    ["agent", null, "agent"],
    ["human", null, "t3-code"],
    ["human", null, null],
  ])(
    "counts it as %s-written from actor kind %s and source %s",
    (createdBy, actorKind, submissionSource) => {
      expect(
        mirror.documentCommentCopy(row({ actorKind, submissionSource }), [])
          .createdBy,
      ).toBe(createdBy);
    },
  );

  it("keeps who wrote it, in which tab, and what Content alone records", () => {
    const image = {
      url: "/_agent-native/private-media/00000000-0000-4000-8000-000000000000",
      name: "shot.png",
    };
    const copied = mirror.documentCommentCopy(
      row({
        actorKind: "agent",
        fieldId: "tab",
        fieldName: "Notes",
        authorModel: "opus",
        submissionSource: "mcp",
        attachmentsJson: JSON.stringify([image]),
        mentionsJson: JSON.stringify([
          { email: "sam@example.com", name: "Sam" },
          { kind: "agent", model: "opus", engine: "t3-code", name: "Claude" },
        ]),
      }),
      [
        {
          commentId: "c",
          actorEmail: COMMENTER,
          reaction: "👍",
          createdAt: "2026-11-01 09:30:00.5+00",
        },
        {
          commentId: "another",
          actorEmail: COMMENTER,
          reaction: "🎉",
          createdAt: "2026-11-01 09:30:00.5+00",
        },
      ],
    );
    expect(copied).toMatchObject({
      createdBy: "agent",
      surfaceId: "tab",
      resolutionTarget: "human",
      mentions: [
        { label: "Sam", email: "sam@example.com" },
        { label: "Claude", id: "agent:opus:t3-code:" },
      ],
      reactions: [
        {
          actorEmail: COMMENTER,
          reaction: "👍",
          createdAt: "2026-11-01T09:30:00.500Z",
        },
      ],
      metadata: {
        fieldName: "Notes",
        authorModel: "opus",
        submissionSource: "mcp",
        mentions: [
          { kind: "person", email: "sam@example.com", name: "Sam" },
          { kind: "agent", model: "opus", engine: "t3-code", name: "Claude" },
        ],
      },
    });
  });
});

describe("copying the comments from before", () => {
  const sweep = () =>
    copy.runDocumentCommentCopySweep({ deadlineAt: Date.now() + 60_000 });
  const startOver = () =>
    putSetting(copy.DOCUMENT_COMMENT_COPY_STATE_KEY, { stage: "content" });

  const holdIdsOnAnotherResource = (ids: string[]) =>
    mirrorReviewComments(
      { resourceType: "another", resourceId: "elsewhere", ownerEmail: OWNER },
      ids.map((id) => ({
        id,
        threadId: id,
        parentCommentId: null,
        body: "Held elsewhere",
        authorEmail: OWNER,
        authorName: null,
        createdBy: "human",
        resolved: false,
        createdAt: "2026-11-01T00:00:00.000Z",
        updatedAt: "2026-11-01T00:00:00.000Z",
      })),
    );

  it("copies them, deletes copies Content no longer has, and stops", async () => {
    const documentId = await createPage();
    const root = await commentFromBeforeCopies(documentId, { resolved: 1 });
    const reply = await commentFromBeforeCopies(documentId, {
      threadId: root,
      parentId: root,
      resolved: 1,
    });
    await db.insert(schema.documentCommentReactions).values({
      id: crypto.randomUUID(),
      ownerEmail: OWNER,
      documentId,
      commentId: reply,
      actorEmail: COMMENTER,
      reaction: "👍",
      createdAt: "2026-11-01 09:30:00.5+00",
    });
    const gone = await createPage();
    const stale = await commentFromBeforeCopies(gone);
    await mirror.copyDocumentComments(gone);
    await db
      .delete(schema.documentComments)
      .where(eq(schema.documentComments.id, stale));
    await startOver();

    const report = await sweep();

    expect(report).toMatchObject({
      status: "ran",
      stage: "done",
      differences: [],
      failed: [],
    });
    await matches(documentId);
    expect(await kitReactions(reply)).toEqual([
      { actor_email: COMMENTER, created_at: "2026-11-01T09:30:00.500Z" },
    ]);
    await matches(gone);
    expect((await fixture.kitComment(stale))?.status).toBe("deleted");
    expect(await copy.nextDocumentCommentCopyDueAt()).toBeNull();
    expect(await sweep()).toEqual({ status: "done" });
  });

  it("stops at the deadline and goes on from there", async () => {
    const documentId = await createPage();
    await commentFromBeforeCopies(documentId);
    await startOver();

    expect(
      await copy.runDocumentCommentCopySweep({ deadlineAt: Date.now() }),
    ).toMatchObject({ status: "ran", stage: "content", pages: 0 });
    expect(await copy.nextDocumentCommentCopyDueAt()).toBeLessThanOrEqual(
      Date.now(),
    );
    expect(await sweep()).toMatchObject({ stage: "done" });
    await matches(documentId);
  });

  it("leaves a sweep that's still running alone", async () => {
    const leaseUntil = new Date(Date.now() + 60_000).toISOString();
    const running = { stage: "content", run: { id: "other", leaseUntil } };
    await putSetting(copy.DOCUMENT_COMMENT_COPY_STATE_KEY, running);

    expect(await sweep()).toEqual({ status: "busy" });
    expect(await copy.nextDocumentCommentCopyDueAt()).toBe(
      Date.parse(leaseUntil),
    );
    expect(
      await getSetting(copy.DOCUMENT_COMMENT_COPY_STATE_KEY),
    ).toMatchObject({ run: { id: "other" } });
  });

  it("retries a Page that fails, then leaves it out and goes on", async () => {
    const documentId = await createPage({ id: "mirror-a-failing-page" });
    const id = await commentFromBeforeCopies(documentId);
    const later = await createPage({ id: "mirror-b-later-page" });
    await commentFromBeforeCopies(later);
    await holdIdsOnAnotherResource([id]);
    await startOver();

    for (let attempts = 1; attempts < 5; attempts += 1) {
      expect(await sweep()).toMatchObject({
        stage: "content",
        failing: { documentId, attempts },
      });
    }
    expect(await sweep()).toMatchObject({
      stage: "done",
      failing: null,
      failed: [documentId],
    });
    await matches(later);
  });

  it("counts a Page's failures on their own when another Page failed before it", async () => {
    const first = await createPage({ id: "mirror-0-first-page" });
    const firstComment = await commentFromBeforeCopies(first);
    const second = await createPage({ id: "mirror-1-second-page" });
    const secondComment = await commentFromBeforeCopies(second);
    await holdIdsOnAnotherResource([firstComment, secondComment]);
    await startOver();

    for (let attempts = 1; attempts < 5; attempts += 1) {
      expect(await sweep()).toMatchObject({
        failing: { documentId: first, attempts },
      });
    }
    await db
      .delete(schema.documentComments)
      .where(eq(schema.documentComments.id, firstComment));

    expect(await sweep()).toMatchObject({
      failing: { documentId: second, attempts: 1 },
      failed: [],
    });
  });
});
