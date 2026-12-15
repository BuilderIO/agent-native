import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  loadAwarenessRowsStrict,
  loadYDocState,
} from "@agent-native/core/collab";
import {
  privateMedia,
  privateMediaStore,
} from "@agent-native/core/private-media";
import type { SuggestionOperation } from "@agent-native/core/review";
import { runWithRequestContext } from "@agent-native/core/server";
import {
  prosemirrorJSONToYXmlFragment,
  yDocToProsemirrorJSON,
} from "@tiptap/y-tiptap";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import { createContentEditorStructuralSchema } from "../../shared/content-editor-structural-schema.js";
import { mergeDocumentBodyIntents } from "../../shared/document-intent-merge.js";
import { canonicalizeNfm, docToNfm, nfmToDoc } from "../../shared/nfm.js";
import {
  markdownSuggestionOperations,
  markdownSuggestionOperationsForEditorRevision,
} from "../../shared/suggestion-diff.js";

const TEST_DB_PATH = join(
  tmpdir(),
  `content-suggested-edits-${process.pid}-${Date.now()}.pglite`,
);

type DbModule = typeof import("../db/index.js");
type Adapter =
  typeof import("./suggested-edits.js").contentDocumentSuggestionAdapter;
type DbExec = import("@agent-native/core/db").DbExec;

let getDb: DbModule["getDb"];
let schema: DbModule["schema"];
let getDbExec: typeof import("@agent-native/core/db").getDbExec;
let adapter: Adapter;
let lockSuggestionPage: typeof import("./suggested-edits.js").lockSuggestionPage;
let getDocumentAction: typeof import("../../actions/get-document.js").default;
let updateDocumentAction: typeof import("../../actions/update-document.js").default;
let commentThreadDigest: typeof import("./comment-ai.js").commentThreadDigest;
const previousSyncEventsEnabled =
  process.env.AGENT_NATIVE_SYNC_EVENTS_ENABLE_IN_TESTS;

beforeAll(async () => {
  process.env.AGENT_NATIVE_SYNC_EVENTS_ENABLE_IN_TESTS = "1";
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  getDbExec = (await import("@agent-native/core/db")).getDbExec;
  ({ contentDocumentSuggestionAdapter: adapter, lockSuggestionPage } =
    await import("./suggested-edits.js"));
  getDocumentAction = (await import("../../actions/get-document.js")).default;
  updateDocumentAction = (await import("../../actions/update-document.js"))
    .default;
  commentThreadDigest = (await import("./comment-ai.js")).commentThreadDigest;
  const plugin = (await import("../plugins/db.js")).default;
  await plugin(undefined as never);
  await (await import("../plugins/suggested-edits.js")).default();
  await getDbExec().execute(`CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL, created_at INTEGER NOT NULL,
    identity_authority TEXT, identity_id TEXT
  )`);
  await getDbExec().execute(`CREATE TABLE IF NOT EXISTS org_members (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL, joined_at INTEGER NOT NULL,
    federation_removal_pending_at INTEGER
  )`);
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
  if (previousSyncEventsEnabled === undefined)
    delete process.env.AGENT_NATIVE_SYNC_EVENTS_ENABLE_IN_TESTS;
  else
    process.env.AGENT_NATIVE_SYNC_EVENTS_ENABLE_IN_TESTS =
      previousSyncEventsEnabled;
});

const ownerEmail = "owner@example.com";
let sequence = 0;

async function seedSystemDatabasePage(ordinaryMembershipCount = 0) {
  sequence += 1;
  const suffix = `${sequence}`;
  const documentId = `suggestion-system-page-${suffix}`;
  const databaseDocumentId = `suggestion-system-db-page-${suffix}`;
  const databaseId = `suggestion-system-db-${suffix}`;
  const propertyId = `suggestion-primary-blocks-${suffix}`;
  const now = new Date().toISOString();
  const db = getDb();
  await db.insert(schema.documents).values([
    {
      id: databaseDocumentId,
      title: "Files",
      content: "",
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: documentId,
      title: "Page",
      content: "Before",
      ownerEmail,
      createdAt: now,
      updatedAt: "rev-1",
    },
  ]);
  await db.insert(schema.contentDatabases).values({
    id: databaseId,
    ownerEmail,
    documentId: databaseDocumentId,
    title: "Files",
    systemRole: "files",
    primaryBlocksPropertyId: propertyId,
    blocksSeeded: 1,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.documentPropertyDefinitions).values({
    id: propertyId,
    ownerEmail,
    databaseId,
    name: "Content",
    type: "blocks",
    optionsJson: JSON.stringify({ blocks: { primary: true } }),
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseItems).values({
    id: `suggestion-system-item-${suffix}`,
    ownerEmail,
    databaseId,
    documentId,
    createdAt: now,
    updatedAt: now,
  });
  const ordinaryPropertyIds: string[] = [];
  for (let index = 0; index < ordinaryMembershipCount; index += 1) {
    const ordinaryDatabaseId = `suggestion-ordinary-db-${suffix}-${index}`;
    const ordinaryPropertyId = `suggestion-ordinary-blocks-${suffix}-${index}`;
    ordinaryPropertyIds.push(ordinaryPropertyId);
    await db.insert(schema.documents).values({
      id: `suggestion-ordinary-db-page-${suffix}-${index}`,
      title: "Collection",
      content: "",
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabases).values({
      id: ordinaryDatabaseId,
      ownerEmail,
      documentId: `suggestion-ordinary-db-page-${suffix}-${index}`,
      title: "Collection",
      primaryBlocksPropertyId: ordinaryPropertyId,
      blocksSeeded: 1,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.documentPropertyDefinitions).values({
      id: ordinaryPropertyId,
      ownerEmail,
      databaseId: ordinaryDatabaseId,
      name: "Content",
      type: "blocks",
      optionsJson: JSON.stringify({ blocks: { primary: true } }),
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabaseItems).values({
      id: `suggestion-ordinary-item-${suffix}-${index}`,
      ownerEmail,
      databaseId: ordinaryDatabaseId,
      documentId,
      createdAt: now,
      updatedAt: now,
    });
  }
  return { documentId, databaseDocumentId, propertyId, ordinaryPropertyIds };
}

async function seedMetadataOnlyDatabasePage() {
  sequence += 1;
  const suffix = `${sequence}`;
  const documentId = `suggestion-metadata-page-${suffix}`;
  const databaseId = `suggestion-metadata-db-${suffix}`;
  const now = new Date().toISOString();
  const db = getDb();
  await db.insert(schema.documents).values([
    {
      id: documentId,
      title: "Metadata row",
      content: "Before",
      ownerEmail,
      createdAt: now,
      updatedAt: "rev-1",
    },
    {
      id: `suggestion-metadata-db-page-${suffix}`,
      title: "Collection",
      content: "Before",
      ownerEmail,
      createdAt: now,
      updatedAt: "rev-1",
    },
  ]);
  await db.insert(schema.contentDatabases).values({
    id: databaseId,
    ownerEmail,
    documentId: `suggestion-metadata-db-page-${suffix}`,
    title: "Collection",
    blocksSeeded: 1,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseItems).values({
    id: `suggestion-metadata-item-${suffix}`,
    ownerEmail,
    databaseId,
    documentId,
    createdAt: now,
    updatedAt: now,
  });
  return {
    documentId,
    databaseId,
    databaseDocumentId: `suggestion-metadata-db-page-${suffix}`,
  };
}

const operation = {
  ordinal: 0,
  kind: "replace_text",
  targetId: "body",
  before: { markdown: "Before" },
  after: { markdown: "After" },
  anchor: { from: 0, to: 6, prefix: "", suffix: "" },
  schemaVersion: 1,
} as const;

const contextualOperation = {
  ...operation,
  before: { markdown: "Before", changedText: "Before" },
  after: { markdown: "After", changedText: "After" },
} as const;

function coordination() {
  return {
    ydoc: {
      doc: new Y.Doc(),
      baseVersion: null,
      persist: vi.fn(async () => {}),
    },
    sync: {
      persist: vi.fn(async () => {}),
      isPersisted: () => true,
      publish: vi.fn(),
    },
    heldMembershipIds: undefined as ReadonlySet<string> | undefined,
  };
}

function coordinationReading(markdown: string) {
  const prepared = coordination();
  prosemirrorJSONToYXmlFragment(
    createContentEditorStructuralSchema(),
    nfmToDoc(markdown),
    prepared.ydoc.doc.getXmlFragment("default"),
  );
  return prepared;
}

function liveCopyText(doc: Y.Doc) {
  return docToNfm(
    yDocToProsemirrorJSON(doc, "default") as Parameters<typeof docToNfm>[0],
  );
}

async function seedStandalonePage(documentId: string, updatedAt = "rev-1") {
  await getDb().insert(schema.documents).values({
    id: documentId,
    title: "Standalone Page",
    content: "Before",
    ownerEmail,
    createdAt: new Date().toISOString(),
    updatedAt,
  });
}

function minutesAgo(minutes: number) {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

async function recordSavedVersion(
  documentId: string,
  content: string,
  createdAt: string,
) {
  await getDb()
    .insert(schema.documentVersions)
    .values({
      id: `version-${documentId}-${createdAt}`,
      ownerEmail,
      documentId,
      title: "Standalone Page",
      content,
      checkpointKind: "after",
      createdAt,
    });
}

async function recordLiveCopyChange(documentId: string, at: string) {
  await loadYDocState(documentId);
  await getDbExec().execute({
    sql: "INSERT INTO _collab_docs (doc_id, yjs_state, text_snapshot, version, updated_at) VALUES (?, '', '', 0, ?)",
    args: [documentId, at],
  });
}

async function storedContents(documentId: string) {
  const rows = await getDb()
    .select({ content: schema.documents.content })
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId));
  return rows.map((row) => row.content);
}

function inTransaction(run: (tx: DbExec) => Promise<void>) {
  const exec = getDbExec();
  if (!exec.transaction) throw new Error("This database has no transactions");
  return exec.transaction(run);
}

async function accept(
  documentId: string,
  tx: DbExec,
  baseRevision = "rev-1",
  acceptedOperation: SuggestionOperation = operation,
  prepared = coordination(),
  ctx: Record<string, unknown> = {},
) {
  // The decision locks the Page this way before it applies the suggestion.
  prepared.heldMembershipIds ??= await lockSuggestionPage(tx, documentId);
  const result = await runWithRequestContext({ userEmail: ownerEmail }, () =>
    adapter.apply({
      resourceType: "document",
      resourceId: documentId,
      suggestion: {
        id: `suggestion-${documentId}`,
        revision: 1,
        resourceType: "document",
        resourceId: documentId,
        adapterKind: adapter.kind,
        adapterVersion: 1,
        threadId: `thread-${documentId}`,
        authorEmail: "commenter@example.com",
        actorKind: "human",
        baseRevision,
        status: "pending",
        summary: "Suggest edits",
        ownerEmail,
        orgId: null,
        visibility: "private",
        createdAt: "now",
        updatedAt: "now",
        metadata: null,
        operations: [acceptedOperation],
      },
      operations: [acceptedOperation],
      access: { role: "editor" },
      ctx,
      transaction: tx,
      coordination: prepared,
    }),
  );
  return { prepared, result };
}

describe("Content suggested edits Blocks transaction", () => {
  it("accepts two proposal edits with one prepared Yjs persistence and replays safely", async () => {
    sequence += 1;
    const documentId = `suggestion-proposal-page-${sequence}`;
    const before = "Alpha, beta is good.";
    const after = "Alpha beta is great.";
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: documentId,
      title: "Proposal page",
      content: before,
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    });
    const ctx = { caller: "cli" as const, userEmail: ownerEmail };
    const actions =
      await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal");
    const decisions =
      await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal");
    const run = () =>
      runWithRequestContext({ userEmail: ownerEmail }, async () => {
        const document = await getDocumentAction.run({ id: documentId }, ctx);
        const operations = markdownSuggestionOperations(before, after);
        expect(operations).toHaveLength(2);
        const created = await actions.default.run(
          {
            resourceType: "document",
            resourceId: documentId,
            adapterKind: adapter.kind,
            baseRevision: document.revision,
            summary: "Two edits",
            idempotencyKey: `content-proposal-${documentId}`,
            suggestions: operations.map((part, index) => ({
              summary: `Edit ${index + 1}`,
              operations: [part],
            })),
          },
          ctx,
        );
        const members = created.suggestions.map((suggestion) => ({
          id: suggestion.id,
          observedRevision: suggestion.revision,
          observedBase: suggestion.baseRevision,
        }));
        const request = {
          proposalId: created.proposal.id,
          decision: "accepted" as const,
          idempotencyKey: `content-proposal-decision-${documentId}`,
          members,
        };
        const accepted = await decisions.default.run(request, ctx);
        expect(
          accepted.suggestions.map((suggestion) => suggestion.status),
        ).toEqual(["accepted", "accepted"]);
        const replay = await decisions.default.run(request, ctx);
        expect(replay.suggestions.map((suggestion) => suggestion.id)).toEqual(
          created.suggestions.map((suggestion) => suggestion.id),
        );
        const updated = await getDocumentAction.run({ id: documentId }, ctx);
        expect(updated.content).toBe(after);
        // The whole proposal lands as one Page revision.
        expect(updated.bodyRevision).toBe(1);
      });
    await run();
  });

  it("accepts one unit of a proposal as one Page version and leaves the rest pending", async () => {
    sequence += 1;
    const documentId = `suggestion-unit-page-${sequence}`;
    const before = canonicalizeNfm(
      "Teh team will recieve the files.\n\nBring the draft on Thursday.",
    );
    const after = canonicalizeNfm(
      "The team will receive the files.\n\nBring the draft on Friday.",
    );
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: documentId,
      title: "Unit page",
      content: before,
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    });
    const ctx = { caller: "cli" as const, userEmail: ownerEmail };
    const create =
      await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal");
    const decide =
      await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal");
    await runWithRequestContext({ userEmail: ownerEmail }, async () => {
      const document = await getDocumentAction.run({ id: documentId }, ctx);
      const operations = markdownSuggestionOperations(before, after);
      expect(operations).toHaveLength(3);
      const created = await create.default.run(
        {
          resourceType: "document",
          resourceId: documentId,
          adapterKind: adapter.kind,
          baseRevision: document.revision,
          summary: "Three pieces, two units",
          idempotencyKey: `content-unit-${documentId}`,
          suggestions: operations.map((part, index) => ({
            summary: `Piece ${index + 1}`,
            operations: [part],
          })),
        },
        ctx,
      );
      const [teh = null, recieve = null, thursday = null] = created.suggestions;
      if (!teh || !recieve || !thursday) throw new Error("Three pieces");
      const accepted = await decide.default.run(
        {
          proposalId: created.proposal.id,
          decision: "accepted",
          idempotencyKey: `content-unit-decision-${documentId}`,
          members: [teh, recieve].map((suggestion) => ({
            id: suggestion.id,
            observedRevision: suggestion.revision,
            observedBase: suggestion.baseRevision,
          })),
        },
        ctx,
      );
      expect(accepted.suggestions.map((member) => member.status)).toEqual([
        "accepted",
        "accepted",
      ]);
      const updated = await getDocumentAction.run({ id: documentId }, ctx);
      expect(updated.content).toBe(
        canonicalizeNfm(
          "The team will receive the files.\n\nBring the draft on Thursday.",
        ),
      );
      expect(updated.bodyRevision).toBe(1);
      // One history entry: the Page before the unit, then the Page after it.
      const versions = await getDb()
        .select({ checkpointKind: schema.documentVersions.checkpointKind })
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, documentId));
      expect(versions.map((version) => version.checkpointKind).sort()).toEqual([
        "after",
        "before",
      ]);
      const lookup =
        await import("@agent-native/core/review/suggestions/actions/get-resource-suggestion");
      const rest = await lookup.default.run({ id: thursday.id }, ctx);
      expect(rest.status).toBe("pending");
    });
  });

  it("won't accept what's left of a unit with a stale piece, only reject it", async () => {
    sequence += 1;
    const documentId = `suggestion-stale-unit-page-${sequence}`;
    const before = canonicalizeNfm(
      "Teh team will recieve the files.\n\nBring the draft on Thursday.",
    );
    const after = canonicalizeNfm(
      "The team will receive the files.\n\nBring the draft on Friday.",
    );
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: documentId,
      title: "Stale unit page",
      content: before,
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    });
    const ctx = { caller: "cli" as const, userEmail: ownerEmail };
    const create =
      await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal");
    const decideGroup =
      await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal");
    const decideOne =
      await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion");
    await runWithRequestContext({ userEmail: ownerEmail }, async () => {
      const document = await getDocumentAction.run({ id: documentId }, ctx);
      const created = await create.default.run(
        {
          resourceType: "document",
          resourceId: documentId,
          adapterKind: adapter.kind,
          baseRevision: document.revision,
          summary: "Three pieces, two units",
          idempotencyKey: `content-stale-unit-${documentId}`,
          suggestions: markdownSuggestionOperations(before, after).map(
            (part, index) => ({
              summary: `Piece ${index + 1}`,
              operations: [part],
              metadata: { reviewUnit: index < 2 ? "key:0" : "key:1" },
            }),
          ),
        },
        ctx,
      );
      const [teh = null, recieve = null, thursday = null] = created.suggestions;
      if (!teh || !recieve || !thursday) throw new Error("Three pieces");
      await getDbExec().execute({
        sql: "UPDATE agent_review_suggestions SET status = 'stale' WHERE id = ?",
        args: [teh.id],
      });
      const onThePage = async () =>
        (await getDocumentAction.run({ id: documentId }, ctx)).content;
      const decideMembers = (
        members: (typeof created.suggestions)[number][],
        decision: "accepted" | "rejected",
        key: string,
      ) =>
        decideGroup.default.run(
          {
            proposalId: created.proposal.id,
            decision,
            idempotencyKey: `${key}-${documentId}`,
            members: members.map((suggestion) => ({
              id: suggestion.id,
              observedRevision: suggestion.revision,
              observedBase: suggestion.baseRevision,
            })),
          },
          ctx,
        );

      const refused = { statusCode: 409, errorCode: "suggestion_stale" };
      await expect(
        decideMembers([recieve, thursday], "accepted", "accept-group"),
      ).rejects.toMatchObject(refused);
      await expect(
        decideOne.default.run(
          {
            id: recieve.id,
            decision: "accepted",
            idempotencyKey: `accept-piece-${documentId}`,
            observedBase: recieve.baseRevision,
            observedRevision: recieve.revision,
          },
          ctx,
        ),
      ).rejects.toMatchObject(refused);
      expect(await onThePage()).toBe(before);

      // The other unit isn't affected, and what's left of this one can go.
      const other = await decideMembers([thursday], "accepted", "accept-other");
      expect(other.suggestions.map(({ status }) => status)).toEqual([
        "accepted",
      ]);
      const rest = await decideMembers([recieve], "rejected", "reject-rest");
      expect(rest.suggestions.map(({ status }) => status)).toEqual([
        "rejected",
      ]);
      expect(await onThePage()).toBe(
        canonicalizeNfm(
          "Teh team will recieve the files.\n\nBring the draft on Friday.",
        ),
      );
    });
  });

  it("accepts a unit's pieces only together, and none beside a rejected piece", async () => {
    sequence += 1;
    const documentId = `suggestion-partial-unit-page-${sequence}`;
    const before = canonicalizeNfm(
      "Teh team will recieve the files.\n\nBrign the draft on Thursday.",
    );
    const after = canonicalizeNfm(
      "The team will receive the files.\n\nBring the draft on Friday.",
    );
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: documentId,
      title: "Partial unit page",
      content: before,
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    });
    const ctx = { caller: "cli" as const, userEmail: ownerEmail };
    const create =
      await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal");
    const decideGroup =
      await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal");
    const decideOne =
      await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion");
    await runWithRequestContext({ userEmail: ownerEmail }, async () => {
      const document = await getDocumentAction.run({ id: documentId }, ctx);
      const operations = markdownSuggestionOperations(before, after);
      expect(operations).toHaveLength(4);
      const created = await create.default.run(
        {
          resourceType: "document",
          resourceId: documentId,
          adapterKind: adapter.kind,
          baseRevision: document.revision,
          summary: "Four pieces, two units",
          idempotencyKey: `content-partial-unit-${documentId}`,
          suggestions: operations.map((part, index) => ({
            summary: `Piece ${index + 1}`,
            operations: [part],
            metadata: { reviewUnit: index < 2 ? "key:0" : "key:1" },
          })),
        },
        ctx,
      );
      const [teh = null, recieve = null, brign = null, thursday = null] =
        created.suggestions;
      if (!teh || !recieve || !brign || !thursday)
        throw new Error("Four pieces");
      const onThePage = async () =>
        (await getDocumentAction.run({ id: documentId }, ctx)).content;
      const decidePiece = (
        suggestion: (typeof created.suggestions)[number],
        decision: "accepted" | "rejected",
        key: string,
      ) =>
        decideOne.default.run(
          {
            id: suggestion.id,
            decision,
            idempotencyKey: `${key}-${documentId}`,
            observedBase: suggestion.baseRevision,
            observedRevision: suggestion.revision,
          },
          ctx,
        );
      const decideMembers = (
        members: (typeof created.suggestions)[number][],
        key: string,
      ) =>
        decideGroup.default.run(
          {
            proposalId: created.proposal.id,
            decision: "accepted",
            idempotencyKey: `${key}-${documentId}`,
            members: members.map((suggestion) => ({
              id: suggestion.id,
              observedRevision: suggestion.revision,
              observedBase: suggestion.baseRevision,
            })),
          },
          ctx,
        );

      await expect(
        decidePiece(teh, "accepted", "accept-piece"),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: "suggestion_partial_unit",
        message: expect.stringContaining(`${teh.id}, ${recieve.id}.`),
      });
      await expect(
        decideMembers([teh, brign], "accept-across-units"),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: "suggestion_partial_unit",
      });
      expect(await onThePage()).toBe(before);

      const whole = await decideMembers([teh, recieve], "accept-unit");
      expect(whole.suggestions.map(({ status }) => status)).toEqual([
        "accepted",
        "accepted",
      ]);
      const rejected = await decidePiece(brign, "rejected", "reject-piece");
      expect(rejected.suggestion.status).toBe("rejected");
      await expect(
        decidePiece(thursday, "accepted", "accept-rest"),
      ).rejects.toMatchObject({
        statusCode: 409,
        errorCode: "suggestion_partial_unit",
        message: expect.stringContaining("rejected or withdrawn"),
      });
      expect(await onThePage()).toBe(
        canonicalizeNfm(
          "The team will receive the files.\n\nBrign the draft on Thursday.",
        ),
      );
    });
  });

  it("accepts a 50-edit proposal as one Page version with every edit placed", async () => {
    sequence += 1;
    const documentId = `suggestion-large-proposal-page-${sequence}`;
    const before = canonicalizeNfm(
      Array.from(
        { length: 50 },
        (_, index) =>
          `Paragraph ${index + 1} says the quick brown fox jumps over the lazy dog number ${index + 1}.`,
      ).join("\n\n"),
    );
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: documentId,
      title: "Large proposal page",
      content: before,
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    });
    const ctx = { caller: "cli" as const, userEmail: ownerEmail };
    await runWithRequestContext({ userEmail: ownerEmail }, async () => {
      const document = await getDocumentAction.run({ id: documentId }, ctx);
      // Each edit is saved against the same Page, as an agent's batch is.
      const suggestions = Array.from({ length: 50 }, (_, index) => {
        const from = before.indexOf(`lazy dog number ${index + 1}.`);
        const to = from + "lazy dog".length;
        return {
          summary: `Edit ${index + 1}`,
          operations: [
            {
              ordinal: 0,
              kind: "replace_text",
              targetId: "body",
              schemaVersion: 1,
              before: { markdown: before, changedText: "lazy dog" },
              after: {
                markdown: `${before.slice(0, from)}sleepy cat${before.slice(to)}`,
                changedText: "sleepy cat",
              },
              anchor: {
                from,
                to,
                prefix: before.slice(Math.max(0, from - 32), from),
                suffix: before.slice(to, to + 32),
              },
            },
          ],
        };
      });
      const created = await (
        await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal")
      ).default.run(
        {
          resourceType: "document",
          resourceId: documentId,
          adapterKind: adapter.kind,
          baseRevision: document.revision,
          summary: "Fifty edits",
          idempotencyKey: `content-large-proposal-${documentId}`,
          suggestions,
        },
        ctx,
      );
      const accepted = await (
        await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal")
      ).default.run(
        {
          proposalId: created.proposal.id,
          decision: "accepted",
          idempotencyKey: `content-large-proposal-decision-${documentId}`,
          members: created.suggestions.map((suggestion) => ({
            id: suggestion.id,
            observedRevision: suggestion.revision,
            observedBase: suggestion.baseRevision,
          })),
        },
        ctx,
      );
      expect(accepted.suggestions.map((suggestion) => suggestion.id)).toEqual(
        created.suggestions.map((suggestion) => suggestion.id),
      );
      expect(
        accepted.suggestions.every(
          (suggestion) => suggestion.status === "accepted",
        ),
      ).toBe(true);
      const updated = await getDocumentAction.run({ id: documentId }, ctx);
      expect(updated.content).toBe(before.split("lazy dog").join("sleepy cat"));
      expect(updated.bodyRevision).toBe(1);
      // One history entry: the original Page, then the Page after all 50.
      const versions = await getDb()
        .select({
          checkpointKind: schema.documentVersions.checkpointKind,
          content: schema.documentVersions.content,
        })
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, documentId));
      expect(
        versions
          .map((version) => [version.checkpointKind, version.content])
          .sort(([a], [b]) => String(a).localeCompare(String(b))),
      ).toEqual([
        ["after", updated.content],
        ["before", before],
      ]);
    });
  });

  it("keeps each Blocks paragraph's ID when proposal edits reuse each other's text", async () => {
    const { documentId, propertyId } = await seedSystemDatabasePage();
    const original = "Apple\nBanana";
    const db = getDb();
    await db
      .update(schema.documents)
      .set({ content: original })
      .where(eq(schema.documents.id, documentId));
    const { persistBlocksFieldIdentity } =
      await import("../../actions/_blocks-field-identity.js");
    await persistBlocksFieldIdentity({
      db,
      ownerEmail,
      documentId,
      propertyId,
      previousMarkdown: original,
      markdown: original,
      now: new Date().toISOString(),
    });
    const liveBlocks = async () => {
      const [field] = await db
        .select()
        .from(schema.documentBlockFields)
        .where(eq(schema.documentBlockFields.propertyId, propertyId));
      const blocks = await db
        .select({
          id: schema.documentBlocks.id,
          markdown: schema.documentBlocks.markdown,
          state: schema.documentBlocks.state,
        })
        .from(schema.documentBlocks)
        .where(eq(schema.documentBlocks.fieldId, field!.id))
        .orderBy(schema.documentBlocks.sortIndex);
      return blocks
        .filter((block) => block.state !== "deleted")
        .map(({ id, markdown }) => ({ id, markdown }));
    };
    const [apple, banana] = await liveBlocks();
    expect([apple?.markdown, banana?.markdown]).toEqual(["Apple", "Banana"]);

    const ctx = { caller: "cli" as const, userEmail: ownerEmail };
    await runWithRequestContext({ userEmail: ownerEmail }, async () => {
      const document = await getDocumentAction.run({ id: documentId }, ctx);
      // Both edits are written against the original Page. The second turns
      // Apple into the text that the first one replaces.
      const suggestions = ["Apple\nCherry", "Banana\nBanana"].map((after) => {
        const operations = markdownSuggestionOperations(original, after);
        expect(operations).toHaveLength(1);
        return { summary: after, operations };
      });
      const created = await (
        await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal")
      ).default.run(
        {
          resourceType: "document",
          resourceId: documentId,
          adapterKind: adapter.kind,
          baseRevision: document.revision,
          summary: "Swap fruit",
          idempotencyKey: `content-blocks-proposal-${documentId}`,
          suggestions,
        },
        ctx,
      );
      await (
        await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal")
      ).default.run(
        {
          proposalId: created.proposal.id,
          decision: "accepted",
          idempotencyKey: `content-blocks-proposal-decision-${documentId}`,
          members: created.suggestions.map((suggestion) => ({
            id: suggestion.id,
            observedRevision: suggestion.revision,
            observedBase: suggestion.baseRevision,
          })),
        },
        ctx,
      );
      const updated = await getDocumentAction.run({ id: documentId }, ctx);
      expect(updated.content).toBe("Banana\nCherry");
    });
    // Saved one edit at a time, Apple's paragraph becomes Banana and Banana's
    // becomes Cherry. Matching only the first and last Page would swap them.
    expect(await liveBlocks()).toEqual([
      { id: apple!.id, markdown: "Banana" },
      { id: banana!.id, markdown: "Cherry" },
    ]);
  });

  it("keeps a stale save for review when proposal edits move paragraphs", async () => {
    sequence += 1;
    const documentId = `suggestion-moving-proposal-page-${sequence}`;
    const original = canonicalizeNfm("Alpha\n\nBravo\n\nCharlie\n\nDelta");
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: documentId,
      title: "Moving proposal page",
      content: original,
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    });
    const ctx = { caller: "cli" as const, userEmail: ownerEmail };
    const updated = await runWithRequestContext(
      { userEmail: ownerEmail },
      async () => {
        const document = await getDocumentAction.run({ id: documentId }, ctx);
        // One edit adds a paragraph and another removes one, so the Page keeps
        // its paragraph count while Bravo and Charlie move down.
        const suggestions = [
          "Alpha\n\nInserted\n\nBravo\n\nCharlie\n\nDelta",
          "Alpha\n\nBravo\n\nCharlie",
        ].map((after) => {
          const operations = markdownSuggestionOperations(
            original,
            canonicalizeNfm(after),
          );
          expect(operations).toHaveLength(1);
          return { summary: after, operations };
        });
        const created = await (
          await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal")
        ).default.run(
          {
            resourceType: "document",
            resourceId: documentId,
            adapterKind: adapter.kind,
            baseRevision: document.revision,
            summary: "Move paragraphs",
            idempotencyKey: `content-moving-proposal-${documentId}`,
            suggestions,
          },
          ctx,
        );
        await (
          await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal")
        ).default.run(
          {
            proposalId: created.proposal.id,
            decision: "accepted",
            idempotencyKey: `content-moving-proposal-decision-${documentId}`,
            members: created.suggestions.map((suggestion) => ({
              id: suggestion.id,
              observedRevision: suggestion.revision,
              observedBase: suggestion.baseRevision,
            })),
          },
          ctx,
        );
        return getDocumentAction.run({ id: documentId }, ctx);
      },
    );
    expect(updated.content).toBe(
      canonicalizeNfm("Alpha\n\nInserted\n\nBravo\n\nCharlie"),
    );
    const { readDocumentBodyIntents } =
      await import("./document-body-intents.js");
    // An editor still on the original Page saves a change to Bravo. Bravo now
    // sits one paragraph lower, so merging by position would put the change
    // into Inserted. Saved one edit at a time, this save was kept for review.
    expect(
      mergeDocumentBodyIntents({
        authoredBaseContent: original,
        authoredCandidateContent: canonicalizeNfm(
          "Alpha\n\nBravo, edited\n\nCharlie\n\nDelta",
        ),
        currentContent: updated.content,
        currentRevision: updated.bodyRevision,
        incoming: {
          writerId: "editor:stale-tab",
          operationId: "stale-save",
          authoredBaseRevision: 0,
        },
        priorIntents: await readDocumentBodyIntents({
          db: getDb(),
          ownerEmail,
          documentId,
          afterRevision: 0,
          throughRevision: updated.bodyRevision,
        }),
      }),
    ).toEqual({ status: "preservation-required", reason: "provenance" });
  });

  it("lets a commenter withdraw their own suggestion without touching the Page", async () => {
    sequence += 1;
    const documentId = `suggestion-withdraw-page-${sequence}`;
    const commenterEmail = "commenter@example.com";
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: documentId,
      title: "Withdraw page",
      content: "The quick fox.",
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    });
    await getDb()
      .insert(schema.documentShares)
      .values({
        id: `share-${documentId}`,
        resourceId: documentId,
        principalType: "user",
        principalId: commenterEmail,
        role: "commenter",
        createdBy: ownerEmail,
        createdAt: now,
      });
    const ctx = { caller: "cli" as const, userEmail: commenterEmail };
    const proposals =
      await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal");
    const decisions =
      await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion");
    const lists =
      await import("@agent-native/core/review/suggestions/actions/list-resource-suggestions");

    await runWithRequestContext({ userEmail: commenterEmail }, async () => {
      const document = await getDocumentAction.run({ id: documentId }, ctx);
      const operations = markdownSuggestionOperations(
        "The quick fox.",
        "The slow fox.",
      );
      expect(operations).toHaveLength(1);
      const created = await proposals.default.run(
        {
          resourceType: "document",
          resourceId: documentId,
          adapterKind: adapter.kind,
          baseRevision: document.revision,
          summary: "Suggest edits",
          idempotencyKey: `content-withdraw-${documentId}`,
          suggestions: [
            {
              summary: "Edit",
              operations,
            },
          ],
        },
        ctx,
      );
      const suggestion = created.suggestions[0]!;
      const withdrawn = await decisions.default.run(
        {
          id: suggestion.id,
          decision: "withdrawn",
          idempotencyKey: `withdraw:${suggestion.id}:${suggestion.revision}`,
          observedBase: suggestion.baseRevision,
          observedRevision: suggestion.revision,
        },
        ctx,
      );
      expect(withdrawn.suggestion?.status).toBe("withdrawn");
      const listed = await lists.default.run(
        { resourceType: "document", resourceId: documentId },
        ctx,
      );
      expect(listed.suggestions.map((entry) => entry.status)).toEqual([
        "withdrawn",
      ]);
      const after = await getDocumentAction.run({ id: documentId }, ctx);
      expect(after.content).toBe("The quick fox.");
      expect(after.revision).toBe(document.revision);
    });
  });

  it("rolls back the first Content edit when the second proposal edit conflicts", async () => {
    sequence += 1;
    const documentId = `suggestion-conflict-page-${sequence}`;
    const before = "Alpha, beta is good.";
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: documentId,
      title: "Conflict page",
      content: before,
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    });
    const ctx = { caller: "cli" as const, userEmail: ownerEmail };
    await runWithRequestContext({ userEmail: ownerEmail }, async () => {
      const document = await getDocumentAction.run({ id: documentId }, ctx);
      const first = markdownSuggestionOperations(
        before,
        "Alpha beta is good.",
      )[0]!;
      const second = markdownSuggestionOperations(
        before,
        "Alpha; beta is good.",
      )[0]!;
      const created = await (
        await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal")
      ).default.run(
        {
          resourceType: "document",
          resourceId: documentId,
          adapterKind: adapter.kind,
          baseRevision: document.revision,
          summary: "Conflicting edits",
          idempotencyKey: `content-conflict-${documentId}`,
          suggestions: [
            { summary: "Remove comma", operations: [first] },
            { summary: "Replace comma", operations: [second] },
          ],
        },
        ctx,
      );
      await expect(
        (
          await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal")
        ).default.run(
          {
            proposalId: created.proposal.id,
            decision: "accepted",
            idempotencyKey: `content-conflict-decision-${documentId}`,
            members: created.suggestions.map((suggestion) => ({
              id: suggestion.id,
              observedRevision: suggestion.revision,
              observedBase: suggestion.baseRevision,
            })),
          },
          ctx,
        ),
      ).rejects.toMatchObject({
        message: expect.stringContaining("proposal member is stale"),
        errorCode: "suggestion_stale",
      });
      const unchanged = await getDocumentAction.run({ id: documentId }, ctx);
      expect(unchanged.content).toBe(before);
      expect(unchanged.bodyRevision).toBe(0);
      const listed = await (
        await import("@agent-native/core/review/suggestions/actions/list-resource-suggestions")
      ).default.run({ resourceType: "document", resourceId: documentId }, ctx);
      expect(listed.suggestions.map((suggestion) => suggestion.status)).toEqual(
        ["pending", "pending"],
      );
    });
  });
  it("accepts a standalone Page without a collection membership", async () => {
    sequence += 1;
    const documentId = `suggestion-standalone-page-${sequence}`;
    await getDb().insert(schema.documents).values({
      id: documentId,
      title: "Standalone Page",
      content: "Before",
      ownerEmail,
      createdAt: new Date().toISOString(),
      updatedAt: "rev-1",
    });

    await getDbExec().transaction!(async (tx) => {
      await accept(documentId, tx);
    });

    const [document] = await getDb()
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    expect(document?.content).toBe("After");
  });

  it("keeps typing that never saved when an accept comes after the typist's presence lapsed", async () => {
    sequence += 1;
    const documentId = `suggestion-lapsed-typist-page-${sequence}`;
    await seedStandalonePage(documentId);
    await recordSavedVersion(documentId, "Before", minutesAgo(5));
    await recordLiveCopyChange(documentId, minutesAgo(2));
    await loadAwarenessRowsStrict(documentId);
    await getDbExec().execute({
      sql: "INSERT INTO _collab_awareness (doc_id, client_id, state, last_seen) VALUES (?, ?, ?, ?)",
      args: [documentId, 7, "{}", Date.now() - 120_000],
    });
    const typed = "Before, then words typed that never saved";
    const prepared = coordinationReading(typed);

    await expect(
      inTransaction(async (tx) => {
        await accept(documentId, tx, "rev-1", operation, prepared);
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_conflict",
    });

    expect(liveCopyText(prepared.ydoc.doc)).toBe(typed);
    expect(prepared.ydoc.persist).not.toHaveBeenCalled();
    expect(await storedContents(documentId)).toEqual(["Before"]);
  });

  it("brings a live copy that is behind a save up to the accepted Page", async () => {
    sequence += 1;
    const documentId = `suggestion-saved-live-copy-page-${sequence}`;
    const savedAt = minutesAgo(2);
    await seedStandalonePage(documentId, savedAt);
    await recordLiveCopyChange(documentId, minutesAgo(4));
    await recordSavedVersion(documentId, "Earlier", minutesAgo(3));
    await recordSavedVersion(documentId, "Before", savedAt);
    const prepared = coordinationReading("Earlier");

    await inTransaction(async (tx) => {
      await accept(documentId, tx, savedAt, operation, prepared);
    });

    expect(liveCopyText(prepared.ydoc.doc)).toBe("After");
    expect(await storedContents(documentId)).toEqual(["After"]);
  });

  it("keeps an unsaved edit back to an older version's text", async () => {
    sequence += 1;
    const documentId = `suggestion-edited-back-page-${sequence}`;
    await seedStandalonePage(documentId);
    await recordSavedVersion(documentId, "Earlier", minutesAgo(5));
    await recordSavedVersion(documentId, "Before", minutesAgo(4));
    await recordLiveCopyChange(documentId, minutesAgo(1));
    const prepared = coordinationReading("Earlier");

    await expect(
      inTransaction(async (tx) => {
        await accept(documentId, tx, "rev-1", operation, prepared);
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_conflict",
    });

    expect(liveCopyText(prepared.ydoc.doc)).toBe("Earlier");
    expect(await storedContents(documentId)).toEqual(["Before"]);
  });

  it("keeps an unsaved edit back to text a later write didn't record", async () => {
    sequence += 1;
    const documentId = `suggestion-unrecorded-write-page-${sequence}`;
    const writtenAt = minutesAgo(3);
    await seedStandalonePage(documentId, writtenAt);
    await recordSavedVersion(documentId, "Earlier", minutesAgo(5));
    await recordLiveCopyChange(documentId, minutesAgo(1));
    const prepared = coordinationReading("Earlier");

    await expect(
      inTransaction(async (tx) => {
        await accept(documentId, tx, writtenAt, operation, prepared);
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_conflict",
    });

    expect(liveCopyText(prepared.ydoc.doc)).toBe("Earlier");
    expect(await storedContents(documentId)).toEqual(["Before"]);
  });

  it("doesn't count text a save refused as saved", async () => {
    sequence += 1;
    const documentId = `suggestion-recovery-row-page-${sequence}`;
    await seedStandalonePage(documentId);
    await recordSavedVersion(documentId, "Before", minutesAgo(5));
    await recordLiveCopyChange(documentId, minutesAgo(2));
    await getDb()
      .insert(schema.documentVersions)
      .values({
        id: `recovery-${documentId}`,
        ownerEmail,
        documentId,
        title: "Standalone Page",
        content: "Typed, then refused",
        checkpointKind: "recovery",
        createdAt: minutesAgo(1),
      });
    const prepared = coordinationReading("Typed, then refused");

    await expect(
      inTransaction(async (tx) => {
        await accept(documentId, tx, "rev-1", operation, prepared);
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_conflict",
    });

    expect(liveCopyText(prepared.ydoc.doc)).toBe("Typed, then refused");
    expect(await storedContents(documentId)).toEqual(["Before"]);
  });

  it("binds a private image that an accepted suggestion adds", async () => {
    await privateMediaStore.ready();
    sequence += 1;
    const documentId = `suggestion-private-image-page-${sequence}`;
    const mediaId = "3c9a1f5e-8b2d-4e7a-9f61-0d4c2b7e5a18";
    await getDb().insert(schema.documents).values({
      id: documentId,
      title: "Page with an image",
      content: "Before",
      ownerEmail,
      createdAt: new Date().toISOString(),
      updatedAt: "rev-1",
    });
    await getDb().insert(privateMedia).values({
      id: mediaId,
      ownerEmail,
      mimeType: "image/png",
      size: 3,
      sha256: "0",
      blobHandleJson: "{}",
      createdAt: 0,
    });

    await getDbExec().transaction?.(async (tx) => {
      await accept(
        documentId,
        tx,
        "rev-1",
        {
          ...operation,
          after: {
            markdown: `See the [photo](/api/private-media/${mediaId}).`,
          },
        },
        coordination(),
        { userEmail: ownerEmail },
      );
    });

    const bound = await getDb()
      .select()
      .from(schema.privateMediaReferences)
      .where(
        and(
          eq(schema.privateMediaReferences.documentId, documentId),
          eq(schema.privateMediaReferences.mediaId, mediaId),
        ),
      );
    expect(bound).toHaveLength(1);
  });

  it("honors collection access through a non-active organization", async () => {
    const { documentId, ordinaryPropertyIds } = await seedSystemDatabasePage(1);
    const collaborator = "another-org-member@example.com";
    const organizationId = `suggestion-other-org-${sequence}`;
    const db = getDb();
    const [collection] = await db
      .select({ documentId: schema.contentDatabases.documentId })
      .from(schema.contentDatabases)
      .where(
        eq(
          schema.contentDatabases.primaryBlocksPropertyId,
          ordinaryPropertyIds[0]!,
        ),
      );
    await getDbExec().execute({
      sql: "INSERT INTO organizations (id, name, created_by, created_at) VALUES ($1, $2, $3, $4)",
      args: [organizationId, "Other organization", ownerEmail, 1],
    });
    await getDbExec().execute({
      sql: "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES ($1, $2, $3, $4, $5)",
      args: [
        `suggestion-other-member-${sequence}`,
        organizationId,
        collaborator,
        "member",
        1,
      ],
    });
    await db
      .update(schema.documents)
      .set({ orgId: organizationId, visibility: "org" })
      .where(eq(schema.documents.id, collection!.documentId));

    await expect(
      getDbExec().transaction!(async (tx) =>
        runWithRequestContext(
          { userEmail: collaborator, orgId: "another-active-org" },
          () =>
            adapter.validateProposal({
              resourceType: "document",
              resourceId: documentId,
              baseRevision: "rev-1",
              operations: [operation],
              ctx: { transaction: tx },
            }),
        ),
      ),
    ).resolves.toEqual([operation]);

    const spaceId = `suggestion-other-space-${sequence}`;
    const now = new Date().toISOString();
    await db.insert(schema.contentSpaces).values({
      id: spaceId,
      name: "Other organization",
      kind: "organization",
      ownerEmail,
      orgId: organizationId,
      filesDatabaseId: `suggestion-other-files-${sequence}`,
      createdBy: ownerEmail,
      createdAt: now,
      updatedAt: now,
    });
    await db
      .update(schema.documents)
      .set({ spaceId })
      .where(eq(schema.documents.id, collection!.documentId));
    const { accessibleDocumentIds } =
      await import("../../actions/_document-access.js");
    await runWithRequestContext({ userEmail: collaborator }, async () => {
      const accessible = await accessibleDocumentIds(
        [collection!.documentId],
        [],
      );
      expect(accessible.has(collection!.documentId)).toBe(true);
    });
    await runWithRequestContext(
      { userEmail: "unrelated@example.com" },
      async () => {
        const accessible = await accessibleDocumentIds(
          [collection!.documentId],
          [],
        );
        expect(accessible.has(collection!.documentId)).toBe(false);
      },
    );
  });

  it("keeps a soft-deleted collection Page excluded at proposal and acceptance", async () => {
    const { databaseId, databaseDocumentId } =
      await seedMetadataOnlyDatabasePage();
    await getDb()
      .update(schema.contentDatabases)
      .set({ deletedAt: new Date().toISOString() })
      .where(eq(schema.contentDatabases.id, databaseId));

    await expect(
      getDbExec().transaction!(async (tx) =>
        runWithRequestContext({ userEmail: ownerEmail }, () =>
          adapter.validateProposal({
            resourceType: "document",
            resourceId: databaseDocumentId,
            baseRevision: "rev-1",
            operations: [operation],
            ctx: { transaction: tx },
          }),
        ),
      ),
    ).rejects.toThrow(/Collection Pages/);
    await expect(
      getDbExec().transaction!(async (tx) => accept(databaseDocumentId, tx)),
    ).rejects.toThrow(/Collection Pages/);
  });

  it("rejects metadata-only collection items and collection Pages at proposal and acceptance", async () => {
    const { documentId, databaseDocumentId } =
      await seedMetadataOnlyDatabasePage();
    for (const targetId of [documentId, databaseDocumentId]) {
      await expect(
        getDbExec().transaction!(async (tx) =>
          adapter.validateProposal({
            resourceType: "document",
            resourceId: targetId,
            baseRevision: "rev-1",
            operations: [operation],
            ctx: { transaction: tx },
          }),
        ),
      ).rejects.toThrow(
        targetId === documentId
          ? /no primary Blocks field/
          : /Collection Pages/,
      );
      await expect(
        getDbExec().transaction!(async (tx) => accept(targetId, tx)),
      ).rejects.toThrow(
        targetId === documentId
          ? /no primary Blocks field/
          : /Collection Pages/,
      );
    }
    const rows = await getDb()
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    expect(rows).toEqual([{ content: "Before" }]);
  });

  it("rejects acceptance if the last primary Blocks field was removed after proposal", async () => {
    const { documentId, databaseDocumentId } =
      await seedMetadataOnlyDatabasePage();
    const propertyId = `suggestion-metadata-primary-${sequence}`;
    const db = getDb();
    const now = new Date().toISOString();
    await db.insert(schema.documentPropertyDefinitions).values({
      id: propertyId,
      ownerEmail,
      databaseId: `suggestion-metadata-db-${sequence}`,
      name: "Content",
      type: "blocks",
      createdAt: now,
      updatedAt: now,
    });
    await db
      .update(schema.contentDatabases)
      .set({ primaryBlocksPropertyId: propertyId })
      .where(eq(schema.contentDatabases.documentId, databaseDocumentId));
    await getDbExec().transaction!(async (tx) => {
      await expect(
        runWithRequestContext({ userEmail: ownerEmail }, () =>
          adapter.validateProposal({
            resourceType: "document",
            resourceId: documentId,
            baseRevision: "rev-1",
            operations: [operation],
            ctx: { transaction: tx },
          }),
        ),
      ).resolves.toEqual([operation]);
    });
    await db
      .update(schema.contentDatabases)
      .set({ primaryBlocksPropertyId: null })
      .where(eq(schema.contentDatabases.documentId, databaseDocumentId));
    await expect(
      getDbExec().transaction!(async (tx) => accept(documentId, tx)),
    ).rejects.toThrow(/no primary Blocks field/);
    const [document] = await db
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    expect(document?.content).toBe("Before");
  });

  it("rechecks the eligible field after taking the acceptance membership locks", async () => {
    const { documentId, ordinaryPropertyIds } = await seedSystemDatabasePage(1);
    await expect(
      getDbExec().transaction!(async (tx) => {
        const execute = tx.execute.bind(tx);
        const wrapped = {
          ...tx,
          execute: async (query: Parameters<DbExec["execute"]>[0]) => {
            if (
              typeof query !== "string" &&
              query.sql === "SELECT id FROM documents WHERE id = ? FOR UPDATE"
            ) {
              await execute({
                sql: "UPDATE content_databases SET primary_blocks_property_id = NULL WHERE primary_blocks_property_id = ?",
                args: [ordinaryPropertyIds[0]],
              });
            }
            return execute(query);
          },
        } as DbExec;
        return accept(documentId, wrapped);
      }),
    ).rejects.toThrow(/no primary Blocks field/);
    const [document] = await getDb()
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    expect(document?.content).toBe("Before");
  });

  it("rejects a Page that gains an ordinary membership before acceptance locks memberships", async () => {
    const { documentId } = await seedSystemDatabasePage(1);
    const ordinaryDatabaseId = `suggestion-ordinary-db-${sequence}-0`;
    const filesItemId = `suggestion-system-item-${sequence}`;
    await getDb()
      .delete(schema.contentDatabaseItems)
      .where(
        eq(
          schema.contentDatabaseItems.id,
          `suggestion-ordinary-item-${sequence}-0`,
        ),
      );
    await expect(
      getDbExec().transaction!(async (tx) => {
        const prepared = coordination();
        prepared.heldMembershipIds = await lockSuggestionPage(tx, documentId);
        const execute = tx.execute.bind(tx);
        const wrapped = {
          ...tx,
          execute: async (query: Parameters<DbExec["execute"]>[0]) => {
            if (
              typeof query !== "string" &&
              query.sql === "SELECT id FROM documents WHERE id = ? FOR UPDATE"
            ) {
              await execute({
                sql: "UPDATE content_database_items SET database_id = ? WHERE id = ?",
                args: [ordinaryDatabaseId, filesItemId],
              });
            }
            return execute(query);
          },
        } as DbExec;
        return accept(documentId, wrapped, "rev-1", operation, prepared);
      }),
    ).rejects.toThrow(/no primary Blocks field/);
    const [document] = await getDb()
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    expect(document?.content).toBe("Before");
  });

  it("returns a retryable conflict when the Page joins a collection after its memberships were locked", async () => {
    const { documentId } = await seedSystemDatabasePage(1);
    const joining = (
      await getDb()
        .delete(schema.contentDatabaseItems)
        .where(
          eq(
            schema.contentDatabaseItems.id,
            `suggestion-ordinary-item-${sequence}-0`,
          ),
        )
        .returning()
    ).pop();
    if (!joining) throw new Error("The Page has no ordinary membership.");
    await expect(
      getDbExec().transaction!(async (tx) => {
        const prepared = coordination();
        prepared.heldMembershipIds = await lockSuggestionPage(tx, documentId);
        const execute = tx.execute.bind(tx);
        let joined = false;
        const wrapped = {
          ...tx,
          execute: async (query: Parameters<DbExec["execute"]>[0]) => {
            if (
              !joined &&
              typeof query !== "string" &&
              query.sql === "SELECT id FROM documents WHERE id = ? FOR UPDATE"
            ) {
              joined = true;
              await execute({
                sql: "INSERT INTO content_database_items (id, owner_email, database_id, document_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                args: [
                  joining.id,
                  joining.ownerEmail,
                  joining.databaseId,
                  joining.documentId,
                  joining.createdAt,
                  joining.updatedAt,
                ],
              });
            }
            return execute(query);
          },
        } as DbExec;
        return accept(documentId, wrapped, "rev-1", operation, prepared);
      }),
    ).rejects.toMatchObject({ errorCode: "suggestion_conflict" });
    const [document] = await getDb()
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    expect(document?.content).toBe("Before");
  });

  it("rechecks the bound comment thread inside suggestion creation", async () => {
    const { documentId } = await seedSystemDatabasePage();
    const before = await runWithRequestContext({ userEmail: ownerEmail }, () =>
      getDocumentAction.run({ id: documentId }),
    );
    const now = new Date().toISOString();
    const comment = {
      id: `comment-ai-root-${sequence}`,
      ownerEmail,
      documentId,
      threadId: `comment-ai-root-${sequence}`,
      parentId: null,
      content: "Please revise this",
      authorEmail: ownerEmail,
      quotedText: null,
      anchorPrefix: null,
      anchorSuffix: null,
      anchorStartOffset: null,
      resolved: 0,
      createdAt: now,
      updatedAt: now,
    };
    const { seedDocumentComments } =
      await import("./document-comment-mirror.test-fixture.js");
    await seedDocumentComments(comment);
    const requestId = crypto.randomUUID();
    await getDb()
      .insert(schema.commentAiRequests)
      .values({
        id: requestId,
        ownerEmail,
        requesterEmail: ownerEmail,
        documentId,
        threadId: comment.threadId,
        rootCommentId: comment.id,
        fieldId: "body",
        intent: "suggest",
        status: "running",
        threadDigest: commentThreadDigest([comment]),
        snapshotJson: "[]",
        baseRevision: before.baseRevision,
        suggestionRevision: before.baseRevision,
        createdAt: now,
        updatedAt: now,
      });
    const propose = (sourceThreadId: string) =>
      getDbExec().transaction!(async (tx) =>
        adapter.validateProposal({
          resourceType: "document",
          resourceId: documentId,
          baseRevision: before.baseRevision,
          operations: [operation],
          metadata: { commentAiRequestId: requestId, sourceThreadId },
          ctx: { transaction: tx, userEmail: ownerEmail },
        }),
      );
    await expect(propose("another-thread")).rejects.toMatchObject({
      errorCode: "comment_ai_thread_conflict",
    });
    const { changeDocumentComment } =
      await import("./document-comment-mirror.test-fixture.js");
    await changeDocumentComment(comment.id, {
      content: "Changed while AI was working",
    });

    await expect(propose(comment.threadId)).rejects.toThrow("comment changed");
  });

  it("accepts a Page in multiple ordinary databases and reconciles every primary Blocks field", async () => {
    const { documentId, propertyId, ordinaryPropertyIds } =
      await seedSystemDatabasePage(2);
    const before = await runWithRequestContext({ userEmail: ownerEmail }, () =>
      getDocumentAction.run({ id: documentId }),
    );
    await getDbExec().transaction!(async (tx) => {
      await expect(
        runWithRequestContext({ userEmail: ownerEmail }, () =>
          adapter.validateProposal({
            resourceType: "document",
            resourceId: documentId,
            baseRevision: before.baseRevision,
            operations: [operation],
            ctx: { transaction: tx },
          }),
        ),
      ).resolves.toEqual([operation]);
    });

    let accepted!: Awaited<ReturnType<typeof accept>>;
    await getDbExec().transaction!(async (tx) => {
      accepted = await accept(documentId, tx, before.baseRevision);
    });

    const after = await runWithRequestContext({ userEmail: ownerEmail }, () =>
      getDocumentAction.run({ id: documentId }),
    );

    const db = getDb();
    const [document] = await db
      .select({
        content: schema.documents.content,
        collabBodyRevision: schema.documents.collabBodyRevision,
      })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    const [field] = await db
      .select()
      .from(schema.documentBlockFields)
      .where(eq(schema.documentBlockFields.propertyId, propertyId));
    const blocks = await db
      .select({ markdown: schema.documentBlocks.markdown })
      .from(schema.documentBlocks)
      .where(eq(schema.documentBlocks.fieldId, field!.id));

    expect(document?.content).toBe("After");
    expect(before.bodyRevision).toBe(0);
    expect(after.bodyRevision).toBe(1);
    expect(after.revision).not.toBe(before.revision);
    expect(after.collabContentRevision).toBe(after.revision);
    expect(document?.collabBodyRevision).toBe(1);
    expect(accepted.result).toMatchObject({
      revision: after.revision,
      baseRevision: after.baseRevision,
      bodyRevision: 1,
    });
    expect(field).toMatchObject({ documentId, propertyId, revision: 1 });
    expect(blocks).toEqual([{ markdown: "After" }]);
    for (const ordinaryPropertyId of ordinaryPropertyIds) {
      const [ordinaryField] = await db
        .select()
        .from(schema.documentBlockFields)
        .where(eq(schema.documentBlockFields.propertyId, ordinaryPropertyId));
      const ordinaryBlocks = await db
        .select({ markdown: schema.documentBlocks.markdown })
        .from(schema.documentBlocks)
        .where(eq(schema.documentBlocks.fieldId, ordinaryField!.id));
      expect(ordinaryField).toMatchObject({
        documentId,
        propertyId: ordinaryPropertyId,
        revision: 1,
      });
      expect(ordinaryBlocks).toEqual([{ markdown: "After" }]);
    }
    const versions = await db
      .select({ content: schema.documentVersions.content })
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, documentId));
    expect(versions.map((version) => version.content).sort()).toEqual([
      "After",
      "Before",
    ]);
    expect(
      yDocToProsemirrorJSON(accepted.prepared.ydoc.doc, "default"),
    ).toMatchObject({
      content: [{ type: "paragraph", content: [{ text: "After" }] }],
    });

    await runWithRequestContext({ userEmail: ownerEmail }, () =>
      updateDocumentAction.run({ id: documentId, content: "Ordinary save" }),
    );
    const afterOrdinarySave = await runWithRequestContext(
      { userEmail: ownerEmail },
      () => getDocumentAction.run({ id: documentId }),
    );
    expect(afterOrdinarySave.bodyRevision).toBe(2);
    expect(afterOrdinarySave.collabContentRevision).toBeNull();
  });

  it("rolls back the collab marker and canonical writes when prepared Yjs persistence fails", async () => {
    const { documentId, propertyId } = await seedSystemDatabasePage();
    const prepared = coordination();
    prepared.ydoc.persist.mockRejectedValueOnce(
      new Error("forced Yjs persistence failure"),
    );
    await expect(
      getDbExec().transaction!(async (tx) => {
        await accept(documentId, tx, "rev-1", operation, prepared);
      }),
    ).rejects.toThrow("forced Yjs persistence failure");

    const db = getDb();
    const [document] = await db
      .select({
        content: schema.documents.content,
        collabBodyRevision: schema.documents.collabBodyRevision,
      })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    const fields = await db
      .select()
      .from(schema.documentBlockFields)
      .where(eq(schema.documentBlockFields.propertyId, propertyId));
    expect(document?.content).toBe("Before");
    expect(document?.collabBodyRevision).toBeNull();
    expect(fields).toEqual([]);
  });

  it("rebases an older saved proposal across an unrelated canonical edit", async () => {
    const { documentId } = await seedSystemDatabasePage();
    await getDb()
      .update(schema.documents)
      .set({ content: "Intro\nBefore", bodyRevision: 1, updatedAt: "rev-2" })
      .where(eq(schema.documents.id, documentId));

    let accepted!: Awaited<ReturnType<typeof accept>>;
    await getDbExec().transaction!(async (tx) => {
      accepted = await accept(documentId, tx, "rev-1", contextualOperation);
    });

    const after = await runWithRequestContext({ userEmail: ownerEmail }, () =>
      getDocumentAction.run({ id: documentId }),
    );
    expect(after.content).toBe("Intro\nAfter");
    expect(after.bodyRevision).toBe(2);
    expect(accepted.result).toMatchObject({
      revision: after.revision,
      baseRevision: after.baseRevision,
      bodyRevision: 2,
    });
  });
});

describe("Content single suggestion decisions", () => {
  const ctx = { caller: "cli" as const, userEmail: ownerEmail };

  async function seedPage(content: string) {
    sequence += 1;
    const documentId = `suggestion-single-page-${sequence}`;
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: documentId,
      title: "Single decisions",
      content,
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    });
    return documentId;
  }

  // One editor session saves as one proposal, exactly as the browser does.
  async function proposeSession(
    documentId: string,
    before: string,
    after: string,
    base: "revision" | "updatedAt" = "revision",
  ) {
    const document = await getDocumentAction.run({ id: documentId }, ctx);
    const operations = markdownSuggestionOperationsForEditorRevision({
      before,
      after,
      replacements: [],
    });
    await (
      await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal")
    ).default.run(
      {
        resourceType: "document",
        resourceId: documentId,
        adapterKind: adapter.kind,
        baseRevision:
          base === "revision" ? document.revision : document.updatedAt,
        summary: "Session",
        idempotencyKey: `session-${documentId}-${after.length}-${after}`,
        suggestions: operations.map((operation, index) => ({
          summary: `Edit ${index + 1}`,
          operations: [operation],
        })),
      },
      ctx,
    );
  }

  async function listSuggestions(documentId: string) {
    return (
      await (
        await import("@agent-native/core/review/suggestions/actions/list-resource-suggestions")
      ).default.run({ resourceType: "document", resourceId: documentId }, ctx)
    ).suggestions;
  }

  async function decide(
    suggestion: { id: string; baseRevision: string; revision: number },
    idempotencyKey: string,
  ) {
    return (
      await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion")
    ).default.run(
      {
        id: suggestion.id,
        decision: "accepted",
        idempotencyKey,
        observedBase: suggestion.baseRevision,
        observedRevision: suggestion.revision,
      },
      ctx,
    );
  }

  it("lands separately saved suggestions on one heading in list order", async () => {
    const base = canonicalizeNfm(
      "# Notes\n\nThe first paragraph sets the scene.\n\n## Hand-drawn lines\n\nThese lines look wobbly.\n\nA closing paragraph sits here.",
    );
    const documentId = await seedPage(base);
    await runWithRequestContext({ userEmail: ownerEmail }, async () => {
      await proposeSession(
        documentId,
        base,
        base
          .replace("## Hand-drawn lines", "## Lines")
          .replace("look wobbly", "look charming"),
      );
      await proposeSession(
        documentId,
        base,
        base.replace(
          "## Hand-drawn lines",
          "## Hand-drawn lines worth keeping",
        ),
      );
      const pending = await listSuggestions(documentId);
      expect(pending.length).toBeGreaterThanOrEqual(3);
      for (const suggestion of pending) {
        const result = await decide(suggestion, `accept-${suggestion.id}`);
        expect(result.suggestion.status).toBe("accepted");
      }
      const page = await getDocumentAction.run({ id: documentId }, ctx);
      expect(page.content).toContain("## Lines worth keeping");
      expect(page.content).toContain("These lines look charming.");
    });
  });

  it("rebases a suggestion based on the Page timestamp, as Comment AI saves them", async () => {
    const base = canonicalizeNfm(
      "## Hand-drawn lines\n\nThese lines look wobbly.\n\nA closing paragraph sits here.",
    );
    const documentId = await seedPage(base);
    await runWithRequestContext({ userEmail: ownerEmail }, async () => {
      await proposeSession(
        documentId,
        base,
        base
          .replace("## Hand-drawn lines", "## Lines")
          .replace("look wobbly", "look charming"),
      );
      await proposeSession(
        documentId,
        base,
        base.replace(
          "## Hand-drawn lines",
          "## Hand-drawn lines worth keeping",
        ),
        "updatedAt",
      );
      for (const suggestion of await listSuggestions(documentId)) {
        const result = await decide(suggestion, `accept-${suggestion.id}`);
        expect(result.suggestion.status).toBe("accepted");
      }
      const page = await getDocumentAction.run({ id: documentId }, ctx);
      expect(page.content).toContain("## Lines worth keeping");
    });
  });

  it("leaves an unplaceable accept pending and reports a typed failure", async () => {
    const base = "Alpha beta gamma.";
    const documentId = await seedPage(base);
    await runWithRequestContext({ userEmail: ownerEmail }, async () => {
      await proposeSession(documentId, base, "Alpha BETA gamma.");
      await proposeSession(documentId, base, "Alpha Beta gamma.");
      const [first, second] = await listSuggestions(documentId);
      await decide(first!, `accept-${first!.id}`);
      for (let attempt = 0; attempt < 2; attempt += 1) {
        await expect(
          decide(second!, `accept-${second!.id}`),
        ).rejects.toMatchObject({
          statusCode: 409,
          errorCode: "suggestion_stale",
        });
      }
      const page = await getDocumentAction.run({ id: documentId }, ctx);
      expect(page.content).toBe("Alpha BETA gamma.");
      expect(page.bodyRevision).toBe(1);
      const after = await listSuggestions(documentId);
      expect(after.map((suggestion) => suggestion.status)).toEqual([
        "accepted",
        "pending",
      ]);
      expect(after[1]!.revision).toBe(second!.revision);
    });
  });

  describe("a numbered list that gains items", () => {
    const list = (...items: string[]) =>
      canonicalizeNfm(
        [
          "Packing list:",
          "",
          ...items.map((item, index) => `${index + 1}. ${item}`),
        ].join("\n"),
      );
    const base = list("Tent", "Stove", "Water filter", "Map", "Headlamp");
    const added = list(
      "Tent",
      "Bug spray",
      "Stove",
      "Water filter",
      "Sunscreen",
      "Map",
      "Headlamp",
    );

    it("stores the numbers in order when each added item is accepted", async () => {
      const documentId = await seedPage(base);
      await runWithRequestContext({ userEmail: ownerEmail }, async () => {
        await proposeSession(documentId, base, added);
        const pending = await listSuggestions(documentId);
        expect(pending).toHaveLength(2);
        for (const suggestion of pending) {
          const result = await decide(suggestion, `accept-${suggestion.id}`);
          expect(result.suggestion.status).toBe("accepted");
        }
        const page = await getDocumentAction.run({ id: documentId }, ctx);
        expect(page.content).toBe(added);
      });
    });

    it("stores the numbers in order when the whole proposal is accepted", async () => {
      const documentId = await seedPage(base);
      await runWithRequestContext({ userEmail: ownerEmail }, async () => {
        await proposeSession(documentId, base, added);
        const pending = await listSuggestions(documentId);
        const decisions =
          await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal");
        const proposalIds = new Set(
          pending.map((suggestion) => suggestion.proposalId),
        );
        expect(proposalIds.size).toBe(1);
        const [proposalId] = [...proposalIds];
        const accepted = await decisions.default.run(
          {
            proposalId: String(proposalId),
            decision: "accepted",
            idempotencyKey: `accept-all-${documentId}`,
            members: pending.map((suggestion) => ({
              id: suggestion.id,
              observedRevision: suggestion.revision,
              observedBase: suggestion.baseRevision,
            })),
          },
          ctx,
        );
        expect(
          accepted.suggestions.map((suggestion) => suggestion.status),
        ).toEqual(["accepted", "accepted"]);
        const page = await getDocumentAction.run({ id: documentId }, ctx);
        expect(page.content).toBe(added);
        expect(page.bodyRevision).toBe(1);
      });
    });

    it("accepts an edit further down the list after items above it were accepted", async () => {
      const documentId = await seedPage(base);
      await runWithRequestContext({ userEmail: ownerEmail }, async () => {
        await proposeSession(documentId, base, added);
        await proposeSession(documentId, base, base.replace("Map", "Maps"));
        const pending = await listSuggestions(documentId);
        expect(pending).toHaveLength(3);
        for (const suggestion of pending) {
          const result = await decide(suggestion, `accept-${suggestion.id}`);
          expect(result.suggestion.status).toBe("accepted");
        }
        const page = await getDocumentAction.run({ id: documentId }, ctx);
        expect(page.content).toBe(added.replace("Map", "Maps"));
      });
    });
  });

  it("accepts a whole-text suggestion after another was accepted from the same text", async () => {
    const before = "Before the change.";
    const documentId = await seedPage(before);
    await runWithRequestContext({ userEmail: ownerEmail }, async () => {
      const create = (
        await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion")
      ).default;
      // A whole before and after with no anchor, as an exact before-text allows.
      const propose = async (after: string) => {
        const document = await getDocumentAction.run({ id: documentId }, ctx);
        return create.run(
          {
            resourceType: "document",
            resourceId: documentId,
            adapterKind: adapter.kind,
            baseRevision: document.revision,
            summary: "Whole text",
            idempotencyKey: `whole-${documentId}-${after}`,
            operations: [
              {
                ordinal: 0,
                kind: "replace_text",
                targetId: "body",
                before: { markdown: before },
                after: { markdown: after },
                schemaVersion: 1,
              },
            ],
          },
          ctx,
        );
      };
      const first = await propose("After the first change.");
      expect((await decide(first, "accept-first")).suggestion.status).toBe(
        "accepted",
      );
      await getDb()
        .update(schema.documents)
        .set({ content: before })
        .where(eq(schema.documents.id, documentId));

      const second = await propose("After the second change.");
      const result = await decide(second, "accept-second");
      expect(result.suggestion.status).toBe("accepted");
      const page = await getDocumentAction.run({ id: documentId }, ctx);
      expect(page.content).toBe("After the second change.");
    });
  });
});
