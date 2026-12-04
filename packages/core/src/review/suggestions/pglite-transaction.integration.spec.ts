import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { eq } from "drizzle-orm";
import { pgTable, text } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  closeDbExec,
  createDbExec,
  getDbExec,
  type DbExec,
} from "../../db/client.js";
import { createGetDb } from "../../db/create-get-db.js";
import { resolveAccess } from "../../sharing/access.js";
import { registerShareableResource } from "../../sharing/registry.js";
import { createSharesTable, ownableColumns } from "../../sharing/schema.js";
import { registerReviewableResource } from "../registry.js";
import {
  __resetReviewInitForTests,
  ensureReviewTables,
  insertReviewComment,
  queryReviewComments,
} from "../store.js";
import {
  createResourceSuggestionProposal,
  decideResourceSuggestionProposal,
  decideResourceSuggestion,
  reopenResourceSuggestion,
  updateResourceSuggestion,
} from "./actions.js";
import {
  __resetSuggestionAdaptersForTests,
  registerSuggestionAdapter,
} from "./registry.js";
import {
  __resetSuggestionTablesForTests,
  ensureSuggestionTables,
  getDecision,
  getSuggestion,
  insertSuggestion,
  listSuggestions,
  getProposalCreation,
  recordProposalCreation,
} from "./store.js";

const resources = pgTable("pglite_review_resources", {
  id: text("id").primaryKey(),
  body: text("body").notNull(),
  ...ownableColumns(),
});
const resourceShares = createSharesTable("pglite_review_resource_shares");
const getDb = createGetDb({ resources, resourceShares });

const resourceType = "pglite-review-transaction-resource";
const resourceId = "resource-1";
const ownerEmail = "owner@example.com";
const baseRevision = "revision-1";
const originalOperation = {
  ordinal: 0,
  kind: "replace_text",
  targetId: "body",
  before: { markdown: "Before" },
  after: { markdown: "After" },
  schemaVersion: 1,
};

let previousDatabaseUrl: string | undefined;
let independentClientsDirectory: string | undefined;
const coordinatedApplies: string[][] = [];
const appliedPlacements: unknown[] = [];
const reopenableApplies: boolean[] = [];

beforeAll(async () => {
  previousDatabaseUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "pglite:memory";
  await closeDbExec();

  const db = getDbExec();
  await db.execute(`CREATE TABLE pglite_review_resources (
    id TEXT PRIMARY KEY,
    body TEXT NOT NULL,
    owner_email TEXT,
    org_id TEXT,
    visibility TEXT NOT NULL DEFAULT 'private'
  )`);
  await db.execute(`CREATE TABLE pglite_review_resource_shares (
    id TEXT PRIMARY KEY,
    resource_id TEXT NOT NULL,
    principal_type TEXT NOT NULL,
    principal_id TEXT NOT NULL,
    role TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`);
  await db.execute({
    sql: "INSERT INTO pglite_review_resources (id,body,owner_email,org_id,visibility) VALUES (?,?,?,?,?)",
    args: [resourceId, "Before", ownerEmail, null, "private"],
  });

  registerShareableResource({
    type: resourceType,
    resourceTable: resources,
    sharesTable: resourceShares,
    displayName: "PGlite review transaction resource",
    getDb,
  });
  __resetSuggestionAdaptersForTests();
  registerSuggestionAdapter({
    kind: "pglite-review-transaction-adapter",
    version: 1,
    validateProposal: ({ operations }) => operations,
    apply: async ({
      operations,
      resourceId: targetId,
      transaction,
      placement,
    }) => {
      appliedPlacements.push(placement);
      const after = operations[0]?.after as { markdown?: unknown } | undefined;
      if (typeof after?.markdown !== "string") {
        throw new Error("Test suggestion is missing after.markdown");
      }
      if (after.markdown === "__fail__")
        throw new Error("Adapter rejected member");
      await transaction.execute({
        sql: "UPDATE pglite_review_resources SET body = ? WHERE id = ?",
        args: [after.markdown, targetId],
      });
    },
  });
  // Writes the resource in its own transaction and runs the decision in it,
  // recording which suggestions the decision applied.
  registerSuggestionAdapter({
    kind: "pglite-review-coordinated-adapter",
    version: 1,
    validateProposal: ({ operations }) => operations,
    coordinateDecision: (context, run) =>
      getDbExec().transaction!(async (tx) => {
        await tx.execute({
          sql: "UPDATE pglite_review_resources SET body = ? WHERE id = ?",
          args: ["Coordinated write", context.resourceId],
        });
        const applied: string[] = [];
        const result = await run(applied, { transaction: tx });
        coordinatedApplies.push(applied);
        return result;
      }),
    apply: async ({ suggestion, operations, coordination }) => {
      const after = operations[0]?.after as { markdown?: unknown } | undefined;
      if (after?.markdown === "__fail__")
        throw new Error("Adapter rejected member");
      (coordination as string[]).push(suggestion.id);
    },
  });
  registerSuggestionAdapter({
    kind: "pglite-review-reopenable-adapter",
    version: 1,
    validateProposal: ({ operations }) => operations,
    reopenOperations: ({ suggestion }) =>
      suggestion.operations.map((operation) => ({
        ...operation,
        before: operation.after,
        after: operation.before,
      })),
    apply: async ({
      operations,
      resourceId: targetId,
      transaction,
      reopening,
    }) => {
      reopenableApplies.push(reopening === true);
      const { before, after } = operations[0] as unknown as {
        before: { markdown: string };
        after: { markdown: string };
      };
      const updated = await (transaction as DbExec).execute({
        sql: "UPDATE pglite_review_resources SET body = ? WHERE id = ? AND body = ?",
        args: [after.markdown, targetId, before.markdown],
      });
      if (updated.rowsAffected !== 1)
        throw Object.assign(new Error("The words changed"), {
          name: "SuggestionStaleError",
        });
    },
  });
  __resetSuggestionTablesForTests();
  __resetReviewInitForTests();
  await ensureSuggestionTables();
  await ensureReviewTables();
});

afterAll(async () => {
  await closeDbExec();
  if (independentClientsDirectory) {
    await rm(independentClientsDirectory, { recursive: true, force: true });
  }
  if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousDatabaseUrl;
});

describe("suggestion actions on native PGlite transactions", () => {
  it("rechecks proposal creation access in the transaction", async () => {
    const type = "pglite-review-transaction-revoked-resource";
    registerReviewableResource({
      type,
      resolveAccess: (_id, ctx) => ({
        role: ctx?.transaction ? "viewer" : "commenter",
        ownerEmail,
        visibility: "private",
      }),
    });
    const idempotencyKey = `proposal-revoked-${globalThis.crypto.randomUUID()}`;
    await expect(
      createResourceSuggestionProposal.run(
        {
          resourceType: type,
          resourceId,
          adapterKind: "pglite-review-transaction-adapter",
          baseRevision,
          summary: "Revoked edit",
          idempotencyKey,
          suggestions: [{ summary: "Edit", operations: [originalOperation] }],
        },
        { userEmail: ownerEmail },
      ),
    ).rejects.toThrow(`Not allowed to access ${type}:${resourceId}`);
    expect(await getProposalCreation(getDbExec(), idempotencyKey)).toBeNull();
    expect(await listSuggestions(type, resourceId)).toEqual([]);
  });
  it("amends, decides, and releases the client for an ordinary read", async () => {
    const suggestion = await insertSuggestion({
      resourceType,
      resourceId,
      adapterKind: "pglite-review-transaction-adapter",
      adapterVersion: 1,
      threadId: "review-thread-1",
      authorEmail: ownerEmail,
      actorKind: "human",
      baseRevision,
      status: "pending",
      summary: "Original suggestion",
      ownerEmail,
      orgId: null,
      visibility: "private",
      metadata: null,
      operations: [originalOperation],
    });
    await insertReviewComment({
      resourceType,
      resourceId,
      threadId: suggestion.threadId,
      targetId: suggestion.id,
      body: suggestion.summary,
      authorEmail: ownerEmail,
      ownerEmail,
    });

    const amended = await updateResourceSuggestion.run(
      {
        id: suggestion.id,
        observedRevision: 1,
        idempotencyKey: "amend-native-pglite",
        summary: "Amended suggestion",
        operations: [
          {
            ...originalOperation,
            after: { markdown: "Amended" },
          },
        ],
      },
      { userEmail: ownerEmail },
    );
    expect(amended.revision).toBe(2);

    const decided = await decideResourceSuggestion.run(
      {
        id: suggestion.id,
        decision: "rejected",
        idempotencyKey: "decide-native-pglite",
        observedBase: baseRevision,
        observedRevision: 2,
      },
      { userEmail: ownerEmail },
    );
    expect(decided.decision.outcome).toBe("rejected");

    const ordinaryRead = await listSuggestions(resourceType, resourceId);
    expect(ordinaryRead).toHaveLength(1);
    expect(ordinaryRead[0]).toMatchObject({
      id: suggestion.id,
      revision: 2,
      status: "rejected",
      summary: "Amended suggestion",
    });
    expect(
      await queryReviewComments({
        resourceType,
        resourceId,
        scope: { userEmail: ownerEmail },
        includeResolved: true,
      }),
    ).toMatchObject([{ threadId: suggestion.threadId, status: "resolved" }]);
  });

  it("keeps an unrelated async read outside a rolling-back transaction", async () => {
    let startOutsideRead!: () => void;
    const start = new Promise<void>((resolve) => {
      startOutsideRead = resolve;
    });
    const outsideRead = new Promise<string>((resolve, reject) => {
      setTimeout(() => {
        void start
          .then(async () => {
            const [row] = await getDb()
              .select({ body: resources.body })
              .from(resources)
              .where(eq(resources.id, resourceId));
            resolve(row!.body);
          })
          .catch(reject);
      }, 0);
    });

    await expect(
      getDbExec().transaction!(async (tx) => {
        await tx.execute({
          sql: "UPDATE pglite_review_resources SET body = ? WHERE id = ?",
          args: ["Uncommitted", resourceId],
        });
        startOutsideRead();
        await new Promise((resolve) => setTimeout(resolve, 20));
        throw new Error("roll back test");
      }),
    ).rejects.toThrow("roll back test");

    expect(await outsideRead).toBe("Before");
  });

  it("reads uncommitted access state on the transaction and rolls it back", async () => {
    const temporaryOwner = "temporary-owner@example.com";
    await expect(
      getDbExec().transaction!(async (tx) => {
        await tx.execute({
          sql: "UPDATE pglite_review_resources SET owner_email = ? WHERE id = ?",
          args: [temporaryOwner, resourceId],
        });
        await expect(
          resolveAccess(resourceType, resourceId, {
            userEmail: temporaryOwner,
          }),
        ).resolves.toMatchObject({ role: "owner" });
        throw new Error("roll back access test");
      }),
    ).rejects.toThrow("roll back access test");

    await expect(
      resolveAccess(resourceType, resourceId, { userEmail: ownerEmail }),
    ).resolves.toMatchObject({ role: "owner" });
    await expect(
      resolveAccess(resourceType, resourceId, { userEmail: temporaryOwner }),
    ).resolves.toBeNull();
  });

  it("routes a fresh global DbExec read through the transaction", async () => {
    await expect(
      getDbExec().transaction!(async (tx) => {
        await tx.execute({
          sql: "UPDATE pglite_review_resources SET body = ? WHERE id = ?",
          args: ["Visible only in transaction", resourceId],
        });
        const row = (
          await getDbExec().execute({
            sql: "SELECT body FROM pglite_review_resources WHERE id = ?",
            args: [resourceId],
          })
        ).rows[0];
        expect(row?.body).toBe("Visible only in transaction");
        throw new Error("roll back global DbExec test");
      }),
    ).rejects.toThrow("roll back global DbExec test");

    const row = (
      await getDbExec().execute({
        sql: "SELECT body FROM pglite_review_resources WHERE id = ?",
        args: [resourceId],
      })
    ).rows[0];
    expect(row?.body).toBe("Before");
  });

  it("accepts through an adapter that writes on the same transaction", async () => {
    const suggestion = await insertSuggestion({
      resourceType,
      resourceId,
      adapterKind: "pglite-review-transaction-adapter",
      adapterVersion: 1,
      threadId: "review-thread-accepted",
      authorEmail: ownerEmail,
      actorKind: "human",
      baseRevision,
      status: "pending",
      summary: "Accepted suggestion",
      ownerEmail,
      orgId: null,
      visibility: "private",
      metadata: null,
      operations: [originalOperation],
    });
    await insertReviewComment({
      resourceType,
      resourceId,
      threadId: suggestion.threadId,
      targetId: suggestion.id,
      body: suggestion.summary,
      authorEmail: ownerEmail,
      ownerEmail,
    });

    const decided = await decideResourceSuggestion.run(
      {
        id: suggestion.id,
        decision: "accepted",
        idempotencyKey: "accept-native-pglite",
        observedBase: baseRevision,
        observedRevision: 1,
        placement: { shownAt: "editor" },
      },
      { userEmail: ownerEmail },
    );
    expect(decided.decision.outcome).toBe("accepted");
    expect(appliedPlacements.at(-1)).toEqual({ shownAt: "editor" });

    const [resource] = await getDb()
      .select({ body: resources.body })
      .from(resources)
      .where(eq(resources.id, resourceId));
    expect(resource?.body).toBe("After");
  });

  it("fails nested global transactions explicitly", async () => {
    await expect(
      getDbExec().transaction!(async () =>
        getDbExec().transaction!(async () => undefined),
      ),
    ).rejects.toThrow("Nested PGlite transactions are not supported");
  });

  it("keeps nested transactions on two PGlite databases isolated", async () => {
    independentClientsDirectory = await mkdtemp(
      join(tmpdir(), "agent-native-pglite-routing-"),
    );
    const firstUrl = `pglite:${join(independentClientsDirectory, "first")}`;
    const secondUrl = `pglite:${join(independentClientsDirectory, "second")}`;
    const first = await createDbExec({ url: firstUrl });
    const second = await createDbExec({ url: secondUrl });
    await first.execute(
      "CREATE TABLE scoped_values (id TEXT PRIMARY KEY, value TEXT NOT NULL)",
    );
    await second.execute(
      "CREATE TABLE scoped_values (id TEXT PRIMARY KEY, value TEXT NOT NULL)",
    );
    await first.execute({
      sql: "INSERT INTO scoped_values (id,value) VALUES (?,?)",
      args: ["row", "first-before"],
    });
    await second.execute({
      sql: "INSERT INTO scoped_values (id,value) VALUES (?,?)",
      args: ["row", "second-before"],
    });

    await expect(
      first.transaction!(async (firstTx) => {
        await firstTx.execute({
          sql: "UPDATE scoped_values SET value = ? WHERE id = ?",
          args: ["first-uncommitted", "row"],
        });
        await second.transaction!(async (secondTx) => {
          expect(
            (
              await first.execute({
                sql: "SELECT value FROM scoped_values WHERE id = ?",
                args: ["row"],
              })
            ).rows[0]?.value,
          ).toBe("first-uncommitted");
          expect(
            (
              await secondTx.execute({
                sql: "SELECT value FROM scoped_values WHERE id = ?",
                args: ["row"],
              })
            ).rows[0]?.value,
          ).toBe("second-before");
          await secondTx.execute({
            sql: "UPDATE scoped_values SET value = ? WHERE id = ?",
            args: ["second-committed", "row"],
          });
          await expect(
            first.transaction!(async () => undefined),
          ).rejects.toThrow("Nested PGlite transactions are not supported");
        });
        expect(
          (
            await first.execute({
              sql: "SELECT value FROM scoped_values WHERE id = ?",
              args: ["row"],
            })
          ).rows[0]?.value,
        ).toBe("first-uncommitted");
        throw new Error("roll back first database");
      }),
    ).rejects.toThrow("roll back first database");

    expect(
      (
        await first.execute({
          sql: "SELECT value FROM scoped_values WHERE id = ?",
          args: ["row"],
        })
      ).rows[0]?.value,
    ).toBe("first-before");
    expect(
      (
        await second.execute({
          sql: "SELECT value FROM scoped_values WHERE id = ?",
          args: ["row"],
        })
      ).rows[0]?.value,
    ).toBe("second-committed");
  }, 15_000);
  it("decides an exact proposal member set atomically and replays the decision", async () => {
    const key = `proposal-create-${globalThis.crypto.randomUUID()}`;
    const created = await createResourceSuggestionProposal.run(
      {
        resourceType,
        resourceId,
        adapterKind: "pglite-review-transaction-adapter",
        baseRevision,
        summary: "Two edits",
        idempotencyKey: key,
        suggestions: [
          {
            summary: "First",
            operations: [
              { ...originalOperation, after: { markdown: "First" } },
            ],
          },
          {
            summary: "Second",
            operations: [
              { ...originalOperation, after: { markdown: "Second" } },
            ],
          },
        ],
      },
      { userEmail: ownerEmail },
    );
    expect(created.suggestions).toHaveLength(2);
    const originalReceipt = await getProposalCreation(getDbExec(), key);
    expect(originalReceipt?.suggestionIds).toEqual(
      created.suggestions.map((suggestion) => suggestion.id),
    );
    expect(
      await recordProposalCreation(
        getDbExec(),
        key,
        created.proposal.id,
        ownerEmail,
        "human",
        originalReceipt!.requestHash,
        ["competing-suggestion"],
      ),
    ).toBe(false);
    expect(
      (await getProposalCreation(getDbExec(), key))?.suggestionIds,
    ).toEqual(originalReceipt?.suggestionIds);
    expect(
      created.suggestions.every(
        (suggestion) => suggestion.proposalId === created.proposal.id,
      ),
    ).toBe(true);
    const members = created.suggestions.map((suggestion, index) => ({
      id: suggestion.id,
      observedRevision: suggestion.revision,
      observedBase: suggestion.baseRevision,
      placement: { shownAt: index },
    }));
    const decisionKey = `proposal-decision-${globalThis.crypto.randomUUID()}`;
    await expect(
      decideResourceSuggestionProposal.run(
        {
          proposalId: created.proposal.id,
          decision: "accepted",
          idempotencyKey: decisionKey,
          members: [{ ...members[0]!, observedRevision: 999 }, members[1]!],
        },
        { userEmail: ownerEmail },
      ),
    ).rejects.toThrow("proposal member changed");
    expect(
      (await listSuggestions(resourceType, resourceId))
        .filter((suggestion) => suggestion.proposalId === created.proposal.id)
        .map((suggestion) => suggestion.status),
    ).toEqual(["pending", "pending"]);
    const appended = await createResourceSuggestionProposal.run(
      {
        resourceType,
        resourceId,
        adapterKind: "pglite-review-transaction-adapter",
        baseRevision,
        summary: "Two edits",
        proposalId: created.proposal.id,
        idempotencyKey: `proposal-append-${globalThis.crypto.randomUUID()}`,
        suggestions: [
          { summary: "Later edit", operations: [originalOperation] },
        ],
      },
      { userEmail: ownerEmail },
    );
    expect(appended.proposal.id).toBe(created.proposal.id);
    const decided = await decideResourceSuggestionProposal.run(
      {
        proposalId: created.proposal.id,
        decision: "accepted",
        idempotencyKey: decisionKey,
        members,
      },
      { userEmail: ownerEmail },
    );
    expect(decided.suggestions.map((suggestion) => suggestion.status)).toEqual([
      "accepted",
      "accepted",
    ]);
    // Each member's placement reaches the adapter with that member.
    expect(appliedPlacements.slice(-2)).toEqual([
      { shownAt: 0 },
      { shownAt: 1 },
    ]);
    // A retry from an editor that shows the words elsewhere is the same
    // decision.
    const replay = await decideResourceSuggestionProposal.run(
      {
        proposalId: created.proposal.id,
        decision: "accepted",
        idempotencyKey: decisionKey,
        members: members.map((member) => ({
          ...member,
          placement: { shownAt: 9 },
        })),
      },
      { userEmail: ownerEmail },
    );
    expect(replay.suggestions.map((suggestion) => suggestion.id)).toEqual(
      created.suggestions.map((suggestion) => suggestion.id),
    );
    expect((await getSuggestion(appended.suggestions[0]!.id))?.status).toBe(
      "pending",
    );
    const [resource] = await getDb()
      .select({ body: resources.body })
      .from(resources)
      .where(eq(resources.id, resourceId));
    expect(resource?.body).toBe("Second");
    await getDbExec().execute({
      sql: "UPDATE pglite_review_resources SET body = ? WHERE id = ?",
      args: ["Before", resourceId],
    });
  });
  it("rolls back an earlier canonical write when a later member fails", async () => {
    const created = await createResourceSuggestionProposal.run(
      {
        resourceType,
        resourceId,
        adapterKind: "pglite-review-transaction-adapter",
        baseRevision,
        summary: "Rollback edits",
        idempotencyKey: `proposal-rollback-create-${globalThis.crypto.randomUUID()}`,
        suggestions: [
          {
            summary: "First",
            operations: [
              { ...originalOperation, after: { markdown: "Temporary" } },
            ],
          },
          {
            summary: "Second",
            operations: [
              { ...originalOperation, after: { markdown: "__fail__" } },
            ],
          },
        ],
      },
      { userEmail: ownerEmail },
    );
    const before = (
      await getDb()
        .select({ body: resources.body })
        .from(resources)
        .where(eq(resources.id, resourceId))
    )[0]!.body;
    await expect(
      decideResourceSuggestionProposal.run(
        {
          proposalId: created.proposal.id,
          decision: "accepted",
          idempotencyKey: `proposal-rollback-decide-${globalThis.crypto.randomUUID()}`,
          members: created.suggestions.map((suggestion) => ({
            id: suggestion.id,
            observedRevision: suggestion.revision,
            observedBase: suggestion.baseRevision,
          })),
        },
        { userEmail: ownerEmail },
      ),
    ).rejects.toThrow("Adapter rejected member");
    const after = (
      await getDb()
        .select({ body: resources.body })
        .from(resources)
        .where(eq(resources.id, resourceId))
    )[0]!.body;
    expect(after).toBe(before);
    expect(
      (await listSuggestions(resourceType, resourceId))
        .filter((suggestion) => suggestion.proposalId === created.proposal.id)
        .map((suggestion) => suggestion.status),
    ).toEqual(["pending", "pending"]);
  });

  async function coordinatedResource(body: string) {
    const id = `coordinated-${globalThis.crypto.randomUUID()}`;
    await getDbExec().execute({
      sql: "INSERT INTO pglite_review_resources (id,body,owner_email,org_id,visibility) VALUES (?,?,?,?,?)",
      args: [id, body, ownerEmail, null, "private"],
    });
    return id;
  }

  async function bodyOf(id: string) {
    return (
      await getDb()
        .select({ body: resources.body })
        .from(resources)
        .where(eq(resources.id, id))
    )[0]!.body;
  }

  it("decides in the adapter's transaction and replays without applying", async () => {
    const id = await coordinatedResource("Before");
    const suggestion = await insertSuggestion({
      resourceType,
      resourceId: id,
      adapterKind: "pglite-review-coordinated-adapter",
      adapterVersion: 1,
      threadId: `review-thread-${id}`,
      authorEmail: ownerEmail,
      actorKind: "human",
      baseRevision,
      status: "pending",
      summary: "Coordinated suggestion",
      ownerEmail,
      orgId: null,
      visibility: "private",
      metadata: null,
      operations: [originalOperation],
    });
    const accept = () =>
      decideResourceSuggestion.run(
        {
          id: suggestion.id,
          decision: "accepted",
          idempotencyKey: `coordinated-accept-${id}`,
          observedBase: baseRevision,
          observedRevision: 1,
        },
        { userEmail: ownerEmail },
      );
    coordinatedApplies.length = 0;

    expect((await accept()).suggestion.status).toBe("accepted");
    expect(await bodyOf(id)).toBe("Coordinated write");
    // The replay commits the adapter's write too, but applies nothing.
    expect((await accept()).decision.outcome).toBe("accepted");
    expect(coordinatedApplies).toEqual([[suggestion.id], []]);
  });

  it("rolls the adapter's write back with a failed proposal decision", async () => {
    const id = await coordinatedResource("Before");
    const created = await createResourceSuggestionProposal.run(
      {
        resourceType,
        resourceId: id,
        adapterKind: "pglite-review-coordinated-adapter",
        baseRevision,
        summary: "Coordinated edits",
        idempotencyKey: `coordinated-create-${id}`,
        suggestions: [
          { summary: "First", operations: [originalOperation] },
          {
            summary: "Second",
            operations: [
              { ...originalOperation, after: { markdown: "__fail__" } },
            ],
          },
        ],
      },
      { userEmail: ownerEmail },
    );
    await expect(
      decideResourceSuggestionProposal.run(
        {
          proposalId: created.proposal.id,
          decision: "accepted",
          idempotencyKey: `coordinated-decide-${id}`,
          members: created.suggestions.map((member) => ({
            id: member.id,
            observedRevision: member.revision,
            observedBase: member.baseRevision,
          })),
        },
        { userEmail: ownerEmail },
      ),
    ).rejects.toThrow("Adapter rejected member");
    expect(await bodyOf(id)).toBe("Before");
    expect(
      (await listSuggestions(resourceType, id)).map((member) => member.status),
    ).toEqual(["pending", "pending"]);
  });

  async function acceptedSuggestion(adapterKind: string) {
    const id = await coordinatedResource("Before");
    const suggestion = await insertSuggestion({
      resourceType,
      resourceId: id,
      adapterKind,
      adapterVersion: 1,
      threadId: `review-thread-${id}`,
      authorEmail: ownerEmail,
      actorKind: "human",
      baseRevision,
      status: "pending",
      summary: "Reopenable suggestion",
      ownerEmail,
      orgId: null,
      visibility: "private",
      metadata: null,
      operations: [originalOperation],
    });
    await insertReviewComment({
      resourceType,
      resourceId: id,
      threadId: suggestion.threadId,
      targetId: suggestion.id,
      body: suggestion.summary,
      authorEmail: ownerEmail,
      ownerEmail,
    });
    const accepted = await decideResourceSuggestion.run(
      {
        id: suggestion.id,
        decision: "accepted",
        idempotencyKey: `accept-${id}`,
        observedBase: baseRevision,
        observedRevision: 1,
      },
      { userEmail: ownerEmail },
    );
    expect(accepted.suggestion.status).toBe("accepted");
    expect(await bodyOf(id)).toBe("After");
    return { id, suggestion };
  }

  async function threadStatus(id: string, threadId: string) {
    const comments = await queryReviewComments({
      resourceType,
      resourceId: id,
      scope: { userEmail: ownerEmail },
      includeResolved: true,
    });
    return comments.find((comment) => comment.threadId === threadId)?.status;
  }

  const reopen = (id: string, idempotencyKey: string, userEmail = ownerEmail) =>
    reopenResourceSuggestion.run({ id, idempotencyKey }, { userEmail });

  it("puts an accepted suggestion's words back, makes it pending, and opens its thread", async () => {
    const { id, suggestion } = await acceptedSuggestion(
      "pglite-review-reopenable-adapter",
    );
    expect(await threadStatus(id, suggestion.threadId)).toBe("resolved");
    reopenableApplies.length = 0;

    const reopened = await reopen(suggestion.id, `reopen-${id}`);
    expect(reopened.suggestion).toMatchObject({
      status: "pending",
      revision: suggestion.revision + 1,
    });
    expect(reopened.decision).toMatchObject({
      decision: "reopened",
      reviewer: ownerEmail,
    });
    expect(await bodyOf(id)).toBe("Before");
    expect(await threadStatus(id, suggestion.threadId)).toBe("open");
    expect(reopenableApplies).toEqual([true]);

    expect(
      (await reopen(suggestion.id, `reopen-${id}`)).suggestion.status,
    ).toBe("pending");
    expect(reopenableApplies).toEqual([true]);
    await expect(
      reopen(suggestion.id, `reopen-again-${id}`),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_not_accepted",
    });
  });

  it("refuses a retry of the undone accept, accepts the reopened revision under a new key, and undoes only the accept the caller saw", async () => {
    const { id, suggestion } = await acceptedSuggestion(
      "pglite-review-reopenable-adapter",
    );
    const reopened = (await reopen(suggestion.id, `reopen-${id}`)).suggestion;
    const accept = (idempotencyKey: string, observedRevision: number) =>
      decideResourceSuggestion.run(
        {
          id: suggestion.id,
          decision: "accepted",
          idempotencyKey,
          observedBase: baseRevision,
          observedRevision,
        },
        { userEmail: ownerEmail },
      );

    for (const [idempotencyKey, observedRevision] of [
      [`accept-${id}`, suggestion.revision],
      [`accept-again-${id}`, suggestion.revision],
    ] as const) {
      await expect(
        accept(idempotencyKey, observedRevision),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: "suggestion_conflict",
      });
    }
    expect((await getSuggestion(suggestion.id))?.status).toBe("pending");
    expect(await bodyOf(id)).toBe("Before");

    expect(
      (await accept(`accept-again-${id}`, reopened.revision)).suggestion.status,
    ).toBe("accepted");
    expect(await bodyOf(id)).toBe("After");
    expect(await threadStatus(id, suggestion.threadId)).toBe("resolved");

    const reopenSeen = (idempotencyKey: string, observedRevision: number) =>
      reopenResourceSuggestion.run(
        { id: suggestion.id, idempotencyKey, observedRevision },
        { userEmail: ownerEmail },
      );
    await expect(
      reopenSeen(`reopen-first-${id}`, suggestion.revision),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_not_accepted",
    });
    expect((await getSuggestion(suggestion.id))?.status).toBe("accepted");
    expect(await bodyOf(id)).toBe("After");
    expect(
      (await reopenSeen(`reopen-second-${id}`, reopened.revision)).suggestion,
    ).toMatchObject({ status: "pending", revision: reopened.revision + 1 });
    expect(await bodyOf(id)).toBe("Before");
  });

  it("keeps the suggestion accepted when its words changed since", async () => {
    const { id, suggestion } = await acceptedSuggestion(
      "pglite-review-reopenable-adapter",
    );
    await getDbExec().execute({
      sql: "UPDATE pglite_review_resources SET body = ? WHERE id = ?",
      args: ["Edited since", id],
    });

    await expect(reopen(suggestion.id, `reopen-${id}`)).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_stale",
    });
    expect((await getSuggestion(suggestion.id))?.status).toBe("accepted");
    expect(await threadStatus(id, suggestion.threadId)).toBe("resolved");
    expect(await bodyOf(id)).toBe("Edited since");
    expect(await getDecision(getDbExec(), `reopen-${id}`)).toBeNull();
  });

  it("refuses an accept its adapter can't undo, and a reader without edit access", async () => {
    const { id, suggestion } = await acceptedSuggestion(
      "pglite-review-transaction-adapter",
    );
    await expect(reopen(suggestion.id, `reopen-${id}`)).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_reopen_unavailable",
    });
    const reopenable = await acceptedSuggestion(
      "pglite-review-reopenable-adapter",
    );
    await expect(
      reopen(
        reopenable.suggestion.id,
        `reopen-${reopenable.id}`,
        "stranger@example.com",
      ),
    ).rejects.toThrow();
    for (const [resource, accepted] of [
      [id, suggestion],
      [reopenable.id, reopenable.suggestion],
    ] as const) {
      expect((await getSuggestion(accepted.id))?.status).toBe("accepted");
      expect(await bodyOf(resource)).toBe("After");
    }
  });
});
