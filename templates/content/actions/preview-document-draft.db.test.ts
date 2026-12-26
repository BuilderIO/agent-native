import { createHash } from "node:crypto";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ActionContractError } from "@agent-native/core";
import {
  applyUpdate,
  CollabBaseVersionConflictError,
  getState,
  loadAwarenessRowsStrict,
} from "@agent-native/core/collab";
import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import { updateToPage } from "../server/lib/live-page.js";
import { materializeLiveBody } from "../shared/live-body.js";
import { pageState } from "./_adopt-document-snapshot.test-fixture.js";

vi.mock("../server/lib/live-page.js", async (original) => {
  const module = await original<typeof import("../server/lib/live-page.js")>();
  return { ...module, updateToPage: vi.fn(module.updateToPage) };
});

function found<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("Expected the fixture to have it");
  return value;
}

const { outcomeCounter } = vi.hoisted(() => ({ outcomeCounter: vi.fn() }));
vi.mock("@agent-native/core/tracking", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/tracking")>()),
  countOutcome: outcomeCounter,
}));
vi.mock("@agent-native/core/application-state", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("@agent-native/core/application-state")
    >();
  return { ...original, writeAppState: vi.fn(original.writeAppState) };
});

const TEST_DB_PATH = join(
  tmpdir(),
  `preview-drafts-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "owner@example.com";
const COLLABORATOR = "collaborator@example.com";

let getDb: typeof import("../server/db/index.js").getDb;
let schema: typeof import("../server/db/schema.js");
let getDraft: typeof import("./get-preview-document-draft.js").default;
let updateDraft: typeof import("./update-preview-document-draft.js").default;
let resolveDraft: typeof import("./resolve-preview-document-draft.js").default;
let updateDocument: typeof import("./update-document.js").default;
let createRecoveryDocument: typeof import("./create-document.js").default;
let settlement: typeof import("./_preview-document-draft-settlement.js");

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  console.info("Draft test database target", {
    host: "embedded PGlite",
    database: TEST_DB_PATH,
    env: { DATABASE_URL: "pglite:<isolated test database>" },
  });
  const { registerLabs } = await import("@agent-native/core/labs/registry");
  const { CREATIVE_CONTEXT_LIBRARY_LAB } =
    await import("@agent-native/creative-context");
  registerLabs([CREATIVE_CONTEXT_LIBRARY_LAB]);
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  getDraft = (await import("./get-preview-document-draft.js")).default;
  updateDraft = (await import("./update-preview-document-draft.js")).default;
  resolveDraft = (await import("./resolve-preview-document-draft.js")).default;
  updateDocument = (await import("./update-document.js")).default;
  createRecoveryDocument = (await import("./create-document.js")).default;
  settlement = await import("./_preview-document-draft-settlement.js");
  await (await import("../server/plugins/db.js")).default(undefined as any);
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

let counter = 0;
const createdDocumentUpdatedAt = new Map<string, string>();
async function createDocument() {
  const id = `draft_doc_${++counter}`;
  const now = new Date().toISOString();
  await getDb().insert(schema.documents).values({
    id,
    ownerEmail: OWNER,
    title: "Builder row",
    content: "Server body",
    position: 0,
    visibility: "private",
    createdAt: now,
    updatedAt: now,
  });
  await getDb()
    .insert(schema.documentShares)
    .values({
      id: `share_${counter}`,
      resourceId: id,
      principalType: "user",
      principalId: COLLABORATOR,
      role: "editor",
      createdBy: OWNER,
      createdAt: now,
    });
  createdDocumentUpdatedAt.set(id, now);
  return id;
}

function documentUpdatedAt(documentId: string) {
  const updatedAt = createdDocumentUpdatedAt.get(documentId);
  if (!updatedAt) throw new Error(`Missing timestamp for ${documentId}`);
  return updatedAt;
}

async function documentRowForDraftTest(documentId: string) {
  const [document] = await getDb()
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId));
  return document;
}

async function authoredSaveBase(documentId: string, candidate: string) {
  const current = await documentRowForDraftTest(documentId);
  const revision = `body:${current.bodyRevision}:sha256:${createHash("sha256")
    .update(current.content)
    .digest("hex")}`;
  return {
    baseRevision: revision,
    authoredBaseRevision: revision,
    authoredBaseContent: current.content,
    authoredCandidateContent: candidate,
  };
}

async function legacyClaimId(args: {
  documentId: string;
  expectedDraftVersion: number;
  expectedDraftTitle: string;
  expectedDraftContent: string;
}) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(
      JSON.stringify([
        OWNER,
        "",
        args.documentId,
        args.expectedDraftVersion,
        args.expectedDraftTitle,
        args.expectedDraftContent,
      ]),
    ),
  );
  const suffix = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  )
    .join("")
    .slice(0, 32);
  return `draft-claim-${suffix}`;
}

const payload = (content: string) => ({
  title: "Builder row",
  content,
  baseDocumentUpdatedAt: "server-v1",
  loadedContentWasEmpty: false,
  deferredReason: "hydration" as const,
});

function asUser<T>(userEmail: string, fn: () => Promise<T>, orgId?: string) {
  return runWithRequestContext({ userEmail, orgId }, fn);
}

function stopSettlingEditor(editorSessionId: string) {
  const settle = settlement.settlePreviewDocumentDraft;
  return vi
    .spyOn(settlement, "settlePreviewDocumentDraft")
    .mockImplementation(async (input) => {
      if (input.editorSessionId === editorSessionId)
        throw new Error("settlement stopped");
      return settle(input);
    });
}

function traceDraftTransaction<T extends object>(tx: T, queries: string[]): T {
  const wrap = <B extends object>(builder: B): B =>
    new Proxy(builder, {
      get(target, prop) {
        if (prop === "then")
          return (...args: Parameters<PromiseLike<unknown>["then"]>) => {
            const query = target as B & {
              toSQL(): { sql: string };
            } & PromiseLike<unknown>;
            queries.push(query.toSQL().sql);
            return query.then(...args);
          };
        const value: unknown = Reflect.get(target, prop);
        return typeof value === "function"
          ? (...args: unknown[]) => {
              const result: unknown = Reflect.apply(value, target, args);
              return result !== null &&
                typeof result === "object" &&
                "toSQL" in result &&
                typeof result.toSQL === "function"
                ? wrap(result)
                : result;
            }
          : value;
      },
    });
  return new Proxy(tx, {
    get(target, prop) {
      const value: unknown = Reflect.get(target, prop);
      if (typeof value !== "function") return value;
      return ["select", "insert", "update", "delete"].includes(String(prop))
        ? (...args: unknown[]) => {
            const result: unknown = Reflect.apply(value, target, args);
            if (result === null || typeof result !== "object")
              throw new Error("Expected a query builder");
            return wrap(result);
          }
        : value.bind(target);
    },
  });
}

async function editorSettlement(documentId: string, editorSessionId: string) {
  const [row] = await getDb()
    .select()
    .from(schema.documentPreviewDraftSettlements)
    .where(
      and(
        eq(schema.documentPreviewDraftSettlements.documentId, documentId),
        eq(
          schema.documentPreviewDraftSettlements.editorSessionId,
          editorSessionId,
        ),
      ),
    );
  return row;
}

function expectRecoveryLockOrder(queries: string[]) {
  const page = queries.findIndex(
    (q) => q.includes('from "documents"') && q.includes("for update"),
  );
  const claim = queries.findIndex(
    (q) => q.includes('from "document_versions"') && q.includes("for update"),
  );
  const settlement = queries.findIndex(
    (q) =>
      q.includes('from "document_preview_draft_settlements"') &&
      q.includes("for update"),
  );
  const draft = queries.findIndex(
    (q) =>
      q.startsWith('delete from "document_preview_drafts"') ||
      (q.includes('from "document_preview_drafts"') &&
        q.includes("for update")),
  );
  expect(page).toBeGreaterThanOrEqual(0);
  expect(claim).toBeGreaterThan(page);
  expect(settlement).toBeGreaterThan(claim);
  if (draft !== -1) expect(draft).toBeGreaterThan(settlement);
}

describe("private preview document drafts", () => {
  it("Use saved version still files the draft when the live copy can't be changed", async () => {
    const documentId = await createDocument();
    const content = "Server body with typing";
    const draft = { ...payload(content), deferredReason: "conflict" as const };
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft,
      }),
    );
    await applyUpdate(documentId, pageState(content));
    vi.mocked(updateToPage).mockReturnValueOnce(null);
    expect(
      await asUser(OWNER, () =>
        resolveDraft.run({
          choice: "use_saved",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: draft.title,
          expectedDraftContent: content,
          expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
        }),
      ),
    ).toMatchObject({ status: "resolved" });
    const live = new Y.Doc();
    Y.applyUpdate(live, await getState(documentId));
    expect(materializeLiveBody(live)).toMatchObject({ markdown: content });
    const filed = await getDb()
      .select({ content: schema.documentVersions.content })
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, documentId));
    expect(filed).toEqual([{ content }]);
  });

  const listEditor = async (
    documentId: string,
    clientId: number,
    row: { closed: boolean; email?: string },
  ) => {
    await loadAwarenessRowsStrict(documentId);
    await getDbExec().execute({
      sql: "INSERT INTO _collab_awareness (doc_id, client_id, state, last_seen, cleared, actor_email) VALUES (?, ?, ?, ?, ?, ?)",
      args: [
        documentId,
        clientId,
        "{}",
        Date.now(),
        row.closed,
        row.email ?? null,
      ],
    });
  };

  describe("Use saved version and what others hold unsaved", () => {
    const START = "Server body";
    const edit = async (
      documentId: string,
      change: (words: Y.XmlText) => void,
    ) => {
      const doc = new Y.Doc();
      Y.applyUpdate(doc, await getState(documentId));
      const line = doc.getXmlFragment("default").get(0);
      const words = line instanceof Y.XmlElement ? line.get(0) : null;
      if (!(words instanceof Y.XmlText)) throw new Error("No text to edit");
      change(words);
      await applyUpdate(documentId, Y.encodeStateAsUpdate(doc));
      return doc.clientID;
    };
    const types = (documentId: string, text: string) =>
      edit(documentId, (words) => words.insert(words.length, text));
    const read = async (documentId: string) => {
      const doc = new Y.Doc();
      Y.applyUpdate(doc, await getState(documentId));
      const body = materializeLiveBody(doc);
      return body.kind === "body" ? body.markdown : body.kind;
    };
    /** Keeps what the live copy reads as a draft, then picks the saved page. */
    const useSaved = async (documentId: string, editorClientId?: number) => {
      const content = await read(documentId);
      const draft = {
        ...payload(content),
        deferredReason: "conflict" as const,
      };
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft,
        }),
      );
      expect(
        await asUser(OWNER, () =>
          resolveDraft.run({
            choice: "use_saved",
            documentId,
            expectedDraftVersion: 1,
            expectedDraftTitle: draft.title,
            expectedDraftContent: content,
            expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
            ...(editorClientId === undefined ? {} : { editorClientId }),
          }),
        ),
      ).toMatchObject({ status: "resolved" });
      const filed = await getDb()
        .select({ content: schema.documentVersions.content })
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, documentId));
      expect(filed).toEqual([{ content }]);
      return read(documentId);
    };
    const openPage = async () => {
      const documentId = await createDocument();
      await applyUpdate(documentId, pageState(START));
      return documentId;
    };

    it("takes out what the choosing editor typed", async () => {
      const documentId = await openPage();
      const chooser = await types(documentId, " mine");
      await listEditor(documentId, chooser, { closed: false });
      expect(await useSaved(documentId, chooser)).toBe(START);
    });

    it("leaves the typing of an open editor it doesn't know as the chooser's", async () => {
      const documentId = await openPage();
      const chooser = await types(documentId, " mine");
      await listEditor(documentId, chooser, { closed: false });
      expect(await useSaved(documentId)).toBe(`${START} mine`);
    });

    it.each([
      ["the chooser closed", OWNER, START],
      ["someone else closed", COLLABORATOR, `${START} mine`],
      ["isn't listed any more", null, `${START} mine`],
    ])("knows the typing of an editor that %s", async (_, email, after) => {
      const documentId = await openPage();
      const writer = await types(documentId, " mine");
      if (email) await listEditor(documentId, writer, { closed: true, email });
      expect(await useSaved(documentId)).toBe(after);
    });

    it.each(["open", "closed", "not listed"])(
      "leaves what a second editor typed (%s)",
      async (second) => {
        const documentId = await openPage();
        const chooser = await types(documentId, " mine");
        const other = await types(documentId, " bee");
        if (second !== "not listed")
          await listEditor(documentId, other, { closed: second === "closed" });
        expect(await useSaved(documentId, chooser)).toBe(`${START} mine bee`);
      },
    );

    it("doesn't undo what a second editor deleted", async () => {
      const documentId = await openPage();
      const chooser = await types(documentId, " mine");
      await edit(documentId, (words) => words.delete(0, "Server ".length));
      expect(await useSaved(documentId, chooser)).toBe("body mine");
    });

    it.each([
      ["takes the typing out", (_: string) => undefined, "Agent body"],
      [
        "leaves a deletion",
        (id: string) => edit(id, (words) => words.delete(0, "Server ".length)),
        "body mine",
      ],
    ])(
      "%s when the page was saved again since the live copy took it in",
      async (_, before, after) => {
        const documentId = await openPage();
        const marked = new Y.Doc();
        Y.applyUpdate(marked, await getState(documentId));
        const marker = marked.getMap("agentNativeSnapshotAdoption");
        marker.set("revision", "body:0:sha256:0");
        marker.set("body", START);
        await applyUpdate(documentId, Y.encodeStateAsUpdate(marked));
        const chooser = await types(documentId, " mine");
        await before(documentId);
        await getDb()
          .update(schema.documents)
          .set({ content: "Agent body" })
          .where(eq(schema.documents.id, documentId));
        expect(await useSaved(documentId, chooser)).toBe(after);
      },
    );

    it.each([
      [1, START],
      [2, `${START} mine`],
    ])(
      "stands when another write gets in between %i times",
      async (times, after) => {
        const documentId = await openPage();
        const chooser = await types(documentId, " mine");
        for (let time = 0; time < times; time++)
          vi.mocked(updateToPage).mockImplementationOnce(() => {
            throw new CollabBaseVersionConflictError("Changed in between");
          });
        expect(await useSaved(documentId, chooser)).toBe(after);
      },
    );
  });

  it.each(["", " and a peer edit"])(
    "Use saved version retires only the reviewed typing (extra %j)",
    async (extra) => {
      const documentId = await createDocument();
      const content = "Server body with typing";
      const draft = {
        ...payload(content),
        deferredReason: "conflict" as const,
        editorSessionId: "draft-writer",
        editGeneration: 1,
      };
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft,
        }),
      );
      const choose = () =>
        asUser(OWNER, () =>
          resolveDraft.run({
            choice: "use_saved",
            documentId,
            expectedDraftVersion: 1,
            expectedDraftTitle: draft.title,
            expectedDraftContent: content,
            expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
          }),
        );
      const open = async () => {
        const doc = new Y.Doc();
        Y.applyUpdate(doc, await getState(documentId));
        return doc;
      };
      const base = await authoredSaveBase(documentId, content);
      const save = (doc: Y.Doc, generation: number) =>
        asUser(OWNER, () =>
          updateDocument.run(
            {
              id: documentId,
              content,
              ...base,
              liveCopyAware: true,
              authoredBaseObserved: true,
              authoredLiveSnapshotBase64: Buffer.from(
                Y.encodeSnapshot(Y.snapshot(doc)),
              ).toString("base64"),
              editorSessionId: "peer",
              editorEditGeneration: generation,
              browserSaveAttemptId: `peer-${documentId}-${generation}`,
              reuseLabels: [],
            },
            { caller: "frontend", userEmail: OWNER },
          ),
        );
      const original = pageState(content + extra);
      await applyUpdate(documentId, original);
      const peer = await open();
      // The draft's own tab closed before the choice.
      for (const writer of peer.store.clients.keys())
        await listEditor(documentId, writer, { closed: true, email: OWNER });
      expect(await choose()).toMatchObject({ status: "resolved" });
      // The same update can arrive again even after the choice succeeded.
      await applyUpdate(documentId, original);
      const current = await open();
      expect(materializeLiveBody(current)).toMatchObject({
        kind: "body",
        markdown: extra ? content + extra : base.authoredBaseContent,
      });
      const filed = await getDb()
        .select({ content: schema.documentVersions.content })
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, documentId));
      expect(filed).toEqual([{ content }]);
      if (extra) return;
      const late = await save(peer, 1);
      expect(late).toMatchObject({ preservationRequired: true });
      expect((await documentRowForDraftTest(documentId)).content).toBe(
        base.authoredBaseContent,
      );

      // Fresh Yjs items with the same words are a new edit. Replaying the
      // choice must not remove them a second time.
      await applyUpdate(
        documentId,
        pageState(content, Y.encodeStateAsUpdate(current)),
      );
      expect(await choose()).toMatchObject({ status: "resolved" });
      const again = await open();
      expect(materializeLiveBody(again)).toMatchObject({ markdown: content });
      await save(again, 2);
      expect((await documentRowForDraftTest(documentId)).content).toBe(content);
    },
  );

  it.each(
    (["use_saved", "save_separately", "keep_mine"] as const).flatMap((choice) =>
      (["claim", "settled"] as const).map((phase) => ({ choice, phase })),
    ),
  )(
    "honors a fresh $choice choice for an authored save after $phase commit",
    async ({ choice, phase }) => {
      const documentId = await createDocument();
      const before = await documentRowForDraftTest(documentId);
      const draft = {
        ...payload("Local recovery"),
        deferredReason: "conflict" as const,
        editorSessionId: `fresh-${documentId}`,
        editGeneration: 5,
      };
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft,
        }),
      );
      const request = {
        choice,
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: draft.title,
        expectedDraftContent: draft.content,
        expectedDocumentUpdatedAt: before.updatedAt,
      };
      const base = await authoredSaveBase(documentId, draft.content);
      const save = () =>
        asUser(OWNER, () =>
          updateDocument.run(
            {
              id: documentId,
              content: draft.content,
              ...base,
              baseTitle: before.title,
              editorSessionId: draft.editorSessionId,
              editorEditGeneration: draft.editGeneration,
              editorSnapshotTitle: draft.title,
              editorSnapshotContent: draft.content,
              browserSaveAttemptId: `fresh-save-${documentId}`,
              reuseLabels: [],
            },
            { caller: "frontend" } as Parameters<typeof updateDocument.run>[1],
          ),
        );
      const db = getDb();
      const transaction = db.transaction.bind(db);
      const queries: string[] = [];
      let injected = false;
      let delayed: unknown;
      let claimSettlement: unknown;
      let retainedReplacement:
        | Awaited<ReturnType<typeof updateDraft.run>>
        | undefined;
      const spy = vi.spyOn(db, "transaction").mockImplementation(async (fn) => {
        const first = !injected;
        const result = await transaction((tx) =>
          fn(first ? traceDraftTransaction(tx, queries) : tx),
        );
        if (first) {
          // Await the real first claim commit before delivering the browser save.
          injected = true;
          [claimSettlement] = await db
            .select()
            .from(schema.documentPreviewDraftSettlements)
            .where(
              and(
                eq(
                  schema.documentPreviewDraftSettlements.documentId,
                  documentId,
                ),
                eq(
                  schema.documentPreviewDraftSettlements.editorSessionId,
                  draft.editorSessionId,
                ),
              ),
            );
          if (phase === "claim") delayed = await save();
          retainedReplacement = await asUser(OWNER, () =>
            updateDraft.run({
              operation: "upsert",
              documentId,
              expectedVersion: null,
              draft: {
                ...draft,
                content: "Newer recoverable body",
                ...(phase === "claim"
                  ? { editGeneration: 6 }
                  : { editorSessionId: `${draft.editorSessionId}-other` }),
              },
            }),
          );
        }
        return result;
      });
      let resolved: Awaited<ReturnType<typeof resolveDraft.run>> | undefined;
      try {
        resolved = await asUser(OWNER, () => resolveDraft.run(request));
      } finally {
        spy.mockRestore();
      }
      if (phase === "settled") delayed = await save();
      expect(resolved).toMatchObject({ status: "resolved", choice });
      expect(injected).toBe(true);
      expect(found(retainedReplacement).status).toBe("saved");
      if (choice === "keep_mine") {
        expect(delayed).not.toHaveProperty("superseded");
      } else {
        expect(delayed).toMatchObject({
          superseded: true,
          discardedGeneration: 5,
        });
      }
      expect(await documentRowForDraftTest(documentId)).toMatchObject({
        title: before.title,
        content: choice === "keep_mine" ? draft.content : before.content,
        bodyRevision: choice === "keep_mine" ? 1 : before.bodyRevision,
      });
      expect(claimSettlement).toMatchObject({
        settledGeneration: -1,
        discardedGeneration: choice === "keep_mine" ? null : 5,
      });
      const [settled] = await db
        .select()
        .from(schema.documentPreviewDraftSettlements)
        .where(
          and(
            eq(schema.documentPreviewDraftSettlements.documentId, documentId),
            eq(
              schema.documentPreviewDraftSettlements.editorSessionId,
              draft.editorSessionId,
            ),
          ),
        );
      expect(settled).toMatchObject({
        settledGeneration: 5,
        discardedGeneration: choice === "keep_mine" ? null : 5,
      });
      const settlementLock = queries.findIndex(
        (q) =>
          q.includes('from "document_preview_draft_settlements"') &&
          q.includes("for update"),
      );
      const draftLock = queries.findIndex(
        (q) =>
          q.includes('from "document_preview_drafts"') &&
          q.includes("for update"),
      );
      expect(settlementLock).toBeGreaterThanOrEqual(0);
      expect(draftLock).toBeGreaterThan(settlementLock);
      expectRecoveryLockOrder(queries);
      const claimInsert = queries.findIndex((q) =>
        q.startsWith('insert into "document_versions"'),
      );
      expect(claimInsert).toBeGreaterThanOrEqual(0);
      expect(settlementLock).toBeGreaterThan(claimInsert);
      if (choice === "save_separately") {
        expect(
          await documentRowForDraftTest(found(resolved.createdDocumentId)),
        ).toMatchObject({
          title: draft.title,
          content: draft.content,
          ownerEmail: OWNER,
        });
      }
      await expect(
        asUser(OWNER, () => resolveDraft.run(request)),
      ).resolves.toMatchObject({ status: "resolved", choice });
      await expect(
        asUser(OWNER, () => getDraft.run({ documentId })),
      ).resolves.toMatchObject({
        draft: retainedReplacement.draft,
      });
    },
  );

  it.each(
    (["use_saved", "save_separately"] as const).flatMap((choice) =>
      (["failure", "replacement"] as const).map((interrupt) => ({
        choice,
        interrupt,
      })),
    ),
  )(
    "rolls back a fresh $choice claim after fence $interrupt",
    async ({ choice, interrupt }) => {
      const documentId = await createDocument();
      const draft = {
        ...payload("Local recovery"),
        editorSessionId: `rollback-${documentId}`,
        editGeneration: 5,
      };
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft,
        }),
      );
      const [original] = await getDb()
        .select()
        .from(schema.documentPreviewDrafts)
        .where(eq(schema.documentPreviewDrafts.documentId, documentId));
      const fence = settlement.fencePreviewDocumentDraftGeneration;
      const failure = new ActionContractError("Fence interrupted.", {
        errorCode: "TEST_FENCE_INTERRUPTED",
        statusCode: 503,
      });
      const spy = vi
        .spyOn(settlement, "fencePreviewDocumentDraftGeneration")
        .mockImplementationOnce(async (input) => {
          await fence(input);
          if (interrupt === "failure") throw failure;
          // A delete/reinsert can preserve the displayed snapshot but change lineage.
          await input.db
            .update(schema.documentPreviewDrafts)
            .set({
              id: `${original.id}-replacement`,
              editorSessionId: "replacement-tab",
            })
            .where(eq(schema.documentPreviewDrafts.id, original.id));
        });
      try {
        await expect(
          asUser(OWNER, () =>
            resolveDraft.run({
              choice,
              documentId,
              expectedDraftVersion: 1,
              expectedDraftTitle: draft.title,
              expectedDraftContent: draft.content,
              expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
            }),
          ),
        ).rejects.toMatchObject({
          errorCode:
            interrupt === "failure"
              ? "TEST_FENCE_INTERRUPTED"
              : "PREVIEW_DRAFT_RECOVERY_CONFLICT",
        });
      } finally {
        spy.mockRestore();
      }
      expect(
        await getDb()
          .select()
          .from(schema.documentPreviewDrafts)
          .where(eq(schema.documentPreviewDrafts.documentId, documentId)),
      ).toEqual([original]);
      expect(
        await editorSettlement(documentId, draft.editorSessionId),
      ).toMatchObject({ settledGeneration: -1, discardedGeneration: null });
      expect(
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, documentId)),
      ).toEqual([]);
      expect((await documentRowForDraftTest(documentId)).content).toBe(
        "Server body",
      );
    },
  );

  it.each([false, true])(
    "keeps a failed separate copy fenced and retriable (draftPresent=$0)",
    async (draftPresent) => {
      const documentId = await createDocument();
      const before = await documentRowForDraftTest(documentId);
      const draft = {
        ...payload("Local recovery"),
        editorSessionId: `copy-failure-${documentId}`,
        editGeneration: 5,
      };
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft,
        }),
      );
      const [original] = await getDb()
        .select()
        .from(schema.documentPreviewDrafts)
        .where(eq(schema.documentPreviewDrafts.documentId, documentId));
      const request = {
        choice: "save_separately" as const,
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: draft.title,
        expectedDraftContent: draft.content,
        expectedDocumentUpdatedAt: before.updatedAt,
      };
      const failure = new ActionContractError("Copy unavailable.", {
        errorCode: "TEST_COPY_UNAVAILABLE",
        statusCode: 503,
      });
      const spy = vi
        .spyOn(createRecoveryDocument, "run")
        .mockRejectedValueOnce(failure);
      try {
        await expect(
          asUser(OWNER, () => resolveDraft.run(request)),
        ).rejects.toBe(failure);
      } finally {
        spy.mockRestore();
      }
      const [claim] = await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, documentId));
      expect(JSON.parse(claim.chatContext)).toMatchObject({
        status: "claimed",
        choice: "save_separately",
        draftId: original.id,
      });
      expect(claim.content).toBe(draft.content);
      expect(
        await documentRowForDraftTest(
          claim.id.replace("draft-claim-", "recovery-"),
        ),
      ).toBeUndefined();
      expect(
        await getDb()
          .select()
          .from(schema.documentPreviewDrafts)
          .where(eq(schema.documentPreviewDrafts.documentId, documentId)),
      ).toEqual([original]);
      expect(
        await editorSettlement(documentId, draft.editorSessionId),
      ).toMatchObject({ settledGeneration: -1, discardedGeneration: 5 });
      const base = await authoredSaveBase(documentId, draft.content);
      await expect(
        asUser(OWNER, () =>
          updateDocument.run(
            {
              id: documentId,
              content: draft.content,
              ...base,
              baseTitle: before.title,
              editorSessionId: draft.editorSessionId,
              editorEditGeneration: 5,
              editorSnapshotTitle: draft.title,
              editorSnapshotContent: draft.content,
              browserSaveAttemptId: `failed-copy-save-${documentId}`,
              reuseLabels: [],
            },
            { caller: "frontend" } as Parameters<typeof updateDocument.run>[1],
          ),
        ),
      ).resolves.toMatchObject({ superseded: true, discardedGeneration: 5 });
      expect(await documentRowForDraftTest(documentId)).toEqual(before);
      if (!draftPresent)
        await getDb()
          .delete(schema.documentPreviewDrafts)
          .where(eq(schema.documentPreviewDrafts.documentId, documentId));
      const recovered = await asUser(OWNER, () => resolveDraft.run(request));
      expect(recovered).toMatchObject({
        status: "resolved",
        choice: "save_separately",
      });
      expect(
        await documentRowForDraftTest(found(recovered.createdDocumentId)),
      ).toMatchObject({ content: draft.content, ownerEmail: OWNER });
      expect(
        await editorSettlement(documentId, draft.editorSessionId),
      ).toMatchObject({ settledGeneration: 5, discardedGeneration: 5 });
      expect(
        JSON.parse(
          (
            await getDb()
              .select()
              .from(schema.documentVersions)
              .where(eq(schema.documentVersions.id, claim.id))
          )[0].chatContext,
        ).status,
      ).toBe("resolved");
      expect(await documentRowForDraftTest(documentId)).toEqual(before);
    },
  );

  it.each(
    (["use_saved", "keep_mine", "save_separately"] as const).flatMap((choice) =>
      [false, true].map((exactDraft) => ({ choice, exactDraft })),
    ),
  )(
    "fences an unresolved $choice retry before its first commit (exactDraft=$exactDraft)",
    async ({ choice, exactDraft }) => {
      const documentId = await createDocument();
      const draft = {
        ...payload("Local recovery"),
        editorSessionId: `retry-${documentId}`,
        editGeneration: 5,
      };
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft,
        }),
      );
      const [original] = await getDb()
        .select()
        .from(schema.documentPreviewDrafts)
        .where(eq(schema.documentPreviewDrafts.documentId, documentId));
      const request = {
        choice,
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: draft.title,
        expectedDraftContent: draft.content,
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      };
      await asUser(OWNER, () => resolveDraft.run(request));
      const [claim] = await getDb()
        .select()
        .from(schema.documentVersions)
        .where(
          and(
            eq(schema.documentVersions.documentId, documentId),
            eq(
              schema.documentVersions.operation,
              choice === "use_saved"
                ? "use-saved-preview-draft"
                : `claim-preview-draft-${choice}`,
            ),
          ),
        );
      // Reconstruct an abandoned, unfenced claim from the earlier resolver.
      await getDb()
        .update(schema.documentVersions)
        .set({
          chatContext: JSON.stringify({
            ...JSON.parse(claim.chatContext),
            status: "processing",
            processingStartedAt: "2026-01-01T00:00:00.000Z",
          }),
        })
        .where(eq(schema.documentVersions.id, claim.id));
      await getDb()
        .update(schema.documentPreviewDraftSettlements)
        .set({ settledGeneration: -1, discardedGeneration: null })
        .where(
          eq(schema.documentPreviewDraftSettlements.documentId, documentId),
        );
      await getDb()
        .update(schema.documents)
        .set({ updatedAt: request.expectedDocumentUpdatedAt })
        .where(eq(schema.documents.id, documentId));
      if (exactDraft)
        await getDb().insert(schema.documentPreviewDrafts).values(original);
      const before = await documentRowForDraftTest(documentId);
      const base = await authoredSaveBase(documentId, draft.content);
      const db = getDb();
      const transaction = db.transaction.bind(db);
      const queries: string[] = [];
      let injected = false;
      let delayed: unknown;
      let firstSettlement: unknown;
      const spy = vi.spyOn(db, "transaction").mockImplementation(async (fn) => {
        const first = !injected;
        const result = await transaction((tx) =>
          fn(first ? traceDraftTransaction(tx, queries) : tx),
        );
        if (first) {
          injected = true;
          firstSettlement = await editorSettlement(
            documentId,
            draft.editorSessionId,
          );
          delayed = await asUser(OWNER, () =>
            updateDocument.run(
              {
                id: documentId,
                content: draft.content,
                ...base,
                baseTitle: before.title,
                editorSessionId: draft.editorSessionId,
                editorEditGeneration: 5,
                editorSnapshotTitle: draft.title,
                editorSnapshotContent: draft.content,
                browserSaveAttemptId: `unresolved-save-${documentId}`,
                reuseLabels: [],
              },
              { caller: "frontend" } as Parameters<
                typeof updateDocument.run
              >[1],
            ),
          );
        }
        return result;
      });
      try {
        await expect(
          asUser(OWNER, () => resolveDraft.run(request)),
        ).resolves.toMatchObject({ status: "resolved", choice });
      } finally {
        spy.mockRestore();
      }
      expect(injected).toBe(true);
      if (choice === "keep_mine")
        expect(delayed).not.toHaveProperty("superseded");
      else
        expect(delayed).toMatchObject({
          superseded: true,
          discardedGeneration: 5,
        });
      expect(firstSettlement).toMatchObject({
        settledGeneration: -1,
        discardedGeneration: choice === "keep_mine" ? null : 5,
      });
      expect((await documentRowForDraftTest(documentId)).content).toBe(
        before.content,
      );
      expectRecoveryLockOrder(queries);
    },
  );

  it("keeps a failed copy pending when a newer source generation settles", async () => {
    const documentId = await createDocument();
    const draft = {
      ...payload("Local recovery"),
      editorSessionId: `newer-copy-${documentId}`,
      editGeneration: 5,
    };
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft,
      }),
    );
    const request = {
      choice: "save_separately" as const,
      documentId,
      expectedDraftVersion: 1,
      expectedDraftTitle: draft.title,
      expectedDraftContent: draft.content,
      expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
    };
    const failure = new ActionContractError("Copy unavailable.", {
      errorCode: "TEST_COPY_UNAVAILABLE",
      statusCode: 503,
    });
    const spy = vi
      .spyOn(createRecoveryDocument, "run")
      .mockImplementationOnce(async () => {
        const base = await authoredSaveBase(documentId, "Newer source");
        await updateDocument.run(
          {
            id: documentId,
            content: "Newer source",
            ...base,
            baseTitle: draft.title,
            editorSessionId: draft.editorSessionId,
            editorEditGeneration: 6,
            editorSnapshotTitle: draft.title,
            editorSnapshotContent: "Newer source",
            browserSaveAttemptId: `newer-copy-save-${documentId}`,
            reuseLabels: [],
          },
          { caller: "frontend" } as Parameters<typeof updateDocument.run>[1],
        );
        throw failure;
      });
    try {
      await expect(asUser(OWNER, () => resolveDraft.run(request))).rejects.toBe(
        failure,
      );
    } finally {
      spy.mockRestore();
    }
    const [claim] = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.documentId, documentId),
          eq(
            schema.documentVersions.operation,
            "claim-preview-draft-save_separately",
          ),
        ),
      );
    expect(JSON.parse(claim.chatContext).status).toBe("claimed");
    expect(
      await documentRowForDraftTest(
        claim.id.replace("draft-claim-", "recovery-"),
      ),
    ).toBeUndefined();
    await expect(
      asUser(OWNER, () => getDraft.run({ documentId })),
    ).resolves.toMatchObject({
      draft: { content: draft.content, editGeneration: 5 },
    });
    expect(
      await editorSettlement(documentId, draft.editorSessionId),
    ).toMatchObject({ settledGeneration: 6, discardedGeneration: 5 });
    const current = await documentRowForDraftTest(documentId);
    expect(current.content).toBe("Newer source");
    await expect(
      asUser(OWNER, () => resolveDraft.run(request)),
    ).resolves.toMatchObject({ status: "document_conflict" });
    const recovered = await asUser(OWNER, () =>
      resolveDraft.run({
        ...request,
        expectedDocumentUpdatedAt: current.updatedAt,
      }),
    );
    expect(recovered).toMatchObject({
      status: "resolved",
      choice: "save_separately",
    });
    expect(
      await documentRowForDraftTest(found(recovered.createdDocumentId)),
    ).toMatchObject({ content: draft.content });
    expect(await documentRowForDraftTest(documentId)).toEqual(current);
  });

  it.each(["update-document-displaced", "update-document-preservation"])(
    "uses the existing %s checkpoint when choosing the saved version",
    async (operation) => {
      const documentId = await createDocument();
      const content = "Unpublished typing";
      const session = "writer:" + documentId;
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft: {
            ...payload(content),
            deferredReason: "conflict",
            editorSessionId: session,
            editGeneration: 4,
          },
        }),
      );
      const id = crypto.randomUUID();
      await getDb()
        .insert(schema.documentVersions)
        .values({
          id,
          ownerEmail: OWNER,
          documentId,
          title: "Builder row",
          content,
          actorEmail: OWNER,
          actorKind: "human",
          origin: "frontend",
          groupKind: "operation",
          groupId: "body-intent:" + id,
          operation,
          checkpointKind: "recovery",
        });
      await expect(
        asUser(OWNER, () =>
          resolveDraft.run({
            choice: "use_saved",
            documentId,
            expectedDraftVersion: 1,
            expectedDraftTitle: "Builder row",
            expectedDraftContent: content,
            expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
          }),
        ),
      ).resolves.toEqual({ status: "resolved", choice: "use_saved" });
      expect(
        await getDb()
          .select({ id: schema.documentVersions.id })
          .from(schema.documentVersions)
          .where(
            and(
              eq(schema.documentVersions.documentId, documentId),
              eq(schema.documentVersions.ownerEmail, OWNER),
              eq(schema.documentVersions.content, content),
            ),
          ),
      ).toEqual([{ id }]);
      expect(await editorSettlement(documentId, session)).toMatchObject({
        settledGeneration: 4,
        discardedGeneration: 4,
      });
    },
  );

  it("refuses the use_saved checkpoint fast path when the draft version bumps in the same generation", async () => {
    const documentId = await createDocument();
    const content = "Unpublished typing";
    const session = "writer-ver:" + documentId;
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload(content),
          deferredReason: "conflict",
          editorSessionId: session,
          editGeneration: 4,
        },
      }),
    );
    const id = crypto.randomUUID();
    await getDb()
      .insert(schema.documentVersions)
      .values({
        id,
        ownerEmail: OWNER,
        documentId,
        title: "Builder row",
        content,
        actorEmail: OWNER,
        actorKind: "human",
        origin: "frontend",
        groupKind: "operation",
        groupId: "body-intent:" + id,
        operation: "update-document-displaced",
        checkpointKind: "recovery",
      });
    // Simulate a title sync raising the draft version within the same
    // session + generation between reading the draft and taking its lock.
    const db = getDb();
    const origTx = db.transaction.bind(db);
    let bumped = false;
    const spy = vi.spyOn(db, "transaction").mockImplementation(async (fn) => {
      return origTx(async (tx) => {
        const origUpdate = tx.update.bind(tx);
        const wrappedTx = new Proxy(tx, {
          get(target, prop, receiver) {
            if (prop === "update") {
              return (table: unknown) => {
                const builder = origUpdate(table as never);
                if (
                  !bumped &&
                  table === schema.documentPreviewDraftSettlements
                ) {
                  bumped = true;
                  const origSet = builder.set.bind(builder);
                  return new Proxy(builder, {
                    get(bTarget, bProp, bRecv) {
                      if (bProp === "set") {
                        return (vals: unknown) => {
                          const q = origSet(vals as never);
                          const origWhere = q.where.bind(q);
                          return new Proxy(q, {
                            get(qTarget, qProp, qRecv) {
                              if (qProp === "where") {
                                return (cond: unknown) => {
                                  const exec = origWhere(cond as never);
                                  return origUpdate(
                                    schema.documentPreviewDrafts,
                                  )
                                    .set({ version: 2 })
                                    .where(
                                      and(
                                        eq(
                                          schema.documentPreviewDrafts
                                            .documentId,
                                          documentId,
                                        ),
                                        eq(
                                          schema.documentPreviewDrafts
                                            .ownerEmail,
                                          OWNER,
                                        ),
                                      ),
                                    )
                                    .then(() => exec);
                                };
                              }
                              return Reflect.get(qTarget, qProp, qRecv);
                            },
                          });
                        };
                      }
                      return Reflect.get(bTarget, bProp, bRecv);
                    },
                  });
                }
                return builder;
              };
            }
            return Reflect.get(target, prop, receiver);
          },
        });
        return fn(wrappedTx as never);
      });
    });
    try {
      await expect(
        asUser(OWNER, () =>
          resolveDraft.run({
            choice: "use_saved",
            documentId,
            expectedDraftVersion: 1,
            expectedDraftTitle: "Builder row",
            expectedDraftContent: content,
            expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
          }),
        ),
      ).rejects.toMatchObject({ statusCode: 409 });
    } finally {
      spy.mockRestore();
    }
    expect(bumped).toBe(true);
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toMatchObject({ version: 1, content });
  });

  it("applies Keep mine with a recorded authored body intent", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );

    await expect(
      asUser(OWNER, () =>
        resolveDraft.run({
          choice: "keep_mine",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Local recovery",
          expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
        }),
      ),
    ).resolves.toMatchObject({ status: "resolved", choice: "keep_mine" });
    expect(await documentRowForDraftTest(documentId)).toMatchObject({
      content: "Local recovery",
      bodyRevision: 1,
    });
    expect(
      await getDb()
        .select()
        .from(schema.documentBodyIntents)
        .where(eq(schema.documentBodyIntents.documentId, documentId)),
    ).toEqual([
      expect.objectContaining({
        authoredBaseRevision: 0,
        committedRevision: 1,
        canonicalChanged: true,
      }),
    ]);
  });

  it("retains Keep mine when an update requires preservation", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    const updateSpy = vi.spyOn(updateDocument, "run").mockResolvedValueOnce({
      preservationRequired: true,
      id: documentId,
      document: { ...(await documentRowForDraftTest(documentId)) },
      reason: "provenance",
      checkpointId: "preserved-draft",
    } as Parameters<typeof updateDocument.run>[1]);

    await expect(
      asUser(OWNER, () =>
        resolveDraft.run({
          choice: "keep_mine",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Local recovery",
          expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
        }),
      ),
    ).resolves.toMatchObject({ status: "document_conflict" });
    updateSpy.mockRestore();
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toMatchObject({ content: "Local recovery" });
    expect(await documentRowForDraftTest(documentId)).toMatchObject({
      content: "Server body",
    });
  });

  it("allows only one request to apply a claimed recovery choice", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    let release!: () => void;
    let started!: () => void;
    const startedPromise = new Promise<void>((resolve) => (started = resolve));
    const releasePromise = new Promise<void>((resolve) => (release = resolve));
    const originalRun = updateDocument.run.bind(updateDocument);
    const updateSpy = vi
      .spyOn(updateDocument, "run")
      .mockImplementationOnce(async (...callArgs) => {
        started();
        await releasePromise;
        return originalRun(...callArgs);
      });
    const request = {
      choice: "keep_mine" as const,
      documentId,
      expectedDraftVersion: 1,
      expectedDraftTitle: "Builder row",
      expectedDraftContent: "Local recovery",
      expectedDocumentUpdatedAt: before.updatedAt,
    };
    const first = asUser(OWNER, () => resolveDraft.run(request));
    await startedPromise;
    await expect(
      asUser(OWNER, () => resolveDraft.run(request)),
    ).rejects.toThrow("already being applied");
    release();
    await expect(first).resolves.toMatchObject({
      status: "resolved",
      choice: "keep_mine",
    });
    updateSpy.mockRestore();
  });

  it("recovers an abandoned processing claim after its lease expires", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    const updateSpy = vi
      .spyOn(updateDocument, "run")
      .mockRejectedValueOnce(new Error("worker stopped"));
    const request = {
      choice: "keep_mine" as const,
      documentId,
      expectedDraftVersion: 1,
      expectedDraftTitle: "Builder row",
      expectedDraftContent: "Local recovery",
      expectedDocumentUpdatedAt: before.updatedAt,
    };
    await expect(
      asUser(OWNER, () => resolveDraft.run(request)),
    ).rejects.toThrow("worker stopped");
    updateSpy.mockRestore();
    const [claim] = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.documentId, documentId),
          eq(
            schema.documentVersions.operation,
            "claim-preview-draft-keep_mine",
          ),
        ),
      );
    await getDb()
      .update(schema.documentVersions)
      .set({
        chatContext: JSON.stringify({
          ...JSON.parse(claim.chatContext),
          status: "processing",
          processingStartedAt: "2026-01-01T00:00:00.000Z",
        }),
      })
      .where(eq(schema.documentVersions.id, claim.id));
    await getDb()
      .delete(schema.documentPreviewDrafts)
      .where(eq(schema.documentPreviewDrafts.documentId, documentId));

    await expect(
      asUser(OWNER, () => resolveDraft.run(request)),
    ).resolves.toMatchObject({ status: "resolved", choice: "keep_mine" });
  });

  it("keeps the draft's body hash when a retried claim puts the draft back", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    const baseContentHash = `sha256:${"a".repeat(64)}`;
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Local recovery"),
          baseContentHash,
          deferredReason: "conflict",
        },
      }),
    );
    const updateSpy = vi
      .spyOn(updateDocument, "run")
      .mockRejectedValueOnce(new Error("worker stopped"))
      .mockRejectedValueOnce(new Error("retry stopped"));
    const request = {
      choice: "keep_mine" as const,
      documentId,
      expectedDraftVersion: 1,
      expectedDraftTitle: "Builder row",
      expectedDraftContent: "Local recovery",
      expectedDocumentUpdatedAt: before.updatedAt,
    };
    try {
      await expect(
        asUser(OWNER, () => resolveDraft.run(request)),
      ).rejects.toThrow("worker stopped");
      const [claim] = await getDb()
        .select()
        .from(schema.documentVersions)
        .where(
          and(
            eq(schema.documentVersions.documentId, documentId),
            eq(
              schema.documentVersions.operation,
              "claim-preview-draft-keep_mine",
            ),
          ),
        );
      // A worker that stopped before putting the draft back leaves its claim
      // processing; the failed request above put it back as claimed.
      await getDb()
        .update(schema.documentVersions)
        .set({
          chatContext: JSON.stringify({
            ...JSON.parse(claim.chatContext),
            status: "processing",
            processingStartedAt: "2026-01-01T00:00:00.000Z",
          }),
        })
        .where(eq(schema.documentVersions.id, claim.id));
      await getDb()
        .delete(schema.documentPreviewDrafts)
        .where(eq(schema.documentPreviewDrafts.documentId, documentId));

      await expect(
        asUser(OWNER, () => resolveDraft.run(request)),
      ).rejects.toThrow("retry stopped");
    } finally {
      updateSpy.mockRestore();
    }
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toMatchObject({ content: "Local recovery", baseContentHash });
  });

  it("settles a retried Use saved whose first request stopped before settling", async () => {
    const documentId = await createDocument();
    const draft = {
      ...payload("Discarded local body"),
      deferredReason: "conflict" as const,
      editorSessionId: "use-saved-tab",
      editGeneration: 6,
    };
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft,
      }),
    );
    const request = {
      choice: "use_saved" as const,
      documentId,
      expectedDraftVersion: 1,
      expectedDraftTitle: "Builder row",
      expectedDraftContent: "Discarded local body",
      expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
    };
    const settleSpy = stopSettlingEditor(draft.editorSessionId);
    try {
      await expect(
        asUser(OWNER, () => resolveDraft.run(request)),
      ).rejects.toThrow("settlement stopped");
    } finally {
      settleSpy.mockRestore();
    }

    await expect(
      asUser(OWNER, () => resolveDraft.run(request)),
    ).resolves.toEqual({ status: "resolved", choice: "use_saved" });
    await expect(
      asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft,
        }),
      ),
    ).resolves.toEqual({ status: "superseded", draft: null });
    const delayedSaveBase = await authoredSaveBase(
      documentId,
      "Discarded local body",
    );
    const delayed = await asUser(OWNER, () =>
      updateDocument.run(
        {
          id: documentId,
          content: "Discarded local body",
          ...delayedSaveBase,
          editorSessionId: draft.editorSessionId,
          editorEditGeneration: draft.editGeneration,
          editorSnapshotTitle: "Builder row",
          editorSnapshotContent: "Discarded local body",
          browserSaveAttemptId: "delayed-use-saved-attempt",
          reuseLabels: [],
        },
        { caller: "frontend" } as Parameters<typeof updateDocument.run>[1],
      ),
    );
    expect(delayed).toMatchObject({
      superseded: true,
      discardedGeneration: draft.editGeneration,
    });
    expect((await documentRowForDraftTest(documentId)).content).toBe(
      "Server body",
    );
  });

  it.each(["keep_mine", "save_separately"] as const)(
    "settles a %s choice applied by a worker that stopped before settling",
    async (choice) => {
      const documentId = await createDocument();
      const draft = {
        ...payload("Local recovery"),
        deferredReason: "conflict" as const,
        editorSessionId: `${choice}-tab`,
        editGeneration: 4,
      };
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft,
        }),
      );
      const request = {
        choice,
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Local recovery",
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      };
      const settleSpy = stopSettlingEditor(draft.editorSessionId);
      try {
        await expect(
          asUser(OWNER, () => resolveDraft.run(request)),
        ).rejects.toThrow("settlement stopped");
      } finally {
        settleSpy.mockRestore();
      }
      // The choice's write landed; model a worker that stopped before
      // putting the draft back, as a crash would leave it.
      const [claim] = await getDb()
        .select()
        .from(schema.documentVersions)
        .where(
          and(
            eq(schema.documentVersions.documentId, documentId),
            eq(
              schema.documentVersions.operation,
              `claim-preview-draft-${choice}`,
            ),
          ),
        );
      await getDb()
        .update(schema.documentVersions)
        .set({
          chatContext: JSON.stringify({
            ...JSON.parse(claim.chatContext),
            status: "processing",
          }),
        })
        .where(eq(schema.documentVersions.id, claim.id));
      await getDb()
        .delete(schema.documentPreviewDrafts)
        .where(eq(schema.documentPreviewDrafts.documentId, documentId));

      await expect(
        asUser(OWNER, () => resolveDraft.run(request)),
      ).resolves.toMatchObject({ status: "resolved", choice });
      await expect(
        asUser(OWNER, () =>
          updateDraft.run({
            operation: "upsert",
            documentId,
            expectedVersion: null,
            draft,
          }),
        ),
      ).resolves.toEqual({ status: "superseded", draft: null });
    },
  );

  it.each(["use_saved", "keep_mine", "save_separately"] as const)(
    "settles a %s claim an earlier resolver marked resolved without settling",
    async (choice) => {
      const documentId = await createDocument();
      const draft = {
        ...payload("Local recovery"),
        deferredReason: "conflict" as const,
        editorSessionId: `unsettled-${choice}-tab`,
        editGeneration: 5,
      };
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft,
        }),
      );
      const request = {
        choice,
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Local recovery",
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      };
      const delayedSaveBase = await authoredSaveBase(
        documentId,
        "Local recovery",
      );
      const settleSpy = stopSettlingEditor(draft.editorSessionId);
      try {
        await expect(
          asUser(OWNER, () => resolveDraft.run(request)),
        ).rejects.toThrow("settlement stopped");
      } finally {
        settleSpy.mockRestore();
      }
      // Resolvers before this fix could mark a retried claim resolved without
      // settling it, and those claims are still in the database.
      await getDb()
        .update(schema.documentPreviewDraftSettlements)
        .set({ settledGeneration: -1, discardedGeneration: null })
        .where(
          eq(schema.documentPreviewDraftSettlements.documentId, documentId),
        );
      const [claim] = await getDb()
        .select()
        .from(schema.documentVersions)
        .where(
          and(
            eq(schema.documentVersions.documentId, documentId),
            eq(
              schema.documentVersions.operation,
              choice === "use_saved"
                ? "use-saved-preview-draft"
                : `claim-preview-draft-${choice}`,
            ),
          ),
        );
      await getDb()
        .update(schema.documentVersions)
        .set({
          chatContext: JSON.stringify({
            ...JSON.parse(claim.chatContext),
            status: "resolved",
          }),
        })
        .where(eq(schema.documentVersions.id, claim.id));
      await getDb()
        .delete(schema.documentPreviewDrafts)
        .where(eq(schema.documentPreviewDrafts.documentId, documentId));
      const unsettled = await getDb()
        .select()
        .from(schema.documentPreviewDraftSettlements)
        .where(
          eq(
            schema.documentPreviewDraftSettlements.editorSessionId,
            draft.editorSessionId,
          ),
        );
      expect(
        unsettled.map((row) => [
          row.settledGeneration,
          row.discardedGeneration,
        ]),
      ).toEqual([[-1, null]]);

      await expect(
        asUser(OWNER, () => resolveDraft.run(request)),
      ).resolves.toMatchObject({ status: "resolved", choice });
      await expect(
        asUser(OWNER, () =>
          updateDraft.run({
            operation: "upsert",
            documentId,
            expectedVersion: null,
            draft,
          }),
        ),
      ).resolves.toEqual({ status: "superseded", draft: null });
      if (choice === "keep_mine") return;
      const delayed = await asUser(OWNER, () =>
        updateDocument.run(
          {
            id: documentId,
            content: "Local recovery",
            ...delayedSaveBase,
            editorSessionId: draft.editorSessionId,
            editorEditGeneration: draft.editGeneration,
            editorSnapshotTitle: "Builder row",
            editorSnapshotContent: "Local recovery",
            browserSaveAttemptId: "delayed-unsettled-use-saved-attempt",
            reuseLabels: [],
          },
          { caller: "frontend" } as Parameters<typeof updateDocument.run>[1],
        ),
      );
      expect(delayed).toMatchObject({
        superseded: true,
        discardedGeneration: draft.editGeneration,
      });
      expect((await documentRowForDraftTest(documentId)).content).toBe(
        "Server body",
      );
    },
  );

  it.each(["use_saved", "keep_mine", "save_separately"] as const)(
    "preserves an identity-less exact draft on resolved %s retry after the page advances",
    async (choice) => {
      const documentId = await createDocument();
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft: { ...payload("Local recovery"), deferredReason: "conflict" },
        }),
      );
      const [originalDraft] = await getDb()
        .select()
        .from(schema.documentPreviewDrafts)
        .where(eq(schema.documentPreviewDrafts.documentId, documentId));
      expect(originalDraft).toMatchObject({
        editorSessionId: null,
        editGeneration: null,
      });
      const request = {
        choice,
        documentId,
        expectedDraftVersion: originalDraft.version,
        expectedDraftTitle: originalDraft.title,
        expectedDraftContent: originalDraft.content,
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      };
      await expect(
        asUser(OWNER, () => resolveDraft.run(request)),
      ).resolves.toMatchObject({ status: "resolved", choice });
      await getDb()
        .update(schema.documents)
        .set({
          title: "Peer revision",
          content: "Peer body",
          updatedAt: "2099-01-01T00:00:00.000Z",
        })
        .where(eq(schema.documents.id, documentId));
      const advancedDocument = await documentRowForDraftTest(documentId);
      // Historical resolved claims can coexist with their exact original draft.
      await getDb().insert(schema.documentPreviewDrafts).values(originalDraft);

      const retry = await asUser(OWNER, () => resolveDraft.run(request));
      const remainingDrafts = await getDb()
        .select()
        .from(schema.documentPreviewDrafts)
        .where(eq(schema.documentPreviewDrafts.documentId, documentId));
      expect({ retry, remainingDrafts }).toEqual({
        retry: { status: "document_conflict", document: advancedDocument },
        remainingDrafts: [originalDraft],
      });
      expect(await documentRowForDraftTest(documentId)).toEqual(
        advancedDocument,
      );

      await getDb()
        .delete(schema.documentPreviewDrafts)
        .where(eq(schema.documentPreviewDrafts.id, originalDraft.id));
      await expect(
        asUser(OWNER, () => resolveDraft.run(request)),
      ).resolves.toMatchObject({ status: "resolved", choice });
      expect(await documentRowForDraftTest(documentId)).toEqual(
        advancedDocument,
      );
    },
  );

  it.each(
    (["use_saved", "keep_mine", "save_separately"] as const).flatMap((choice) =>
      [false, true].flatMap((legacy) =>
        [false, true].map((exactDraft) => ({ choice, legacy, exactDraft })),
      ),
    ),
  )(
    "fences resolved $choice before releasing the page lock (legacy=$legacy, exactDraft=$exactDraft)",
    async ({ choice, legacy, exactDraft }) => {
      const documentId = await createDocument();
      const draft = {
        ...payload("Local recovery"),
        deferredReason: "conflict" as const,
        editorSessionId: `gap-${documentId}`,
        editGeneration: 5,
      };
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft,
        }),
      );
      const [originalDraft] = await getDb()
        .select()
        .from(schema.documentPreviewDrafts)
        .where(eq(schema.documentPreviewDrafts.documentId, documentId));
      const request = {
        choice,
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: draft.title,
        expectedDraftContent: draft.content,
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      };
      await asUser(OWNER, () => resolveDraft.run(request));
      const [claim] = await getDb()
        .select()
        .from(schema.documentVersions)
        .where(
          and(
            eq(schema.documentVersions.documentId, documentId),
            eq(
              schema.documentVersions.operation,
              choice === "use_saved"
                ? "use-saved-preview-draft"
                : `claim-preview-draft-${choice}`,
            ),
          ),
        );
      expect(JSON.parse(claim.chatContext).status).toBe("resolved");
      if (legacy) {
        const id = await legacyClaimId(request);
        if (choice === "save_separately") {
          await getDb()
            .update(schema.documents)
            .set({ id: id.replace("draft-claim-", "recovery-") })
            .where(
              eq(
                schema.documents.id,
                claim.id.replace("draft-claim-", "recovery-"),
              ),
            );
        }
        await getDb()
          .update(schema.documentVersions)
          .set({ id })
          .where(eq(schema.documentVersions.id, claim.id));
      }
      // Recreate a historical resolver's resolved claim without its fence.
      await getDb()
        .update(schema.documentPreviewDraftSettlements)
        .set({ settledGeneration: -1, discardedGeneration: null })
        .where(
          eq(schema.documentPreviewDraftSettlements.documentId, documentId),
        );
      if (exactDraft) {
        await getDb()
          .update(schema.documents)
          .set({ updatedAt: request.expectedDocumentUpdatedAt })
          .where(eq(schema.documents.id, documentId));
        await getDb()
          .insert(schema.documentPreviewDrafts)
          .values(originalDraft);
        const settle = settlement.settlePreviewDocumentDraft;
        const stop = vi
          .spyOn(settlement, "settlePreviewDocumentDraft")
          .mockImplementationOnce(async (input) => {
            await settle(input);
            throw new Error("stop after fence before commit");
          });
        try {
          await expect(
            asUser(OWNER, () => resolveDraft.run(request)),
          ).rejects.toThrow("stop after fence before commit");
        } finally {
          stop.mockRestore();
        }
        expect(
          await getDb()
            .select()
            .from(schema.documentPreviewDrafts)
            .where(eq(schema.documentPreviewDrafts.documentId, documentId)),
        ).toEqual([originalDraft]);
        expect(
          await getDb()
            .select()
            .from(schema.documentPreviewDraftSettlements)
            .where(
              and(
                eq(
                  schema.documentPreviewDraftSettlements.documentId,
                  documentId,
                ),
                eq(
                  schema.documentPreviewDraftSettlements.editorSessionId,
                  draft.editorSessionId,
                ),
              ),
            ),
        ).toEqual([
          expect.objectContaining({
            settledGeneration: -1,
            discardedGeneration: null,
          }),
        ]);
      }
      const before = await documentRowForDraftTest(documentId);
      const saveBase = await authoredSaveBase(documentId, draft.content);
      const db = getDb();
      const transaction = db.transaction.bind(db);
      let injected = false;
      let delayed: unknown;
      const queries: string[] = [];
      const transactionSpy = vi
        .spyOn(db, "transaction")
        .mockImplementation(async (fn) => {
          const result = await transaction((tx) =>
            fn(injected ? tx : traceDraftTransaction(tx, queries)),
          );
          if (!injected) {
            // This is after claimExactDraft commits, before its caller resumes
            // and can start the old split settlement transaction.
            injected = true;
            delayed = await asUser(OWNER, () =>
              choice !== "keep_mine"
                ? updateDocument.run(
                    {
                      id: documentId,
                      content: draft.content,
                      ...saveBase,
                      baseTitle: before.title,
                      editorSessionId: draft.editorSessionId,
                      editorEditGeneration: draft.editGeneration,
                      editorSnapshotTitle: draft.title,
                      editorSnapshotContent: draft.content,
                      browserSaveAttemptId: `gap-save-${documentId}`,
                      reuseLabels: [],
                    },
                    { caller: "frontend" } as Parameters<
                      typeof updateDocument.run
                    >[1],
                  )
                : updateDraft.run({
                    operation: "upsert",
                    documentId,
                    expectedVersion: null,
                    draft,
                  }),
            );
          }
          return result;
        });
      try {
        await expect(
          asUser(OWNER, () => resolveDraft.run(request)),
        ).resolves.toMatchObject({ status: "resolved", choice });
      } finally {
        transactionSpy.mockRestore();
      }
      expect(injected).toBe(true);
      expect(delayed).toMatchObject(
        choice !== "keep_mine"
          ? { superseded: true, discardedGeneration: draft.editGeneration }
          : { status: "superseded", draft: null },
      );
      expect((await documentRowForDraftTest(documentId)).content).toBe(
        before.content,
      );
      const pageLock = queries.findIndex(
        (query) =>
          query.includes('from "documents"') && query.includes("for update"),
      );
      const claimLock = queries.findIndex(
        (query) =>
          query.includes('from "document_versions"') &&
          query.includes("for update"),
      );
      const settlementLock = queries.findIndex(
        (query) =>
          query.includes('from "document_preview_draft_settlements"') &&
          query.includes("for update"),
      );
      const firstDraftWrite = queries.findIndex(
        (query) =>
          query.startsWith('delete from "document_preview_drafts"') ||
          (query.includes('from "document_preview_drafts"') &&
            query.includes("for update")),
      );
      expect(pageLock).toBeGreaterThanOrEqual(0);
      expect(claimLock).toBeGreaterThan(pageLock);
      expect(settlementLock).toBeGreaterThan(claimLock);
      expect(firstDraftWrite).toBeGreaterThan(settlementLock);
      await expect(
        asUser(OWNER, () => resolveDraft.run(request)),
      ).resolves.toMatchObject({ status: "resolved", choice });
      await expect(
        asUser(OWNER, () => getDraft.run({ documentId })),
      ).resolves.toMatchObject({ draft: null });
      if (!legacy && !exactDraft) {
        for (const replacement of [
          { ...draft, editGeneration: draft.editGeneration + 1 },
          { ...draft, editorSessionId: `${draft.editorSessionId}-other` },
        ]) {
          const retained = await asUser(OWNER, () =>
            updateDraft.run({
              operation: "upsert",
              documentId,
              expectedVersion: null,
              draft: replacement,
            }),
          );
          expect(retained.status).toBe("saved");
          await getDb()
            .update(schema.documentPreviewDraftSettlements)
            .set({ settledGeneration: -1, discardedGeneration: null })
            .where(
              eq(schema.documentPreviewDraftSettlements.documentId, documentId),
            );
          await expect(
            asUser(OWNER, () => resolveDraft.run(request)),
          ).resolves.toMatchObject({ status: "resolved", choice });
          await expect(
            asUser(OWNER, () => getDraft.run({ documentId })),
          ).resolves.toMatchObject({ draft: retained.draft });
          await getDb()
            .delete(schema.documentPreviewDrafts)
            .where(eq(schema.documentPreviewDrafts.documentId, documentId));
        }
      }
    },
  );

  it("fences an expired worker when a retry completes the side effect first", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    let release!: () => void;
    let started!: () => void;
    const startedPromise = new Promise<void>((resolve) => (started = resolve));
    const releasePromise = new Promise<void>((resolve) => (release = resolve));
    const originalRun = updateDocument.run.bind(updateDocument);
    const updateSpy = vi
      .spyOn(updateDocument, "run")
      .mockImplementationOnce(async (...callArgs) => {
        started();
        await releasePromise;
        return originalRun(...callArgs);
      });
    const request = {
      choice: "keep_mine" as const,
      documentId,
      expectedDraftVersion: 1,
      expectedDraftTitle: "Builder row",
      expectedDraftContent: "Local recovery",
      expectedDocumentUpdatedAt: before.updatedAt,
    };
    const expiredWorker = asUser(OWNER, () => resolveDraft.run(request));
    await startedPromise;
    const [claim] = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.documentId, documentId),
          eq(
            schema.documentVersions.operation,
            "claim-preview-draft-keep_mine",
          ),
        ),
      );
    await getDb()
      .update(schema.documentVersions)
      .set({
        chatContext: JSON.stringify({
          ...JSON.parse(claim.chatContext),
          processingStartedAt: "2026-01-01T00:00:00.000Z",
        }),
      })
      .where(eq(schema.documentVersions.id, claim.id));

    await expect(
      asUser(OWNER, () => resolveDraft.run(request)),
    ).resolves.toMatchObject({ status: "resolved", choice: "keep_mine" });
    release();
    await expect(expiredWorker).resolves.toMatchObject({
      status: "resolved",
      choice: "keep_mine",
    });
    updateSpy.mockRestore();
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toBeNull();
    const [current] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    expect(current.content).toBe("Local recovery");
  });

  it("resumes a claim stored under the legacy recovery id", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    const request = {
      choice: "keep_mine" as const,
      documentId,
      expectedDraftVersion: 1,
      expectedDraftTitle: "Builder row",
      expectedDraftContent: "Local recovery",
      expectedDocumentUpdatedAt: before.updatedAt,
    };
    const updateSpy = vi
      .spyOn(updateDocument, "run")
      .mockRejectedValueOnce(new Error("worker stopped"));
    await expect(
      asUser(OWNER, () => resolveDraft.run(request)),
    ).rejects.toThrow("worker stopped");
    updateSpy.mockRestore();
    const [claim] = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.documentId, documentId),
          eq(
            schema.documentVersions.operation,
            "claim-preview-draft-keep_mine",
          ),
        ),
      );
    const legacyId = await legacyClaimId(request);
    await getDb()
      .update(schema.documentVersions)
      .set({ id: legacyId })
      .where(eq(schema.documentVersions.id, claim.id));
    await getDb()
      .delete(schema.documentPreviewDrafts)
      .where(eq(schema.documentPreviewDrafts.documentId, documentId));
    const legacyPayload = JSON.parse(claim.chatContext);
    delete legacyPayload.expectedDocumentUpdatedAt;
    await getDb()
      .update(schema.documentVersions)
      .set({
        chatContext: JSON.stringify({
          ...legacyPayload,
          status: "processing",
          processingStartedAt: "2026-01-01T00:00:00.000Z",
        }),
      })
      .where(eq(schema.documentVersions.id, legacyId));

    await expect(
      asUser(OWNER, () => resolveDraft.run(request)),
    ).resolves.toMatchObject({ status: "resolved", choice: "keep_mine" });
  });

  it("does not reuse a legacy claim for a later identical draft", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    const [currentDraft] = await getDb()
      .select()
      .from(schema.documentPreviewDrafts)
      .where(eq(schema.documentPreviewDrafts.documentId, documentId));
    const request = {
      choice: "keep_mine" as const,
      documentId,
      expectedDraftVersion: 1,
      expectedDraftTitle: "Builder row",
      expectedDraftContent: "Local recovery",
      expectedDocumentUpdatedAt: before.updatedAt,
    };
    const legacyId = await legacyClaimId(request);
    const now = new Date().toISOString();
    await getDb()
      .insert(schema.documentVersions)
      .values({
        id: legacyId,
        ownerEmail: OWNER,
        documentId,
        title: request.expectedDraftTitle,
        content: request.expectedDraftContent,
        chatContext: JSON.stringify({
          choice: "keep_mine",
          status: "resolved",
          draftId: "an-older-identical-draft",
          baseDocumentUpdatedAt: null,
          loadedContentWasEmpty: 0,
          deferredReason: "conflict",
          createdAt: now,
          updatedAt: now,
        }),
        actorEmail: OWNER,
        actorKind: "human",
        origin: "frontend",
        groupKind: "operation",
        groupId: "draft-recovery:old",
        operation: "claim-preview-draft-keep_mine",
        checkpointKind: "recovery",
        createdAt: now,
        updatedAt: now,
      });

    const updateSpy = vi
      .spyOn(updateDocument, "run")
      .mockRejectedValueOnce(new Error("worker stopped"));
    await expect(
      asUser(OWNER, () => resolveDraft.run(request)),
    ).rejects.toThrow("worker stopped");
    updateSpy.mockRestore();
    await expect(
      asUser(OWNER, () => resolveDraft.run(request)),
    ).resolves.toMatchObject({ status: "resolved", choice: "keep_mine" });
    const claims = await getDb()
      .select({ id: schema.documentVersions.id })
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.documentId, documentId),
          eq(
            schema.documentVersions.operation,
            "claim-preview-draft-keep_mine",
          ),
        ),
      );
    expect(currentDraft.id).not.toBe("an-older-identical-draft");
    expect(claims.map(({ id }) => id)).toContain(legacyId);
    expect(claims).toHaveLength(2);
  });

  it("does not let an older processor resolve a replacement processing token", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    const originalRun = updateDocument.run.bind(updateDocument);
    const updateSpy = vi
      .spyOn(updateDocument, "run")
      .mockImplementationOnce(async (...callArgs) => {
        const result = await originalRun(...callArgs);
        const [claim] = await getDb()
          .select()
          .from(schema.documentVersions)
          .where(
            and(
              eq(schema.documentVersions.documentId, documentId),
              eq(
                schema.documentVersions.operation,
                "claim-preview-draft-keep_mine",
              ),
            ),
          );
        await getDb()
          .update(schema.documentVersions)
          .set({
            chatContext: JSON.stringify({
              ...JSON.parse(claim.chatContext),
              processingToken: "replacement-token",
            }),
          })
          .where(eq(schema.documentVersions.id, claim.id));
        return result;
      });

    await expect(
      asUser(OWNER, () =>
        resolveDraft.run({
          choice: "keep_mine",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Local recovery",
          expectedDocumentUpdatedAt: before.updatedAt,
        }),
      ),
    ).rejects.toThrow("already being applied");
    updateSpy.mockRestore();
    const [claim] = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.documentId, documentId),
          eq(
            schema.documentVersions.operation,
            "claim-preview-draft-keep_mine",
          ),
        ),
      );
    expect(JSON.parse(claim.chatContext)).toMatchObject({
      status: "processing",
      processingToken: "replacement-token",
    });
  });

  it("keeps the local version against the exact displayed page and preserves history", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );

    const result = await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "keep_mine",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Local recovery",
        expectedDocumentUpdatedAt: before.updatedAt,
      }),
    );

    expect(result.status).toBe("resolved");
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toBeNull();
    const [current] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    expect(current.content).toBe("Local recovery");
    await expect(
      asUser(OWNER, () =>
        resolveDraft.run({
          choice: "keep_mine",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Local recovery",
          expectedDocumentUpdatedAt: before.updatedAt,
        }),
      ),
    ).resolves.toMatchObject({ status: "resolved", choice: "keep_mine" });
    const versions = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, documentId));
    expect(versions.map((version: any) => version.content)).toEqual(
      expect.arrayContaining(["Server body", "Local recovery"]),
    );
  });

  it("finishes an already-applied Keep mine claim after resolution marking was interrupted", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "keep_mine",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Local recovery",
        expectedDocumentUpdatedAt: before.updatedAt,
      }),
    );
    const [claim] = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.documentId, documentId),
          eq(
            schema.documentVersions.operation,
            "claim-preview-draft-keep_mine",
          ),
        ),
      );
    const claimPayload = JSON.parse(claim.chatContext);
    await getDb()
      .update(schema.documentVersions)
      .set({
        chatContext: JSON.stringify({
          ...claimPayload,
          status: "processing",
          processingToken: "interrupted-request",
          processingStartedAt: "2026-01-01T00:00:00.000Z",
        }),
      })
      .where(eq(schema.documentVersions.id, claim.id));

    await expect(
      asUser(OWNER, () =>
        resolveDraft.run({
          choice: "keep_mine",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Local recovery",
          expectedDocumentUpdatedAt: before.updatedAt,
        }),
      ),
    ).resolves.toMatchObject({ status: "resolved", choice: "keep_mine" });
  });

  it("preserves a matching leading H1 when Keep mine resolves a draft", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    const content = "# Builder row\n\nLocal recovery";
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload(content), deferredReason: "conflict" },
      }),
    );

    await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "keep_mine",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: content,
        expectedDocumentUpdatedAt: before.updatedAt,
      }),
    );
    const [current] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    expect(current.content).toBe(content);
  });

  it("keeps a newer page and the exact draft when Keep mine sees an unseen revision", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    await getDb()
      .update(schema.documents)
      .set({
        content: "Unseen body",
        updatedAt: new Date(Date.now() + 1_000).toISOString(),
      })
      .where(eq(schema.documents.id, documentId));

    const result = await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "keep_mine",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Local recovery",
        expectedDocumentUpdatedAt: before.updatedAt,
      }),
    );
    expect(result.status).toBe("document_conflict");
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft?.content,
    ).toBe("Local recovery");
  });

  it("keeps an edit that lands between the Keep mine claim and save", async () => {
    const documentId = await createDocument();
    const before = await documentRowForDraftTest(documentId);
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    const originalRun = updateDocument.run.bind(updateDocument);
    const updateSpy = vi
      .spyOn(updateDocument, "run")
      .mockImplementationOnce(async (args, ctx) => {
        await originalRun({ id: documentId, content: "Intervening edit" });
        return originalRun(args, ctx);
      });
    try {
      const result = await asUser(OWNER, () =>
        resolveDraft.run({
          choice: "keep_mine",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Local recovery",
          expectedDocumentUpdatedAt: before.updatedAt,
        }),
      );
      expect(result.status).toBe("document_conflict");
      expect((await documentRowForDraftTest(documentId)).content).toBe(
        "Intervening edit",
      );
      expect(
        (await asUser(OWNER, () => getDraft.run({ documentId }))).draft
          ?.content,
      ).toBe("Local recovery");
    } finally {
      updateSpy.mockRestore();
    }
  });

  it("preserves a claimed draft in Version History when a newer draft wins restoration", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Claimed recovery"), deferredReason: "conflict" },
      }),
    );
    const updateSpy = vi
      .spyOn(updateDocument, "run")
      .mockImplementationOnce(async () => {
        await updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft: { ...payload("Newer recovery"), deferredReason: "conflict" },
        });
        return { conflict: true, document: {} } as any;
      });

    await expect(
      asUser(OWNER, () =>
        resolveDraft.run({
          choice: "keep_mine",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Claimed recovery",
          expectedDocumentUpdatedAt: before.updatedAt,
        }),
      ),
    ).rejects.toThrow("preserved in Version History");
    updateSpy.mockRestore();

    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft?.content,
    ).toBe("Newer recovery");
    const versions = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, documentId));
    expect(versions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          content: "Claimed recovery",
          operation: "claim-preview-draft-keep_mine",
          checkpointKind: "recovery",
        }),
      ]),
    );
  });

  it("archives local edits in Version History before using the saved page", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "use_saved",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Local recovery",
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      }),
    );
    await expect(
      asUser(OWNER, () =>
        resolveDraft.run({
          choice: "use_saved",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Local recovery",
          expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
        }),
      ),
    ).resolves.toEqual({ status: "resolved", choice: "use_saved" });

    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toBeNull();
    expect(
      (
        await getDb()
          .select()
          .from(schema.documents)
          .where(eq(schema.documents.id, documentId))
      )[0].content,
    ).toBe("Server body");
    const recovery = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, documentId));
    expect(recovery).toEqual([
      expect.objectContaining({
        content: "Local recovery",
        checkpointKind: "recovery",
        operation: "use-saved-preview-draft",
      }),
    ]);
  });

  it("rejects a delayed browser save after Use saved settles its generation", async () => {
    const documentId = await createDocument();
    const editorSessionId = "use-saved-tab";
    const editGeneration = 6;
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Discarded local body"),
          deferredReason: "conflict",
          editorSessionId,
          editGeneration,
        },
      }),
    );

    await expect(
      asUser(OWNER, () =>
        resolveDraft.run({
          choice: "use_saved",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Discarded local body",
          expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
        }),
      ),
    ).resolves.toEqual({ status: "resolved", choice: "use_saved" });

    const beforeDelayedSave = await documentRowForDraftTest(documentId);
    const historyBeforeDelayedSave = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, documentId));

    const delayed = await asUser(OWNER, () =>
      updateDocument.run(
        {
          id: documentId,
          content: "Discarded local body",
          editorSessionId,
          editorEditGeneration: editGeneration,
          editorSnapshotTitle: "Builder row",
          editorSnapshotContent: "Discarded local body",
          browserSaveAttemptId: "delayed-use-saved-attempt",
          reuseLabels: [],
        },
        { caller: "frontend" } as any,
      ),
    );

    expect(delayed).toMatchObject({
      superseded: true,
      document: { content: "Server body" },
      editorSessionId,
      editGeneration,
      discardedGeneration: editGeneration,
    });
    expect(await documentRowForDraftTest(documentId)).toMatchObject({
      content: "Server body",
      bodyRevision: 0,
      updatedAt: beforeDelayedSave.updatedAt,
    });
    expect(
      await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, documentId)),
    ).toHaveLength(historyBeforeDelayedSave.length);
    expect(
      await getDb()
        .select()
        .from(schema.documentBodyIntents)
        .where(eq(schema.documentBodyIntents.documentId, documentId)),
    ).toHaveLength(0);
    expect(
      await getDb()
        .select()
        .from(schema.documentBrowserSaveAttempts)
        .where(eq(schema.documentBrowserSaveAttempts.documentId, documentId)),
    ).toHaveLength(0);
  });

  it("accepts a newer browser generation after Use saved", async () => {
    const documentId = await createDocument();
    const editorSessionId = "continued-use-saved-tab";
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Discarded generation six"),
          deferredReason: "conflict",
          editorSessionId,
          editGeneration: 6,
        },
      }),
    );
    await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "use_saved",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Discarded generation six",
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      }),
    );

    const saveBase = await authoredSaveBase(
      documentId,
      "Authored generation seven",
    );
    const saved = await asUser(OWNER, () =>
      updateDocument.run(
        {
          id: documentId,
          content: "Authored generation seven",
          ...saveBase,
          editorSessionId,
          editorEditGeneration: 7,
          editorSnapshotTitle: "Builder row",
          editorSnapshotContent: "Authored generation seven",
          browserSaveAttemptId: "generation-after-use-saved",
          reuseLabels: [],
        },
        { caller: "frontend" } as any,
      ),
    );

    expect(saved).toMatchObject({
      content: "Authored generation seven",
      browserSaveAttempt: { result: "applied" },
    });
    expect(await documentRowForDraftTest(documentId)).toMatchObject({
      content: "Authored generation seven",
      bodyRevision: 1,
    });
  });

  it("keeps the exact draft when Use saved was reviewed against an older page", async () => {
    const documentId = await createDocument();
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    await getDb()
      .update(schema.documents)
      .set({
        content: "Unseen saved body",
        updatedAt: new Date(Date.now() + 1_000).toISOString(),
      })
      .where(eq(schema.documents.id, documentId));

    const result = await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "use_saved",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Local recovery",
        expectedDocumentUpdatedAt: before.updatedAt,
      }),
    );

    expect(result.status).toBe("document_conflict");
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft?.content,
    ).toBe("Local recovery");
  });

  it.each(["renamed", "edited"] as const)(
    "replays a resolved separate choice after its copy is %s",
    async (change) => {
      const documentId = await createDocument();
      const before = found(await documentRowForDraftTest(documentId));
      const draft = {
        ...payload("Local recovery"),
        editorSessionId: `resolved-copy-${documentId}`,
        editGeneration: 5,
      };
      const sourceBase = await authoredSaveBase(documentId, draft.content);
      await asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft,
        }),
      );
      const request = {
        choice: "save_separately" as const,
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: draft.title,
        expectedDraftContent: draft.content,
        expectedDocumentUpdatedAt: before.updatedAt,
      };
      const completed = await asUser(OWNER, () => resolveDraft.run(request));
      const copyId = found(completed.createdDocumentId);
      const copy = found(await documentRowForDraftTest(copyId));
      const title = change === "renamed" ? "Renamed recovery copy" : copy.title;
      const content =
        change === "edited" ? "Edited recovery copy" : copy.content;
      const copyBase = await authoredSaveBase(copyId, content);
      await asUser(OWNER, () =>
        updateDocument.run(
          {
            id: copyId,
            title,
            content,
            ...copyBase,
            baseTitle: copy.title,
            editorSessionId: `copy-editor-${documentId}`,
            editorEditGeneration: 1,
            editorSnapshotTitle: title,
            editorSnapshotContent: content,
            browserSaveAttemptId: `copy-write-${documentId}`,
            reuseLabels: [],
          },
          { caller: "frontend" } as Parameters<typeof updateDocument.run>[1],
        ),
      );
      const changedCopy = found(await documentRowForDraftTest(copyId));
      expect(changedCopy).toMatchObject({ title, content });
      const claims = await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, documentId));
      expect(claims).toEqual([
        expect.objectContaining({
          chatContext: expect.stringContaining('"status":"resolved"'),
        }),
      ]);
      // Model an older completed claim whose generation fence is missing.
      await getDb()
        .update(schema.documentPreviewDraftSettlements)
        .set({ settledGeneration: -1, discardedGeneration: null })
        .where(
          eq(schema.documentPreviewDraftSettlements.documentId, documentId),
        );
      const rowsBefore = await getDb()
        .select({ id: schema.documents.id })
        .from(schema.documents);
      await expect(
        asUser(OWNER, () => resolveDraft.run(request)),
      ).resolves.toMatchObject({
        status: "resolved",
        createdDocumentId: copyId,
        urlPath: completed.urlPath,
      });
      expect(await documentRowForDraftTest(copyId)).toEqual(changedCopy);
      expect(await documentRowForDraftTest(documentId)).toEqual(before);
      expect(
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, documentId)),
      ).toEqual(claims);
      expect(
        await getDb()
          .select({ id: schema.documents.id })
          .from(schema.documents),
      ).toEqual(rowsBefore);
      expect(
        await editorSettlement(documentId, draft.editorSessionId),
      ).toMatchObject({
        settledGeneration: 5,
        discardedGeneration: 5,
      });
      const delayed = await asUser(OWNER, () =>
        updateDocument.run(
          {
            id: documentId,
            content: draft.content,
            ...sourceBase,
            editorSessionId: draft.editorSessionId,
            editorEditGeneration: draft.editGeneration,
            editorSnapshotTitle: draft.title,
            editorSnapshotContent: draft.content,
            browserSaveAttemptId: `resolved-copy-delayed-${documentId}`,
            reuseLabels: [],
          },
          { caller: "frontend" } as Parameters<typeof updateDocument.run>[1],
        ),
      );
      expect(delayed).toMatchObject({
        superseded: true,
        discardedGeneration: 5,
      });
      expect(await documentRowForDraftTest(documentId)).toEqual(before);
    },
  );

  it("does not complete an unfinished separate choice after its copy changes", async () => {
    const documentId = await createDocument();
    const draft = {
      ...payload("Local recovery"),
      editorSessionId: `unfinished-copy-${documentId}`,
      editGeneration: 5,
    };
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft,
      }),
    );
    const create = createRecoveryDocument.run.bind(createRecoveryDocument);
    const spy = vi
      .spyOn(createRecoveryDocument, "run")
      .mockImplementationOnce(async (...args) => {
        const created = await create(...args);
        // A concurrent copy edit lands before the first claim can settle.
        await getDb()
          .update(schema.documents)
          .set({ title: "Changed before completion" })
          .where(eq(schema.documents.id, created.id));
        return created;
      });
    try {
      await expect(
        asUser(OWNER, () =>
          resolveDraft.run({
            choice: "save_separately",
            documentId,
            expectedDraftVersion: 1,
            expectedDraftTitle: draft.title,
            expectedDraftContent: draft.content,
            expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
          }),
        ),
      ).rejects.toThrow("The recovered copy could not be found.");
    } finally {
      spy.mockRestore();
    }
    const claims = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, documentId));
    expect(JSON.parse(found(claims[0]).chatContext)).not.toHaveProperty(
      "status",
      "resolved",
    );
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toMatchObject({ content: draft.content });
  });

  it("saves the exact local draft as one separate page without changing the original", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );

    const result = await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "save_separately",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Local recovery",
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      }),
    );

    expect(result).toMatchObject({
      status: "resolved",
      choice: "save_separately",
      createdDocumentId: expect.stringMatching(/^recovery-/),
    });
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toBeNull();
    const [original] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    const [copy] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, result.createdDocumentId!));
    expect(original.content).toBe("Server body");
    expect(copy).toMatchObject({
      title: "Builder row",
      content: "Local recovery",
      ownerEmail: OWNER,
    });

    const retry = await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "save_separately",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Local recovery",
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      }),
    );
    expect(retry).toMatchObject({
      status: "resolved",
      createdDocumentId: result.createdDocumentId,
      urlPath: result.urlPath,
    });

    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    await expect(
      asUser(OWNER, () =>
        resolveDraft.run({
          choice: "save_separately",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Local recovery",
          expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
        }),
      ),
    ).rejects.toThrow("saved draft changed");
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft?.content,
    ).toBe("Local recovery");
  });

  it("saves a local draft whose videos share an id as a separate page", async () => {
    const documentId = await createDocument();
    const video = (caption: string) =>
      `<video src="https://example.com/a.mp4" id="video-original">${caption}</video>`;
    const local = `Local recovery\n${video("Demo")}\n${video("Copy")}`;
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload(local), deferredReason: "conflict" },
      }),
    );

    outcomeCounter.mockClear();
    const result = await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "save_separately",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: local,
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      }),
    );
    // The page's outcome is counted after the action returns; let it land
    // here rather than in the next test's count.
    await vi.waitFor(() =>
      expect(outcomeCounter).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          operation: "create_document",
          outcome: "written",
        }),
      ),
    );

    expect(result).toMatchObject({ status: "resolved" });
    const [copy] = await getDb()
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, found(result.createdDocumentId)));
    expect(copy.content).toBe(local);
  });

  it("counts an idempotent inner create replay separately from the winning recovery write", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    const createAction = (await import("./create-document.js")).default;
    const runCreate = createAction.run;
    let replayError: unknown;

    const createSpy = vi
      .spyOn(createAction, "run")
      .mockImplementationOnce(async (args, ctx) => {
        await runCreate(args, ctx);
        try {
          return await runCreate(args, ctx);
        } catch (error) {
          replayError = error;
          throw error;
        }
      });
    const request = {
      choice: "save_separately" as const,
      documentId,
      expectedDraftVersion: 1,
      expectedDraftTitle: "Builder row",
      expectedDraftContent: "Local recovery",
      expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
    };
    outcomeCounter.mockClear();
    try {
      const resolved = await asUser(OWNER, () => resolveDraft.run(request));
      expect(resolved).toMatchObject({ status: "resolved" });
      expect(replayError).toBeUndefined();

      const [copy] = await getDb()
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, resolved.createdDocumentId!));
      expect(copy).toMatchObject({
        ownerEmail: OWNER,
        title: "Builder row",
        content: "Local recovery",
      });
      expect((await documentRowForDraftTest(documentId)).content).toBe(
        "Server body",
      );
      const retry = await asUser(OWNER, () => resolveDraft.run(request));
      expect(retry).toMatchObject({
        status: "resolved",
        createdDocumentId: resolved.createdDocumentId,
      });
      expect(createSpy).toHaveBeenCalledTimes(1);
      await vi.waitFor(() => expect(outcomeCounter).toHaveBeenCalledTimes(2));
      expect(
        outcomeCounter.mock.calls.map(([, dimensions]) => dimensions),
      ).toEqual([
        expect.objectContaining({
          operation: "create_document",
          outcome: "written",
          origin: "recovery",
          history_effect: "none",
        }),
        expect.objectContaining({
          operation: "create_document",
          outcome: "replayed",
          origin: "recovery",
          history_effect: "none",
        }),
      ]);
    } finally {
      createSpy.mockRestore();
    }
  });

  it("counts a committed recovery create once when a post-save step fails", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload("Local recovery"), deferredReason: "conflict" },
      }),
    );
    const { writeAppState } =
      await import("@agent-native/core/application-state");
    const appStateWrite = vi.mocked(writeAppState);
    appStateWrite.mockRejectedValueOnce(new Error("Post-save refresh failed"));
    outcomeCounter.mockClear();
    try {
      const resolved = await asUser(OWNER, () =>
        resolveDraft.run({
          choice: "save_separately",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Local recovery",
          expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
        }),
      );
      expect(resolved).toMatchObject({ status: "resolved" });
      const [copy] = await getDb()
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, resolved.createdDocumentId!));
      expect(copy).toMatchObject({
        ownerEmail: OWNER,
        title: "Builder row",
        content: "Local recovery",
      });
      await vi.waitFor(() => expect(outcomeCounter).toHaveBeenCalledTimes(1));
      expect(outcomeCounter).toHaveBeenCalledWith(
        "content_save_outcome_counts",
        expect.objectContaining({
          operation: "create_document",
          outcome: "written",
          origin: "recovery",
          history_effect: "none",
        }),
      );
    } finally {
      appStateWrite.mockReset();
    }
  });

  it("preserves a matching leading H1 in a separate recovery page", async () => {
    const documentId = await createDocument();
    const content = "# Builder row\n\nLocal recovery";
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: { ...payload(content), deferredReason: "conflict" },
      }),
    );

    const result = await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "save_separately",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: content,
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      }),
    );
    const [copy] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, result.createdDocumentId!));

    expect(copy.content).toBe(content);
  });

  it("saves a directly shared page into the collaborator's personal space", async () => {
    const documentId = await createDocument();
    await asUser(COLLABORATOR, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Collaborator recovery"),
          deferredReason: "conflict",
        },
      }),
    );

    const result = await asUser(COLLABORATOR, () =>
      resolveDraft.run({
        choice: "save_separately",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Collaborator recovery",
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      }),
    );
    const [copy] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, result.createdDocumentId!));

    expect(copy).toMatchObject({
      ownerEmail: COLLABORATOR,
      parentId: null,
      spaceId: (await import("./_content-spaces.js")).personalContentSpaceId(
        COLLABORATOR,
      ),
      orgId: null,
      visibility: "private",
      content: "Collaborator recovery",
    });
    const sharedHistory = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, documentId));
    expect(sharedHistory).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ content: "Collaborator recovery" }),
      ]),
    );
  });

  it("files an automatic recovery by who owns the page now, not what the client thinks", async () => {
    const documentId = await createDocument();
    const fileAs = async (user: string, content: string) => {
      await asUser(user, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft: { ...payload(content), deferredReason: "conflict" },
        }),
      );
      return asUser(user, () =>
        resolveDraft.run({
          choice: "automatic",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: content,
          expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
        }),
      );
    };

    const owners = await fileAs(OWNER, "Owner recovery");
    expect(owners).toMatchObject({ status: "resolved", choice: "use_saved" });
    expect(owners.createdDocumentId).toBeUndefined();
    const history = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, documentId));
    expect(history).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ content: "Owner recovery" }),
      ]),
    );

    const collaborators = await fileAs(COLLABORATOR, "Collaborator recovery");
    expect(collaborators).toMatchObject({
      status: "resolved",
      choice: "save_separately",
    });
    const [copy] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, collaborators.createdDocumentId ?? ""));
    expect(copy).toMatchObject({
      ownerEmail: COLLABORATOR,
      visibility: "private",
      content: "Collaborator recovery",
    });
    expect(collaborators.urlPath).toBe(`/page/${copy.id}`);
  });

  it("rejects a different terminal recovery choice for an already claimed draft", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: payload("Terminal recovery"),
      }),
    );
    await asUser(OWNER, () =>
      resolveDraft.run({
        choice: "use_saved",
        documentId,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Builder row",
        expectedDraftContent: "Terminal recovery",
        expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
      }),
    );

    await expect(
      asUser(OWNER, () =>
        resolveDraft.run({
          choice: "save_separately",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Terminal recovery",
          expectedDocumentUpdatedAt: documentUpdatedAt(documentId),
        }),
      ),
    ).rejects.toThrow("already resolved with another choice");
  });

  it("runs the additive migration and projects only the caller's draft fields", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: payload("owner draft"),
      }),
    );
    const result = await asUser(OWNER, () => getDraft.run({ documentId }));
    expect(result.draft).toMatchObject({
      documentId,
      content: "owner draft",
      version: 1,
    });
    expect(result.draft).not.toHaveProperty("ownerEmail");
    expect(result.draft).not.toHaveProperty("id");
  });

  it("keeps collaborator drafts private per request user", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: payload("owner draft"),
      }),
    );
    await asUser(COLLABORATOR, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: payload("collaborator draft"),
      }),
    );
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft?.content,
    ).toBe("owner draft");
    expect(
      (await asUser(COLLABORATOR, () => getDraft.run({ documentId }))).draft
        ?.content,
    ).toBe("collaborator draft");
  });

  it("keeps drafts isolated when a document moves between organizations", async () => {
    const documentId = await createDocument();
    await getDb()
      .update(schema.documents)
      .set({ orgId: "org-a" })
      .where(eq(schema.documents.id, documentId));
    await asUser(
      OWNER,
      () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft: payload("org A draft"),
        }),
      "org-a",
    );
    await getDb()
      .update(schema.documents)
      .set({ orgId: "org-b" })
      .where(eq(schema.documents.id, documentId));

    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }), "org-b")).draft,
    ).toBeNull();
    await asUser(
      OWNER,
      () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft: payload("org B draft"),
        }),
      "org-b",
    );
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }), "org-b")).draft
        ?.content,
    ).toBe("org B draft");
  });

  it("fails closed after editor access is revoked", async () => {
    const documentId = await createDocument();
    await getDb()
      .delete(schema.documentShares)
      .where(
        and(
          eq(schema.documentShares.resourceId, documentId),
          eq(schema.documentShares.principalId, COLLABORATOR),
        ),
      );
    await expect(
      asUser(COLLABORATOR, () => getDraft.run({ documentId })),
    ).rejects.toThrow();
  });

  it("answers a reader without edit access instead of refusing, and keeps any old draft private", async () => {
    const documentId = await createDocument();
    await asUser(COLLABORATOR, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: payload("collaborator draft"),
      }),
    );
    await getDb()
      .update(schema.documentShares)
      .set({ role: "viewer" })
      .where(
        and(
          eq(schema.documentShares.resourceId, documentId),
          eq(schema.documentShares.principalId, COLLABORATOR),
        ),
      );

    await expect(
      asUser(COLLABORATOR, () => getDraft.run({ documentId })),
    ).resolves.toEqual({ editable: false, draft: null });
    await expect(
      asUser(OWNER, () => getDraft.run({ documentId })),
    ).resolves.toEqual({ editable: true, draft: null });
  });

  it("returns the current draft when two tabs race to create or update", async () => {
    const documentId = await createDocument();
    const first = await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: payload("tab A"),
      }),
    );
    const createRace = await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: payload("tab B"),
      }),
    );
    expect(first.status).toBe("saved");
    expect(createRace).toMatchObject({
      status: "conflict",
      draft: { content: "tab A", version: 1 },
    });

    const updated = await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: 1,
        draft: payload("tab A v2"),
      }),
    );
    expect(updated).toMatchObject({ status: "saved", draft: { version: 2 } });
    const stale = await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: 1,
        draft: payload("stale tab B"),
      }),
    );
    expect(stale).toMatchObject({
      status: "conflict",
      draft: { content: "tab A v2", version: 2 },
    });
  });

  it("does not let a stale delete erase a newer draft", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: payload("v1"),
      }),
    );
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: 1,
        draft: payload("v2"),
      }),
    );
    const staleDelete = await asUser(OWNER, () =>
      updateDraft.run({
        operation: "delete",
        documentId,
        expectedVersion: 1,
        expectedTitle: "Builder row",
        expectedContent: "v1",
      }),
    );
    expect(staleDelete).toMatchObject({
      status: "conflict",
      draft: { content: "v2", version: 2 },
    });
    const deleted = await asUser(OWNER, () =>
      updateDraft.run({
        operation: "delete",
        documentId,
        expectedVersion: 2,
        expectedTitle: "Builder row",
        expectedContent: "v2",
      }),
    );
    expect(deleted).toEqual({ status: "deleted", draft: null });
  });

  it("deletes a draft the page holds only while the stored page still holds it", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: payload("Server body"),
      }),
    );
    await getDb()
      .update(schema.documents)
      .set({ content: "Server body, then another tab's edit" })
      .where(eq(schema.documents.id, documentId));
    const held = {
      operation: "delete" as const,
      documentId,
      expectedVersion: 1,
      expectedTitle: "Builder row",
      expectedContent: "Server body",
      ifPageHoldsDraft: true as const,
    };
    const refused = await asUser(OWNER, () => updateDraft.run(held));
    expect(refused).toMatchObject({
      status: "conflict",
      draft: { content: "Server body", version: 1 },
    });

    await getDb()
      .update(schema.documents)
      .set({ content: "Server body" })
      .where(eq(schema.documents.id, documentId));
    const deleted = await asUser(OWNER, () => updateDraft.run(held));
    expect(deleted).toEqual({ status: "deleted", draft: null });
  });

  it("keeps, resolves and clears the draft of a page over 500,000 characters", async () => {
    const documentId = await createDocument();
    const content = "A long working note.\n\n".repeat(30_000);
    const upsert = {
      operation: "upsert" as const,
      documentId,
      expectedVersion: null,
      draft: payload(content),
    };
    const remove = {
      operation: "delete" as const,
      documentId,
      expectedVersion: 1,
      expectedTitle: "Builder row",
      expectedContent: content,
    };
    const resolve = {
      choice: "use_saved" as const,
      documentId,
      expectedDraftVersion: 1,
      expectedDraftTitle: "Builder row",
      expectedDraftContent: content,
      expectedDocumentUpdatedAt: "server-v1",
    };

    for (const args of [upsert, remove])
      expect(
        (await updateDraft.schema["~standard"].validate(args)).issues,
      ).toBeUndefined();
    expect(
      (await resolveDraft.schema["~standard"].validate(resolve)).issues,
    ).toBeUndefined();
    await asUser(OWNER, () => updateDraft.run(upsert));
    expect(await asUser(OWNER, () => updateDraft.run(remove))).toEqual({
      status: "deleted",
      draft: null,
    });
  });

  it("keeps C2 recoverable when older C1 persistence finishes after the C2 draft", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: payload("C1"),
      }),
    );
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: 1,
        draft: payload("C2"),
      }),
    );

    const c1CompletionCleanup = await asUser(OWNER, () =>
      updateDraft.run({
        operation: "delete",
        documentId,
        expectedVersion: 2,
        expectedTitle: "Builder row",
        expectedContent: "C1",
      }),
    );

    expect(c1CompletionCleanup).toMatchObject({
      status: "conflict",
      draft: { content: "C2", version: 2 },
    });
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toMatchObject({ content: "C2", version: 2 });

    const c2CompletionCleanup = await asUser(OWNER, () =>
      updateDraft.run({
        operation: "delete",
        documentId,
        expectedVersion: 2,
        expectedTitle: "Builder row",
        expectedContent: "C2",
      }),
    );
    expect(c2CompletionCleanup).toEqual({ status: "deleted", draft: null });
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toBeNull();
  });

  it("does not let a delayed retained draft resurrect after its edit generation saved", async () => {
    const documentId = await createDocument();
    const editorSessionId = "tab-one";
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Unsaved generation one"),
          editorSessionId,
          editGeneration: 1,
        },
      }),
    );

    const saveBase = await authoredSaveBase(documentId, "Saved generation two");
    await asUser(OWNER, () =>
      updateDocument.run(
        {
          id: documentId,
          content: "Saved generation two",
          ...saveBase,
          browserSaveAttemptId: "saved-generation-two",
          historySessionId: "history-one",
          editorSessionId,
          editorEditGeneration: 2,
          editorSnapshotTitle: "Builder row",
          editorSnapshotContent: "Saved generation two",
          loadedContentWasEmpty: false,
          reuseLabels: [],
        },
        { caller: "frontend" } as any,
      ),
    );

    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toBeNull();
    await expect(
      asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft: {
            ...payload("Delayed generation one"),
            editorSessionId,
            editGeneration: 1,
          },
        }),
      ),
    ).resolves.toEqual({ status: "superseded", draft: null });
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toBeNull();
  });

  it("fences a delayed same-generation draft after keep-mine recovery", async () => {
    const documentId = await createDocument();
    const editorSessionId = "keep-mine-tab";
    const [before] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Recovered local body"),
          deferredReason: "conflict",
          editorSessionId,
          editGeneration: 4,
        },
      }),
    );

    await expect(
      asUser(OWNER, () =>
        resolveDraft.run({
          choice: "keep_mine",
          documentId,
          expectedDraftVersion: 1,
          expectedDraftTitle: "Builder row",
          expectedDraftContent: "Recovered local body",
          expectedDocumentUpdatedAt: before.updatedAt,
        }),
      ),
    ).resolves.toMatchObject({ status: "resolved", choice: "keep_mine" });

    await expect(
      asUser(OWNER, () =>
        updateDraft.run({
          operation: "upsert",
          documentId,
          expectedVersion: null,
          draft: {
            ...payload("Delayed recovery"),
            editorSessionId,
            editGeneration: 4,
          },
        }),
      ),
    ).resolves.toEqual({ status: "superseded", draft: null });
    const [saved] = await getDb()
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId));
    expect(saved.content).toBe("Recovered local body");
  });

  it("keeps another tab's newer recovery draft when one tab saves", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Other tab recovery"),
          editorSessionId: "tab-two",
          editGeneration: 3,
        },
      }),
    );

    await asUser(OWNER, () =>
      updateDocument.run(
        {
          id: documentId,
          title: "Saved in tab one",
          historySessionId: "history-one",
          editorSessionId: "tab-one",
          editorEditGeneration: 4,
          editorSnapshotTitle: "Saved in tab one",
          editorSnapshotContent: "Server body",
          reuseLabels: [],
        },
        { caller: "frontend" } as any,
      ),
    );

    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toMatchObject({
      content: "Other tab recovery",
      editorSessionId: "tab-two",
      editGeneration: 3,
    });
  });

  it("does not let a tab replace or delete another tab's retained lineage", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Tab two recovery"),
          editorSessionId: "tab-two",
          editGeneration: 5,
        },
      }),
    );

    const replace = await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: 1,
        draft: {
          ...payload("Tab one recovery"),
          editorSessionId: "tab-one",
          editGeneration: 6,
        },
      }),
    );
    expect(replace).toMatchObject({
      status: "conflict",
      draft: { content: "Tab two recovery", editorSessionId: "tab-two" },
    });

    const remove = await asUser(OWNER, () =>
      updateDraft.run({
        operation: "delete",
        documentId,
        expectedVersion: 1,
        expectedTitle: "Builder row",
        expectedContent: "Tab two recovery",
        expectedEditorSessionId: "tab-one",
        expectedEditGeneration: 6,
      }),
    );
    expect(remove).toMatchObject({
      status: "conflict",
      draft: { content: "Tab two recovery", editorSessionId: "tab-two" },
    });
  });

  it("rejects a delete with only half of the editor identity", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Protected recovery"),
          editorSessionId: "protected-tab",
          editGeneration: 5,
        },
      }),
    );

    await expect(
      asUser(OWNER, () =>
        updateDraft.run({
          operation: "delete",
          documentId,
          expectedVersion: 1,
          expectedTitle: "Builder row",
          expectedContent: "Protected recovery",
          expectedEditorSessionId: "protected-tab",
        }),
      ),
    ).rejects.toThrow(
      "expectedEditorSessionId and expectedEditGeneration must be provided together",
    );
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toMatchObject({ content: "Protected recovery", editGeneration: 5 });
  });

  it("does not let a delayed lower generation replace newer unsettled work", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Generation five"),
          editorSessionId: "ordered-tab",
          editGeneration: 5,
        },
      }),
    );

    const delayed = await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: 1,
        draft: {
          ...payload("Delayed generation four"),
          editorSessionId: "ordered-tab",
          editGeneration: 4,
        },
      }),
    );

    expect(delayed).toMatchObject({
      status: "conflict",
      draft: { content: "Generation five", editGeneration: 5, version: 1 },
    });
  });

  it("settles an unchanged editor snapshot without bumping the document timestamp", async () => {
    const documentId = await createDocument();
    const before = await documentRowForDraftTest(documentId);
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload(before.content),
          title: before.title,
          editorSessionId: "revert-tab",
          editGeneration: 9,
        },
      }),
    );

    await asUser(OWNER, () =>
      updateDocument.run(
        {
          id: documentId,
          title: before.title,
          content: before.content,
          editorSessionId: "revert-tab",
          editorEditGeneration: 9,
          editorSnapshotTitle: before.title,
          editorSnapshotContent: before.content,
          reuseLabels: [],
        },
        { caller: "frontend" } as any,
      ),
    );

    const after = await documentRowForDraftTest(documentId);
    expect(after.updatedAt).toBe(before.updatedAt);
    expect(after.bodyRevision).toBe(before.bodyRevision);
    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toBeNull();
  });

  it("does not settle a generation when only part of its editor snapshot was saved", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Local body"),
          title: "Local title",
          editorSessionId: "partial-tab",
          editGeneration: 7,
        },
      }),
    );

    await asUser(OWNER, () =>
      updateDocument.run(
        {
          id: documentId,
          content: "Local body",
          editorSessionId: "partial-tab",
          editorEditGeneration: 7,
          editorSnapshotTitle: "Local title",
          editorSnapshotContent: "Local body",
          reuseLabels: [],
        },
        { caller: "frontend" } as any,
      ),
    );

    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toMatchObject({ title: "Local title", content: "Local body" });
  });

  async function saveBodyAfterPeerRename(
    editorTitle: (savedTitle: string) => string,
  ) {
    const documentId = await createDocument();
    const before = await documentRowForDraftTest(documentId);
    const snapshotTitle = editorTitle(before.title);
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Local body"),
          title: snapshotTitle,
          editorSessionId: "renamed-tab",
          editGeneration: 5,
        },
      }),
    );
    await asUser(OWNER, () =>
      updateDocument.run(
        { id: documentId, title: "Renamed in another tab", reuseLabels: [] },
        { caller: "frontend" } as any,
      ),
    );
    const saveBase = await authoredSaveBase(documentId, "Local body");
    await asUser(OWNER, () =>
      updateDocument.run(
        {
          id: documentId,
          content: "Local body",
          ...saveBase,
          browserSaveAttemptId: "body-after-peer-rename",
          editorSessionId: "renamed-tab",
          editorEditGeneration: 5,
          editorSnapshotTitle: snapshotTitle,
          editorSnapshotTitleBase: before.title,
          editorSnapshotContent: "Local body",
          reuseLabels: [],
        },
        { caller: "frontend" } as any,
      ),
    );
    const after = await documentRowForDraftTest(documentId);
    expect(after).toMatchObject({
      title: "Renamed in another tab",
      content: "Local body",
    });
    return (await asUser(OWNER, () => getDraft.run({ documentId }))).draft;
  }

  it("settles a body save whose untouched title a peer renamed", async () => {
    expect(await saveBodyAfterPeerRename((saved) => saved)).toBeNull();
  });

  it("keeps the draft of a title the editor edited when a peer renamed it", async () => {
    expect(await saveBodyAfterPeerRename(() => "Local title")).toMatchObject({
      title: "Local title",
      content: "Local body",
    });
  });

  it("settles a retained generation after its rebased candidate is confirmed", async () => {
    const documentId = await createDocument();
    await asUser(OWNER, () =>
      updateDraft.run({
        operation: "upsert",
        documentId,
        expectedVersion: null,
        draft: {
          ...payload("Local body"),
          editorSessionId: "rebase-tab",
          editGeneration: 8,
        },
      }),
    );

    const saveBase = await authoredSaveBase(
      documentId,
      "Server hunk and local body",
    );
    await asUser(OWNER, () =>
      updateDocument.run(
        {
          id: documentId,
          content: "Server hunk and local body",
          ...saveBase,
          browserSaveAttemptId: "rebase-generation-eight",
          editorSessionId: "rebase-tab",
          editorEditGeneration: 8,
          editorSnapshotTitle: "Builder row",
          editorSnapshotContent: "Server hunk and local body",
          reuseLabels: [],
        },
        { caller: "frontend" } as any,
      ),
    );

    expect(
      (await asUser(OWNER, () => getDraft.run({ documentId }))).draft,
    ).toBeNull();
  });
});
