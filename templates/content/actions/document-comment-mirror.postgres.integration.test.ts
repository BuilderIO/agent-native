import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../server/lib/comment-notifications.js", () => ({
  notifyDocumentComment: vi.fn(async () => ({ status: "no-recipients" })),
}));

const POSTGRES_URL =
  process.env.CONTENT_ROW_MUTATION_POSTGRES_URL ??
  process.env.CONTENT_MIGRATION_POSTGRES_URL;
const OWNER = "mirror-lock-owner@example.test";

let database: typeof import("../server/db/index.js");
let addComment: typeof import("./add-comment.js").default;
let reactToComment: typeof import("./react-to-comment.js").default;

beforeAll(async () => {
  if (!POSTGRES_URL) return;
  if (!new URL(POSTGRES_URL).pathname.toLowerCase().includes("test"))
    throw new Error("The PostgreSQL URL must name an isolated test database.");
  process.env.DATABASE_URL = POSTGRES_URL;
  database = await import("../server/db/index.js");
  await (await import("../server/plugins/db.js")).default(undefined as never);
  addComment = (await import("./add-comment.js")).default;
  reactToComment = (await import("./react-to-comment.js")).default;
}, 180_000);

afterAll(async () => {
  if (POSTGRES_URL) await (await import("@agent-native/core/db")).closeDbExec();
});

const ctxFor = (userEmail: string) => ({
  caller: "frontend" as const,
  userEmail,
});
const as = <T>(userEmail: string, run: () => Promise<T>) =>
  runWithRequestContext({ userEmail, orgScope: "personal" }, run);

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
// oracle-change: Content no longer copies comments from its old table, so the tests of that copy's locking are gone.
describe.skipIf(!POSTGRES_URL)("comments on PostgreSQL", () => {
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
      const { rows } = await getDbExec().execute({
        sql: "SELECT actor_email FROM agent_review_comment_reactions WHERE comment_id = ? ORDER BY actor_email",
        args: [commentId],
      });
      expect(rows.map((row) => row.actor_email)).toEqual(
        active ? [...people].sort() : [],
      );
    }
  });

  it("sees a reply saved while it waited to lock the thread", async () => {
    const documentId = await createPage();
    const { id: root } = await comment(documentId, "Thread");
    const { sql } = await import("drizzle-orm");
    const { readDocumentCommentRows } =
      await import("../server/lib/document-comment-store.js");
    const replyId = crypto.randomUUID();
    const later = new Date(Date.now() + 1_000).toISOString();
    const held = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const replying = database.getDb().transaction(async (tx) => {
      await tx.execute(
        sql`SELECT id FROM agent_review_comments WHERE id = ${root} FOR UPDATE`,
      );
      await tx.execute(
        sql`INSERT INTO agent_review_comments (id, resource_type, resource_id, thread_id, parent_comment_id, kind, status, body, author_email, created_by, owner_email, org_id, visibility, created_at, updated_at, metadata_json)
            SELECT ${replyId}, resource_type, resource_id, thread_id, id, kind, status, 'A reply', author_email, created_by, owner_email, org_id, visibility, ${later}, ${later}, metadata_json
              FROM agent_review_comments WHERE id = ${root}`,
      );
      held.resolve();
      await release.promise;
    });
    await held.promise;
    const reading = database
      .getDb()
      .transaction((tx) =>
        readDocumentCommentRows(tx, { documentId, threadId: root }, "wait"),
      );
    try {
      await untilBlocked("agent_review_comments", reading);
    } finally {
      release.resolve();
      await replying;
    }

    expect((await reading).map(({ id }) => id)).toEqual([root, replyId]);
  });
});
