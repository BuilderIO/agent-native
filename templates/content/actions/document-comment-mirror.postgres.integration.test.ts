import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const beforeCompare = vi.hoisted(() => ({
  run: undefined as (() => Promise<void>) | undefined,
}));

vi.mock("../server/lib/comment-notifications.js", () => ({
  notifyDocumentComment: vi.fn(async () => ({ status: "no-recipients" })),
}));
vi.mock("@agent-native/core/review", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/review")>();
  return {
    ...actual,
    compareMirroredReviewComments: async (
      ...args: Parameters<typeof actual.compareMirroredReviewComments>
    ) => {
      await beforeCompare.run?.();
      return actual.compareMirroredReviewComments(...args);
    },
  };
});

const POSTGRES_URL =
  process.env.CONTENT_ROW_MUTATION_POSTGRES_URL ??
  process.env.CONTENT_MIGRATION_POSTGRES_URL;
const OWNER = "mirror-lock-owner@example.test";

let database: typeof import("../server/db/index.js");
let fixture: typeof import("../server/lib/document-comment-mirror.test-fixture.js");
let mirror: typeof import("../server/lib/document-comment-mirror.js");
let addComment: typeof import("./add-comment.js").default;
let reactToComment: typeof import("./react-to-comment.js").default;
let updateComment: typeof import("./update-comment.js").default;

beforeAll(async () => {
  if (!POSTGRES_URL) return;
  if (!new URL(POSTGRES_URL).pathname.toLowerCase().includes("test"))
    throw new Error("The PostgreSQL URL must name an isolated test database.");
  process.env.DATABASE_URL = POSTGRES_URL;
  database = await import("../server/db/index.js");
  await (await import("../server/plugins/db.js")).default(undefined as never);
  fixture =
    await import("../server/lib/document-comment-mirror.test-fixture.js");
  mirror = await import("../server/lib/document-comment-mirror.js");
  addComment = (await import("./add-comment.js")).default;
  reactToComment = (await import("./react-to-comment.js")).default;
  updateComment = (await import("./update-comment.js")).default;
}, 180_000);

afterAll(async () => {
  if (POSTGRES_URL) await (await import("@agent-native/core/db")).closeDbExec();
});

const ctxFor = (userEmail: string) => ({
  caller: "frontend" as const,
  userEmail,
});
const as = <T>(userEmail: string, run: () => Promise<T>) =>
  runWithRequestContext({ userEmail }, run);

async function createPage(commenters: readonly string[] = []) {
  const id = `mirror-lock-page-${crypto.randomUUID()}`;
  const { schema } = database;
  await database.getDb().insert(schema.documents).values({
    id,
    ownerEmail: OWNER,
    title: "Comment copies",
  });
  for (const email of commenters) {
    await database.getDb().insert(schema.documentShares).values({
      id: crypto.randomUUID(),
      resourceId: id,
      principalType: "user",
      principalId: email,
      role: "commenter",
      createdBy: OWNER,
      createdAt: new Date().toISOString(),
    });
  }
  return id;
}

const comment = (documentId: string, content: string) =>
  as(OWNER, () => addComment.run({ documentId, content }, ctxFor(OWNER)));

async function untilBlocked(table: string, work: Promise<unknown>) {
  const finished = work.then(
    () => true,
    () => true,
  );
  for (;;) {
    const { rows } = await getDbExec().execute({
      sql: "SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock' AND query LIKE ?",
      args: [`%${table}%`],
    });
    if (rows.length) return;
    const pollAgain = new Promise<false>((resolve) =>
      setTimeout(() => resolve(false), 10),
    );
    if (await Promise.race([finished, pollAgain]))
      throw new Error(`It finished without waiting for ${table}.`);
  }
}

// oracle-change: new suite, skipped without PostgreSQL like Content's other Postgres integration files.
describe.skipIf(!POSTGRES_URL)("copying comments on PostgreSQL", () => {
  it("keeps every reaction people make at once", async () => {
    const people = Array.from(
      { length: 8 },
      (_, index) => `mirror-lock-person-${index}@example.test`,
    );
    const documentId = await createPage(people);
    const { id: commentId } = await comment(documentId, "Who's in?");
    for (const active of [true, false]) {
      await Promise.all(
        people.map((email) =>
          as(email, () =>
            reactToComment.run(
              { documentId, commentId, reaction: "👍", active },
              ctxFor(email),
            ),
          ),
        ),
      );
      expect(await fixture.commentCopyDifferences(documentId)).toEqual([]);
    }
  });

  it("keeps a comment someone adds while the Page's are copied", async () => {
    const documentId = await createPage();
    await comment(documentId, "Before");
    const comparing = Promise.withResolvers<void>();
    const added = Promise.withResolvers<void>();
    beforeCompare.run = async () => {
      comparing.resolve();
      await added.promise;
    };
    const copying = mirror.copyDocumentComments(documentId);
    try {
      await comparing.promise;
      await comment(documentId, "Meanwhile");
    } finally {
      beforeCompare.run = undefined;
      added.resolve();
    }

    expect(await copying).toEqual({ comments: 1, differences: [] });
    expect(await fixture.commentCopyDifferences(documentId)).toEqual([]);
  });

  it("keeps a comment someone is saving again when Content lost it but the kit didn't", async () => {
    const documentId = await createPage();
    const { id } = await comment(documentId, "Saved again");
    const { schema } = database;
    const { eq } = await import("drizzle-orm");
    const { readDocumentCommentRows, saveDocumentComments } =
      await import("../server/lib/document-comment-store.js");
    await database
      .getDb()
      .delete(schema.documentComments)
      .where(eq(schema.documentComments.id, id));
    const saved = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const saving = database.getDb().transaction(async (tx) => {
      await saveDocumentComments(
        tx,
        documentId,
        await readDocumentCommentRows(tx, { documentId, ids: [id] }, "wait"),
      );
      saved.resolve();
      await release.promise;
    });
    await saved.promise;
    const copying = mirror.copyDocumentComments(documentId);
    try {
      await untilBlocked("agent_review_comments", copying);
    } finally {
      release.resolve();
      await saving;
    }

    expect(await copying).toEqual({ comments: 0, differences: [] });
    expect(await fixture.commentCopyDifferences(documentId)).toEqual([]);
  });

  it("keeps what an earlier release changes about a comment while someone edits it", async () => {
    const documentId = await createPage();
    const { id } = await comment(documentId, "Before");
    const { schema } = database;
    const { eq } = await import("drizzle-orm");
    const { mirrorReviewComments } = await import("@agent-native/core/review");
    const held = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const resolving = database.getDb().transaction(async (tx) => {
      const rows = await tx
        .update(schema.documentComments)
        .set({ resolved: 1 })
        .where(eq(schema.documentComments.id, id))
        .returning();
      held.resolve();
      await release.promise;
      const resource = await mirror.documentReviewResource(tx, documentId);
      if (!resource) throw new Error("The test's Page is gone");
      await mirrorReviewComments(
        resource,
        rows.map((row) => mirror.documentCommentCopy(row, [])),
      );
    });
    await held.promise;
    const editing = as(OWNER, () =>
      updateComment.run({ id, content: "After" }, ctxFor(OWNER)),
    );
    try {
      await untilBlocked("document_comments", editing);
    } finally {
      release.resolve();
      await resolving;
    }
    await editing;

    expect(await fixture.kitComment(id)).toMatchObject({
      status: "resolved",
      body: "After",
    });
    expect(await fixture.commentCopyDifferences(documentId)).toEqual([]);
  });

  it("fails rather than waits for a comment someone is changing", async () => {
    const documentId = await createPage();
    const { id } = await comment(documentId, "Being changed");
    const { schema } = database;
    const { eq } = await import("drizzle-orm");
    const held = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const changing = database.getDb().transaction(async (tx) => {
      await tx
        .select({ id: schema.documentComments.id })
        .from(schema.documentComments)
        .where(eq(schema.documentComments.id, id))
        .for("update");
      held.resolve();
      await release.promise;
    });
    await held.promise;
    try {
      await expect(mirror.copyDocumentComments(documentId)).rejects.toThrow();
    } finally {
      release.resolve();
      await changing;
    }
  });
});
