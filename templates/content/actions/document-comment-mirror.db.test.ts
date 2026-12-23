import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec } from "@agent-native/core/db";
import { mirrorReviewComments } from "@agent-native/core/review";
import createReviewComment from "@agent-native/core/review/actions/create-review-comment";
import listReviewComments from "@agent-native/core/review/actions/list-review-comments";
import { getSetting, putSetting } from "@agent-native/core/settings";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { runAsPersonalUser } from "../server/test-support/personal-user.js";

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
  runAsPersonalUser(userEmail, run);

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

async function kitCommentIds(documentId: string) {
  const { rows } = await getDbExec().execute({
    sql: "SELECT id FROM agent_review_comments WHERE resource_id = ? ORDER BY created_at, id",
    args: [documentId],
  });
  return rows.map((row) => row.id);
}

function oldReaction(
  documentId: string,
  commentId: string,
  actorEmail: string,
) {
  return db.insert(schema.documentCommentReactions).values({
    id: crypto.randomUUID(),
    ownerEmail: OWNER,
    documentId,
    commentId,
    actorEmail,
    reaction: "👍",
    createdAt: "2026-11-01T00:00:00.000Z",
  });
}

async function oldTableUntouched(documentId: string) {
  const comments = await db
    .select({ id: schema.documentComments.id })
    .from(schema.documentComments)
    .where(eq(schema.documentComments.documentId, documentId));
  const reactions = await db
    .select({ id: schema.documentCommentReactions.id })
    .from(schema.documentCommentReactions)
    .where(eq(schema.documentCommentReactions.documentId, documentId));
  expect([...comments, ...reactions]).toEqual([]);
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
  it("saves a new thread, its replies and their edits to the kit alone", async () => {
    const documentId = await createPage();
    const root = await comment(documentId, OWNER, {
      content: "Look at @Sam here",
      mentions: JSON.stringify([{ email: "sam@example.com", name: "Sam" }]),
      quotedText: "the plan",
      anchorPrefix: "Keep ",
      anchorSuffix: " here.",
      anchorStartOffset: 5,
    });
    await oldTableUntouched(documentId);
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
    await oldTableUntouched(documentId);

    await as(COMMENTER, () =>
      updateComment.run({ id: reply.id, content: "Looked" }, ctxFor(COMMENTER)),
    );
    await oldTableUntouched(documentId);
    expect((await fixture.kitComment(reply.id))?.body).toBe("Looked");
  });

  it("saves a comment once when its submission is retried", async () => {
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
    await oldTableUntouched(documentId);
    expect(await fixture.kitComment(id)).toMatchObject({
      status: "open",
      body: "Again",
      deleted_at: null,
    });
  });

  it("saves nothing when the comment isn't saved", async () => {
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
    await oldTableUntouched(documentId);
    expect(await kitCommentIds(documentId)).toEqual([root.id]);
  });

  it("saves resolving and reopening to every comment in the thread", async () => {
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
      await oldTableUntouched(documentId);
      expect((await fixture.kitComment(reply.id))?.status).toBe(
        resolved ? "resolved" : "open",
      );
    }
  });

  it("saves reactions as people add and remove them", async () => {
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
    await oldTableUntouched(documentId);
  });

  it("deletes a reply, then its thread", async () => {
    const documentId = await createPage();
    const root = await comment(documentId, OWNER, { content: "Thread" });
    const reply = await comment(documentId, OWNER, {
      content: "Reply",
      threadId: root.id,
      parentId: root.id,
    });
    await react(documentId, COMMENTER, reply.id, true);
    await as(OWNER, () => deleteComment.run({ id: reply.id }, ctxFor(OWNER)));
    await oldTableUntouched(documentId);
    expect(await kitReactors(reply.id)).toEqual([]);
    expect(await fixture.kitComment(reply.id)).toMatchObject({
      status: "deleted",
      body: "",
      deleted_by: OWNER,
    });

    await as(OWNER, () => deleteComment.run({ id: root.id }, ctxFor(OWNER)));
    await oldTableUntouched(documentId);
    expect((await fixture.kitComment(root.id))?.status).toBe("deleted");
  });

  it("copies a reply only the old table holds, then deletes it with its thread", async () => {
    const documentId = await createPage();
    const root = await commentFromBeforeCopies(documentId);
    await fixture.copyDocumentComments(documentId);
    const reply = await commentFromBeforeCopies(documentId, {
      threadId: root,
      parentId: root,
      content: "An old reply",
      createdAt: "2026-11-02T00:00:00.000Z",
    });
    await oldReaction(documentId, reply, COMMENTER);

    await as(OWNER, () => deleteComment.run({ id: root }, ctxFor(OWNER)));

    await oldTableUntouched(documentId);
    for (const id of [root, reply]) {
      expect((await fixture.kitComment(id))?.status).toBe("deleted");
    }
    expect(await kitReactors(reply)).toEqual([]);
  });

  it("copies a comment only the old table holds before it changes it", async () => {
    const documentId = await createPage();
    const id = await commentFromBeforeCopies(documentId);
    await oldReaction(documentId, id, COMMENTER);
    await react(documentId, OWNER, id, true);
    expect(await fixture.kitComment(id)).toMatchObject({
      body: "An old comment",
      status: "open",
    });
    expect(await kitReactors(id)).toEqual([COMMENTER, OWNER]);
  });

  it("refuses a comment whose ID only the old table holds, on another Page", async () => {
    const elsewhere = await createPage();
    const id = await commentFromBeforeCopies(elsewhere, {
      content: "Never copied",
    });
    const documentId = await createPage();

    await expect(
      comment(documentId, COMMENTER, {
        content: "Somewhere else",
        clientOperationId: id,
      }),
    ).rejects.toMatchObject({ errorCode: "comment_submission_conflict" });

    expect(await fixture.kitComment(id)).toBeUndefined();
    await oldTableUntouched(documentId);
  });

  it("refuses a comment whose ID a comment on another Page has", async () => {
    const elsewhere = await createPage();
    const { id } = await comment(elsewhere, OWNER, { content: "Here first" });
    const documentId = await createPage();

    await expect(
      comment(documentId, COMMENTER, {
        content: "Somewhere else",
        clientOperationId: id,
      }),
    ).rejects.toMatchObject({ errorCode: "comment_submission_conflict" });

    expect(await fixture.kitComment(id)).toMatchObject({
      resource_id: elsewhere,
      body: "Here first",
    });
    await oldTableUntouched(documentId);
  });

  it("deletes the comments of a Page deleted for good", async () => {
    const documentId = await createPage({
      id: "mirror-trashed-page",
      trashedAt: new Date().toISOString(),
      trashRootId: "mirror-trashed-page",
    });
    const id = await commentFromBeforeCopies(documentId);
    await fixture.copyDocumentComments(documentId);
    expect((await fixture.kitComment(id))?.status).toBe("open");

    await deleteTrashedDocumentSubtree(db, documentId, OWNER, new Set());

    expect(await fixture.kitComment(id)).toMatchObject({
      status: "deleted",
      body: "",
    });
  });
});

describe("Notion comments", () => {
  it("saves what sync brings in and takes out, and what unlinking removes", async () => {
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
    await oldTableUntouched(documentId);
    expect(
      JSON.parse(String((await fixture.kitComment(local.id))?.metadata_json)),
    ).toMatchObject({ notionCommentId: "notion-pushed" });

    await as(OWNER, () =>
      unlinkDocumentFromNotion(OWNER, documentId, ctxFor(OWNER)),
    );
    await oldTableUntouched(documentId);
    const { rows } = await getDbExec().execute({
      sql: "SELECT body FROM agent_review_comments WHERE resource_id = ? AND deleted_at IS NULL",
      args: [documentId],
    });
    expect(rows).toEqual([{ body: "From Content" }]);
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
    await fixture.copyDocumentComments(documentId);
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
    await fixture.copyDocumentComments(documentId);
    expect((await fixture.kitComment(id))?.status).toBe("open");
    expect(await listed(documentId)).toEqual([]);

    await db
      .update(schema.documentComments)
      .set({ ownerEmail: OWNER })
      .where(eq(schema.documentComments.id, id));
    expect(await listed(documentId)).toMatchObject([{ id }]);
  });
});

// oracle-change: Content stops saving comments to its old table and stops its background copy, so the tests of the copies kept there and of that copy are gone.
describe("the release that stops copying", () => {
  it("marks the copy of the comments from before as done", async () => {
    expect(await getSetting(copy.DOCUMENT_COMMENT_COPY_STATE_KEY)).toEqual({
      stage: "done",
      run: null,
    });
  });

  const found = {
    stage: "kit",
    after: "mirror-page-3",
    differences: ["mirror-page-2 c1 changed body"],
    failed: ["mirror-page-1"],
  };
  const leased = (leaseUntil: number) =>
    putSetting(copy.DOCUMENT_COMMENT_COPY_STATE_KEY, {
      ...found,
      run: { id: "running", leaseUntil: new Date(leaseUntil).toISOString() },
    });

  it("waits for a copy that's still running to finish, then keeps what it found", async () => {
    await leased(Date.now() + 60_000);
    let stopped = false;
    const stopping = copy
      .stopDocumentCommentCopy({ graceMs: 0, pollMs: 10 })
      .then(() => {
        stopped = true;
      });
    // fixed-sleep-ok: gives the stop several polls, to show it keeps waiting while the lease is live
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(stopped).toBe(false);
    const meanwhile = await getSetting(copy.DOCUMENT_COMMENT_COPY_STATE_KEY);
    expect(meanwhile).toMatchObject({ run: { id: "running" } });

    await putSetting(copy.DOCUMENT_COMMENT_COPY_STATE_KEY, {
      ...found,
      run: null,
    });
    await stopping;

    expect(await getSetting(copy.DOCUMENT_COMMENT_COPY_STATE_KEY)).toEqual({
      ...found,
      stage: "done",
      run: null,
    });
  });

  it("stops a copy whose lease ran out without it finishing", async () => {
    const leaseUntil = Date.now() + 300;
    await leased(leaseUntil);

    await copy.stopDocumentCommentCopy({ graceMs: 0, pollMs: 10 });

    expect(Date.now()).toBeGreaterThanOrEqual(leaseUntil);
    expect(await getSetting(copy.DOCUMENT_COMMENT_COPY_STATE_KEY)).toEqual({
      ...found,
      stage: "done",
      run: null,
    });
  });

  it("fails the release, and leaves the copy alone, when it keeps running", async () => {
    await leased(Date.now() + 60_000);

    await expect(
      copy.stopDocumentCommentCopy({
        graceMs: 0,
        pollMs: 10,
        longestWaitMs: 50,
      }),
    ).rejects.toThrow(/still running/);

    const left = await getSetting(copy.DOCUMENT_COMMENT_COPY_STATE_KEY);
    expect(left).toMatchObject({ stage: "kit", run: { id: "running" } });
    await putSetting(copy.DOCUMENT_COMMENT_COPY_STATE_KEY, {
      stage: "done",
      run: null,
    });
  });

  it("copies the comments the kit lacks, and leaves the ones it holds", async () => {
    const documentId = await createPage();
    const kept = await commentFromBeforeCopies(documentId, {
      content: "Copied before",
    });
    await fixture.copyDocumentComments(documentId);
    await as(OWNER, () =>
      updateComment.run({ id: kept, content: "Edited since" }, ctxFor(OWNER)),
    );
    const missing = await commentFromBeforeCopies(documentId, {
      content: "Never copied",
      createdAt: "2026-11-02T00:00:00.000Z",
    });
    await oldReaction(documentId, missing, COMMENTER);

    const result = await copy.stopDocumentCommentCopy({ graceMs: 0 });
    expect(result).toBeUndefined();

    expect((await fixture.kitComment(kept))?.body).toBe("Edited since");
    expect(await fixture.kitComment(missing)).toMatchObject({
      resource_id: documentId,
      body: "Never copied",
      status: "open",
    });
    expect(await kitReactors(missing)).toEqual([COMMENTER]);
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
