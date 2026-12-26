import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { parseIconValue } from "@agent-native/core/icons";
import { registerLabs } from "@agent-native/core/labs/registry";
import { runWithRequestContext } from "@agent-native/core/server";
import { CREATIVE_CONTEXT_LIBRARY_LAB } from "@agent-native/creative-context";
import { adoptedMarkerOf } from "@agent-native/toolkit/editor";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import { createAuthoredContentBase } from "../app/components/editor/authored-content-base";
import { openEditorTab } from "../server/test-support/open-editor-tab.js";
import { materializeLiveBody } from "../shared/live-body.js";

const { outcomeCounter } = vi.hoisted(() => ({ outcomeCounter: vi.fn() }));
vi.mock("@agent-native/core/tracking", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/tracking")>()),
  countOutcome: outcomeCounter,
}));

vi.mock("@agent-native/creative-context/server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/creative-context/server")
  >()),
  getGenerationCreativeContext: vi.fn(async () => null),
}));

const TEST_DB_PATH = join(
  tmpdir(),
  `update-document-cas-${process.pid}-${Date.now()}.pglite`,
);

type Schema = typeof import("../server/db/schema.js");
let getDb: () => any;
let schema: Schema;
let updateDocumentAction: typeof import("./update-document.js").default;
let getDocumentSaveAttemptAction: typeof import("./get-document-save-attempt.js").default;
let updatePersonalViewAction: typeof import("./update-content-database-personal-view.js").default;
let editDocumentAction: typeof import("./edit-document.js").default;
let documentRevisionToken: typeof import("./_document-edit-mutation.js").documentRevisionToken;

const OWNER = "owner@example.com";
const EDITOR = "editor@example.com";
const VIEWER = "viewer@example.com";

beforeAll(async () => {
  registerLabs([CREATIVE_CONTEXT_LIBRARY_LAB]);
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  updateDocumentAction = (await import("./update-document.js")).default;
  getDocumentSaveAttemptAction = (
    await import("./get-document-save-attempt.js")
  ).default;
  updatePersonalViewAction = (
    await import("./update-content-database-personal-view.js")
  ).default;
  editDocumentAction = (await import("./edit-document.js")).default;
  ({ documentRevisionToken } = await import("./_document-edit-mutation.js"));
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as any);
}, 60000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

let counter = 0;

function nextId(prefix: string) {
  counter += 1;
  return `${prefix}_${counter}_${Math.random().toString(36).slice(2, 8)}`;
}

async function createDocument(args: {
  id?: string;
  title?: string;
  content?: string;
  ownerEmail?: string;
}) {
  const db = getDb();
  const now = new Date().toISOString();
  const id = args.id ?? nextId("doc");
  await db.insert(schema.documents).values({
    id,
    ownerEmail: args.ownerEmail ?? OWNER,
    parentId: null,
    title: args.title ?? "Untitled",
    content: args.content ?? "",
    position: 0,
    visibility: "private",
    orgId: null,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

async function documentRow(documentId: string) {
  const db = getDb();
  const [document] = await db
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId));
  return document;
}

async function measuredSave<T>(
  save: () => Promise<T>,
  expected: Record<string, unknown>,
) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  outcomeCounter.mockClear();
  const result = await save();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(outcomeCounter).toHaveBeenCalledExactlyOnceWith(
    "content_save_outcome_counts",
    expect.objectContaining({ operation: "update_document", ...expected }),
  );
  return result;
}

describe("update-document compare-and-swap", () => {
  it.each(["no-op", "membership", "sidebar"] as const)(
    "reports %s favorite changes truthfully when access disappears after unpin",
    async (changeKind) => {
      const { getUserSetting, putUserSetting } =
        await import("@agent-native/core/settings");
      const { ForbiddenError } = await import("@agent-native/core/sharing");
      const { favoritesSystemIds, favoriteMembershipId, favoriteDocumentIds } =
        await import("./_content-favorites.js");
      const { personalDatabaseViewSettingKey } =
        await import("./_content-database-personal-view.js");
      const settings = await import("./_user-setting-transaction.js");
      const mutateSetting = settings.mutateContentUserSettingTransaction;
      const id = await createDocument({ title: "Unpin race" });
      const db = getDb();
      await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run({
          id,
          isFavorite: changeKind === "membership",
        }),
      );
      const settingKey = personalDatabaseViewSettingKey(
        favoritesSystemIds(OWNER).databaseId,
      );
      const membershipId = favoriteMembershipId(OWNER, id);
      if (changeKind === "sidebar") {
        const current = await getUserSetting(OWNER, settingKey);
        await putUserSetting(OWNER, settingKey, {
          ...current,
          views: (current!.views as any[]).map((view) => ({
            ...view,
            sidebarOrder: {
              ...view.sidebarOrder,
              itemIds: [membershipId, ...view.sidebarOrder.itemIds],
            },
          })),
        });
      }
      const race = vi
        .spyOn(settings, "mutateContentUserSettingTransaction")
        .mockImplementationOnce(async (...args) => {
          const result = await mutateSetting(...args);
          expect((await favoriteDocumentIds(db, OWNER, [id])).size).toBe(0);
          const current = await getUserSetting(OWNER, settingKey);
          expect(
            (current!.views as any[])[0].sidebarOrder.itemIds,
          ).not.toContain(membershipId);
          await db
            .update(schema.documents)
            .set({ ownerEmail: "new-owner@example.com" })
            .where(eq(schema.documents.id, id));
          return result;
        });
      try {
        const save = () =>
          runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run({ id, isFavorite: false }),
          );
        if (changeKind === "no-op") {
          await expect(save()).rejects.toBeInstanceOf(ForbiddenError);
        } else {
          await expect(save()).rejects.toMatchObject({
            errorCode: "DOCUMENT_SAVED_ACCESS_CHANGED",
            statusCode: 403,
            details: { id, saved: true },
          });
        }
        expect(race).toHaveBeenCalledOnce();
      } finally {
        race.mockRestore();
      }
    },
  );

  it.each(["owner", "viewer", "revoked", "deleted"] as const)(
    "refreshes %s access after the early receipt lookup races with a move",
    async (accessAfterMove) => {
      const id = await createDocument({ content: "Body" });
      const db = getDb();
      await db.insert(schema.documentShares).values({
        id: nextId("receipt-race-share"),
        resourceId: id,
        principalType: "user",
        principalId: EDITOR,
        role: "editor",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });
      const args = {
        id,
        title: "Saved title",
        baseTitle: "Untitled",
        browserSaveAttemptId: nextId("receipt-race-attempt"),
      };
      const save = () =>
        runWithRequestContext({ userEmail: EDITOR }, () =>
          updateDocumentAction.run(args, {
            caller: "frontend",
            userEmail: EDITOR,
          }),
        );
      await expect(save()).resolves.toMatchObject({
        browserSaveAttempt: { result: "applied" },
      });
      const attempts = await import("./_browser-document-save-attempt.js");
      const lookup = attempts.findBrowserSaveAttempt;
      const race = vi
        .spyOn(attempts, "findBrowserSaveAttempt")
        .mockImplementationOnce(async (input) => {
          const receipt = await lookup(input);
          expect(receipt).not.toBeNull();
          await db
            .delete(schema.documentShares)
            .where(eq(schema.documentShares.resourceId, id));
          if (accessAfterMove === "deleted") {
            await db
              .delete(schema.documents)
              .where(eq(schema.documents.id, id));
          } else {
            await db
              .update(schema.documents)
              .set({
                ownerEmail: accessAfterMove === "owner" ? EDITOR : VIEWER,
              })
              .where(eq(schema.documents.id, id));
            if (accessAfterMove === "viewer") {
              await db.insert(schema.documentShares).values({
                id: nextId("receipt-race-viewer-share"),
                resourceId: id,
                principalType: "user",
                principalId: EDITOR,
                role: "viewer",
                createdBy: VIEWER,
                createdAt: new Date().toISOString(),
              });
            }
          }
          return receipt;
        });
      try {
        if (accessAfterMove === "revoked" || accessAfterMove === "deleted") {
          await expect(save()).rejects.toMatchObject({
            statusCode: accessAfterMove === "revoked" ? 403 : 404,
          });
        } else {
          await expect(save()).resolves.toMatchObject({
            id,
            title: "Saved title",
            content: "Body",
            accessRole: accessAfterMove,
            browserSaveAttempt: { result: "replayed" },
          });
        }
        expect(race).toHaveBeenCalledOnce();
      } finally {
        race.mockRestore();
      }
    },
  );

  it.each(
    (["conflict", "preservation", "saved"] as const).flatMap((responseKind) =>
      (["owner", "editor", "viewer", "revoked", "deleted"] as const).map(
        (accessAfterMove) => [responseKind, accessAfterMove] as const,
      ),
    ),
  )(
    "refreshes a %s response after a move leaves %s access",
    async (responseKind, accessAfterMove) => {
      const id = await createDocument({ content: "Original" });
      const db = getDb();
      await db.insert(schema.documentShares).values({
        id: nextId("moving-share"),
        resourceId: id,
        principalType: "user",
        principalId: EDITOR,
        role: "editor",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });
      const transaction = db.transaction.bind(db);
      const race = vi
        .spyOn(db, "transaction")
        .mockImplementationOnce(async (...args: unknown[]) => {
          const result = await transaction(...args);
          if (responseKind === "saved") {
            expect(await documentRow(id)).toMatchObject({
              title: "Saved title",
            });
          }
          await db
            .delete(schema.documentShares)
            .where(eq(schema.documentShares.resourceId, id));
          if (accessAfterMove === "deleted") {
            await db
              .delete(schema.documents)
              .where(eq(schema.documents.id, id));
          } else {
            await db
              .update(schema.documents)
              .set({
                ownerEmail: accessAfterMove === "owner" ? EDITOR : VIEWER,
              })
              .where(eq(schema.documents.id, id));
            if (accessAfterMove === "editor" || accessAfterMove === "viewer") {
              await db.insert(schema.documentShares).values({
                id: nextId("moved-share"),
                resourceId: id,
                principalType: "user",
                principalId: EDITOR,
                role: accessAfterMove,
                createdBy: VIEWER,
                createdAt: new Date().toISOString(),
              });
            }
          }
          return result;
        });
      try {
        const save = () =>
          runWithRequestContext({ userEmail: EDITOR }, () =>
            updateDocumentAction.run(
              responseKind === "saved"
                ? { id, title: "Saved title" }
                : {
                    id,
                    content: "Must not apply",
                    baseRevision: documentRevisionToken(0, "Stale base"),
                    ...(responseKind === "conflict"
                      ? {
                          recoveryExpectedUpdatedAt: "1970-01-01T00:00:00.000Z",
                        }
                      : {}),
                  },
              {
                caller: "frontend",
                actionName: "update-document",
                userEmail: EDITOR,
              },
            ),
          );
        if (
          responseKind === "saved" &&
          (accessAfterMove === "revoked" || accessAfterMove === "deleted")
        ) {
          await expect(save()).rejects.toMatchObject({
            errorCode: "DOCUMENT_SAVED_ACCESS_CHANGED",
            statusCode: accessAfterMove === "revoked" ? 403 : 404,
            details: { id, saved: true },
            message: expect.stringContaining("update was saved"),
          });
        } else if (accessAfterMove === "revoked") {
          await expect(save()).rejects.toMatchObject({ statusCode: 403 });
        } else if (accessAfterMove === "deleted") {
          await expect(save()).rejects.toMatchObject({
            errorCode: "DOCUMENT_NOT_FOUND",
            statusCode: 404,
          });
        } else {
          await expect(save()).resolves.toMatchObject(
            responseKind === "saved"
              ? {
                  id,
                  title: "Saved title",
                  content: "Original",
                  accessRole: accessAfterMove,
                }
              : {
                  [responseKind === "conflict"
                    ? "conflict"
                    : "preservationRequired"]: true,
                  document: {
                    id,
                    content: "Original",
                    accessRole: accessAfterMove,
                  },
                },
          );
          if (responseKind === "preservation") {
            const { queryAuditEvents } =
              await import("@agent-native/core/audit");
            const events = await queryAuditEvents(
              { userEmail: OWNER },
              {
                action: "update-document",
                targetType: "document",
                targetId: id,
              },
            );
            expect(events).toHaveLength(1);
            expect(events[0]).toMatchObject({
              ownerEmail: OWNER,
              actorEmail: EDITOR,
              status: "success",
            });
          }
        }
        if (responseKind === "saved") {
          const { queryAuditEvents } = await import("@agent-native/core/audit");
          const events = await queryAuditEvents(
            { userEmail: OWNER },
            { action: "update-document", targetType: "document", targetId: id },
          );
          expect(events).toHaveLength(1);
          expect(events[0]).toMatchObject({
            ownerEmail: OWNER,
            actorEmail: EDITOR,
            status: "success",
            errorCode:
              accessAfterMove === "revoked" || accessAfterMove === "deleted"
                ? "DOCUMENT_SAVED_ACCESS_CHANGED"
                : null,
          });
        }
        expect(race).toHaveBeenCalledOnce();
      } finally {
        race.mockRestore();
      }
    },
  );

  it.each(["locked receipt", "rollback recovery"] as const)(
    "scopes a preservation replay from %s to the current read owner",
    async (replayKind) => {
      const id = await createDocument({ content: "Original" });
      const db = getDb();
      await db.insert(schema.documentShares).values({
        id: nextId("preservation-replay-share"),
        resourceId: id,
        principalType: "user",
        principalId: EDITOR,
        role: "editor",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });
      const args = {
        id,
        content: "Preserved candidate",
        baseRevision: documentRevisionToken(0, "Stale base"),
        browserSaveAttemptId: nextId("preservation-replay-attempt"),
      };
      const preserved = await runWithRequestContext({ userEmail: EDITOR }, () =>
        updateDocumentAction.run(args, {
          caller: "frontend",
          userEmail: EDITOR,
        }),
      );
      expect(preserved).toMatchObject({ preservationRequired: true });
      const attempts = await import("./_browser-document-save-attempt.js");
      const earlyLookup = vi
        .spyOn(attempts, "findBrowserSaveAttempt")
        .mockResolvedValueOnce(null);
      const transaction = db.transaction.bind(db);
      const retryFailure = new Error("Fake aborted preservation retry");
      const race = vi
        .spyOn(db, "transaction")
        .mockImplementationOnce(async (mutate: (tx: any) => Promise<void>) => {
          let result;
          if (replayKind === "locked receipt") {
            result = await transaction(mutate);
          } else {
            try {
              await transaction(async (tx: any) => {
                await mutate(tx);
                throw retryFailure;
              });
            } catch (error) {
              if (error !== retryFailure) throw error;
            }
          }
          await db
            .update(schema.documents)
            .set({ ownerEmail: VIEWER })
            .where(eq(schema.documents.id, id));
          if (replayKind === "rollback recovery") throw retryFailure;
          return result;
        });
      try {
        const replayed = await runWithRequestContext(
          { userEmail: EDITOR },
          () =>
            updateDocumentAction.run(args, {
              caller: "frontend",
              actionName: "update-document",
              userEmail: EDITOR,
            }),
        );
        expect(replayed).toMatchObject({
          preservationRequired: true,
          checkpointId: (preserved as { checkpointId: string }).checkpointId,
          document: { content: "Original", accessRole: "editor" },
        });
        const { queryAuditEvents } = await import("@agent-native/core/audit");
        const events = await queryAuditEvents(
          { userEmail: VIEWER },
          { action: "update-document", targetType: "document", targetId: id },
        );
        expect(events).toHaveLength(1);
        expect(events[0]).toMatchObject({
          ownerEmail: VIEWER,
          actorEmail: EDITOR,
          status: "success",
        });
        expect(race).toHaveBeenCalledOnce();
        expect(earlyLookup).toHaveBeenCalledTimes(
          replayKind === "locked receipt" ? 2 : 3,
        );
      } finally {
        race.mockRestore();
        earlyLookup.mockRestore();
      }
    },
  );

  it("keeps the saved snapshot when a move changes owner before the save locks the page", async () => {
    const id = await createDocument({ content: "Before" });
    const db = getDb();
    await db.insert(schema.documentShares).values({
      id: nextId("moving-snapshot-share"),
      resourceId: id,
      principalType: "user",
      principalId: EDITOR,
      role: "editor",
      createdBy: OWNER,
      createdAt: new Date().toISOString(),
    });
    const transaction = db.transaction.bind(db);
    const race = vi
      .spyOn(db, "transaction")
      .mockImplementationOnce(async (...args: unknown[]) => {
        await db
          .update(schema.documents)
          .set({ ownerEmail: EDITOR })
          .where(eq(schema.documents.id, id));
        return transaction(...args);
      });
    try {
      await expect(
        runWithRequestContext({ userEmail: EDITOR }, () =>
          updateDocumentAction.run(
            {
              id,
              title: "Moved page",
              baseTitle: "Untitled",
              content: "After",
              baseRevision: documentRevisionToken(0, "Before"),
              authoredBaseRevision: documentRevisionToken(0, "Before"),
              authoredBaseContent: "Before",
              authoredCandidateContent: "After",
              editorSessionId: nextId("moving-snapshot-session"),
              editorEditGeneration: 1,
              browserSaveAttemptId: nextId("moving-snapshot-attempt"),
            },
            {
              caller: "frontend",
              actionName: "update-document",
              userEmail: EDITOR,
            },
          ),
        ),
      ).resolves.toMatchObject({ id, title: "Moved page", content: "After" });
      expect(await documentRow(id)).toMatchObject({
        ownerEmail: EDITOR,
        title: "Moved page",
        content: "After",
      });
      expect(race).toHaveBeenCalledOnce();
      const listVersions = (await import("./list-document-versions.js"))
        .default;
      const versions = await runWithRequestContext({ userEmail: EDITOR }, () =>
        listVersions.run({ documentId: id, includeContent: true, limit: 100 }),
      );
      expect(
        versions.versions.map((version: any) => version.content),
      ).toContain("After");
      const storedVersions = await db
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, id));
      expect(
        storedVersions.every((version: any) => version.ownerEmail === EDITOR),
      ).toBe(true);
      const { queryAuditEvents } = await import("@agent-native/core/audit");
      const events = await queryAuditEvents(
        { userEmail: EDITOR },
        {
          action: "update-document",
          targetType: "document",
          targetId: id,
        },
      );
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        actorEmail: EDITOR,
        ownerEmail: EDITOR,
        status: "success",
      });
    } finally {
      race.mockRestore();
    }
  });

  it.each(["viewer", "revoked", "deleted"] as const)(
    "rejects a save when a move leaves %s access before the row lock",
    async (accessAfterMove) => {
      const id = await createDocument({
        title: "Original title",
        content: "Original",
      });
      const db = getDb();
      await db.insert(schema.documentShares).values({
        id: nextId("prelock-share"),
        resourceId: id,
        principalType: "user",
        principalId: EDITOR,
        role: "editor",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });
      const transaction = db.transaction.bind(db);
      const race = vi
        .spyOn(db, "transaction")
        .mockImplementationOnce(async (...args: unknown[]) => {
          await db
            .delete(schema.documentShares)
            .where(eq(schema.documentShares.resourceId, id));
          if (accessAfterMove === "deleted") {
            await db
              .delete(schema.documents)
              .where(eq(schema.documents.id, id));
          } else {
            await db
              .update(schema.documents)
              .set({ ownerEmail: VIEWER })
              .where(eq(schema.documents.id, id));
            if (accessAfterMove === "viewer") {
              await db.insert(schema.documentShares).values({
                id: nextId("prelock-viewer-share"),
                resourceId: id,
                principalType: "user",
                principalId: EDITOR,
                role: "viewer",
                createdBy: VIEWER,
                createdAt: new Date().toISOString(),
              });
            }
          }
          return transaction(...args);
        });
      try {
        await expect(
          runWithRequestContext({ userEmail: EDITOR }, () =>
            updateDocumentAction.run(
              { id, title: "Must not apply", description: "Must not apply" },
              { caller: "frontend", userEmail: EDITOR },
            ),
          ),
        ).rejects.toMatchObject(
          accessAfterMove === "deleted"
            ? { errorCode: "DOCUMENT_NOT_FOUND", statusCode: 404 }
            : { statusCode: 403 },
        );
        if (accessAfterMove !== "deleted") {
          expect(await documentRow(id)).toMatchObject({
            ownerEmail: VIEWER,
            title: "Original title",
            content: "Original",
            description: "",
          });
        }
        expect(race).toHaveBeenCalledOnce();
      } finally {
        race.mockRestore();
      }
    },
  );

  it("normalizes a duplicate title heading in an authored browser save", async () => {
    const id = await createDocument({ title: "Page", content: "Body before" });
    const revision = documentRevisionToken(0, "Body before");
    const saved = await measuredSave(
      () =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run(
            {
              id,
              content: "# Page\nBody after",
              baseRevision: revision,
              authoredBaseRevision: revision,
              authoredBaseContent: "Body before",
              authoredCandidateContent: "# Page\nBody after",
              editorSessionId: nextId("heading-session"),
              editorEditGeneration: 1,
              browserSaveAttemptId: nextId("heading-attempt"),
            },
            {
              caller: "frontend",
              userEmail: OWNER,
              actionName: "update-document",
            },
          ),
        ),
      { outcome: "written", stale_base: "false", history_effect: "transition" },
    );
    expect(saved.content).toBe("Body after");
    expect((await documentRow(id)).content).toBe("Body after");
  });

  it("keeps a linked file's first heading when it repeats the title", async () => {
    const id = await createDocument({
      title: "Page",
      content: "# Page\nBody before",
    });
    await getDb()
      .update(schema.documents)
      .set({
        sourceMode: "local-files",
        sourceKind: "file",
        sourcePath: "page.md",
      })
      .where(eq(schema.documents.id, id));
    const revision = documentRevisionToken(0, "# Page\nBody before");
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        {
          id,
          content: "# Page\nBody after",
          baseRevision: revision,
          authoredBaseRevision: revision,
          authoredBaseContent: "# Page\nBody before",
          authoredCandidateContent: "# Page\nBody after",
          editorSessionId: nextId("linked-heading-session"),
          editorEditGeneration: 1,
          browserSaveAttemptId: nextId("linked-heading-attempt"),
        },
        {
          caller: "frontend",
          userEmail: OWNER,
          actionName: "update-document",
        },
      ),
    );
    expect((await documentRow(id)).content).toBe("# Page\nBody after");
  });

  it("uses the locked body revision for a verified authored merge with only baseUpdatedAt", async () => {
    const base = "First passage\nSecond passage";
    const id = await createDocument({ content: base });
    const before = await documentRow(id);
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id,
          baseRevision: documentRevisionToken(0, base),
          idempotencyKey: nextId("mcp-before-timestamp-save"),
          find: "First passage",
          replace: "Agent first",
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const saved = await measuredSave(
      () =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run(
            {
              id,
              content: "First passage\nBrowser second",
              baseUpdatedAt: before.updatedAt,
              authoredBaseRevision: documentRevisionToken(0, base),
              authoredBaseContent: base,
              authoredCandidateContent: "First passage\nBrowser second",
              editorSessionId: nextId("timestamp-session"),
              editorEditGeneration: 1,
              browserSaveAttemptId: nextId("timestamp-attempt"),
            },
            { caller: "frontend", userEmail: OWNER },
          ),
        ),
      { outcome: "merged", stale_base: "true", history_effect: "transition" },
    );
    expect(saved).toMatchObject({
      content: "Agent first\nBrowser second",
      bodyIntentOutcome: { status: "applied" },
    });
    expect((await documentRow(id)).bodyRevision).toBe(2);
  });

  it("writes a stale browser save that already holds a peer tab's change", async () => {
    const base = "Seed one\nSeed two\nLine one";
    const id = await createDocument({ content: base });
    const revision = documentRevisionToken(0, base);
    const browserSave = (session: string, content: string) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(
          {
            id,
            content,
            baseRevision: revision,
            authoredBaseRevision: revision,
            authoredBaseContent: base,
            authoredCandidateContent: content,
            editorSessionId: session,
            editorEditGeneration: 1,
            browserSaveAttemptId: nextId("stale-attempt"),
          },
          { caller: "frontend", userEmail: OWNER },
        ),
      );
    await browserSave(
      nextId("peer-session"),
      "Seed one\nSeed two peer\nLine one",
    );
    const typing = "Seed one\nSeed two peer\nLine one\nLine two";
    const saved = await browserSave(nextId("typing-session"), typing);
    expect(saved).toMatchObject({
      content: typing,
      bodyIntentOutcome: { status: "applied" },
    });
    expect(await documentRow(id)).toMatchObject({
      content: typing,
      bodyRevision: 2,
    });
  });

  it("replays a preserved attempt without duplicating its History checkpoint", async () => {
    const base = "First passage\nSecond passage";
    const id = await createDocument({ content: base });
    const revision = documentRevisionToken(0, base);
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id,
          baseRevision: revision,
          idempotencyKey: nextId("mcp-before-preservation"),
          find: "First passage",
          replace: "Agent first",
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const candidate = "First passage\nInserted passage\nSecond passage";
    const attemptId = nextId("preserved-attempt");
    const args = {
      id,
      title: "Draft title",
      baseTitle: "Untitled",
      content: candidate,
      baseRevision: revision,
      authoredBaseRevision: revision,
      authoredBaseContent: base,
      authoredCandidateContent: candidate,
      editorSessionId: nextId("preserved-session"),
      editorEditGeneration: 1,
      browserSaveAttemptId: attemptId,
    };
    const invoke = (input: typeof args) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(input, {
          caller: "frontend",
          userEmail: OWNER,
        }),
      );
    const first = await measuredSave(() => invoke(args), {
      outcome: "preserved_to_history",
      history_effect: "preservation",
      reason_code: "structure",
    });
    const retry = await measuredSave(() => invoke(args), {
      outcome: "replayed",
      history_effect: "none",
    });
    expect(first).toMatchObject({
      preservationRequired: true,
      reason: "structure",
    });
    expect(retry).toMatchObject({
      preservationRequired: true,
      checkpointId: first.checkpointId,
    });
    const [preserved] = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.id, first.checkpointId));
    expect(preserved).toMatchObject({
      title: "Draft title",
      content: candidate,
    });
    expect((await documentRow(id)).title).toBe("Untitled");
    const lookup = await runWithRequestContext({ userEmail: OWNER }, () =>
      getDocumentSaveAttemptAction.run({ id, browserSaveAttemptId: attemptId }),
    );
    expect(lookup).toMatchObject({
      found: true,
      preservationRequired: {
        checkpointId: first.checkpointId,
        reason: "structure",
      },
    });
    expect(
      await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, id)),
    ).toHaveLength(3);
    expect(
      await getDb()
        .select()
        .from(schema.documentBrowserSaveAttempts)
        .where(eq(schema.documentBrowserSaveAttempts.documentId, id)),
    ).toHaveLength(1);
    await expect(
      invoke({ ...args, content: `${candidate}\nchanged` }),
    ).rejects.toMatchObject({ errorCode: "BROWSER_SAVE_ATTEMPT_REUSED" });
  });

  it("settles a represented browser generation after an independent MCP edit is merged", async () => {
    const base = "First passage\nSecond passage";
    const id = await createDocument({ content: base });
    const revision = documentRevisionToken(0, base);
    const session = nextId("browser-session");
    const browserCandidate = "First passage\nBrowser second";
    await getDb()
      .insert(schema.documentPreviewDrafts)
      .values({
        id: nextId("draft"),
        ownerEmail: OWNER,
        orgId: "",
        documentId: id,
        title: "Untitled",
        content: browserCandidate,
        editorSessionId: session,
        editGeneration: 1,
      });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id,
          baseRevision: revision,
          idempotencyKey: nextId("mcp-first"),
          find: "First passage",
          replace: "Agent first",
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const saved = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        {
          id,
          content: browserCandidate,
          baseRevision: revision,
          authoredBaseRevision: revision,
          authoredBaseContent: base,
          authoredCandidateContent: browserCandidate,
          editorSessionId: session,
          editorEditGeneration: 1,
          editorSnapshotTitle: "Untitled",
          editorSnapshotContent: browserCandidate,
          browserSaveAttemptId: nextId("browser-after-mcp"),
        },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(saved).toMatchObject({
      content: "Agent first\nBrowser second",
      bodyIntentOutcome: { status: "applied" },
    });
    expect(
      await getDb()
        .select()
        .from(schema.documentPreviewDrafts)
        .where(eq(schema.documentPreviewDrafts.documentId, id)),
    ).toHaveLength(0);
  });

  it("preserves an unlineaged peer observation without poisoning later authored merges", async () => {
    const base = "Original beta gamma";
    const local = "Alpha beta gamma";
    const observed = "Alpha beta peer gamma";
    const id = await createDocument({ content: base });
    const session = nextId("browser-session");
    const first = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        {
          id,
          content: local,
          baseRevision: documentRevisionToken(0, base),
          authoredBaseRevision: documentRevisionToken(0, base),
          authoredBaseContent: base,
          authoredCandidateContent: local,
          editorSessionId: session,
          editorEditGeneration: 1,
          editorSnapshotTitle: "Untitled",
          editorSnapshotContent: local,
          browserSaveAttemptId: nextId("local-attempt"),
        },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(first.content).toBe(local);

    const observationAttemptId = nextId("observed-attempt");
    const intentsBefore = await getDb()
      .select()
      .from(schema.documentBodyIntents)
      .where(eq(schema.documentBodyIntents.documentId, id));
    const observationArgs = {
      id,
      content: observed,
      baseRevision: first.revision,
      editorSessionId: session,
      editorEditGeneration: 1,
      editorSnapshotTitle: "Untitled",
      editorSnapshotContent: observed,
      browserSaveAttemptId: observationAttemptId,
    };
    const replay = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(observationArgs, {
        caller: "frontend",
        userEmail: OWNER,
      }),
    );
    expect(replay).toMatchObject({
      preservationRequired: true,
      reason: "provenance",
      document: { content: local, bodyRevision: 1 },
    });
    const checkpointId = "checkpointId" in replay ? replay.checkpointId : "";
    expect(checkpointId).toBeTruthy();
    expect(await documentRow(id)).toMatchObject({
      content: local,
      bodyRevision: 1,
    });
    expect(
      await getDb()
        .select()
        .from(schema.documentBodyIntents)
        .where(eq(schema.documentBodyIntents.documentId, id)),
    ).toEqual(intentsBefore);
    expect(
      await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.id, checkpointId)),
    ).toMatchObject([{ content: observed }]);
    const receiptReplay = await runWithRequestContext(
      { userEmail: OWNER },
      () =>
        updateDocumentAction.run(observationArgs, {
          caller: "frontend",
          userEmail: OWNER,
        }),
    );
    expect(receiptReplay).toMatchObject({
      preservationRequired: true,
      reason: "provenance",
      checkpointId,
    });

    const peer = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        {
          id,
          content: observed,
          baseRevision: first.revision,
          authoredBaseRevision: first.revision,
          authoredBaseContent: local,
          authoredCandidateContent: observed,
          editorSessionId: nextId("peer-session"),
          editorEditGeneration: 1,
          browserSaveAttemptId: nextId("peer-attempt"),
        },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(peer).toMatchObject({
      content: observed,
      bodyRevision: 2,
      bodyIntentOutcome: { status: "applied" },
    });
    const independent = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        {
          id,
          content: "Alpha local beta gamma",
          baseRevision: first.revision,
          authoredBaseRevision: first.revision,
          authoredBaseContent: local,
          authoredCandidateContent: "Alpha local beta gamma",
          editorSessionId: nextId("independent-session"),
          editorEditGeneration: 1,
          browserSaveAttemptId: nextId("independent-attempt"),
        },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(independent).toMatchObject({
      content: "Alpha local beta peer gamma",
      bodyRevision: 3,
      bodyIntentOutcome: { status: "applied" },
    });
  });

  it("replays the exact receipt after its editor generation settles", async () => {
    const id = await createDocument({ content: "Before" });
    const baseRevision = documentRevisionToken(0, "Before");
    const args = {
      id,
      content: "After",
      baseRevision,
      authoredBaseRevision: baseRevision,
      authoredBaseContent: "Before",
      authoredCandidateContent: "After",
      editorSessionId: nextId("settled-replay-session"),
      editorEditGeneration: 1,
      editorSnapshotTitle: "Untitled",
      editorSnapshotContent: "After",
      browserSaveAttemptId: nextId("settled-replay-attempt"),
    };
    const save = () =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(args, {
          caller: "frontend",
          userEmail: OWNER,
        }),
      );

    const first = await save();
    const retry = await save();

    expect(first).toMatchObject({
      content: "After",
      browserSaveAttempt: { result: "applied" },
    });
    expect(retry).toMatchObject({
      content: "After",
      browserSaveAttempt: { result: "replayed" },
    });
    expect(await documentRow(id)).toMatchObject({
      content: "After",
      bodyRevision: 1,
    });
  });

  it("saves an editor generation for a page over 500,000 characters", async () => {
    // The body copies were capped at 500,000 while `content` was not, so the
    // editor's every save of a longer page was refused and the page never opened.
    const before = `${"A long working note.\n\n".repeat(30_000)}Before`;
    const after = `${before}\n\nAfter`;
    const id = await createDocument({ content: before });
    const baseRevision = documentRevisionToken(0, before);
    const args = {
      id,
      content: after,
      baseRevision,
      authoredBaseRevision: baseRevision,
      authoredBaseContent: before,
      authoredCandidateContent: after,
      editorSessionId: nextId("long-page-session"),
      editorEditGeneration: 1,
      editorSnapshotTitle: "Untitled",
      editorSnapshotContent: after,
      browserSaveAttemptId: nextId("long-page-attempt"),
    };

    const parsed =
      await updateDocumentAction.schema["~standard"].validate(args);
    expect(parsed.issues).toBeUndefined();
    const saved = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(args, {
        caller: "frontend",
        userEmail: OWNER,
      }),
    );

    expect(saved).toMatchObject({ browserSaveAttempt: { result: "applied" } });
    expect(await documentRow(id)).toMatchObject({
      content: after,
      bodyRevision: 1,
    });
  });

  it("allows a frontend metadata save that echoes the unchanged body", async () => {
    const id = await createDocument({ title: "Before", content: "Body" });
    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        {
          id,
          title: "After",
          content: "Body",
          baseTitle: "Before",
          baseRevision: documentRevisionToken(0, "Body"),
          browserSaveAttemptId: nextId("metadata-attempt"),
        },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(result).toMatchObject({
      title: "After",
      content: "Body",
      bodyRevision: 0,
      browserSaveAttempt: { result: "applied" },
    });
    expect(
      await getDb()
        .select()
        .from(schema.documentBodyIntents)
        .where(eq(schema.documentBodyIntents.documentId, id)),
    ).toHaveLength(0);
  });

  it("converges overlapping browser sessions regardless of save delivery order", async () => {
    const base = "Base passage\nUnrelated passage";
    const revision = documentRevisionToken(0, base);
    const results: string[] = [];
    for (const order of [
      ["a", "z"],
      ["z", "a"],
    ] as const) {
      const id = await createDocument({ content: base });
      for (const session of order) {
        const candidate = `${session} passage\nUnrelated passage`;
        await runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run(
            {
              id,
              content: candidate,
              baseRevision: revision,
              authoredBaseRevision: revision,
              authoredBaseContent: base,
              authoredCandidateContent: candidate,
              editorSessionId: session,
              editorEditGeneration: 1,
              browserSaveAttemptId: nextId("overlap-attempt"),
            },
            { caller: "frontend", userEmail: OWNER },
          ),
        );
      }
      results.push((await documentRow(id)).content);
      const history = await getDb()
        .select({ content: schema.documentVersions.content })
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, id));
      expect(
        history.map((version: { content: string }) => version.content),
      ).toContain("a passage\nUnrelated passage");
    }
    expect(results).toEqual([
      "z passage\nUnrelated passage",
      "z passage\nUnrelated passage",
    ]);
  });

  it("accepts an editor generation resent from a rebased base as the same delivery", async () => {
    for (const rebasedFirst of [false, true]) {
      const base = "First passage\nSecond passage";
      const id = await createDocument({ content: base });
      const baseRevision = documentRevisionToken(0, base);
      const editorSessionId = nextId("rebased-session");
      const save = (args: {
        content: string;
        baseRevision: string;
        authoredBaseContent: string;
        editorEditGeneration: number;
      }) =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run(
            {
              id,
              ...args,
              authoredBaseRevision: args.baseRevision,
              authoredCandidateContent: args.content,
              editorSessionId,
              browserSaveAttemptId: nextId("rebased-attempt"),
            },
            { caller: "frontend", userEmail: OWNER },
          ),
        );
      const first = "First passage edited\nSecond passage";
      await save({
        content: first,
        baseRevision,
        authoredBaseContent: base,
        editorEditGeneration: 1,
      });
      const afterFirst = await documentRow(id);
      const second = "First passage edited\nSecond passage edited";
      // A hidden tab's keepalive copy or the page's draft journal sends
      // generation 2 from the base recorded before generation 1 landed...
      const sendOriginal = () =>
        save({
          content: second,
          baseRevision,
          authoredBaseContent: base,
          editorEditGeneration: 2,
        });
      // ...and the editor's own flush sends it rebased onto generation 1.
      // Either delivery can arrive first.
      const sendRebased = () =>
        save({
          content: second,
          baseRevision: documentRevisionToken(
            afterFirst.bodyRevision,
            afterFirst.content,
          ),
          authoredBaseContent: afterFirst.content,
          editorEditGeneration: 2,
        });
      const earlier = await (rebasedFirst ? sendRebased() : sendOriginal());
      const later = await (rebasedFirst ? sendOriginal() : sendRebased());

      expect(earlier.bodyIntentOutcome).toEqual({ status: "applied" });
      expect(later.bodyIntentOutcome).toEqual(earlier.bodyIntentOutcome);
      expect((await documentRow(id)).content).toBe(second);
      expect(
        await getDb()
          .select()
          .from(schema.documentBodyIntents)
          .where(eq(schema.documentBodyIntents.documentId, id)),
      ).toHaveLength(2);
    }
  });

  it("replays a displaced editor generation through a new transport attempt", async () => {
    const base = "Shared passage\nOther passage";
    const id = await createDocument({ content: base });
    const revision = documentRevisionToken(0, base);
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id,
          baseRevision: revision,
          idempotencyKey: nextId("agent-overlap"),
          find: "Shared passage",
          replace: "Agent passage",
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const candidate = "Browser passage\nOther passage";
    const identity = {
      id,
      content: candidate,
      baseRevision: revision,
      authoredBaseRevision: revision,
      authoredBaseContent: base,
      authoredCandidateContent: candidate,
      editorSessionId: nextId("displaced-session"),
      editorEditGeneration: 1,
    };
    const save = (attemptId: string) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(
          { ...identity, browserSaveAttemptId: attemptId },
          { caller: "frontend", userEmail: OWNER },
        ),
      );
    const first = await measuredSave(() => save(nextId("first-attempt")), {
      outcome: "merged_with_displaced_text",
      history_effect: "preservation",
    });
    const retry = await measuredSave(() => save(nextId("retry-attempt")), {
      outcome: "replayed",
      history_effect: "none",
    });
    expect(first.bodyIntentOutcome).toMatchObject({
      status: "displaced-preserved",
    });
    expect(first.browserSaveAttempt?.result).toBe("displaced-preserved");
    expect(retry.bodyIntentOutcome).toEqual(first.bodyIntentOutcome);
    expect(retry.browserSaveAttempt?.result).toBe("displaced-preserved");
    expect((await documentRow(id)).content).toBe(
      "Agent passage\nOther passage",
    );
    expect(
      await getDb()
        .select()
        .from(schema.documentBodyIntents)
        .where(eq(schema.documentBodyIntents.documentId, id)),
    ).toHaveLength(2);
    expect(
      await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, id)),
    ).toHaveLength(3);
    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(
          {
            ...identity,
            content: "Different browser passage\nOther passage",
            authoredCandidateContent:
              "Different browser passage\nOther passage",
            browserSaveAttemptId: nextId("reused-generation"),
          },
          { caller: "frontend", userEmail: OWNER },
        ),
      ),
    ).rejects.toMatchObject({ errorCode: "EDITOR_BODY_INTENT_REUSED" });
    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(
          {
            ...identity,
            title: "Different title",
            baseTitle: "Untitled",
            browserSaveAttemptId: nextId("reused-generation-title"),
          },
          { caller: "frontend", userEmail: OWNER },
        ),
      ),
    ).rejects.toMatchObject({ errorCode: "EDITOR_BODY_INTENT_REUSED" });
  });

  it("replays an applied editor generation after a later independent edit", async () => {
    const base = "Browser base\nAgent base";
    const id = await createDocument({ content: base });
    const revision = documentRevisionToken(0, base);
    const session = nextId("applied-session");
    const args = {
      id,
      content: "Browser changed\nAgent base",
      baseRevision: revision,
      authoredBaseRevision: revision,
      authoredBaseContent: base,
      authoredCandidateContent: "Browser changed\nAgent base",
      editorSessionId: session,
      editorEditGeneration: 1,
    };
    const save = (browserSaveAttemptId: string) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(
          { ...args, browserSaveAttemptId },
          { caller: "frontend", userEmail: OWNER },
        ),
      );
    await save(nextId("first-applied"));
    const afterBrowser = await documentRow(id);
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id,
          baseRevision: documentRevisionToken(
            afterBrowser.bodyRevision,
            afterBrowser.content,
          ),
          idempotencyKey: nextId("later-agent"),
          find: "Agent base",
          replace: "Agent changed",
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const retry = await save(nextId("retry-applied"));
    expect(retry.bodyIntentOutcome).toEqual({ status: "applied" });
    expect((await documentRow(id)).content).toBe(
      "Browser changed\nAgent changed",
    );
    expect(
      await getDb()
        .select()
        .from(schema.documentBodyIntents)
        .where(eq(schema.documentBodyIntents.documentId, id)),
    ).toHaveLength(2);
  });

  it("converges browser and MCP overlaps in either commit order while keeping independent edits", async () => {
    const base = "Base passage\nOther passage\nThird passage";
    const browserCandidate = "Browser passage\nOther passage\nBrowser third";
    const expected = "Agent passage\nOther passage\nBrowser third";
    for (const first of ["browser", "mcp"] as const) {
      const id = await createDocument({ content: base });
      const revision = documentRevisionToken(0, base);
      const browser = () =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run(
            {
              id,
              content: browserCandidate,
              baseRevision: revision,
              authoredBaseRevision: revision,
              authoredBaseContent: base,
              authoredCandidateContent: browserCandidate,
              editorSessionId: `browser-${first}`,
              editorEditGeneration: 1,
              browserSaveAttemptId: nextId("browser-attempt"),
            },
            { caller: "frontend", userEmail: OWNER },
          ),
        );
      const mcp = () =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          editDocumentAction.run(
            {
              id,
              baseRevision: revision,
              idempotencyKey: nextId("mcp-edit"),
              find: "Base passage",
              replace: "Agent passage",
            },
            { caller: "mcp", userEmail: OWNER },
          ),
        );
      if (first === "browser") {
        await browser();
        await mcp();
      } else {
        await mcp();
        await browser();
      }
      expect((await documentRow(id)).content).toBe(expected);
      const history = await getDb()
        .select({ content: schema.documentVersions.content })
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, id));
      expect(
        history.map((version: { content: string }) => version.content),
      ).toContain(browserCandidate);
    }
  });

  it("keeps an acknowledged edit when an interleaved stale editor snapshot drops it", async () => {
    const base =
      "Alpha paragraph\nBravo paragraph\nCharlie paragraph\nDelta paragraph";
    const id = await createDocument({ content: base });
    const baseRevision = documentRevisionToken(0, base);
    const editorSessionId = nextId("browser-a");
    const otherSessionId = nextId("browser-b");
    const authoredBase = { content: base, revision: baseRevision };
    const editorBase = createAuthoredContentBase();

    const save = (args: {
      candidate: string;
      authoredBase: { content: string; revision: string };
      sessionId: string;
      generation: number;
    }) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(
          {
            id,
            content: args.candidate,
            baseRevision: args.authoredBase.revision,
            authoredBaseRevision: args.authoredBase.revision,
            authoredBaseContent: args.authoredBase.content,
            authoredCandidateContent: args.candidate,
            editorSessionId: args.sessionId,
            editorEditGeneration: args.generation,
            browserSaveAttemptId: nextId("interleaved-attempt"),
          },
          { caller: "frontend", userEmail: OWNER },
        ),
      );
    const append = (content: string, paragraph: number, marker: string) => {
      const lines = content.split("\n");
      lines[paragraph] = `${lines[paragraph]} ${marker}`;
      return lines.join("\n");
    };
    const markerA1 = "A-first";
    const markerB1 = "B-first";
    const markerA2 = "A-second";
    const markerB2 = "B-second";
    const markerA3 = "A-third";

    const a1 = append(base, 0, markerA1);
    editorBase.edited(a1);
    const savedA1 = await save({
      candidate: a1,
      authoredBase,
      sessionId: editorSessionId,
      generation: 10,
    });
    const a1Base = { content: savedA1.content, revision: savedA1.revision };
    editorBase.saved({
      saved: a1Base,
      sentContent: a1,
      authoredOn: authoredBase,
    });

    const b1 = append(append(base, 0, markerA1), 2, markerB1);
    const savedB1 = await save({
      candidate: b1,
      authoredBase,
      sessionId: otherSessionId,
      generation: 10,
    });
    const b1Base = { content: savedB1.content, revision: savedB1.revision };

    const a2 = append(b1, 0, markerA2);
    editorBase.edited(a2);
    const savedA2 = await save({
      candidate: a2,
      authoredBase: a1Base,
      sessionId: editorSessionId,
      generation: 20,
    });
    const a2Base = { content: savedA2.content, revision: savedA2.revision };
    editorBase.saved({
      saved: a2Base,
      sentContent: a2,
      authoredOn: a1Base,
    });

    const b2 = append(b1, 2, markerB2);
    const savedB2 = await save({
      candidate: b2,
      authoredBase: b1Base,
      sessionId: otherSessionId,
      generation: 20,
    });

    // A stale collaboration snapshot keeps B's latest paragraph but drops
    // text that A's earlier save was already acknowledged with.
    const staleSnapshot = append(
      append(append(base, 0, markerA1), 2, markerB1),
      2,
      markerB2,
    );
    editorBase.observed(staleSnapshot, a2Base);
    const staleEditorBase = editorBase.base(a2Base);
    expect(staleEditorBase).toEqual(a1Base);
    const a3 = append(staleSnapshot, 0, markerA3);
    editorBase.edited(a3);

    const savedA3 = await save({
      candidate: a3,
      authoredBase: staleEditorBase,
      sessionId: editorSessionId,
      generation: 30,
    });
    expect(savedA3.bodyIntentOutcome).toEqual({ status: "applied" });
    for (const marker of [markerA1, markerB1, markerA2, markerB2]) {
      expect(savedB2.content).toContain(marker);
    }
    for (const marker of [markerA1, markerB1, markerA2, markerB2, markerA3]) {
      expect(savedA3.content.split(marker)).toHaveLength(2);
    }
  });

  it("records a browser save with its canonical write and replays only the same payload", async () => {
    const id = await createDocument({ content: "Before" });
    const before = await documentRow(id);
    const args = {
      id,
      content: "After",
      baseRevision: documentRevisionToken(before.bodyRevision, before.content),
      authoredBaseRevision: documentRevisionToken(
        before.bodyRevision,
        before.content,
      ),
      authoredBaseContent: before.content,
      authoredCandidateContent: "After",
      editorSessionId: nextId("receipt-session"),
      editorEditGeneration: 1,
      browserSaveAttemptId: nextId("save"),
    };
    const invoke = (input: typeof args) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(input, {
          caller: "frontend",
          userEmail: OWNER,
        }),
      );
    const first = await invoke(args);
    expect(first).toMatchObject({
      content: "After",
      browserSaveAttempt: {
        attemptId: args.browserSaveAttemptId,
        result: "applied",
      },
    });
    const after = await documentRow(id);
    const retry = await invoke(args);
    expect(retry).toMatchObject({
      content: "After",
      browserSaveAttempt: {
        attemptId: args.browserSaveAttemptId,
        result: "replayed",
        revision: documentRevisionToken(after.bodyRevision, after.content),
      },
    });
    expect(await documentRow(id)).toMatchObject({
      content: "After",
      bodyRevision: after.bodyRevision,
      updatedAt: after.updatedAt,
    });
    await expect(
      invoke({ ...args, content: "Different" }),
    ).rejects.toMatchObject({
      errorCode: "BROWSER_SAVE_ATTEMPT_REUSED",
    });
    expect((await documentRow(id)).content).toBe("After");
    const lookup = await runWithRequestContext({ userEmail: OWNER }, () =>
      getDocumentSaveAttemptAction.run({
        id,
        browserSaveAttemptId: args.browserSaveAttemptId,
      }),
    );
    expect(lookup).toMatchObject({
      found: true,
      browserSaveAttempt: {
        attemptId: args.browserSaveAttemptId,
        revision: documentRevisionToken(after.bodyRevision, after.content),
      },
    });
  });

  it("accepts idempotent browser saves only from the scoped document widget", async () => {
    const id = await createDocument({ content: "Before" });
    const before = await documentRow(id);
    const args = {
      id,
      content: "After",
      baseRevision: documentRevisionToken(before.bodyRevision, before.content),
      authoredBaseRevision: documentRevisionToken(
        before.bodyRevision,
        before.content,
      ),
      authoredBaseContent: before.content,
      authoredCandidateContent: "After",
      editorSessionId: nextId("widget-save-session"),
      editorEditGeneration: 1,
      browserSaveAttemptId: nextId("widget-save"),
    };
    const widgetContext = {
      caller: "mcp-widget-write" as const,
      userEmail: OWNER,
      mcpDirectoryWidgetWrite: {
        appId: "content",
        resourceIds: { documentId: id },
        actionNames: ["update-document"],
      },
    };
    const deliver = (
      context: typeof widgetContext,
      input: typeof args = args,
    ) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(input, context),
      );

    const first = await deliver(widgetContext);
    expect(first).toMatchObject({
      content: "After",
      browserSaveAttempt: {
        attemptId: args.browserSaveAttemptId,
        result: "applied",
      },
    });
    const saved = await documentRow(id);
    const replay = await deliver(widgetContext);
    expect(replay).toMatchObject({
      content: "After",
      browserSaveAttempt: {
        attemptId: args.browserSaveAttemptId,
        result: "replayed",
        revision: documentRevisionToken(saved.bodyRevision, saved.content),
      },
    });
    await expect(
      deliver(widgetContext, {
        ...args,
        content: "Different",
        authoredCandidateContent: "Different",
      }),
    ).rejects.toMatchObject({ errorCode: "BROWSER_SAVE_ATTEMPT_REUSED" });

    const wrongDocument = {
      ...widgetContext,
      mcpDirectoryWidgetWrite: {
        ...widgetContext.mcpDirectoryWidgetWrite,
        resourceIds: { documentId: "another-document" },
      },
    };
    await expect(deliver(wrongDocument)).rejects.toMatchObject({
      errorCode: "mcp_widget_write_scope_mismatch",
    });
    await expect(
      deliver({
        ...widgetContext,
        mcpDirectoryWidgetWrite: {
          ...widgetContext.mcpDirectoryWidgetWrite,
          actionNames: [],
        },
      }),
    ).rejects.toMatchObject({
      errorCode: "mcp_widget_write_scope_mismatch",
    });
    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(args, {
          caller: "mcp",
          userEmail: OWNER,
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "INVALID_BROWSER_SAVE_ATTEMPT" });
  });

  it("renames a document through a title-only widget write", async () => {
    const id = await createDocument({ title: "Before", content: "Body" });
    const grant = {
      appId: "content",
      resourceIds: { documentId: id },
      actionNames: ["update-document"],
    };
    const rename = (
      args: Record<string, unknown>,
      mcpDirectoryWidgetWrite = grant,
    ) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(
          { id, ...args },
          {
            caller: "mcp-widget-write" as const,
            userEmail: OWNER,
            mcpDirectoryWidgetWrite,
          },
        ),
      );

    const attemptId = nextId("widget-title-save");
    await expect(
      rename({
        title: "After",
        baseTitle: "Before",
        historySessionId: nextId("widget-title-session"),
        browserSaveAttemptId: attemptId,
      }),
    ).resolves.toMatchObject({
      browserSaveAttempt: { attemptId, result: "applied" },
    });
    expect(await documentRow(id)).toMatchObject({
      title: "After",
      content: "Body",
    });

    await rename({ title: "Final" });
    expect(await documentRow(id)).toMatchObject({
      title: "Final",
      content: "Body",
    });

    await expect(
      rename(
        { title: "Elsewhere" },
        { ...grant, resourceIds: { documentId: "another-document" } },
      ),
    ).rejects.toMatchObject({ errorCode: "mcp_widget_write_scope_mismatch" });
    expect(await documentRow(id)).toMatchObject({ title: "Final" });
  });

  it.each([
    "missing grant",
    "wrong document",
    "wrong app",
    "wrong action",
  ] as const)(
    "rejects favorite-only widget writes with %s before provisioning",
    async (reason) => {
      const id = await createDocument({
        title: "Widget favorite scope",
        content: "Favorite writes need a document grant.",
      });
      const grantContext = {
        caller: "mcp-widget-write" as const,
        mcpDirectoryWidgetWrite: {
          appId: "content",
          resourceIds: { documentId: id },
          actionNames: ["update-document"],
        },
      };
      const context =
        reason === "missing grant"
          ? { caller: "mcp-widget-write" as const }
          : reason === "wrong document"
            ? {
                ...grantContext,
                mcpDirectoryWidgetWrite: {
                  ...grantContext.mcpDirectoryWidgetWrite,
                  resourceIds: { documentId: "another-document" },
                },
              }
            : reason === "wrong app"
              ? {
                  ...grantContext,
                  mcpDirectoryWidgetWrite: {
                    ...grantContext.mcpDirectoryWidgetWrite,
                    appId: "design",
                  },
                }
              : {
                  ...grantContext,
                  mcpDirectoryWidgetWrite: {
                    ...grantContext.mcpDirectoryWidgetWrite,
                    actionNames: ["add-database-item"],
                  },
                };

      await expect(
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run({ id, isFavorite: true }, context),
        ),
      ).rejects.toMatchObject({
        errorCode: "mcp_widget_write_scope_mismatch",
        statusCode: 403,
      });
      expect(await documentRow(id)).toMatchObject({
        title: "Widget favorite scope",
      });
    },
  );

  it("preserves newer body content when a widget save omits its base", async () => {
    const id = await createDocument({ content: "Before" });
    const initial = await documentRow(id);
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id,
          baseRevision: documentRevisionToken(
            initial.bodyRevision,
            initial.content,
          ),
          idempotencyKey: nextId("widget-stale-agent-edit"),
          find: "Before",
          replace: "Agent current",
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );

    const browserSaveAttemptId = nextId("widget-stale-save");
    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        { id, content: "Stale browser body", browserSaveAttemptId },
        {
          caller: "mcp-widget-write",
          userEmail: OWNER,
          mcpDirectoryWidgetWrite: {
            appId: "content",
            resourceIds: { documentId: id },
            actionNames: ["update-document"],
          },
        },
      ),
    );

    expect(result).toMatchObject({
      conflict: true,
      document: { content: "Agent current" },
    });
    expect(await documentRow(id)).toMatchObject({
      content: "Agent current",
      bodyRevision: initial.bodyRevision + 1,
    });
    expect(
      await runWithRequestContext({ userEmail: OWNER }, () =>
        getDocumentSaveAttemptAction.run({ id, browserSaveAttemptId }),
      ),
    ).toEqual({ found: false });
  });

  it("replays a lost title-only browser response without reverting a later rename", async () => {
    const id = await createDocument({ title: "Before", content: "Body" });
    const args = {
      id,
      title: "Browser title",
      browserSaveAttemptId: nextId("title-save"),
    };
    const deliver = () =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(args, {
          caller: "frontend",
          userEmail: OWNER,
        }),
      );
    const first = await deliver();
    expect(first.browserSaveAttempt).toMatchObject({
      attemptId: args.browserSaveAttemptId,
      result: "applied",
    });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({ id, title: "Newer title" }),
    );
    const replay = await deliver();
    expect(replay.browserSaveAttempt).toMatchObject({
      attemptId: args.browserSaveAttemptId,
      result: "replayed",
    });
    expect(await documentRow(id)).toMatchObject({
      title: "Newer title",
      content: "Body",
      bodyRevision: 0,
    });
    expect(
      await getDb()
        .select()
        .from(schema.documentBrowserSaveAttempts)
        .where(eq(schema.documentBrowserSaveAttempts.documentId, id)),
    ).toHaveLength(1);
  });

  it("deduplicates concurrent browser deliveries of one lifecycle attempt", async () => {
    const id = await createDocument({ content: "Before" });
    const args = {
      id,
      content: "After",
      baseRevision: documentRevisionToken(0, "Before"),
      authoredBaseRevision: documentRevisionToken(0, "Before"),
      authoredBaseContent: "Before",
      authoredCandidateContent: "After",
      editorSessionId: nextId("lifecycle-session"),
      editorEditGeneration: 1,
      browserSaveAttemptId: nextId("lifecycle-attempt"),
    };
    const deliver = () =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(args, {
          caller: "frontend",
          userEmail: OWNER,
        }),
      );
    const [visibility, pagehide] = await Promise.all([deliver(), deliver()]);
    expect(
      new Set([
        visibility.browserSaveAttempt?.result,
        pagehide.browserSaveAttempt?.result,
      ]),
    ).toEqual(new Set(["applied", "replayed"]));
    expect(await documentRow(id)).toMatchObject({
      content: "After",
      bodyRevision: 1,
    });
    expect(
      await getDb()
        .select()
        .from(schema.documentBrowserSaveAttempts)
        .where(eq(schema.documentBrowserSaveAttempts.documentId, id)),
    ).toHaveLength(1);
    const history = await getDb()
      .select({ content: schema.documentVersions.content })
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, id));
    expect(
      history.map((version: { content: string }) => version.content),
    ).toEqual(expect.arrayContaining(["Before", "After"]));
    expect(history).toHaveLength(2);
  });

  it("replays a lost committed response after a later canonical edit", async () => {
    const id = await createDocument({
      content: "First passage\nSecond passage",
    });
    const args = {
      id,
      content: "First passage\nBrowser second",
      baseRevision: documentRevisionToken(0, "First passage\nSecond passage"),
      authoredBaseRevision: documentRevisionToken(
        0,
        "First passage\nSecond passage",
      ),
      authoredBaseContent: "First passage\nSecond passage",
      authoredCandidateContent: "First passage\nBrowser second",
      editorSessionId: nextId("lost-response-session"),
      editorEditGeneration: 1,
      browserSaveAttemptId: nextId("lost-response"),
    };
    const deliver = (input: typeof args) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(input, {
          caller: "frontend",
          userEmail: OWNER,
        }),
      );
    await deliver(args);
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id,
          baseRevision: documentRevisionToken(
            1,
            "First passage\nBrowser second",
          ),
          idempotencyKey: nextId("after-lost-response"),
          find: "First passage",
          replace: "Agent first",
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const replay = await deliver(args);
    expect(replay.browserSaveAttempt).toMatchObject({
      attemptId: args.browserSaveAttemptId,
      result: "replayed",
      revision: documentRevisionToken(1, args.content),
    });
    expect(await documentRow(id)).toMatchObject({
      content: "Agent first\nBrowser second",
      bodyRevision: 2,
    });
    await expect(
      deliver({
        ...args,
        baseRevision: documentRevisionToken(1, args.content),
      }),
    ).rejects.toMatchObject({ errorCode: "BROWSER_SAVE_ATTEMPT_REUSED" });
  });

  it("does not confirm a conflicted browser save and keeps lookup actor scoped", async () => {
    const id = await createDocument({ content: "Before" });
    const attemptId = nextId("save");
    const conflict = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        {
          id,
          title: "Rejected title",
          baseTitle: "Stale title",
          content: "Rejected",
          baseRevision: documentRevisionToken(0, "stale"),
          authoredBaseRevision: documentRevisionToken(0, "Before"),
          authoredBaseContent: "Before",
          authoredCandidateContent: "Rejected",
          editorSessionId: nextId("conflict-session"),
          editorEditGeneration: 1,
          browserSaveAttemptId: attemptId,
        },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(conflict).toMatchObject({ conflict: true });
    expect(
      await runWithRequestContext({ userEmail: OWNER }, () =>
        getDocumentSaveAttemptAction.run({
          id,
          browserSaveAttemptId: attemptId,
        }),
      ),
    ).toEqual({ found: false });
    expect((await documentRow(id)).content).toBe("Before");
  });

  it("does not expose an owner's save receipt to a shared editor", async () => {
    const id = await createDocument({ content: "Before" });
    await getDb()
      .insert(schema.documentShares)
      .values({
        id: nextId("share"),
        resourceId: id,
        principalType: "user",
        principalId: EDITOR,
        role: "editor",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });
    const browserSaveAttemptId = nextId("save");
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        { id, content: "After", browserSaveAttemptId },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(
      await runWithRequestContext({ userEmail: EDITOR }, () =>
        getDocumentSaveAttemptAction.run({ id, browserSaveAttemptId }),
      ),
    ).toEqual({ found: false });
  });

  it("does not confirm a browser payload suppressed by stale empty-body protection", async () => {
    const id = await createDocument({ content: "Hydrated body" });
    const attemptId = nextId("save");
    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        {
          id,
          content: "<empty-block/>",
          loadedUpdatedAt: "2026-01-01T00:00:00.000Z",
          loadedContentWasEmpty: true,
          browserSaveAttemptId: attemptId,
        },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(result).toMatchObject({
      conflict: true,
      document: { content: "Hydrated body" },
    });
    expect(
      await runWithRequestContext({ userEmail: OWNER }, () =>
        getDocumentSaveAttemptAction.run({
          id,
          browserSaveAttemptId: attemptId,
        }),
      ),
    ).toEqual({ found: false });
  });
  it("prepends only a newly created favorite membership and removes its order reference on unpin", async () => {
    const { getUserSetting } = await import("@agent-native/core/settings");
    const { favoritesSystemIds } = await import("./_content-favorites.js");
    const { personalDatabaseViewSettingKey } =
      await import("./_content-database-personal-view.js");
    const first = await createDocument({ title: "First" });
    const second = await createDocument({ title: "Second" });
    for (const id of [first, second]) {
      await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run({ id, isFavorite: true }),
      );
    }
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({ id: second, isFavorite: true }),
    );
    const databaseId = favoritesSystemIds(OWNER).databaseId;
    const memberships = await getDb()
      .select({
        id: schema.contentDatabaseItems.id,
        documentId: schema.contentDatabaseItems.documentId,
      })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, databaseId));
    const secondMembership = memberships.find(
      (item: any) => item.documentId === second,
    )!.id;
    const firstMembership = memberships.find(
      (item: any) => item.documentId === first,
    )!.id;
    const settingKey = personalDatabaseViewSettingKey(databaseId);
    expect(await getUserSetting(OWNER, settingKey)).toMatchObject({
      views: [
        {
          sidebarOrder: {
            mode: "custom",
            itemIds: [secondMembership, firstMembership],
          },
        },
      ],
    });

    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({ id: second, isFavorite: false }),
    );
    expect(await getUserSetting(OWNER, settingKey)).toMatchObject({
      views: [{ sidebarOrder: { itemIds: [firstMembership] } }],
    });
  });

  it("keeps favorite membership and order consistent under concurrent pin and unpin", async () => {
    const { getUserSetting } = await import("@agent-native/core/settings");
    const { favoritesSystemIds } = await import("./_content-favorites.js");
    const { personalDatabaseViewSettingKey } =
      await import("./_content-database-personal-view.js");
    const documentId = await createDocument({ title: "Concurrent favorite" });
    const invoke = (isFavorite: boolean) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run({ id: documentId, isFavorite }),
      );

    await Promise.all([invoke(true), invoke(true)]);
    const databaseId = favoritesSystemIds(OWNER).databaseId;
    let memberships = await getDb()
      .select({
        id: schema.contentDatabaseItems.id,
        documentId: schema.contentDatabaseItems.documentId,
      })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, databaseId));
    expect(
      memberships.filter((row: any) => row.documentId === documentId),
    ).toHaveLength(1);

    await Promise.all([invoke(true), invoke(false)]);
    memberships = await getDb()
      .select({
        id: schema.contentDatabaseItems.id,
        documentId: schema.contentDatabaseItems.documentId,
      })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, databaseId));
    const membershipIds = new Set(memberships.map((row: any) => row.id));
    const setting = await getUserSetting(
      OWNER,
      personalDatabaseViewSettingKey(databaseId),
    );
    const references = ((setting?.views as any[]) ?? []).flatMap(
      (view) => view.sidebarOrder?.itemIds ?? [],
    );
    expect(references.every((id: string) => membershipIds.has(id))).toBe(true);
  });

  it("preserves a concurrent pin while an ordinary personal reorder commits", async () => {
    const { getUserSetting } = await import("@agent-native/core/settings");
    const { favoritesSystemIds } = await import("./_content-favorites.js");
    const { personalDatabaseViewSettingKey } =
      await import("./_content-database-personal-view.js");
    const first = await createDocument({ title: "Reorder first" });
    const second = await createDocument({ title: "Reorder second" });
    const concurrent = await createDocument({ title: "Concurrent pin" });
    for (const id of [first, second]) {
      await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run({ id, isFavorite: true }),
      );
    }
    const databaseId = favoritesSystemIds(OWNER).databaseId;
    const memberships = await getDb()
      .select({
        id: schema.contentDatabaseItems.id,
        documentId: schema.contentDatabaseItems.documentId,
      })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, databaseId));
    const membershipByDocument = new Map(
      memberships.map((item: any) => [item.documentId, item.id]),
    );
    const requestedOrder = [
      membershipByDocument.get(first)!,
      membershipByDocument.get(second)!,
    ];

    await Promise.all([
      runWithRequestContext({ userEmail: OWNER }, () =>
        updatePersonalViewAction.run(
          {
            databaseId,
            navigation: {
              sidebarOrder: {
                viewId: "default",
                mode: "custom",
                itemIds: requestedOrder,
              },
            },
          },
          { userEmail: OWNER },
        ),
      ),
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run({ id: concurrent, isFavorite: true }),
      ),
    ]);

    const finalMemberships = await getDb()
      .select({
        id: schema.contentDatabaseItems.id,
        documentId: schema.contentDatabaseItems.documentId,
      })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, databaseId));
    const concurrentMembership = finalMemberships.find(
      (item: any) => item.documentId === concurrent,
    )!.id;
    const setting = await getUserSetting(
      OWNER,
      personalDatabaseViewSettingKey(databaseId),
    );
    const order = (setting?.views as any[])[0].sidebarOrder.itemIds as string[];
    expect(order).toEqual(
      expect.arrayContaining([...requestedOrder, concurrentMembership]),
    );
    const finalMembershipIds = new Set(
      finalMemberships.map((item: any) => item.id),
    );
    expect(order.every((id) => finalMembershipIds.has(id))).toBe(true);
    expect(order.indexOf(requestedOrder[0])).toBeLessThan(
      order.indexOf(requestedOrder[1]),
    );
  });

  it("rolls back a failed favorite setting write without damaging a competing success", async () => {
    const { getUserSetting } = await import("@agent-native/core/settings");
    const { favoritesSystemIds } = await import("./_content-favorites.js");
    const { personalDatabaseViewSettingKey } =
      await import("./_content-database-personal-view.js");
    const failedCandidate = await createDocument({ title: "Failed candidate" });
    const successfulCandidate = await createDocument({
      title: "Successful candidate",
    });
    const db = getDb();
    const originalTransaction = db.transaction.bind(db);
    let failOneSettingWrite = true;
    const transaction = vi
      .spyOn(db, "transaction")
      .mockImplementation(async (callback: any, config?: any) =>
        originalTransaction(async (tx: any) => {
          let executeCount = 0;
          const wrapped = Object.create(tx);
          wrapped.execute = async (...executeArgs: any[]) => {
            executeCount += 1;
            if (failOneSettingWrite && executeCount === 3) {
              failOneSettingWrite = false;
              throw new Error("simulated setting write failure");
            }
            return tx.execute(...executeArgs);
          };
          return callback(wrapped);
        }, config),
      );
    let results: PromiseSettledResult<unknown>[];
    try {
      results = await Promise.allSettled(
        [failedCandidate, successfulCandidate].map((id) =>
          runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run({ id, isFavorite: true }),
          ),
        ),
      );
    } finally {
      transaction.mockRestore();
    }
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === "rejected"),
    ).toHaveLength(1);

    const databaseId = favoritesSystemIds(OWNER).databaseId;
    const memberships = await db
      .select({
        id: schema.contentDatabaseItems.id,
        documentId: schema.contentDatabaseItems.documentId,
      })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, databaseId));
    const membershipIds = new Set(memberships.map((row: any) => row.id));
    const setting = await getUserSetting(
      OWNER,
      personalDatabaseViewSettingKey(databaseId),
    );
    const references = ((setting?.views as any[]) ?? []).flatMap(
      (view) => view.sidebarOrder?.itemIds ?? [],
    );
    expect(references.every((id: string) => membershipIds.has(id))).toBe(true);
    expect(
      memberships.filter((row: any) =>
        [failedCandidate, successfulCandidate].includes(row.documentId),
      ),
    ).toHaveLength(1);
  });
  it("initializes an empty body through the externally callable edit action", async () => {
    const documentId = await createDocument({
      title: "Keep this title",
      content: "",
    });
    const before = await documentRow(documentId);
    const content = "# Keep this title\n\nExact body 🌿\n";

    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id: documentId,
          baseRevision: documentRevisionToken(0, ""),
          idempotencyKey: "external-empty-initialization",
          initializeContent: content,
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const after = await documentRow(documentId);

    expect(result.receipt).toMatchObject({
      outcome: "applied",
      readback: { verified: true },
    });
    expect(after).toMatchObject({
      id: before.id,
      title: before.title,
      description: before.description,
      parentId: before.parentId,
      visibility: before.visibility,
      content,
      bodyRevision: 1,
    });
  });

  it("rejects conflicting initialization modes before writing", async () => {
    const documentId = await createDocument({ content: "" });

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        editDocumentAction.run(
          {
            id: documentId,
            baseRevision: documentRevisionToken(0, ""),
            idempotencyKey: "conflicting-initialization",
            initializeContent: "body",
            find: "something",
            replace: "else",
          },
          { caller: "mcp", userEmail: OWNER },
        ),
      ),
    ).rejects.toMatchObject({ errorCode: "DOCUMENT_EDIT_MODE_CONFLICT" });
    expect((await documentRow(documentId)).content).toBe("");
  });

  it.each([
    {
      protocol: "base revision only",
      fields: { baseRevision: "body:0:sha256:invalid" },
    },
    {
      protocol: "idempotency key only",
      fields: { idempotencyKey: "partial-edit-protocol" },
    },
  ])("rejects a partial revision protocol: $protocol", async ({ fields }) => {
    const documentId = await createDocument({ content: "original" });

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        editDocumentAction.run(
          {
            id: documentId,
            find: "original",
            replace: "changed",
            ...fields,
          },
          { caller: "frontend", userEmail: OWNER },
        ),
      ),
    ).rejects.toMatchObject({
      errorCode: "DOCUMENT_EDIT_PROTOCOL_REQUIRED",
    });
    expect((await documentRow(documentId)).content).toBe("original");
  });

  it("rejects external full-body writes outside the revisioned edit protocol", async () => {
    const documentId = await createDocument({ content: "original" });

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(
          { id: documentId, content: "blind external rewrite" },
          { caller: "mcp", userEmail: OWNER },
        ),
      ),
    ).rejects.toMatchObject({
      errorCode: "DOCUMENT_EDIT_PROTOCOL_REQUIRED",
    });
    expect((await documentRow(documentId)).content).toBe("original");
  });

  it.each(["http", "cli", "automation"] as const)(
    "requires a readable base for a %s full-body write",
    async (caller) => {
      const documentId = await createDocument({ content: "original" });
      const write = (fields: {
        baseRevision?: string;
        baseUpdatedAt?: string;
        loadedUpdatedAt?: string;
        content?: string;
      }) =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run(
            { id: documentId, content: "scripted rewrite", ...fields },
            { caller, userEmail: OWNER },
          ),
        );

      await expect(write({})).rejects.toMatchObject({
        errorCode: "BASE_REVISION_REQUIRED",
        statusCode: 400,
      });
      for (const baseRevision of ["", "not-a-revision"]) {
        await expect(write({ baseRevision })).rejects.toMatchObject({
          errorCode: "INVALID_BASE_REVISION",
          statusCode: 400,
        });
      }
      const row = await documentRow(documentId);
      const refused = {
        errorCode: "DOCUMENT_REVISION_CONFLICT",
        statusCode: 409,
        details: {
          currentRevision: documentRevisionToken(row.bodyRevision, row.content),
        },
      };
      await expect(write({ baseUpdatedAt: "" })).rejects.toMatchObject(refused);
      expect((await documentRow(documentId)).content).toBe("original");
      await expect(
        write({ baseRevision: documentRevisionToken(0, "An older body") }),
      ).rejects.toMatchObject(refused);
      expect((await documentRow(documentId)).content).toBe("original");
      await expect(
        write({
          baseRevision: documentRevisionToken(0, "An older body"),
          loadedUpdatedAt: "2000-01-01T00:00:00.000Z",
          content: "",
        }),
      ).rejects.toMatchObject(refused);
      expect((await documentRow(documentId)).content).toBe("original");
      await expect(
        write({ baseRevision: "not-a-revision", content: "original" }),
      ).rejects.toMatchObject({
        errorCode: "INVALID_BASE_REVISION",
        statusCode: 400,
      });
      await expect(
        write({
          baseRevision: documentRevisionToken(0, "An older body"),
          content: "original",
        }),
      ).rejects.toMatchObject(refused);
      await expect(
        write({
          baseUpdatedAt: "2000-01-01T00:00:00.000Z",
          content: "original",
        }),
      ).rejects.toMatchObject(refused);
      await expect(
        write({ baseUpdatedAt: row.updatedAt, content: "original" }),
      ).resolves.toMatchObject({ content: "original" });

      await write({
        baseRevision: documentRevisionToken(row.bodyRevision, row.content),
      });
      expect((await documentRow(documentId)).content).toBe("scripted rewrite");
    },
  );

  it("refuses alt text for a page that changed after the action read it", async () => {
    const setImageAltText = (await import("./set-image-alt-text.js")).default;
    const image = "![](/uploads/alt-text-race.png)";
    const documentId = await createDocument({ content: `Intro\n${image}` });
    const update = updateDocumentAction.run.bind(updateDocumentAction);
    const spy = vi
      .spyOn(updateDocumentAction, "run")
      .mockImplementationOnce(async (args, ctx) => {
        await getDb()
          .update(schema.documents)
          .set({ content: `Edited meanwhile\n${image}` })
          .where(eq(schema.documents.id, documentId));
        return update(args, ctx);
      });
    try {
      await expect(
        runWithRequestContext({ userEmail: OWNER }, () =>
          setImageAltText.run(
            {
              documentId,
              imageUrl: "/uploads/alt-text-race.png",
              altText: "Chart",
            },
            { caller: "mcp", userEmail: OWNER },
          ),
        ),
      ).rejects.toMatchObject({
        errorCode: "DOCUMENT_REVISION_CONFLICT",
        statusCode: 409,
      });
    } finally {
      spy.mockRestore();
    }
    expect((await documentRow(documentId)).content).toBe(
      `Edited meanwhile\n${image}`,
    );
  });

  it("keeps alt text the user typed after a quiet alt text request started", async () => {
    const setImageAltText = (await import("./set-image-alt-text.js")).default;
    const content = [
      "![](/uploads/twice.png)",
      "![Typed \\] by hand](/uploads/twice.png)",
      '<img src="/uploads/html.png" alt="Mine &amp; theirs" />',
    ].join("\n\n");
    const documentId = await createDocument({ content });
    const set = (args: {
      imageUrl: string;
      imageOccurrence?: number;
      expectedAltText: string;
    }) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        setImageAltText.run(
          { documentId, altText: "A bar chart", ...args },
          { caller: "mcp", userEmail: OWNER },
        ),
      );

    await expect(
      set({
        imageUrl: "/uploads/twice.png",
        imageOccurrence: 1,
        expectedAltText: "",
      }),
    ).resolves.toMatchObject({
      altTextUpdated: false,
      keptCurrentAltText: true,
    });
    await expect(
      set({ imageUrl: "/uploads/html.png", expectedAltText: "" }),
    ).resolves.toMatchObject({ altTextUpdated: false });
    await expect(
      set({ imageUrl: "/uploads/html.png", expectedAltText: "Mine & theirs " }),
    ).resolves.toMatchObject({ altTextUpdated: false });
    expect((await documentRow(documentId)).content).toBe(content);

    await expect(
      set({ imageUrl: "/uploads/html.png", expectedAltText: "Mine & theirs" }),
    ).resolves.toMatchObject({ altTextUpdated: true });
    await expect(
      set({
        imageUrl: "/uploads/twice.png",
        imageOccurrence: 0,
        expectedAltText: "",
      }),
    ).resolves.toMatchObject({ altTextUpdated: true });
    expect((await documentRow(documentId)).content).toBe(
      [
        "![A bar chart](/uploads/twice.png)",
        "![Typed \\] by hand](/uploads/twice.png)",
        '<img src="/uploads/html.png" alt="A bar chart" />',
      ].join("\n\n"),
    );
  });

  it("reads and writes alt text the way the editor saves it", async () => {
    const setImageAltText = (await import("./set-image-alt-text.js")).default;
    const documentId = await createDocument({
      content: [
        "![A \\*red\\* bird on a \\[draft\\] page](/uploads/escaped.png)",
        `<img src="/uploads/sized.png" alt="Alice's cat" width="320" />`,
      ].join("\n\n"),
    });
    const set = (imageUrl: string, expectedAltText: string) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        setImageAltText.run(
          {
            documentId,
            imageUrl,
            altText: "Costs $1 *each*_now",
            expectedAltText,
          },
          { caller: "mcp", userEmail: OWNER },
        ),
      );

    await expect(
      set("/uploads/escaped.png", "A *red* bird on a [draft] page"),
    ).resolves.toMatchObject({ altTextUpdated: true });
    await expect(set("/uploads/sized.png", "Alice")).resolves.toMatchObject({
      altTextUpdated: false,
    });
    await expect(
      set("/uploads/sized.png", "Alice's cat"),
    ).resolves.toMatchObject({ altTextUpdated: true });
    expect((await documentRow(documentId)).content).toBe(
      [
        "![Costs $1 \\*each\\*\\_now](/uploads/escaped.png)",
        '<img src="/uploads/sized.png" alt="Costs $1 *each*_now" width="320" />',
      ].join("\n\n"),
    );
  });

  it("uses a canonical Files database rename as the workspace name", async () => {
    const { provisionContentSpaces, systemIdsForContentSpace } =
      await import("./_content-spaces.js");
    const provisioned = await runWithRequestContext({ userEmail: OWNER }, () =>
      provisionContentSpaces(getDb(), OWNER),
    );
    const filesDocumentId = systemIdsForContentSpace(
      provisioned.personalSpaceId,
      "files",
    ).documentId;

    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({ id: filesDocumentId, title: "Research" }),
    );

    const [space] = await getDb()
      .select()
      .from(schema.contentSpaces)
      .where(eq(schema.contentSpaces.id, provisioned.personalSpaceId));
    const [database] = await getDb()
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.documentId, filesDocumentId));
    const [catalogReference] = await getDb()
      .select({ document: schema.documents })
      .from(schema.contentSpaceCatalogItems)
      .innerJoin(
        schema.documents,
        eq(schema.documents.id, schema.contentSpaceCatalogItems.documentId),
      )
      .where(
        eq(
          schema.contentSpaceCatalogItems.spaceId,
          provisioned.personalSpaceId,
        ),
      );

    expect(space.name).toBe("Research");
    expect(database.title).toBe("Research");
    expect((await documentRow(filesDocumentId)).title).toBe("Research");
    expect(catalogReference.document.title).toBe("Research");
  });

  it("applies a content save with no baseUpdatedAt exactly like today (no CAS)", async () => {
    const documentId = await createDocument({ content: "original" });

    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({ id: documentId, content: "rewritten" }),
    );

    expect("conflict" in result && result.conflict).not.toBe(true);
    expect((result as any).content).toBe("rewritten");
    expect((await documentRow(documentId)).content).toBe("rewritten");
  });

  it("derives an unguarded body save from the row locked after a racing writer", async () => {
    const documentId = await createDocument({ content: "initial body" });
    const initial = await documentRow(documentId);
    const db = getDb();
    const originalTransaction = db.transaction.bind(db);
    const racingUpdatedAt = new Date(
      new Date(initial.updatedAt).getTime() + 1_000,
    ).toISOString();
    const transaction = vi
      .spyOn(db, "transaction")
      .mockImplementationOnce(async (callback: any, config?: any) => {
        await db
          .update(schema.documents)
          .set({
            content: "racing writer body",
            bodyRevision: 7,
            updatedAt: racingUpdatedAt,
          })
          .where(eq(schema.documents.id, documentId));
        return originalTransaction(callback, config);
      });
    try {
      await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run({
          id: documentId,
          content: "requested body",
          historySessionId: "unguarded-race",
        }),
      );
    } finally {
      transaction.mockRestore();
    }

    expect(await documentRow(documentId)).toMatchObject({
      content: "requested body",
      bodyRevision: 8,
      updatedAt: new Date(
        new Date(racingUpdatedAt).getTime() + 1,
      ).toISOString(),
    });
    const checkpoints = await db
      .select({ content: schema.documentVersions.content })
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, documentId))
      .orderBy(asc(schema.documentVersions.createdAt));
    expect(checkpoints.map((checkpoint: any) => checkpoint.content)).toEqual([
      "racing writer body",
      "requested body",
    ]);
  });

  it("does not revert a concurrent title when an unguarded body save repeats its original title", async () => {
    const documentId = await createDocument({
      title: "Initial title",
      content: "initial body",
    });
    const initial = await documentRow(documentId);
    const db = getDb();
    const originalTransaction = db.transaction.bind(db);
    const racingUpdatedAt = new Date(
      new Date(initial.updatedAt).getTime() + 1_000,
    ).toISOString();
    const transaction = vi
      .spyOn(db, "transaction")
      .mockImplementationOnce(async (callback: any, config?: any) => {
        await db
          .update(schema.documents)
          .set({ title: "Concurrent title", updatedAt: racingUpdatedAt })
          .where(eq(schema.documents.id, documentId));
        return originalTransaction(callback, config);
      });
    try {
      await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run({
          id: documentId,
          title: "Initial title",
          content: "requested body",
        }),
      );
    } finally {
      transaction.mockRestore();
    }

    expect(await documentRow(documentId)).toMatchObject({
      title: "Concurrent title",
      content: "requested body",
    });
  });

  it("CAS-rejects a body that only becomes stale before the row lock", async () => {
    const documentId = await createDocument({
      title: "Initial title",
      content: "initial body",
    });
    const initial = await documentRow(documentId);
    const db = getDb();
    const originalTransaction = db.transaction.bind(db);
    const racingUpdatedAt = new Date(
      new Date(initial.updatedAt).getTime() + 1_000,
    ).toISOString();
    const transaction = vi
      .spyOn(db, "transaction")
      .mockImplementationOnce(async (callback: any, config?: any) => {
        await db
          .update(schema.documents)
          .set({ content: "racing writer body", updatedAt: racingUpdatedAt })
          .where(eq(schema.documents.id, documentId));
        return originalTransaction(callback, config);
      });
    let result: Awaited<ReturnType<typeof updateDocumentAction.run>>;
    try {
      result = await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run({
          id: documentId,
          title: "Requested title",
          content: "initial body",
          baseUpdatedAt: initial.updatedAt,
        }),
      );
    } finally {
      transaction.mockRestore();
    }

    expect("conflict" in result && result.conflict).toBe(true);
    expect(await documentRow(documentId)).toMatchObject({
      title: "Initial title",
      content: "racing writer body",
      updatedAt: racingUpdatedAt,
    });
  });

  it("applies a content save when baseUpdatedAt matches the current row", async () => {
    const documentId = await createDocument({ content: "original" });
    const before = await documentRow(documentId);

    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({
        id: documentId,
        content: "updated by matching snapshot",
        baseUpdatedAt: before.updatedAt,
      }),
    );

    expect("conflict" in result && result.conflict).not.toBe(true);
    expect((result as any).content).toBe("updated by matching snapshot");
    expect((await documentRow(documentId)).content).toBe(
      "updated by matching snapshot",
    );
  });

  it("uses the body revision so a metadata-only write does not falsely conflict", async () => {
    const documentId = await createDocument({ content: "original" });
    const before = await documentRow(documentId);
    const baseRevision = `body:${before.bodyRevision}:sha256:${(
      await import("node:crypto")
    )
      .createHash("sha256")
      .update(before.content)
      .digest("hex")}`;

    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({ id: documentId, icon: "📌" }),
    );
    const afterMetadata = await documentRow(documentId);
    expect(afterMetadata.updatedAt).not.toBe(before.updatedAt);
    expect(afterMetadata.bodyRevision).toBe(before.bodyRevision);

    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({
        id: documentId,
        content: "local body edit",
        baseUpdatedAt: before.updatedAt,
        baseRevision,
      }),
    );

    expect("conflict" in result && result.conflict).not.toBe(true);
    const updated = await documentRow(documentId);
    expect(updated).toMatchObject({
      content: "local body edit",
      bodyRevision: before.bodyRevision + 1,
    });
    expect(parseIconValue(updated.icon)).toEqual({
      version: 1,
      kind: "emoji",
      emoji: "📌",
    });
  });

  it("rejects a stale opaque body revision even when its counter is forged", async () => {
    const documentId = await createDocument({ content: "original" });
    const before = await documentRow(documentId);
    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({
        id: documentId,
        title: "Must not apply",
        content: "local body edit",
        baseTitle: "Untitled",
        baseRevision: `body:${before.bodyRevision}:sha256:${"0".repeat(64)}`,
      }),
    );

    expect("conflict" in result && result.conflict).toBe(true);
    expect(await documentRow(documentId)).toMatchObject({
      title: "Untitled",
      content: "original",
      bodyRevision: before.bodyRevision,
    });
  });

  it("rejects a combined title and body CAS save without a title baseline", async () => {
    const documentId = await createDocument({
      title: "Original title",
      content: "original",
    });
    const before = await documentRow(documentId);
    const { documentRevisionToken } =
      await import("./_document-edit-mutation.js");

    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run({
          id: documentId,
          title: "Local title",
          content: "local body",
          baseRevision: documentRevisionToken(
            before.bodyRevision,
            before.content,
          ),
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "BASE_TITLE_REQUIRED" });
    expect(await documentRow(documentId)).toMatchObject({
      title: "Original title",
      content: "original",
    });
  });

  it("does not let a matching body revision overwrite a concurrently changed title", async () => {
    const documentId = await createDocument({
      title: "Original title",
      content: "original",
    });
    const before = await documentRow(documentId);
    const { documentRevisionToken } =
      await import("./_document-edit-mutation.js");
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({ id: documentId, title: "Concurrent title" }),
    );

    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({
        id: documentId,
        title: "Local title",
        content: "local body",
        baseTitle: "Original title",
        baseRevision: documentRevisionToken(
          before.bodyRevision,
          before.content,
        ),
      }),
    );

    expect("conflict" in result && result.conflict).toBe(true);
    expect(await documentRow(documentId)).toMatchObject({
      title: "Concurrent title",
      content: "original",
    });
  });

  it("does not let a title-only save overwrite a concurrently changed title", async () => {
    const documentId = await createDocument({
      title: "Original title",
      content: "original",
    });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({ id: documentId, title: "Concurrent title" }),
    );

    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({
        id: documentId,
        title: "Local title",
        baseTitle: "Original title",
      }),
    );

    expect("conflict" in result && result.conflict).toBe(true);
    expect(await documentRow(documentId)).toMatchObject({
      title: "Concurrent title",
      content: "original",
    });
  });

  it("rejects a content save when the row moved past baseUpdatedAt and returns the current server document", async () => {
    const documentId = await createDocument({ content: "original" });
    const staleSnapshot = await documentRow(documentId);

    const db = getDb();
    const remoteUpdatedAt = new Date(
      new Date(staleSnapshot.updatedAt).getTime() + 1000,
    ).toISOString();
    await db
      .update(schema.documents)
      .set({ content: "pulled from notion", updatedAt: remoteUpdatedAt })
      .where(eq(schema.documents.id, documentId));

    const result = await measuredSave(
      () =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run({
            id: documentId,
            title: "New title from the stale editor",
            content: "editor's stale rewrite",
            baseUpdatedAt: staleSnapshot.updatedAt,
          }),
        ),
      {
        outcome: "conflict",
        stale_base: "true",
        history_effect: "none",
        reason_code: "timestamp_cas_conflict",
      },
    );

    expect("conflict" in result && result.conflict).toBe(true);
    if (!("conflict" in result && result.conflict))
      throw new Error("unreachable");
    expect(result.id).toBe(documentId);
    expect(result.document.content).toBe("pulled from notion");
    expect(result.document.updatedAt).toBe(remoteUpdatedAt);

    const current = await documentRow(documentId);
    expect(current.content).toBe("pulled from notion");
    expect(current.title).toBe("Untitled");
    expect(current.updatedAt).toBe(remoteUpdatedAt);
  });

  it("rejects a stale draft title even when its body matches the current Page", async () => {
    const documentId = await createDocument({ content: "same body" });
    const stale = await documentRow(documentId);
    const newer = new Date(
      new Date(stale.updatedAt).getTime() + 1000,
    ).toISOString();
    await getDb()
      .update(schema.documents)
      .set({ title: "Newer title", updatedAt: newer })
      .where(eq(schema.documents.id, documentId));
    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({
        id: documentId,
        title: "Stale draft title",
        content: "same body",
        baseUpdatedAt: stale.updatedAt,
      }),
    );
    expect("conflict" in result && result.conflict).toBe(true);
    expect((await documentRow(documentId)).title).toBe("Newer title");
  });

  it("does not CAS-guard title/icon-only saves even when baseUpdatedAt is stale", async () => {
    const documentId = await createDocument({ content: "original" });
    const staleSnapshot = await documentRow(documentId);

    const db = getDb();
    const remoteUpdatedAt = new Date(
      new Date(staleSnapshot.updatedAt).getTime() + 1000,
    ).toISOString();
    await db
      .update(schema.documents)
      .set({ content: "pulled from notion", updatedAt: remoteUpdatedAt })
      .where(eq(schema.documents.id, documentId));

    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({
        id: documentId,
        title: "Renamed",
        baseUpdatedAt: staleSnapshot.updatedAt,
      }),
    );

    expect("conflict" in result && result.conflict).not.toBe(true);
    const current = await documentRow(documentId);
    expect(current.title).toBe("Renamed");
    expect(current.content).toBe("pulled from notion");
  });

  it("always snapshots the last nonempty body before an intentional clear", async () => {
    const documentId = await createDocument({ content: "original body" });

    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({
        id: documentId,
        content: "second body within the snapshot interval",
      }),
    );
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run({
        id: documentId,
        content: "<empty-block/>",
      }),
    );

    const versions = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, documentId));
    expect(versions.map((version: any) => version.content)).toEqual(
      expect.arrayContaining([
        "original body",
        "second body within the snapshot interval",
      ]),
    );
    expect(versions).toHaveLength(3);
  });

  it("targets a shared editor's update audit event to the document owner", async () => {
    const documentId = await createDocument({ content: "owner body" });
    await getDb()
      .insert(schema.documentShares)
      .values({
        id: nextId("share"),
        resourceId: documentId,
        principalType: "user",
        principalId: EDITOR,
        role: "editor",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });

    const result = await runWithRequestContext({ userEmail: EDITOR }, () =>
      updateDocumentAction.run(
        {
          id: documentId,
          content: "edited by collaborator",
          authoredBaseRevision: documentRevisionToken(0, "owner body"),
          authoredBaseContent: "owner body",
          authoredCandidateContent: "edited by collaborator",
          editorSessionId: nextId("shared-editor-session"),
          editorEditGeneration: 1,
          browserSaveAttemptId: nextId("shared-editor-attempt"),
        },
        {
          caller: "frontend",
          actionName: "update-document",
          userEmail: EDITOR,
        },
      ),
    );
    const { queryAuditEvents } = await import("@agent-native/core/audit");
    const events = await queryAuditEvents(
      { userEmail: OWNER },
      {
        action: "update-document",
        targetType: "document",
        targetId: documentId,
      },
    );

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      actorEmail: EDITOR,
      ownerEmail: OWNER,
      targetType: "document",
      targetId: documentId,
      status: "success",
    });
    expect(await documentRow(documentId)).toMatchObject({
      createdBy: null,
      updatedBy: EDITOR,
    });
    expect(JSON.stringify(result)).not.toContain(OWNER);
  });

  it("keeps a viewer's favorite preference in the viewer's private audit trail", async () => {
    const documentId = await createDocument({ content: "owner body" });
    await getDb()
      .insert(schema.documentShares)
      .values({
        id: nextId("share"),
        resourceId: documentId,
        principalType: "user",
        principalId: VIEWER,
        role: "viewer",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });

    await runWithRequestContext({ userEmail: VIEWER }, () =>
      updateDocumentAction.run(
        { id: documentId, isFavorite: true },
        {
          caller: "frontend",
          actionName: "update-document",
          userEmail: VIEWER,
        },
      ),
    );
    const { queryAuditEvents } = await import("@agent-native/core/audit");
    const viewerEvents = await queryAuditEvents(
      { userEmail: VIEWER },
      {
        action: "update-document",
        targetType: "document",
        targetId: documentId,
      },
    );
    const ownerEvents = await queryAuditEvents(
      { userEmail: OWNER },
      {
        action: "update-document",
        targetType: "document",
        targetId: documentId,
      },
    );

    expect(viewerEvents).toHaveLength(1);
    expect(viewerEvents[0]).toMatchObject({
      actorEmail: VIEWER,
      ownerEmail: VIEWER,
      targetType: "document",
      targetId: documentId,
      status: "success",
    });
    expect(ownerEvents).toHaveLength(0);
  });

  it("preserves separate content and favorite updates without exposing their inputs to the owner", async () => {
    const documentId = await createDocument({ content: "owner body" });
    await getDb()
      .insert(schema.documentShares)
      .values({
        id: nextId("share"),
        resourceId: documentId,
        principalType: "user",
        principalId: EDITOR,
        role: "editor",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });

    await runWithRequestContext({ userEmail: EDITOR }, () =>
      updateDocumentAction.run(
        {
          id: documentId,
          content: "collaborator body",
          authoredBaseRevision: documentRevisionToken(0, "owner body"),
          authoredBaseContent: "owner body",
          authoredCandidateContent: "collaborator body",
          editorSessionId: nextId("favorite-editor-session"),
          editorEditGeneration: 1,
          browserSaveAttemptId: nextId("favorite-editor-attempt"),
        },
        {
          caller: "frontend",
          actionName: "update-document",
          userEmail: EDITOR,
        },
      ),
    );
    await runWithRequestContext({ userEmail: EDITOR }, () =>
      updateDocumentAction.run(
        { id: documentId, isFavorite: true },
        {
          caller: "frontend",
          actionName: "update-document",
          userEmail: EDITOR,
        },
      ),
    );
    const { queryAuditEvents } = await import("@agent-native/core/audit");
    const ownerEvents = await queryAuditEvents(
      { userEmail: OWNER },
      {
        action: "update-document",
        targetType: "document",
        targetId: documentId,
      },
    );

    expect((await documentRow(documentId)).content).toBe("collaborator body");
    expect(ownerEvents).toHaveLength(1);
    expect(ownerEvents[0]).toMatchObject({
      actorEmail: EDITOR,
      ownerEmail: OWNER,
      input: null,
      status: "success",
    });
  });
});

describe("update-document save outcome counts", () => {
  it.each(["changed", "unchanged", "refused"] as const)(
    "does not count a %s personal favorite toggle as a document save",
    async (outcome) => {
      const id = await createDocument({ content: "Body" });
      const invoke = (documentId: string) =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run(
            { id: documentId, isFavorite: true },
            { caller: "frontend", userEmail: OWNER },
          ),
        );
      if (outcome === "unchanged") await invoke(id);
      const before = await documentRow(id);
      await new Promise((resolve) => setTimeout(resolve, 0));
      outcomeCounter.mockClear();
      if (outcome === "refused") {
        await expect(
          invoke(nextId("missing-favorite-document")),
        ).rejects.toThrow();
      } else {
        expect(await invoke(id)).toMatchObject({ isFavorite: true });
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(outcomeCounter).not.toHaveBeenCalled();
      expect(await documentRow(id)).toEqual(before);
      expect(
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, id)),
      ).toHaveLength(0);
    },
  );

  it.each(["baseUpdatedAt", "recoveryExpectedUpdatedAt"] as const)(
    "observes the matching %s key on a successful body write",
    async (field) => {
      const id = await createDocument({ content: "Body" });
      const before = await documentRow(id);
      const result = await measuredSave(
        () =>
          runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run({
              id,
              content: "Changed body",
              [field]: before.updatedAt,
            }),
          ),
        {
          outcome: "written",
          stale_base: "false",
          history_effect: "transition",
        },
      );
      expect(result).toMatchObject({ content: "Changed body" });
      expect((await documentRow(id)).content).toBe("Changed body");
    },
  );

  it.each(["equivalent", "older"] as const)(
    "observes the %s loaded timestamp with the existing empty-body guard",
    async (base) => {
      const id = await createDocument({ content: "Hydrated body" });
      const before = await documentRow(id);
      const result = await measuredSave(
        () =>
          runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run(
              {
                id,
                content: "<empty-block/>",
                baseRevision: documentRevisionToken(
                  before.bodyRevision,
                  before.content,
                ),
                authoredBaseRevision: documentRevisionToken(
                  before.bodyRevision,
                  before.content,
                ),
                authoredBaseContent: before.content,
                authoredCandidateContent: "<empty-block/>",
                editorSessionId: nextId("loaded-time-editor"),
                editorEditGeneration: 1,
                loadedUpdatedAt:
                  base === "equivalent"
                    ? before.updatedAt.replace("Z", "+00:00")
                    : "2020-01-01T00:00:00.000Z",
                loadedContentWasEmpty: false,
                browserSaveAttemptId: nextId("loaded-time-guard"),
              },
              { caller: "frontend", userEmail: OWNER },
            ),
          ),
        {
          outcome: base === "equivalent" ? "written" : "conflict",
          stale_base: base === "equivalent" ? "false" : "true",
          history_effect: base === "equivalent" ? "transition" : "none",
          ...(base === "older" ? { reason_code: "stale_empty_body" } : {}),
        },
      );
      if (base === "equivalent") {
        expect(result).toMatchObject({ content: "<empty-block/>" });
        expect((await documentRow(id)).content).toBe("<empty-block/>");
      } else {
        expect(result).toMatchObject({ conflict: true });
        expect(await documentRow(id)).toEqual(before);
        expect(
          await getDb()
            .select()
            .from(schema.documentVersions)
            .where(eq(schema.documentVersions.documentId, id)),
        ).toHaveLength(0);
      }
    },
  );

  it.each(
    (["baseUpdatedAt", "recoveryExpectedUpdatedAt"] as const).flatMap((field) =>
      (["equivalent", "submillisecond"] as const).map((format) => ({
        field,
        format,
      })),
    ),
  )(
    "observes the rejected $format $field key on a body write",
    async ({ field, format }) => {
      const id = await createDocument({ content: "Body" });
      const before = await documentRow(id);
      const timestamp = before.updatedAt.replace(
        "Z",
        format === "equivalent" ? "+00:00" : "1Z",
      );
      expect(Date.parse(timestamp)).toBe(Date.parse(before.updatedAt));
      const result = await measuredSave(
        () =>
          runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run({
              id,
              content: "Changed body",
              [field]: timestamp,
            }),
          ),
        {
          outcome: "conflict",
          stale_base: "true",
          history_effect: "none",
          reason_code:
            field === "baseUpdatedAt"
              ? "timestamp_cas_conflict"
              : "recovery_base_changed",
        },
      );
      expect(result).toMatchObject({ conflict: true });
      expect(await documentRow(id)).toEqual(before);
      expect(
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, id)),
      ).toHaveLength(0);
    },
  );

  it.each(
    (
      ["baseUpdatedAt", "loadedUpdatedAt", "recoveryExpectedUpdatedAt"] as const
    ).flatMap((field) =>
      (
        ["malformed", "numeric", "invalid-date", "equivalent", "stale"] as const
      ).map((base) => ({
        field,
        base,
      })),
    ),
  )(
    "observes a $base $field timestamp without writing",
    async ({ field, base }) => {
      const id = await createDocument({ content: "Body" });
      const before = await documentRow(id);
      const timestamp =
        base === "malformed"
          ? "not-a-timestamp"
          : base === "numeric"
            ? "5"
            : base === "invalid-date"
              ? "2026-02-30T00:00:00.000Z"
              : base === "equivalent"
                ? before.updatedAt.replace("Z", "+00:00")
                : "2020-01-01T00:00:00.000Z";
      await measuredSave(
        () =>
          runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run(
              { id, content: "Body", [field]: timestamp },
              { caller: "frontend", userEmail: OWNER },
            ),
          ),
        {
          outcome: "unchanged",
          stale_base:
            base === "malformed" ||
            base === "numeric" ||
            base === "invalid-date"
              ? "unknown"
              : base === "equivalent" && field === "loadedUpdatedAt"
                ? "false"
                : "true",
          history_effect: "none",
        },
      );
      expect(await documentRow(id)).toEqual(before);
      expect(
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, id)),
      ).toHaveLength(0);
    },
  );

  it.each(["current", "stale"] as const)(
    "observes an unchanged save's %s loaded timestamp without writing",
    async (base) => {
      const id = await createDocument({ content: "Body" });
      const before = await documentRow(id);
      await measuredSave(
        () =>
          runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run(
              {
                id,
                content: "Body",
                loadedUpdatedAt:
                  base === "current"
                    ? before.updatedAt
                    : "2020-01-01T00:00:00.000Z",
              },
              { caller: "frontend", userEmail: OWNER },
            ),
          ),
        {
          outcome: "unchanged",
          stale_base: base === "current" ? "false" : "true",
          history_effect: "none",
        },
      );
      expect(await documentRow(id)).toEqual(before);
      expect(
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, id)),
      ).toHaveLength(0);
    },
  );

  it.each(["current", "stale"] as const)(
    "observes a suppressed empty snapshot as stale with only a %s loaded timestamp",
    async (base) => {
      const id = await createDocument({ content: "Hydrated body" });
      const before = await documentRow(id);
      const result = await measuredSave(
        () =>
          runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run(
              {
                id,
                content: "<empty-block/>",
                loadedContentWasEmpty: true,
                loadedUpdatedAt:
                  base === "current"
                    ? before.updatedAt
                    : "2020-01-01T00:00:00.000Z",
                browserSaveAttemptId: nextId("loaded-empty-attempt"),
              },
              { caller: "frontend", userEmail: OWNER },
            ),
          ),
        {
          outcome: "conflict",
          stale_base: "true",
          history_effect: "none",
          reason_code: "stale_empty_body",
        },
      );
      expect(result).toMatchObject({
        conflict: true,
        document: { content: "Hydrated body" },
      });
      expect(await documentRow(id)).toEqual(before);
      expect(
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, id)),
      ).toHaveLength(0);
    },
  );

  it.each([false, true])(
    "does not treat a malformed base as stale (body changes: %s)",
    async (bodyChanges) => {
      const id = await createDocument({ title: "Page", content: "Body" });
      const before = await documentRow(id);
      await measuredSave(
        async () => {
          const saved = runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run(
              {
                id,
                content: bodyChanges ? "Changed body" : "Body",
                baseRevision: "invalid-token",
              },
              { caller: "http", userEmail: OWNER },
            ),
          );
          await expect(saved).rejects.toMatchObject({
            errorCode: "INVALID_BASE_REVISION",
          });
        },
        {
          outcome: "refused",
          stale_base: "unknown",
          history_effect: "none",
          reason_code: "INVALID_BASE_REVISION",
        },
      );
      expect(await documentRow(id)).toEqual(before);
      expect(
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, id)),
      ).toHaveLength(0);
    },
  );

  it.each([false, true])(
    "does not reuse a prior audit outcome when a later call fails validation (post-save failure: %s)",
    async (postSaveFailure) => {
      const id = await createDocument({ title: "Before", content: "Body" });
      const appState = await import("@agent-native/core/application-state");
      const error = new Error("injected refresh failure");
      const refresh = postSaveFailure
        ? vi.spyOn(appState, "writeAppState").mockRejectedValueOnce(error)
        : undefined;
      const ctx = {
        caller: "frontend" as const,
        userEmail: OWNER,
        actionName: "update-document",
      };
      try {
        await runWithRequestContext({ userEmail: OWNER }, async () => {
          const saved = updateDocumentAction.run(
            { id, title: "After", baseTitle: "Before" },
            ctx,
          );
          if (postSaveFailure)
            await expect(saved).rejects.toMatchObject({
              errorCode: "DOCUMENT_SAVED_RESPONSE_FAILED",
              details: { id, saved: true },
            });
          else await saved;
          await expect(
            updateDocumentAction.run(
              { id, content: 42 as unknown as string },
              ctx,
            ),
          ).rejects.toThrow();
        });
        expect((await documentRow(id)).title).toBe("After");
        const { queryAuditEvents } = await import("@agent-native/core/audit");
        const events = await queryAuditEvents(
          { userEmail: OWNER },
          {
            action: "update-document",
            targetType: "document",
            targetId: id,
            order: "asc",
          },
        );
        expect(events.map((event) => event.summary)).toEqual([
          `update-document outcome=written document=${id}`,
          `update-document outcome=refused document=${id}`,
        ]);
      } finally {
        refresh?.mockRestore();
      }
    },
  );

  it.each(["frontend", "http"] as const)(
    "counts a %s save-separately recovery copy once with no History transition on creation",
    async (caller) => {
      const resolveDraft = (await import("./resolve-preview-document-draft.js"))
        .default;
      const id = await createDocument({ title: "Page", content: "Body" });
      const before = await documentRow(id);
      await getDb()
        .insert(schema.documentPreviewDrafts)
        .values({
          id: nextId("separate-draft"),
          ownerEmail: OWNER,
          orgId: "",
          documentId: id,
          title: "Recovered page",
          content: "Recovered body",
          baseDocumentUpdatedAt: before.updatedAt,
        });
      await new Promise((resolve) => setTimeout(resolve, 0));
      outcomeCounter.mockClear();
      const request = {
        choice: "save_separately" as const,
        documentId: id,
        expectedDraftVersion: 1,
        expectedDraftTitle: "Recovered page",
        expectedDraftContent: "Recovered body",
        expectedDocumentUpdatedAt: before.updatedAt,
      };
      const invoke = () =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          resolveDraft.run(request, { caller, userEmail: OWNER }),
        );
      const first = await invoke();
      const replay = await invoke();
      expect(first).toMatchObject({
        status: "resolved",
        choice: "save_separately",
      });
      expect(replay.document.id).toBe(first.document.id);
      expect((await documentRow(first.document.id)).content).toBe(
        "Recovered body",
      );
      expect((await documentRow(id)).content).toBe("Body");
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(outcomeCounter).toHaveBeenCalledExactlyOnceWith(
        "content_save_outcome_counts",
        {
          operation: "create_document",
          outcome: "written",
          origin: "recovery",
          stale_base: "unknown",
          history_effect: "none",
        },
      );
      expect(
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, first.document.id)),
      ).toHaveLength(0);
    },
  );

  it("classifies a current-body save as written even when an unused title base is stale", async () => {
    const id = await createDocument({
      title: "Canonical title",
      content: "Body",
    });
    const revision = documentRevisionToken(0, "Body");
    await measuredSave(
      () =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run(
            {
              id,
              title: "Canonical title",
              baseTitle: "Earlier title",
              content: "Changed body",
              baseRevision: revision,
              authoredBaseRevision: revision,
              authoredBaseContent: "Body",
              authoredCandidateContent: "Changed body",
              editorSessionId: nextId("current-body-session"),
              editorEditGeneration: 1,
              browserSaveAttemptId: nextId("current-body-attempt"),
            },
            { caller: "frontend", userEmail: OWNER },
          ),
        ),
      {
        outcome: "written",
        stale_base: "true",
        history_effect: "transition",
      },
    );
  });

  it("keeps the committed outcome in counters and audit when post-save refresh fails", async () => {
    const appState = await import("@agent-native/core/application-state");
    const error = new Error("injected refresh failure");
    const refresh = vi
      .spyOn(appState, "writeAppState")
      .mockRejectedValueOnce(error);
    const id = await createDocument({ title: "Before", content: "Body" });
    try {
      await measuredSave(
        async () => {
          await expect(
            runWithRequestContext({ userEmail: OWNER }, () =>
              updateDocumentAction.run(
                {
                  id,
                  title: "After",
                  baseTitle: "Before",
                },
                {
                  caller: "frontend",
                  userEmail: OWNER,
                  actionName: "update-document",
                },
              ),
            ),
          ).rejects.toMatchObject({
            errorCode: "DOCUMENT_SAVED_RESPONSE_FAILED",
            details: { id, saved: true },
          });
        },
        { outcome: "written", history_effect: "transition" },
      );
      expect((await documentRow(id)).title).toBe("After");
      const { queryAuditEvents } = await import("@agent-native/core/audit");
      const events = await queryAuditEvents(
        { userEmail: OWNER },
        {
          action: "update-document",
          targetType: "document",
          targetId: id,
        },
      );
      expect(events[0]).toMatchObject({
        status: "success",
        summary: `update-document outcome=written document=${id}`,
      });
    } finally {
      refresh.mockRestore();
    }
  });

  it("reports actual transitions and preservation together for a partially displaced merge", async () => {
    const base = "Shared passage\nOther passage";
    const id = await createDocument({ content: base });
    const revision = documentRevisionToken(0, base);
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id,
          baseRevision: revision,
          idempotencyKey: nextId("agent-partial-overlap"),
          find: "Shared passage",
          replace: "Agent passage",
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const candidate = "Browser passage\nBrowser other passage";
    const saved = await measuredSave(
      () =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run(
            {
              id,
              content: candidate,
              baseRevision: revision,
              authoredBaseRevision: revision,
              authoredBaseContent: base,
              authoredCandidateContent: candidate,
              editorSessionId: nextId("partially-displaced-session"),
              editorEditGeneration: 1,
              browserSaveAttemptId: nextId("partially-displaced-attempt"),
            },
            {
              caller: "frontend",
              userEmail: OWNER,
              actionName: "update-document",
            },
          ),
        ),
      {
        outcome: "merged_with_displaced_text",
        stale_base: "true",
        history_effect: "transition_and_preservation",
      },
    );
    expect(saved.content).toBe("Agent passage\nBrowser other passage");
    expect((await documentRow(id)).content).toBe(saved.content);
    const { queryAuditEvents } = await import("@agent-native/core/audit");
    const events = await queryAuditEvents(
      { userEmail: OWNER },
      {
        action: "update-document",
        targetType: "document",
        targetId: id,
      },
    );
    expect(events[0].summary).toBe(
      `update-document outcome=merged_with_displaced_text document=${id}`,
    );
  });

  it("counts nested draft recovery only at its inner save", async () => {
    const resolveDraft = (await import("./resolve-preview-document-draft.js"))
      .default;
    const id = await createDocument({ title: "Page", content: "Body" });
    const before = await documentRow(id);
    await getDb()
      .insert(schema.documentPreviewDrafts)
      .values({
        id: nextId("nested-draft"),
        ownerEmail: OWNER,
        orgId: "",
        documentId: id,
        title: "Page",
        content: "Recovered body",
        baseDocumentUpdatedAt: before.updatedAt,
      });
    await new Promise((resolve) => setTimeout(resolve, 0));
    outcomeCounter.mockClear();
    const request = {
      choice: "keep_mine" as const,
      documentId: id,
      expectedDraftVersion: 1,
      expectedDraftTitle: "Page",
      expectedDraftContent: "Recovered body",
      expectedDocumentUpdatedAt: before.updatedAt,
    };
    const invoke = () =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        resolveDraft.run(request, { caller: "frontend", userEmail: OWNER }),
      );
    expect(await invoke()).toMatchObject({ status: "resolved" });
    expect(await invoke()).toMatchObject({ status: "resolved" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(outcomeCounter).toHaveBeenCalledExactlyOnceWith(
      "content_save_outcome_counts",
      {
        operation: "update_document",
        outcome: "written",
        origin: "recovery",
        stale_base: "false",
        history_effect: "transition",
      },
    );
    expect((await documentRow(id)).content).toBe("Recovered body");
  });

  it("reclassifies a rolled-back preservation as the concurrently committed replay", async () => {
    const receipts = await import("./_browser-document-save-attempt.js");
    const id = await createDocument({ title: "Page", content: "Body" });
    const before = await documentRow(id);
    const args = {
      id,
      content: "Unlineaged candidate",
      browserSaveAttemptId: nextId("rollback-attempt"),
    };
    const db = getDb();
    const originalTransaction = db.transaction.bind(db);
    const transaction = vi
      .spyOn(db, "transaction")
      .mockImplementation((callback: any) =>
        originalTransaction(async (tx: any) => {
          await callback(tx);
          throw new Error("injected concurrent receipt collision");
        }),
      );
    const originalLookup = receipts.findBrowserSaveAttempt;
    const parsedArgs =
      await updateDocumentAction.schema["~standard"].validate(args);
    if (parsedArgs.issues) throw new Error("Invalid rollback fixture");
    let lookups = 0;
    const lookup = vi
      .spyOn(receipts, "findBrowserSaveAttempt")
      .mockImplementation(async (input) => {
        lookups += 1;
        if (lookups < 3) return originalLookup(input);
        return {
          attemptId: args.browserSaveAttemptId,
          payloadDigest: receipts.browserSavePayloadDigest(parsedArgs.value),
          resultJson: JSON.stringify({
            kind: "preservation-required",
            revision: documentRevisionToken(0, "Body"),
            updatedAt: before.updatedAt,
            reason: "provenance",
            checkpointId: "concurrent-checkpoint",
          }),
        };
      });
    try {
      const replay = await measuredSave(
        () =>
          runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run(args, {
              caller: "frontend",
              userEmail: OWNER,
            }),
          ),
        {
          outcome: "replayed",
          stale_base: "unknown",
          history_effect: "none",
        },
      );
      expect(replay).toMatchObject({
        preservationRequired: true,
        checkpointId: "concurrent-checkpoint",
      });
      expect(
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, id)),
      ).toHaveLength(0);
      expect(outcomeCounter.mock.calls[0][1]).not.toHaveProperty("reason_code");
    } finally {
      lookup.mockRestore();
      transaction.mockRestore();
    }
  });

  it.each(["current", "stale", "absent"] as const)(
    "classifies an unchanged save's %s base without writing History",
    async (base) => {
      const id = await createDocument({ title: "Page", content: "Body" });
      const before = await documentRow(id);
      const saved = await measuredSave(
        () =>
          runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run(
              {
                id,
                content: "Body",
                ...(base === "absent"
                  ? {}
                  : {
                      baseRevision: documentRevisionToken(
                        0,
                        base === "current" ? "Body" : "Older body",
                      ),
                    }),
              },
              { caller: "frontend", userEmail: OWNER },
            ),
          ),
        {
          outcome: "unchanged",
          stale_base:
            base === "absent" ? "unknown" : base === "stale" ? "true" : "false",
          history_effect: "none",
        },
      );
      expect(saved.content).toBe("Body");
      expect(await documentRow(id)).toEqual(before);
      expect(
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, id)),
      ).toHaveLength(0);
    },
  );

  it("classifies a known stale base on an early stale-body conflict without writing", async () => {
    const id = await createDocument({ content: "Hydrated body" });
    const before = await documentRow(id);
    const saved = await measuredSave(
      () =>
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocumentAction.run(
            {
              id,
              content: "",
              baseRevision: documentRevisionToken(0, ""),
              loadedContentWasEmpty: true,
              loadedUpdatedAt: "2020-01-01T00:00:00.000Z",
              browserSaveAttemptId: nextId("stale-attempt"),
            },
            { caller: "frontend", userEmail: OWNER },
          ),
        ),
      {
        outcome: "conflict",
        stale_base: "true",
        history_effect: "none",
        reason_code: "stale_empty_body",
      },
    );
    expect(saved).toMatchObject({ conflict: true });
    expect(await documentRow(id)).toEqual(before);
    expect(
      await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, id)),
    ).toHaveLength(0);
  });

  it("counts unchanged, stale conflict, refusal and superseded saves once", async () => {
    const id = await createDocument({ title: "Page", content: "Body" });
    const frontend = { caller: "frontend" as const, userEmail: OWNER };
    const invoke = (args: Parameters<typeof updateDocumentAction.run>[0]) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(args, frontend),
      );
    await measuredSave(() => invoke({ id, title: "Page" }), {
      outcome: "unchanged",
      history_effect: "none",
    });
    await measuredSave(
      () => invoke({ id, title: "Changed", baseTitle: "Stale title" }),
      {
        outcome: "conflict",
        history_effect: "none",
        reason_code: "title_base_changed",
      },
    );
    await measuredSave(
      async () => {
        await expect(
          invoke({ id, editorSessionId: "incomplete" }),
        ).rejects.toMatchObject({
          errorCode: "INVALID_EDITOR_EDIT_IDENTITY",
        });
      },
      {
        outcome: "refused",
        history_effect: "none",
        reason_code: "INVALID_EDITOR_EDIT_IDENTITY",
      },
    );
    const editorSessionId = nextId("discarded-session");
    await getDb()
      .insert(schema.documentPreviewDraftSettlements)
      .values({
        id: nextId("discarded-settlement"),
        ownerEmail: OWNER,
        orgId: "",
        documentId: id,
        editorSessionId,
        settledGeneration: 2,
        discardedGeneration: 2,
      });
    const superseded = await measuredSave(
      () =>
        invoke({
          id,
          title: "Discarded",
          editorSessionId,
          editorEditGeneration: 1,
        }),
      { outcome: "superseded", history_effect: "none" },
    );
    expect(superseded).toMatchObject({ superseded: true });
    expect((await documentRow(id)).title).toBe("Page");
  });

  it("keeps recovery context outside the hashed payload and gives keepalive/flush replays no History effect", async () => {
    const id = await createDocument({ title: "Page", content: "Body" });
    const args = {
      id,
      title: "Recovery title",
      browserSaveAttemptId: nextId("recovery-attempt"),
    };
    const invoke = (recovery: boolean) =>
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(args, {
          caller: "frontend",
          userEmail: OWNER,
          ...(recovery
            ? {
                requestHeaders: new Headers({
                  "X-Content-Save-Origin": "recovery",
                }),
              }
            : {}),
        }),
      );
    const saved = await measuredSave(() => invoke(true), {
      outcome: "written",
      origin: "recovery",
      history_effect: "transition",
    });
    const replay = await measuredSave(() => invoke(false), {
      outcome: "replayed",
      origin: "browser",
      history_effect: "none",
    });
    expect(replay.browserSaveAttempt?.result).toBe("replayed");
    expect(replay.revision).toBe(saved.revision);
    expect(
      await getDb()
        .select()
        .from(schema.documentBrowserSaveAttempts)
        .where(eq(schema.documentBrowserSaveAttempts.documentId, id)),
    ).toHaveLength(1);
    expect(
      await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, id)),
    ).toHaveLength(2);
  });

  it("never answers applied when keeping its own text on a stale base, including same-attempt replay and receipt lookup", async () => {
    const base = "Shared passage\nOther passage";
    const id = await createDocument({ content: base });
    const rev0 = documentRevisionToken(0, base);
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id,
          baseRevision: rev0,
          idempotencyKey: nextId("agent-same-passage"),
          find: "Shared passage",
          replace: "Agent passage",
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const candidate = "Browser passage\nOther passage";
    const attemptId = nextId("displaced-same-attempt");
    const args = {
      id,
      content: candidate,
      baseRevision: rev0,
      authoredBaseRevision: rev0,
      authoredBaseContent: base,
      authoredCandidateContent: candidate,
      editorSessionId: nextId("displaced-replay-session"),
      editorEditGeneration: 1,
      browserSaveAttemptId: attemptId,
    };
    const first = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(args, { caller: "frontend", userEmail: OWNER }),
    );
    expect(first.content).toBe("Agent passage\nOther passage");
    expect(first.bodyIntentOutcome).toMatchObject({
      status: "displaced-preserved",
      displacedCheckpointId: expect.any(String),
    });
    expect(first.browserSaveAttempt?.result).not.toBe("applied");
    expect(first.browserSaveAttempt).toMatchObject({
      attemptId,
      result: "displaced-preserved",
      displacedCheckpointId: first.bodyIntentOutcome?.displacedCheckpointId,
    });

    // Retry with the exact same browserSaveAttemptId (e.g. after a dropped network answer).
    const sameAttemptReplay = await runWithRequestContext(
      { userEmail: OWNER },
      () =>
        updateDocumentAction.run(args, {
          caller: "frontend",
          userEmail: OWNER,
        }),
    );
    expect(sameAttemptReplay.content).toBe("Agent passage\nOther passage");
    expect(sameAttemptReplay.bodyIntentOutcome).toEqual(
      first.bodyIntentOutcome,
    );
    expect(sameAttemptReplay.browserSaveAttempt?.result).not.toBe("applied");
    expect(sameAttemptReplay.browserSaveAttempt).toMatchObject({
      attemptId,
      result: "displaced-preserved",
      displacedCheckpointId: first.bodyIntentOutcome?.displacedCheckpointId,
    });

    const receipt = await runWithRequestContext({ userEmail: OWNER }, () =>
      getDocumentSaveAttemptAction.run({
        id,
        browserSaveAttemptId: attemptId,
      }),
    );
    expect(receipt).toMatchObject({
      found: true,
      displacedPreserved: {
        checkpointId: first.bodyIntentOutcome?.displacedCheckpointId,
      },
    });
  });

  it("saves the rest of a half-typed word when a toggle save names a base two versions old", async () => {
    const rev0Body = [
      "<details open>",
      "<summary>Plan</summary>",
      "\tAlpha paragraph edited from the first tab.",
      "\tBravo paragraph stays untouched.",
      "\tCharlie paragraph edited from the second tab.",
      "\tDelta paragraph stays untouched.",
      "</details>",
    ].join("\n");
    const id = await createDocument({ content: rev0Body });
    const rev0 = documentRevisionToken(0, rev0Body);
    const agent = await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id,
          baseRevision: rev0,
          idempotencyKey: nextId("agent-toggle-edit"),
          find: "Delta paragraph stays untouched.",
          replace: "Delta paragraph edited by the agent AgentTok1.",
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const rev1Body = (await documentRow(id)).content;
    const rev1 = documentRevisionToken(1, rev1Body);
    expect(agent.applied).toBe(1);

    const sessionId = nextId("toggle-session");
    const halfBody = rev1Body.replace(
      "Alpha paragraph edited from the first tab.",
      "Alpha paragraph edited from the first tab. zqa9c3A1x zqa9c3A2x zqa9c3A4x zqa9c3A5x zqa9c3A6x zqa9c3A7x zqa9c3A8x zqa9c3A9x zqa9c3A10x zqa9c3A11x zqa9c3A12x zqa9c3A13x zqa9c3",
    );
    const save1 = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        {
          id,
          content: halfBody,
          baseRevision: rev1,
          authoredBaseRevision: rev1,
          authoredBaseContent: rev1Body,
          authoredCandidateContent: halfBody,
          editorSessionId: sessionId,
          editorEditGeneration: 10,
          browserSaveAttemptId: nextId("toggle-save-1"),
        },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(save1.bodyRevision).toBe(2);
    expect(save1.bodyIntentOutcome).toEqual({ status: "applied" });

    const fullBody = halfBody.replace("zqa9c3\n", "zqa9c3A14x\n");
    const save2 = await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocumentAction.run(
        {
          id,
          content: fullBody,
          baseRevision: rev0,
          authoredBaseRevision: rev0,
          authoredBaseContent: rev0Body,
          authoredCandidateContent: fullBody,
          editorSessionId: sessionId,
          editorEditGeneration: 14,
          browserSaveAttemptId: nextId("toggle-save-2"),
        },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(save2.bodyIntentOutcome).toEqual({ status: "applied" });
    expect(save2.content).toBe(fullBody);
    const reloaded = (await documentRow(id)).content;
    expect(reloaded).toBe(fullBody);
    expect(reloaded.match(/zqa9c3A14x/g)).toHaveLength(1);
    expect(reloaded.match(/AgentTok1/g)).toHaveLength(1);
  });

  it.each([
    {
      label: "same paragraph",
      rev0Body: "Alpha original start. Tail.",
      find: "Alpha original start.",
      replace: "Alpha agent start.",
      halfReplace: (rev1Body: string) => `${rev1Body} halfTok`,
      fullReplace: (halfBody: string) =>
        halfBody.replace("halfTok", "halfTokEnd"),
      agentToken: "Alpha agent start.",
    },
    {
      label: "another paragraph",
      rev0Body: "Alpha paragraph.\nDelta stays untouched.",
      find: "Delta stays untouched.",
      replace: "Delta edited by agent.",
      halfReplace: (rev1Body: string) =>
        rev1Body.replace("Alpha paragraph.", "Alpha paragraph. halfTok"),
      fullReplace: (halfBody: string) =>
        halfBody.replace("halfTok", "halfTokEnd"),
      agentToken: "Delta edited by agent.",
    },
  ])(
    "keeps a half-typed word and agent edit after a two-versions-old save and reload ($label)",
    async ({
      rev0Body,
      find,
      replace,
      halfReplace,
      fullReplace,
      agentToken,
    }) => {
      const id = await createDocument({ content: rev0Body });
      const rev0 = documentRevisionToken(0, rev0Body);
      await runWithRequestContext({ userEmail: OWNER }, () =>
        editDocumentAction.run(
          {
            id,
            baseRevision: rev0,
            idempotencyKey: nextId("agent-edit"),
            find,
            replace,
          },
          { caller: "mcp", userEmail: OWNER },
        ),
      );
      const rev1Body = (await documentRow(id)).content;
      const rev1 = documentRevisionToken(1, rev1Body);
      const sessionId = nextId("stale-two-session");
      const halfBody = halfReplace(rev1Body);
      const save1 = await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(
          {
            id,
            content: halfBody,
            baseRevision: rev1,
            authoredBaseRevision: rev1,
            authoredBaseContent: rev1Body,
            authoredCandidateContent: halfBody,
            editorSessionId: sessionId,
            editorEditGeneration: 10,
            browserSaveAttemptId: nextId("stale-two-save-1"),
          },
          { caller: "frontend", userEmail: OWNER },
        ),
      );
      expect(save1.bodyRevision).toBe(2);
      expect(save1.bodyIntentOutcome).toEqual({ status: "applied" });

      const fullBody = fullReplace(halfBody);
      const save2 = await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocumentAction.run(
          {
            id,
            content: fullBody,
            baseRevision: rev0,
            authoredBaseRevision: rev0,
            authoredBaseContent: rev0Body,
            authoredCandidateContent: fullBody,
            editorSessionId: sessionId,
            editorEditGeneration: 14,
            browserSaveAttemptId: nextId("stale-two-save-2"),
          },
          { caller: "frontend", userEmail: OWNER },
        ),
      );
      expect(save2.bodyIntentOutcome).toEqual({ status: "applied" });
      expect(save2.browserSaveAttempt?.result).toBe("applied");
      expect(save2.content).toBe(fullBody);

      const reloaded = (await documentRow(id)).content;
      expect(reloaded).toBe(fullBody);
      expect(reloaded.match(/halfTokEnd/g)).toHaveLength(1);
      expect(
        reloaded.match(new RegExp(agentToken.replace(".", "\\."), "g")),
      ).toHaveLength(1);
    },
  );

  it.each(["throws", "rejects", "never settles"])(
    "preserves real save results and ordering when telemetry %s",
    async (failure) => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      outcomeCounter.mockClear();
      outcomeCounter.mockImplementation(() => {
        if (failure === "throws") throw new Error("provider failed");
        if (failure === "rejects")
          return Promise.reject(new Error("provider failed"));
        return new Promise(() => {});
      });
      try {
        const id = await createDocument({ title: "Before", content: "Body" });
        const invoke = (title: string, baseTitle: string) =>
          runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocumentAction.run(
              { id, title, baseTitle },
              { caller: "frontend", userEmail: OWNER },
            ),
          );
        const first = await invoke("First", "Before");
        expect(first.title).toBe("First");
        const second = await invoke("Second", "First");
        expect(second.title).toBe("Second");
        expect(new Date(second.updatedAt).getTime()).toBeGreaterThan(
          new Date(first.updatedAt).getTime(),
        );
        expect((await documentRow(id)).title).toBe("Second");
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(outcomeCounter).toHaveBeenCalledTimes(2);
      } finally {
        outcomeCounter.mockReset();
      }
    },
  );
});

describe("saves authored in a collaborative editor", () => {
  const setAsideOutcome = {
    status: "applied",
    setAsideCheckpointId: expect.any(String),
  };

  async function ageLiveCopy(id: string, ms: number) {
    const { getDbExec } = await import("@agent-native/core/db");
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [new Date(Date.now() - ms).toISOString(), id],
    });
  }

  async function lastSeen(id: string, msAgo: number) {
    const { getDbExec } = await import("@agent-native/core/db");
    await getDbExec().execute({
      sql: "UPDATE _collab_awareness SET last_seen = ? WHERE doc_id = ?",
      args: [Date.now() - msAgo, id],
    });
  }

  async function openPage(initial = "Plan\nBudget") {
    const collab = await import("@agent-native/core/collab");
    const { default: seed } = await import("./seed-document-collab.js");
    const { default: adopt } = await import("./adopt-document-snapshot.js");
    const id = await createDocument({ content: initial });
    const frontend = { caller: "frontend", userEmail: OWNER } as const;
    const read = async () => {
      const { bodyRevision, content } = await documentRow(id);
      return {
        revision: documentRevisionToken(bodyRevision, content),
        content,
      };
    };
    const open = async () => {
      const doc = new Y.Doc();
      Y.applyUpdate(doc, await collab.getState(id));
      return doc;
    };
    function replace(doc: Y.Doc, content: string) {
      const body = doc.getXmlFragment("default");
      body.delete(0, body.length);
      for (const line of content.split("\n")) {
        const paragraph = new Y.XmlElement("paragraph");
        paragraph.insert(0, [new Y.XmlText(line)]);
        body.insert(body.length, [paragraph]);
      }
      const update = Y.encodeStateAsUpdate(doc);
      doc.destroy();
      return update;
    }
    const fill = (content: string, editorClientId?: number) =>
      runWithRequestContext(frontend, () =>
        seed.run(
          {
            id,
            seedUpdateBase64: Buffer.from(
              replace(new Y.Doc(), content),
            ).toString("base64"),
            ...(editorClientId === undefined ? {} : { editorClientId }),
          },
          frontend,
        ),
      );
    await fill(initial);
    async function request(
      content: string,
      mergeOnServer: "first" | "only" | "last" | null = "first",
      editor?: Y.Doc,
      userEmail = OWNER,
      editorHoldsUnsaved = false,
    ) {
      const asker = { caller: "frontend", userEmail } as const;
      const revision = (await read()).revision;
      const adoptionUpdateBase64 = Buffer.from(
        replace(await open(), content),
      ).toString("base64");
      return () =>
        runWithRequestContext(asker, () =>
          adopt.run(
            {
              id,
              revision,
              ...(mergeOnServer === "only" ? {} : { adoptionUpdateBase64 }),
              ...(mergeOnServer ? { mergeOnServer } : {}),
              ...(editorHoldsUnsaved ? { editorHoldsUnsaved } : {}),
              ...(editor
                ? {
                    editorStateVectorBase64: Buffer.from(
                      Y.encodeStateVector(editor),
                    ).toString("base64"),
                  }
                : {}),
            },
            asker,
          ),
        );
    }
    const propose = async (content: string, ...rest: [null?]) =>
      (await request(content, ...rest))();
    async function changeBudget(find = "Budget", replace = "Budget approved") {
      const baseRevision = (await read()).revision;
      await runWithRequestContext(frontend, () =>
        editDocumentAction.run(
          {
            id,
            baseRevision,
            idempotencyKey: nextId("budget"),
            contextModeOverride: "off",
            edits: [{ find, replace }],
          },
          { caller: "mcp", userEmail: OWNER },
        ),
      );
      return read();
    }
    async function capture(
      content: string,
      session: string,
      generation = 1,
      tracker = createAuthoredContentBase(),
      userEmail = OWNER,
      legacy = false,
    ) {
      const saved = await read();
      const doc = await open();
      tracker.edited(content);
      const base = tracker.base(saved, legacy ? null : adoptedMarkerOf(doc));
      doc.destroy();
      const request = {
        id,
        content,
        baseRevision: saved.revision,
        authoredBaseRevision: base.revision,
        authoredBaseContent: base.content,
        authoredBaseObserved: base.observed,
        ...(legacy ? {} : { liveCopyAware: true as const }),
        authoredCandidateContent: content,
        editorSessionId: session,
        editorEditGeneration: generation,
        historySessionId: session,
        browserSaveAttemptId: nextId("attempt"),
      };
      return async (
        authoredLiveSnapshotBase64?: string,
        more: Record<string, unknown> = {},
      ) => {
        const result = await runWithRequestContext({ userEmail }, () =>
          updateDocumentAction.run(
            { ...request, authoredLiveSnapshotBase64, ...more },
            { caller: "frontend", userEmail },
          ),
        );
        const outcome =
          "bodyIntentOutcome" in result ? result.bodyIntentOutcome : undefined;
        return {
          ...(await read()),
          outcome,
          ...("preservationRequired" in result ? { preserved: true } : {}),
        };
      };
    }
    return {
      id,
      collab,
      adopt,
      read,
      open,
      fill,
      request,
      propose,
      changeBudget,
      capture,
      type: async (content: string) =>
        collab.applyUpdate(id, replace(await open(), content)),
      shown: async () => {
        const doc = await open();
        const live = materializeLiveBody(doc);
        doc.destroy();
        return live.kind === "body" ? live.markdown : live.kind;
      },
      history: async (operation?: string) =>
        (
          await getDb()
            .select({
              content: schema.documentVersions.content,
              operation: schema.documentVersions.operation,
            })
            .from(schema.documentVersions)
            .where(eq(schema.documentVersions.documentId, id))
        )
          .filter((row) => !operation || row.operation === operation)
          .map((row) => row.content),
      proof: async () => {
        const doc = await open();
        const snapshot = Y.encodeSnapshot(Y.snapshot(doc));
        doc.destroy();
        return Buffer.from(snapshot).toString("base64");
      },
    };
  }

  it.each([false, true])(
    "keeps an acknowledged writer's deletion through refusal, save and reopen (legacy %s)",
    async (legacy) => {
      const page = await openPage("Plan");
      const tracker = createAuthoredContentBase();
      const first = await page.read();
      const saved = await (
        await page.capture("Plan now please", "writer", 1, tracker)
      )();
      tracker.saved({
        saved,
        sentContent: "Plan now please",
        authoredOn: first,
      });
      await page.type("Plan now");
      expect(await page.propose(saved.content)).toMatchObject({
        status: "stale",
      });
      const result = await (
        await page.capture("Plan now", "writer", 2, tracker, OWNER, legacy)
      )();
      expect(result.content).toBe("Plan now");
      const reopened = await page.open();
      expect(reopened.getXmlFragment("default").toJSON()).toBe(
        "<paragraph>Plan now</paragraph>",
      );
      reopened.destroy();
    },
  );

  it.each([false, true])(
    "opens with the saved page after a tab emptied it and died, and keeps it once someone types (agent wrote since: %s)",
    async (agentWrote) => {
      const page = await openPage("Plan\nBudget");
      await page.type("");
      if (agentWrote) await page.changeBudget("\nBudget", "");
      const saved = await page.read();
      expect(await page.fill(saved.content)).toMatchObject({ seeded: true });
      expect(await page.propose(saved.content)).toMatchObject({
        status: "already-adopted",
      });
      expect(await page.shown()).toBe(saved.content);
      const typed = `${saved.content} today`;
      const save = await page.capture(typed, "clean");
      await page.type(typed);
      expect((await save(await page.proof())).content).toBe(typed);
    },
  );

  describe("a tab changed the live copy and never saved that", () => {
    const saved = "Plan\nBudget Spring\nEnd";
    const aged = ageLiveCopy;
    const left = (shown: string) => shown.replace(/<empty-block\s*\/>/g, "");

    it.each(
      [
        ["emptied the page", ""],
        ["deleted a line", "Plan\nEnd"],
        ["deleted a word", "Plan\nBudget\nEnd"],
      ].flatMap(([name, now]) => [
        [name, now, 0],
        [name, now, 60_000],
      ]),
    )(
      "shows the saved page again when nobody else is there: %s to %j, %i ms ago",
      async (_name, now, ms) => {
        const page = await openPage(saved);
        await page.type(String(now));
        await aged(page.id, Number(ms));
        await page.fill(saved);
        const taken = await page.propose(saved);
        expect(["adopted", "already-adopted"]).toContain(taken.status);
        expect(taken).not.toHaveProperty("typingInHistory");
        expect(await page.shown()).toBe(saved);
        expect((await page.read()).content).toBe(saved);
        // oracle-change: Recovery keeps the nonempty text a deletion left behind.
        expect(await page.history("collab-before-adopt")).toEqual(
          now ? [now] : [],
        );
      },
    );

    it.each(
      [
        ["emptied the page", ""],
        ["deleted a line", "Plan\nEnd"],
        ["deleted a word", "Plan\nBudget\nEnd"],
      ].flatMap(([name, now]) => [
        [name, now, 0],
        [name, now, 60_000],
      ]),
    )(
      "leaves it as it is while that tab is open: %s to %j, %i ms ago",
      async (_name, now, ms) => {
        const page = await openPage(saved);
        await openEditorTab(page.id, OWNER);
        const save = await page.capture(String(now), "still-open");
        await page.type(String(now));
        await aged(page.id, Number(ms));
        await page.fill(saved);
        await page.propose(saved);
        await (
          await page.request(saved, "last")
        )();
        expect(left(await page.shown())).toBe(now);
        expect((await save(await page.proof())).content).toBe(now);
        await page.fill(saved);
        expect(left(await page.shown())).toBe(now);
      },
    );

    it("asks again until a tab that crashed is no longer listed", async () => {
      const page = await openPage(saved);
      await openEditorTab(page.id, OWNER);
      await page.type("Plan\nEnd");
      expect((await page.propose(saved)).status).toBe("stale");
      await lastSeen(page.id, 20_000);
      expect((await page.propose(saved)).status).toBe("adopted");
      expect(await page.shown()).toBe(saved);
    });

    it("doesn't take the asking tab for another one", async () => {
      const page = await openPage(saved);
      await openEditorTab(page.id, OWNER);
      await page.type("");
      const ownClientId = 7;
      expect(await page.fill(saved, ownClientId)).toMatchObject({
        seeded: true,
      });
    });

    it("keeps what it had typed in History, once, and says so", async () => {
      const page = await openPage(saved);
      const typed = "Plan\nBudget Spring and more\nEnd";
      await page.type(typed);
      expect((await page.propose(saved)).status).toBe("stale");
      expect(await page.shown()).toBe(typed);
      expect(await page.history("collab-before-adopt")).toEqual([]);
      await aged(page.id, 60_000);
      const taken = await page.propose(saved);
      expect(taken).toMatchObject({ status: "adopted", typingInHistory: true });
      const again = await page.propose(saved);
      expect(again.status).toBe("already-adopted");
      expect(again).not.toHaveProperty("typingInHistory");
      expect(await page.shown()).toBe(saved);
      expect(await page.history("collab-before-adopt")).toEqual([typed]);
    });

    describe("and other tabs are open that hold nothing unsaved", () => {
      const clean = { holdsUnsaved: false };

      it.each([
        ["emptied the page", ""],
        ["deleted a line", "Plan\nEnd"],
      ])("shows the saved page again: %s", async (_name, now) => {
        const page = await openPage(saved);
        await page.type(now);
        await aged(page.id, 20_000);
        await openEditorTab(page.id, OWNER, clean);
        await page.fill(saved);
        await page.propose(saved);
        expect(await page.shown()).toBe(saved);
      });

      it.each([
        ["said so before the change", clean, 1_000],
        ["holds something unsaved", { holdsUnsaved: true }, 60_000],
        ["is a page from before this", {}, 60_000],
      ])("leaves the change to a tab that %s", async (_name, state, ms) => {
        const page = await openPage(saved);
        await page.type("Plan\nEnd");
        await aged(page.id, ms);
        await openEditorTab(page.id, OWNER, state);
        expect((await page.propose(saved)).status).toBe("stale");
        expect(await page.shown()).toBe("Plan\nEnd");
      });
    });

    describe("and an agent wrote after that", () => {
      const agents = "Plan now\nBudget Spring\nEnd";
      const cases = [
        ["deleted a line", "Plan\nEnd"],
        ["emptied the page", ""],
      ].flatMap(([name, now]) =>
        (["first", "only"] as const).map((ask) => [name, now, ask] as const),
      );

      it.each(cases)(
        "shows the whole saved page: %s to %j, asked with %s",
        async (_name, now, ask) => {
          const page = await openPage(saved);
          await page.type(String(now));
          await page.changeBudget("Plan", "Plan now");
          const taken = await (await page.request("Plan now\nEnd", ask))();
          expect(taken).not.toHaveProperty("typingInHistory");
          expect(await page.shown()).toBe(agents);
          expect((await page.read()).content).toBe(agents);
          // oracle-change: Back up the nonempty original even after an agent write.
          expect(await page.history("collab-before-adopt")).toEqual(
            now ? [now] : [],
          );
        },
      );

      it("does so too after the live copy took in an earlier agent write", async () => {
        const page = await openPage(saved);
        const first = await page.changeBudget("End", "End here");
        await page.propose(first.content);
        await page.type("Plan\nEnd here");
        const second = await page.changeBudget("Plan", "Plan now");
        await page.propose("Plan now\nEnd here");
        expect(await page.shown()).toBe(second.content);
      });

      it("leaves the deletion to the tab that made it while that is open", async () => {
        const page = await openPage(saved);
        await openEditorTab(page.id, OWNER);
        await page.type("Plan\nEnd");
        await page.changeBudget("Plan", "Plan now");
        // oracle-change: another tab's request leaves the live copy as it is, as
        // only that tab knows if it still stands behind its deletion. Its own
        // request, the next line, shows the agent's change to everyone.
        expect((await page.propose("Plan now\nEnd")).status).toBe("stale");
        await (
          await page.request("Plan now\nEnd", "first", undefined, OWNER, true)
        )();
        expect(await page.shown()).toBe("Plan now\nEnd");
      });

      it.each([
        ["a line", "Plan\nEnd", "Plan now\nEnd"],
        ["all text", "", ""],
      ])(
        "doesn't settle the deletion of %s by a tab that only looks open",
        async (_name, now, merged) => {
          const page = await openPage(saved);
          await openEditorTab(page.id, OWNER);
          await page.type(now);
          await page.changeBudget("Plan", "Plan now");
          expect((await page.propose(merged)).status).toBe("stale");
          await lastSeen(page.id, 20_000);
          await aged(page.id, 20_000);
          expect((await page.propose(merged)).status).toBe("adopted");
          expect(await page.shown()).toBe(agents);
        },
      );

      it.each([0, 60_000])(
        "shows all of a version restored after that, %i ms later",
        async (ms) => {
          const restore = (await import("./restore-document-version.js"))
            .default;
          const page = await openPage(saved);
          await page.type("Plan\nEnd");
          await page.changeBudget("Plan", "Plan now");
          await aged(page.id, 60_000);
          const versions = await getDb()
            .select()
            .from(schema.documentVersions)
            .where(eq(schema.documentVersions.documentId, page.id));
          const version = versions.find(
            (row: { content: string }) => row.content === saved,
          );
          const frontend = { caller: "frontend", userEmail: OWNER } as const;
          await runWithRequestContext(frontend, async () =>
            restore.run(
              {
                documentId: page.id,
                versionId: version.id,
                expectedUpdatedAt: (await documentRow(page.id)).updatedAt,
              },
              frontend,
            ),
          );
          await aged(page.id, ms);
          await page.propose("Plan\nEnd");
          expect(await page.shown()).toBe(saved);
        },
      );

      it("leaves the asking tab's own deletion alone", async () => {
        const page = await openPage(saved);
        await page.type("Plan\nEnd");
        await page.changeBudget("Plan", "Plan now");
        await (
          await page.request("Plan now\nEnd", "first", undefined, OWNER, true)
        )();
        expect(await page.shown()).toBe("Plan now\nEnd");
      });

      it("puts what was typed beside the deletion in History, once", async () => {
        const page = await openPage(saved);
        const typed = "Plan\nEnd and more";
        await page.type(typed);
        await page.changeBudget("Plan", "Plan now");
        await aged(page.id, 60_000);
        expect(await page.propose("Plan now\nEnd and more")).toMatchObject({
          status: "adopted",
          typingInHistory: true,
        });
        expect(await page.shown()).toBe(agents);
        expect(await page.history("collab-before-adopt")).toEqual([typed]);
      });

      it("puts only the line back while the typing beside it is fresh", async () => {
        const page = await openPage(saved);
        await page.type("Plan\nEnd and more");
        await page.changeBudget("Plan", "Plan now");
        const taken = await page.propose("Plan now\nEnd and more");
        expect(taken.status).toBe("adopted");
        expect(taken).not.toHaveProperty("typingInHistory");
        expect(await page.shown()).toBe(`${agents} and more`);
        expect(await page.history("collab-before-adopt")).toEqual([]);
      });

      it("keeps typing nobody deleted anything beside on the page", async () => {
        const page = await openPage(saved);
        await page.type(`${saved} and more`);
        await page.changeBudget("Plan", "Plan now");
        await page.propose(`${agents} and more`);
        expect(await page.shown()).toBe(`${agents} and more`);
      });

      it("saves typing another tab's request already merged, without a notice", async () => {
        const page = await openPage(saved);
        const typed = `${saved} and more`;
        const save = await page.capture(typed, "typing");
        await page.type(typed);
        await page.changeBudget("Plan", "Plan now");
        const proof = await page.proof();
        expect((await page.propose(`${agents} and more`)).status).toBe(
          "adopted",
        );
        const result = await save(proof);
        expect(result).not.toHaveProperty("preserved");
        expect(result.content).toBe(`${agents} and more`);
        expect(await page.history("collab-before-adopt")).toEqual([]);
      });

      it("files a typed word the saved page has only in another line", async () => {
        const page = await openPage("First here\nSecond there\nThird");
        const typed = "First here there\nThird";
        await page.type(typed);
        await page.changeBudget("Third", "Third now");
        await aged(page.id, 60_000);
        await page.propose("First here there\nThird now");
        expect(await page.shown()).toBe("First here\nSecond there\nThird now");
        expect(await page.history("collab-before-adopt")).toEqual([typed]);
      });
    });

    describe("that tab only slept, and wakes up after another tab opened", () => {
      const count = (text: string, word: string) => text.split(word).length - 1;
      const cases = [60_000, 2_000].flatMap((idle) =>
        ["had sent its typing", "had typing it never sent"].flatMap((typing) =>
          ["repeats its old save", "types on and saves"].map(
            (then) => [idle, typing, then] as const,
          ),
        ),
      );
      it.each(cases)(
        "doubles and loses nothing: idle for %i ms, %s, %s",
        async (idle, typing, then) => {
          const { updateToPage } = await import("../server/lib/live-page.js");
          const page = await openPage(saved);
          const read = (doc: Y.Doc) => {
            const live = materializeLiveBody(doc);
            return live.kind === "body" ? live.markdown : live.kind;
          };
          const edit = (doc: Y.Doc, next: string) => {
            const update = updateToPage(doc, read(doc), next);
            if (!update) throw new Error("No update");
            Y.applyUpdate(doc, update);
          };
          const send = (doc: Y.Doc) =>
            page.collab.applyUpdate(page.id, Y.encodeStateAsUpdate(doc));
          const receive = async (doc: Y.Doc) =>
            Y.applyUpdate(doc, await page.collab.getState(page.id));
          const proofOf = (doc: Y.Doc) =>
            Buffer.from(Y.encodeSnapshot(Y.snapshot(doc))).toString("base64");
          const offer = async (doc: Y.Doc) => {
            const { revision, content } = await page.read();
            await receive(doc);
            edit(doc, content);
            const frontend = { caller: "frontend", userEmail: OWNER } as const;
            const result = await runWithRequestContext(frontend, () =>
              page.adopt.run(
                {
                  id: page.id,
                  revision,
                  mergeOnServer: "first",
                  adoptionUpdateBase64: Buffer.from(
                    Y.encodeStateAsUpdate(doc),
                  ).toString("base64"),
                },
                frontend,
              ),
            );
            doc.destroy();
            return result;
          };

          const a = await page.open();
          edit(a, "Plan\nBudget Spring and more");
          await send(a);
          if (typing === "had typing it never sent") {
            const line = a.getXmlFragment("default").get(1);
            const text = line instanceof Y.XmlElement ? line.get(0) : null;
            if (!(text instanceof Y.XmlText)) throw new Error("No text");
            text.insert(text.length, " later");
          }
          const old = await page.capture(read(a), "slept");
          const oldProof = proofOf(a);
          await openEditorTab(page.id, OWNER);
          await lastSeen(page.id, 60_000);
          await aged(page.id, idle);

          const opened = await offer(await page.open());
          expect(opened.status).toBe("adopted");
          expect("typingInHistory" in opened).toBe(idle > 10_000);
          const b = await page.open();
          edit(b, `${read(b)}\nNote by B`);
          await send(b);
          await (
            await page.capture(read(b), "b")
          )(proofOf(b));
          b.destroy();

          await receive(a);
          await send(a);
          let toldWhereItsWordsAre = false;
          if (then === "repeats its old save")
            toldWhereItsWordsAre = "preserved" in (await old(oldProof));
          else {
            edit(a, read(a).replace("Plan", "Plan today"));
            await send(a);
            await (
              await page.capture(read(a), "slept", 2)
            )(proofOf(a));
          }
          a.destroy();
          await aged(page.id, 60_000);
          await offer(await page.open());

          const { content } = await page.read();
          const history = await page.history("collab-before-adopt");
          expect(await page.shown()).toBe(content);
          const words = ["Plan", "Budget", "Spring", "End", "more", "later"];
          for (const word of [...words, "today", "Note by B"])
            expect(count(content, word)).toBeLessThanOrEqual(1);
          expect(content).toContain("Note by B");
          expect(content.includes("today")).toBe(then === "types on and saves");
          const kept = [content, ...history].join("\n");
          expect(count(kept, "and more")).toBe(1);
          const later = typing === "had typing it never sent" ? 1 : 0;
          expect(count(kept, "later")).toBe(later);
          // Its old save came after its words went to History, so it hears that.
          expect(toldWhereItsWordsAre).toBe(
            idle > 10_000 && then === "repeats its old save",
          );
        },
      );
    });

    it("leaves the asking tab's own unsaved typing alone", async () => {
      const page = await openPage(saved);
      const typed = "Plan\nBudget Spring and more\nEnd";
      await page.type(typed);
      await aged(page.id, 60_000);
      const ask = await page.request(saved, "first", undefined, OWNER, true);
      expect((await ask()).status).toBe("already-adopted");
      expect(await page.shown()).toBe(typed);
    });
  });

  it("takes the saved page in for an editor that proposes nothing", async () => {
    const page = await openPage();
    await page.changeBudget();
    await page.type("Plan today\nBudget");
    expect(await (await page.request("", "only"))()).toMatchObject({
      status: "adopted",
    });
    expect(await page.shown()).toBe("Plan today\nBudget approved");
  });

  it("proposing nothing leaves both texts be when a change has no place", async () => {
    const page = await openPage();
    await page.changeBudget("Budget", "Costs");
    await page.type("Plan\nBudgets rise");
    expect(await (await page.request("", "only"))()).toMatchObject({
      status: "stale",
    });
    expect(await page.shown()).toBe("Plan\nBudgets rise");
  });

  it("needs a proposal from a page that can't leave it to the server", async () => {
    const page = await openPage();
    const revision = (await page.changeBudget()).revision;
    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        page.adopt.run(
          { id: page.id, revision },
          { caller: "frontend", userEmail: OWNER },
        ),
      ),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("takes the saved page in beside typing that reached it after the proposal", async () => {
    const page = await openPage();
    const saved = await page.changeBudget();
    const take = await page.request(saved.content);
    await page.type("Plan today\nBudget");
    expect(await take()).toMatchObject({ status: "adopted" });
    expect(await page.shown()).toBe("Plan today\nBudget approved");
  });

  it.each(["first", "only"] as const)(
    "takes nothing in while it lacks the editor's typing (%s)",
    async (mode) => {
      const page = await openPage();
      const saved = await page.changeBudget();
      const editor = await page.open();
      const typed = new Y.XmlElement("paragraph");
      typed.insert(0, [new Y.XmlText("Typed here")]);
      editor.getXmlFragment("default").insert(2, [typed]);
      const take = await page.request(saved.content, mode, editor);
      expect(await take()).toMatchObject({ status: "stale" });
      expect(await page.shown()).toBe("Plan\nBudget");
      await page.collab.applyUpdate(page.id, Y.encodeStateAsUpdate(editor));
      editor.destroy();
      expect(await take()).toMatchObject({ status: "adopted" });
      expect(await page.shown()).toBe("Plan\nBudget approved\nTyped here");
    },
  );

  it("answers a new page's body that names no base as it answers an older page", async () => {
    const noBase = {
      authoredBaseRevision: undefined,
      authoredBaseContent: undefined,
      authoredBaseObserved: undefined,
      authoredCandidateContent: undefined,
    };
    const answers = [];
    for (const liveCopyAware of [true, undefined]) {
      const page = await openPage("Plan");
      const { content, outcome } = await (
        await page.capture("Plan now", "writer")
      )(undefined, { ...noBase, liveCopyAware });
      answers.push({ content, outcome, history: await page.history() });
    }
    expect(answers[0]).toEqual(answers[1]);
  });

  describe("an agent's word the person typed too, elsewhere", () => {
    it.each([
      [
        "in the next line",
        "Call Bob\nMeeting",
        ["Call Bob", "Call Bob today"],
        "Call Bob\nPay the rent today",
        "Call Bob today\nPay the rent today",
      ],
      [
        "in a new line below",
        "Call Bob\nMeeting notes",
        ["Call Bob", "Call Bob today"],
        "Call Bob\nPay the rent today\nMeeting notes",
        "Call Bob today\nPay the rent today\nMeeting notes",
      ],
      [
        "taken out at the other end of the line",
        "a very long road and a nice walk home that is very far",
        ["is very far", "is far"],
        "a long road and a nice walk home that is very far",
        "a long road and a nice walk home that is far",
      ],
      [
        "at the other end of the line",
        "Call Bob about the plan for the spring launch",
        ["spring launch", "spring launch Today"],
        "Today Call Bob about the plan for the spring launch",
        "Today Call Bob about the plan for the spring launch Today",
      ],
      [
        "where the agent added a line",
        "Names\nPlan\nEnd",
        ["Names", "Names\nKate"],
        "Names\nPlan for Bob and Kate\nEnd",
        "Names\nKate\nPlan for Bob and Kate\nEnd",
      ],
    ])("goes in: %s", async (_, was, [find, replace], typed, merged) => {
      const page = await openPage(was);
      await page.type(typed);
      const submit = await page.capture(typed, "writer");
      await page.changeBudget(find, replace);
      const saved = await submit(await page.proof());
      expect(saved.content).toBe(merged);
      expect(saved.outcome).toEqual({ status: "applied" });
    });
  });

  it("saves a page that was emptied on an older revision, with one notice at most", async () => {
    const page = await openPage("Alpha\nBravo");
    const outcomes: unknown[] = [];
    await page.type("Alpha one\nBravo");
    await (
      await page.capture("Alpha one\nBravo", "tab b")
    )(await page.proof());
    const old = await page.capture("", "tab b", 2);
    await page.type("Alpha one");
    await (
      await page.capture("Alpha one", "tab a")
    )(await page.proof());
    await page.changeBudget("Alpha one", "Alpha one agentword");
    await page.type("");
    outcomes.push((await old(await page.proof())).outcome);
    for (const generation of [3, 4]) {
      await (
        await page.request("", "only")
      )();
      const shown = await page.shown();
      const saved = await (
        await page.capture(shown, "tab b", generation)
      )(await page.proof());
      outcomes.push(saved.outcome);
    }
    // Both forms of an empty page.
    const text = (content: string) => content.replace("<empty-block/>", "");
    expect(text((await page.read()).content)).toBe(text(await page.shown()));
    expect(
      outcomes.filter((outcome) =>
        JSON.stringify(outcome ?? null).includes("Checkpoint"),
      ),
    ).toHaveLength(1);
  });

  it("keeps the text a person chose over the saved page, on later saves too", async () => {
    const page = await openPage();
    await page.type("Plan today\nBudget");
    const saved = await page.changeBudget();
    const chosen = await (
      await page.capture("Plan today\nBudget", "writer")
    )(await page.proof(), {
      authoredBaseRevision: saved.revision,
      authoredBaseContent: saved.content,
      authoredBaseObserved: true,
      authoredBaseReviewed: true,
    });
    expect(chosen.content).toBe("Plan today\nBudget");
    await page.type("Plan today, please\nBudget");
    const later = await (
      await page.capture("Plan today, please\nBudget", "writer", 2)
    )(await page.proof());
    expect(later.content).toBe("Plan today, please\nBudget");
  });

  describe.each(["with", "without"])(
    "a closing save beside a running one, %s the editor's snapshot",
    (proven) => {
      it.each(["in order", "swapped", "at once"])(
        "leaves the newer text, %s",
        async (order) => {
          const page = await openPage();
          await page.type("Plan today\nBudget");
          const running = await page.capture("Plan today\nBudget", "tab", 1);
          const early = proven === "with" ? await page.proof() : undefined;
          await page.type("Plan today, please\nBudget");
          const closing = await page.capture(
            "Plan today, please\nBudget",
            "tab",
            2,
          );
          const late = proven === "with" ? await page.proof() : undefined;
          await page.changeBudget();
          if (order === "in order") {
            await running(early);
            await closing(late);
          } else if (order === "swapped") {
            await closing(late);
            await running(early);
          } else await Promise.all([running(early), closing(late)]);
          expect((await page.read()).content).toBe(
            "Plan today, please\nBudget approved",
          );
        },
      );
    },
  );

  // Without any proof both the deployed page and this one can repeat a word
  // here, since the server can't tell what the editor had, so this one has proof.
  it("saves a word once when the words beside it moved on", async () => {
    const page = await openPage("Alpha one\nBravo two\nCharlie three");
    const first = "Alpha one\nBravo two w1\nCharlie three";
    const second = "Alpha one w4\nBravo two w1\nCharlie three";
    const running = await page.capture(first, "tab", 1);
    await page.type(first);
    const early = await page.proof();
    const closing = await page.capture(second, "tab", 2);
    await page.type(second);
    const late = await page.proof();
    await page.changeBudget("Charlie three", "Charlie three g2");
    await page.changeBudget("Bravo two", "Bravo");
    await page.changeBudget("Bravo", "g7 Bravo");
    await page.type("Alpha one w5 w4\nBravo two w1\nCharlie three");
    await running(early);
    const { content } = await closing(late);
    expect(
      ["w1", "w4", "g2", "g7"].filter(
        (word) => content.split(word).length !== 2,
      ),
    ).toEqual([]);
  });

  it.each(["with", "without"])(
    "saves each word once when other saves arrive late and in another order, %s the editor's snapshot",
    async (proven) => {
      const line = (first: string, second = "Bravo two") =>
        `${first}\n${second}\nCharlie three`;
      const page = await openPage(line("Alpha one"));
      const one = await page.capture(line("Alpha w2 one"), "a", 1);
      const other = await page.capture(line("Alpha one w3"), "b", 1);
      const two = await page.capture(line("Alpha w2 one w4"), "a", 2);
      const agent = await page.changeBudget("Alpha one", "Alpha one g1");
      await page.type(line("Alpha w2 one w3 w4"));
      expect(await page.propose(agent.content)).toMatchObject({
        status: "adopted",
      });
      const body = line("Alpha w2 one w3 g1 w4", "Bravo two w5");
      const three = await page.capture(body, "a", 3);
      await page.type(body);
      for (const save of [other, one, two]) await save();
      const { content } = await three(
        proven === "with" ? await page.proof() : undefined,
      );
      expect(
        ["w2", "w3", "w4", "w5", "g1"].filter(
          (word) => content.split(word).length !== 2,
        ),
      ).toEqual([]);
    },
  );

  it("leaves a deleted word out when a snapshot shows it was deleted", async () => {
    const page = await openPage("Alpha one\nBravo two");
    const typed = await page.capture("Alpha w1 one\nBravo two", "tab", 1);
    await page.type("Alpha w1 one\nBravo two");
    const early = await page.proof();
    const deleted = await page.capture("Alpha one\nBravo two", "tab", 2);
    await page.type("Alpha one\nBravo two");
    const late = await page.proof();
    await page.changeBudget("Alpha one", "Alpha g2 one");
    await typed(early);
    await page.propose((await page.read()).content);
    await deleted(late);
    expect((await page.read()).content).toBe("Alpha g2 one\nBravo two");
    expect(await page.shown()).toBe("Alpha g2 one\nBravo two");
  });

  it("allows deletion minutes after a previously refused revision was displayed", async () => {
    const page = await openPage();
    const saved = await page.changeBudget();
    await page.type("Plan today\nBudget");
    // This proposal would drop "today", so the server takes the page in itself.
    expect(await page.propose(saved.content)).toMatchObject({
      status: "adopted",
    });
    expect(await page.shown()).toBe("Plan today\nBudget approved");
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now + 180_000);
    try {
      await page.type("Plan today\nBudget");
      const result = await (
        await page.capture("Plan today\nBudget", "later")
      )();
      expect(result.content).toBe("Plan today\nBudget");
    } finally {
      clock.mockRestore();
    }
  });

  it("keeps a different person's browser save before adoption answers", async () => {
    const page = await openPage();
    await getDb()
      .insert(schema.documentShares)
      .values({
        id: nextId("share"),
        resourceId: page.id,
        principalType: "user",
        principalId: EDITOR,
        role: "editor",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });
    await (
      await page.capture("Plan\nBudget approved", "first")
    )();
    const submit = await page.capture(
      "Plan today\nBudget",
      "second",
      1,
      undefined,
      EDITOR,
    );
    expect((await submit()).content).toBe("Plan today\nBudget approved");
  });

  it.each([0, 11_000])(
    "keeps the captured base when adoption beats delivery by %i ms",
    async (delay) => {
      const page = await openPage();
      const saved = await page.changeBudget();
      const deliver = await page.capture("Plan today\nBudget", "early");
      expect(await page.propose(saved.content)).toMatchObject({
        status: "adopted",
      });
      const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now() + delay);
      try {
        expect((await deliver()).content).toBe("Plan today\nBudget approved");
      } finally {
        clock.mockRestore();
      }
    },
  );

  it.each([false, true])(
    "keeps a deliberate deletion when the save beats the collaboration update (legacy %s)",
    async (legacy) => {
      const page = await openPage();
      const saved = await page.changeBudget();
      expect(await page.propose(saved.content)).toMatchObject({
        status: "adopted",
      });
      const deliver = await page.capture(
        "Plan\nBudget",
        "after",
        1,
        undefined,
        OWNER,
        legacy,
      );
      expect((await deliver()).content).toBe("Plan\nBudget");
    },
  );

  it.each([
    ["a", "z"],
    ["z", "a"],
  ])(
    "preserves an unseen replacement for writers %s then %s",
    async (first, second) => {
      const page = await openPage("X");
      const saveFirst = await page.capture("Y", first);
      const saveSecond = await page.capture("Z", second);
      await saveFirst();
      expect(await page.propose("Y")).toMatchObject({ status: "stale" });
      const saved = await saveSecond();
      expect(saved.content).toContain("Y");
      const versions = await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, page.id));
      expect([
        saved.content,
        ...versions.map((v: { content: string }) => v.content),
      ]).toContainEqual(expect.stringContaining("Z"));
    },
  );

  it("keeps queued same-position insertions exactly once", async () => {
    const block = await import("../shared/marker-fallback-block-merge.js");
    const fallback = vi
      .spyOn(block, "mergeMarkerFallbackBlocks")
      .mockReturnValue(null);
    try {
      const page = await openPage();
      await page.changeBudget();
      const first = await page.capture("Plan\nBudget today", "writer");
      const second = await page.capture(
        "Plan\nBudget tomorrow today",
        "writer",
        2,
      );
      expect((await first()).content).toBe("Plan\nBudget today approved");
      expect((await second()).content).toBe(
        "Plan\nBudget tomorrow today approved",
      );
      expect(fallback).not.toHaveBeenCalled();
    } finally {
      fallback.mockRestore();
    }
  });

  it.each([
    [
      "adds a word before it",
      "Plan more mine\nBudget",
      "Plan more mine approved",
    ],
    [
      "adds a word after it",
      "Plan mine more\nBudget",
      "Plan mine more approved",
    ],
    ["replaces it", "Plan other\nBudget", "Plan other approved"],
    ["deletes it", "Plan\nBudget", "Plan approved"],
  ])(
    "keeps a queued word once when the writer %s after another writer saved",
    async (_, later, expected) => {
      const page = await openPage();
      await page.changeBudget("Plan", "Plan approved");
      const first = await page.capture("Plan mine\nBudget", "writer");
      const other = await page.capture("Plan\nBudget theirs", "other");
      const second = await page.capture(later, "writer", 2);
      expect((await first()).content).toBe("Plan mine approved\nBudget");
      expect((await other()).content).toBe("Plan mine approved\nBudget theirs");
      expect((await second()).content).toBe(`${expected}\nBudget theirs`);
    },
  );

  it("keeps a queued word once when the page already showed the other writer's word", async () => {
    const page = await openPage();
    await page.changeBudget("Plan", "Plan approved");
    const other = await page.capture("Plan\nBudget theirs", "other");
    const first = await page.capture("Plan mine\nBudget theirs", "writer");
    const otherAgain = await page.capture(
      "Plan\nBudget theirs too",
      "other",
      2,
    );
    const second = await page.capture(
      "Plan more mine\nBudget theirs too",
      "writer",
      2,
    );
    await other();
    await first();
    await otherAgain();
    expect((await second()).content).toBe(
      "Plan more mine approved\nBudget theirs too",
    );
  });

  it.each([
    [
      "another",
      "Plan\nBudget theirs",
      "Plan more mine approved\nBudget theirs",
    ],
    ["the same", "Their Plan\nBudget", "Their Plan more mine approved\nBudget"],
  ])(
    "keeps every word once when others save in %s paragraph between two saves",
    async (_, theirs, expected) => {
      const page = await openPage();
      await page.changeBudget("Plan", "Plan approved");
      const first = await page.capture("Plan mine\nBudget", "writer");
      const other = await page.capture(theirs, "other");
      const third = await page.capture("Plan\nThe Budget", "third");
      const second = await page.capture("Plan more mine\nBudget", "writer", 2);
      await first();
      await other();
      await third();
      expect((await second()).content).toBe(
        expected.replace("\nBudget", "\nThe Budget"),
      );
    },
  );

  it("keeps every word once when others saved before the writer's first save", async () => {
    const page = await openPage();
    await page.changeBudget("Plan", "Plan approved");
    const other = await page.capture("Their Plan\nBudget", "other");
    const third = await page.capture("Plan\nThe Budget", "third");
    const first = await page.capture("Plan mine\nBudget", "writer");
    const second = await page.capture("Plan more mine\nBudget", "writer", 2);
    await other();
    await third();
    await first();
    expect((await second()).content).toBe(
      "Their Plan approved more mine\nThe Budget",
    );
  });

  it("doesn't rebuild a queued body that differs from its recorded candidate", async () => {
    const page = await openPage();
    await page.changeBudget("Plan", "Plan approved");
    const first = await page.capture("Plan mine\nBudget", "writer");
    const other = await page.capture("Plan\nBudget theirs", "other");
    const second = await page.capture("Plan\nBudget", "writer", 2);
    await first();
    await other();
    await getDb()
      .update(schema.documentBodyIntents)
      .set({ candidateHash: "unknown" })
      .where(eq(schema.documentBodyIntents.documentId, page.id));
    expect((await second()).content).toBe("Plan mine approved\nBudget theirs");
  });

  it.each([
    [" mine", " mine"],
    [" mine", " mine more"],
    [" mine more", " mine"],
    [" mine", " more mine"],
    [" more mine", " mine"],
    ["\nNew", "\nNew"],
    ["\nNew", "\nNew line"],
    ["\nNew line", "\nNew"],
  ])(
    "keeps text two tabs show once when one saves %j and the other %j",
    async (one, two) => {
      const plan = "The plan for the launch";
      const longer = one.length > two.length ? one : two;
      for (const [added, expected] of [
        [`First ${plan}`, `First ${plan}${longer}`],
        [
          `${plan} approved`,
          longer.startsWith("\n")
            ? `${plan} approved${longer}`
            : `${plan}${longer} approved`,
        ],
      ]) {
        const page = await openPage(plan);
        await page.changeBudget(plan, added);
        const first = await page.capture(plan + one, "one");
        const second = await page.capture(plan + two, "two");
        await first();
        expect((await second()).content).toBe(expected);
      }
    },
  );

  it("keeps one tab's deletion when another tab added a word", async () => {
    const page = await openPage("The plan for now");
    const first = await page.capture("The plan for now please", "one");
    const second = await page.capture("The plan for", "two");
    await first();
    expect((await second()).content).toBe("The plan for please");
  });

  it.each([
    ["Plan", "Plan now please", "Plan now"],
    ["Plan today", "Plan big today", "Plan huge today"],
    ["Plan", "Plan\nBig step", "Plan\nHuge step"],
    ["Plan", "Plan now please", "Plan now", " unsaved"],
  ])(
    "keeps a fresh tab's correction of a page typed on since its last adoption (%j, %j, %j)",
    async (adopted, saved, corrected, unsaved = "") => {
      const page = await openPage(adopted);
      await (
        await page.capture(saved, "first")
      )();
      await page.type(saved + unsaved);
      const tracker = createAuthoredContentBase();
      tracker.observed(saved + unsaved, await page.read());
      const save = await page.capture(corrected + unsaved, "fresh", 1, tracker);
      expect((await save()).content).toBe(corrected + unsaved);
    },
  );

  it("keeps an agent's word a fresh tab never showed", async () => {
    const page = await openPage("Plan\nBudget");
    const saved = await page.changeBudget();
    const tracker = createAuthoredContentBase();
    tracker.observed("Plan\nBudget", saved);
    const save = await page.capture("Plan now\nBudget", "fresh", 1, tracker);
    expect((await save()).content).toBe("Plan now\nBudget approved");
  });

  it("keeps an agent's two changes and a word replaced before they showed", async () => {
    const page = await openPage("Plan\nBudget\nSchedule");
    const { revision } = await page.read();
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id: page.id,
          baseRevision: revision,
          idempotencyKey: nextId("both"),
          contextModeOverride: "off",
          edits: [
            { find: "Budget", replace: "Budget approved" },
            { find: "Schedule", replace: "Schedule confirmed" },
          ],
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const first = await page.capture("Plan\nBudget today\nSchedule", "writer");
    const second = await page.capture(
      "Plan\nBudget tomorrow\nSchedule",
      "writer",
      2,
    );
    await first();
    expect((await second()).content).toBe(
      "Plan\nBudget tomorrow approved\nSchedule confirmed",
    );
  });

  it.each([
    ["was corrected there", true, true, "Plan\ncall Rob"],
    ["never held it", false, true, "Plan\ncall Rob\ncall Bob"],
    [
      "isn't confirmed to have held it",
      true,
      false,
      "Plan\ncall Rob\ncall Bob",
    ],
  ])(
    "keeps another tab's saved line unless the live copy %s",
    async (_, reachesLive, confirmed, expected) => {
      const page = await openPage("Plan");
      const first = await page.capture("Plan\ncall Bob", "one");
      const second = await page.capture("Plan\ncall Rob", "two");
      if (reachesLive && confirmed) await page.type("Plan\ncall Bob");
      await first();
      if (reachesLive && !confirmed) await page.type("Plan\ncall Bob");
      await page.type("Plan\ncall Rob");
      expect((await second()).content).toBe(expected);
    },
  );

  it.each([false, true])(
    "keeps a deletion saved before another tab's added word (writer between %s)",
    async (between) => {
      const page = await openPage("The plan for now\nBudget");
      const added = await page.capture(
        "The plan for now please\nBudget",
        "one",
      );
      const other = await page.capture(
        "The plan for now\nBudget theirs",
        "three",
      );
      const deleted = await page.capture("The plan for\nBudget", "two");
      await deleted();
      if (between) await other();
      expect((await added()).content).toBe(
        `The plan for please\nBudget${between ? " theirs" : ""}`,
      );
    },
  );

  it("keeps a deletion when an added word and another writer were saved first", async () => {
    const page = await openPage("The plan for now\nBudget");
    const added = await page.capture("The plan for now please\nBudget", "one");
    const other = await page.capture(
      "The plan for now\nBudget theirs",
      "three",
    );
    const deleted = await page.capture("The plan for\nBudget", "two");
    await added();
    await other();
    expect((await deleted()).content).toBe(
      "The plan for please\nBudget theirs",
    );
  });

  it("takes in an agent's word beside words typed and saved on the older page", async () => {
    const page = await openPage("Plan\nBudget");
    await page.changeBudget("Plan", "Plan approved");
    const first = await page.capture("Plan mine\nBudget", "writer");
    const other = await page.capture("Plan\nBudget theirs", "other");
    await page.type("Plan mine\nBudget theirs");
    await first();
    const saved = await other();
    expect(saved.content).toBe("Plan mine approved\nBudget theirs");
    expect(await page.propose(saved.content)).toMatchObject({
      status: "adopted",
    });
  });

  it("takes in an agent's word on a page with long lines typed on the older page", async () => {
    const mine = "mine_".repeat(12);
    const theirs = "theirs_".repeat(8);
    const page = await openPage("P1 alpha\nP2 beta");
    await page.changeBudget("P1 alpha", "P1 alpha approved");
    const first = await page.capture(`P1 alpha ${mine}\nP2 beta`, "writer");
    const other = await page.capture(`P1 alpha\nP2 beta ${theirs}`, "other");
    await first();
    const saved = await other();
    await page.type(`P1 alpha ${mine}\nP2 beta ${theirs}`);
    expect(await page.propose(saved.content)).toMatchObject({
      status: "adopted",
    });
    const live = await page.open();
    expect(live.getXmlFragment("default").toJSON()).toContain("approved");
    live.destroy();
  });

  // oracle-change: the server places the agent's word in the text it holds now,
  // so an editor whose proposal fell behind needn't plan again.
  it.each([
    [
      "typed",
      "Plan mine more\nBudget theirs",
      { status: "adopted" },
      "Plan mine more approved\nBudget theirs",
    ],
    [
      "deleted",
      "Plan\nBudget theirs",
      { status: "rebase" },
      "Plan\nBudget theirs",
    ],
  ])(
    "keeps a word %s before the server decides on a proposal",
    async (_, live, answer, shown) => {
      const page = await openPage("Plan\nBudget");
      await page.changeBudget("Plan", "Plan approved");
      const first = await page.capture("Plan mine\nBudget", "writer");
      const other = await page.capture("Plan\nBudget theirs", "other");
      await page.type("Plan mine\nBudget theirs");
      await first();
      const saved = await other();
      const submit = await page.request(saved.content);
      await page.type(live);
      expect(await submit()).toMatchObject(answer);
      const now = await page.open();
      expect(
        now.getXmlFragment("default").toJSON().replaceAll(' indent="0"', ""),
      ).toBe(
        shown
          .split("\n")
          .map((line) => `<paragraph>${line}</paragraph>`)
          .join(""),
      );
      now.destroy();
    },
  );

  it("takes an agent's word in once when two editors ask at the same time", async () => {
    const page = await openPage("Plan\nBudget");
    await page.changeBudget("Plan", "Plan approved");
    const first = await page.capture("Plan mine\nBudget", "writer");
    await page.type("Plan mine\nBudget");
    const saved = await first();
    const requests = [
      await page.request(saved.content),
      await page.request(saved.content),
    ];
    const answers = await Promise.all(requests.map((submit) => submit()));
    expect(answers.map(({ status }) => status).sort()).toEqual([
      "adopted",
      "already-adopted",
    ]);
    const now = await page.open();
    expect(
      now.getXmlFragment("default").toJSON().replaceAll(' indent="0"', ""),
    ).toBe(
      "<paragraph>Plan mine approved</paragraph><paragraph>Budget</paragraph>",
    );
    now.destroy();
  });

  it.each([
    ["Keep\nDraft", "Keep\nDraft WA", "Keep Z\nDraft WA"],
    ["Keep\nDraft\nEnd", "Keep\nDraft WA\nEnd", "Keep Z\nDraft WA\nEnd"],
  ])(
    "saves a word typed in a paragraph an agent deleted, and the next word too: %j",
    async (initial, typed, next) => {
      const page = await openPage(initial);
      const save = await page.capture(typed, "a");
      await page.changeBudget("Draft", "");
      await page.type(typed);
      expect((await save()).content).toBe(typed);

      const fresh = createAuthoredContentBase();
      fresh.observed(typed, await page.read());
      const saveNext = await page.capture(next, "fresh", 1, fresh);
      await page.type(next);
      expect((await saveNext()).content).toBe(next);
    },
  );

  describe("a page opened after its typing reached the live copy and no save came", () => {
    const typed =
      "Outside paragraph. today\nMiddle unchanged.\nBudget pending.";
    const agents = "Middle unchanged.\nBudget approved.";
    async function abandonedPage() {
      const page = await openPage(
        "Outside paragraph.\nMiddle unchanged.\nBudget pending.",
      );
      const late = await page.capture(typed, "gone");
      await page.type(typed);
      const proof = await page.proof();
      await page.changeBudget("Outside paragraph.\nMiddle", "Middle");
      const saved = await page.changeBudget("pending", "approved");
      expect(saved.content).toBe(agents);
      const idle = async () => {
        const { getDbExec } = await import("@agent-native/core/db");
        await getDbExec().execute({
          sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
          args: [new Date(Date.now() - 60_000).toISOString(), page.id],
        });
      };
      const kept = () => page.history("collab-before-adopt");
      return { ...page, late, proof, saved, idle, kept };
    }

    it("takes the saved body in and keeps the typing in History once", async () => {
      const page = await abandonedPage();
      await page.idle();
      expect(await (await page.request("", "only"))()).toMatchObject({
        status: "stale",
      });
      const first = await page.request(agents, "last");
      const second = await page.request(agents, "last");
      const taken = await first();
      expect(taken).toMatchObject({ status: "adopted", typingInHistory: true });
      const again = await second();
      expect(again.status).toBe("already-adopted");
      expect(again).not.toHaveProperty("typingInHistory");
      expect(await page.shown()).toBe(agents);
      expect(await page.read()).toEqual(page.saved);
      expect(await page.kept()).toEqual([typed]);
    });

    it("leaves the live copy alone while someone types in it", async () => {
      const page = await abandonedPage();
      expect(await (await page.request(agents, "last"))()).toMatchObject({
        status: "stale",
      });
      await page.idle();
      const planned = await page.request(agents, "last");
      const next = typed.replace("Middle", "Middle still");
      await page.type(next);
      await page.idle();
      expect((await planned()).status).toBe("stale");
      expect(await page.shown()).toBe(next);
      expect(await page.kept()).toEqual([]);
      expect(await page.read()).toEqual(page.saved);
    });

    it("lets a save that lands first win", async () => {
      const page = await abandonedPage();
      await page.idle();
      const planned = await page.request(agents, "last");
      const { content } = await page.late(page.proof);
      expect(content).toContain("Outside paragraph. today");
      expect((await planned()).status).toBe("stale");
      expect(await page.kept()).toEqual([]);
    });

    it.each(["with", "without"])(
      "tells a tab whose saves failed until after that where its words are, %s its snapshot",
      async (proven) => {
        const page = await abandonedPage();
        await page.idle();
        await (
          await page.request(agents, "last")
        )();
        expect(await page.kept()).toEqual([typed]);
        const saved = await page.late(
          proven === "with" ? page.proof : undefined,
        );
        // Its writer hears that the words are in History, not that they saved.
        expect(saved).toMatchObject({ preserved: true });
        expect(saved.content).toBe(agents);
        expect(await page.history("update-document-preservation")).toEqual([
          typed,
        ]);
      },
    );
  });

  it.each<{
    name: string;
    base: string;
    agent: string[];
    typed: string[];
    saved: string;
  }>([
    {
      name: "two tabs",
      base: "Budget\nSpring",
      agent: ["Budget review\nWinter"],
      typed: [
        "Budget approved\nSpring event",
        "Budget approved today\nSpring event\nAgenda",
      ],
      saved: "Budget approved today review\nWinter event\nAgenda",
    },
    {
      name: "three tabs",
      base: "Budget\nSpring",
      agent: ["Budget review\nWinter"],
      typed: [
        "Budget approved\nSpring event",
        "Budget approved today\nSpring event\nAgenda",
        "Budget approved today now\nSpring event\nAgenda done",
      ],
      saved: "Budget approved today now review\nWinter event\nAgenda done",
    },
    {
      name: "two writes in a row",
      base: "Budget\nSpring",
      agent: ["Budget review\nSpring", "Budget review\nWinter"],
      typed: [
        "Budget approved\nSpring event",
        "Budget approved today\nSpring event\nAgenda",
      ],
      saved: "Budget approved today review\nWinter event\nAgenda",
    },
    {
      name: "a line typed between the two",
      base: "Budget\nSpring",
      agent: ["Budget review\nWinter"],
      typed: [
        "Budget approved\nSpring",
        "Budget approved today\nNotes\nSpring",
      ],
      saved: "Budget approved today review\nNotes\nWinter",
    },
    {
      name: "a name at the end of the first line",
      base: "Call\nSpring",
      agent: ["Call today\nWinter"],
      typed: ["Call Bob\nSpring ready", "Call Bob soon\nSpring ready\nNotes"],
      saved: "Call Bob soon today\nWinter ready\nNotes",
    },
    {
      name: "a deleted line",
      base: "Budget\nSpring\nClosing",
      agent: ["Budget review\nClosing"],
      typed: [
        "Budget approved\nSpring\nClosing event",
        "Budget approved today\nSpring\nClosing event\nAgenda",
      ],
      saved: "Budget approved today review\nClosing event\nAgenda",
    },
  ])(
    "keeps an agent's change nobody touched when other tabs save later: $name",
    async ({ base, agent, typed, saved }) => {
      const page = await openPage(base);
      const saves = [];
      for (const [tab, body] of typed.entries())
        saves.push({ body, save: await page.capture(body, `tab-${tab}`) });
      let current = base;
      for (const next of agent) {
        await page.changeBudget(current, next);
        current = next;
      }
      const outcomes = [];
      for (const { body, save } of saves) {
        await page.type(body);
        outcomes.push((await save(await page.proof())).outcome);
      }
      expect((await page.read()).content).toBe(saved);
      expect(outcomes).toEqual(typed.map(() => ({ status: "applied" })));
    },
  );

  it("tells whoever deletes a word the agent had changed", async () => {
    const page = await openPage("Call Bob\nSpring\nEnd");
    const a = await page.capture("Call Bob\nSpring now\nEnd", "a");
    const b = await page.capture("Call Bob\nnow\nEnd", "b");
    await page.changeBudget("Spring", "Winter");
    await page.type("Call Bob\nSpring now\nEnd");
    expect((await a(await page.proof())).content).toBe(
      "Call Bob\nWinter now\nEnd",
    );
    await page.type("Call Bob\nnow\nEnd");
    expect(await b(await page.proof())).toMatchObject({
      content: "Call Bob\nnow\nEnd",
      outcome: setAsideOutcome,
    });
  });

  it("tells whoever replaces a word the agent had changed, once another word of its line went", async () => {
    const page = await openPage("Old Spring\nEnd");
    const first = await page.capture("Old Spring\nEnd soon", "c");
    await page.type("Old Spring\nEnd soon");
    const { content } = await first(await page.proof());
    expect(await page.propose(content)).toMatchObject({
      status: "already-adopted",
    });
    const c = await page.capture("Spring\nEnd very soon", "c", 2);
    const a = await page.capture("Autumn\nEnd very soon", "a");
    await page.type("Spring\nEnd soon");
    await page.changeBudget("Spring", "Winter");
    await page.type("Spring\nEnd very soon");
    expect((await c(await page.proof())).content).toBe("Winter\nEnd very soon");
    await page.type("Autumn\nEnd very soon");
    expect(await a(await page.proof())).toMatchObject({
      content: "Autumn\nEnd very soon",
      outcome: setAsideOutcome,
    });
  });

  it("keeps an agent's word when the second tab takes it in before it saves", async () => {
    const page = await openPage("Budget\nSpring");
    const first = "Budget approved\nSpring event";
    const save = await page.capture(first, "a");
    await page.changeBudget("Budget\nSpring", "Budget review\nWinter");
    await page.type(first);
    const saved = await save(await page.proof());
    expect(saved.content).toBe("Budget approved review\nWinter event");
    expect(await page.propose(saved.content)).toMatchObject({
      status: "adopted",
    });
    const now = "Budget approved today review\nWinter event\nAgenda";
    const later = await page.capture(now, "b");
    await page.type(now);
    expect((await later(await page.proof())).content).toBe(now);
  });

  it("tells the next editor of a change its page lacks although the save before had it", async () => {
    const page = await openPage("Budget\nSpring");
    // Both typed over the line, so the agent's words have no place in it.
    const a = await page.capture("Budget one\nSpring", "a");
    await page.changeBudget("Spring", "Winter");
    await page.type("Budget one\nSpring");
    expect((await a(await page.proof())).content).toBe("Budget one\nWinter");
    const b = await page.capture("Budget one\nSummer", "b");
    const again = await page.capture("Budget one\nSummer day", "b", 2);
    await page.type("Budget one\nSummer");
    const saved = await b(await page.proof());
    expect(saved.content).toBe("Budget one\nSummer");
    expect(saved.outcome).toEqual(setAsideOutcome);
    // That was the notice; the next save repeats nothing.
    await page.type("Budget one\nSummer day");
    const next = await again(await page.proof());
    expect(next.content).toBe("Budget one\nSummer day");
    expect(next.outcome).toEqual({ status: "applied" });
  });

  it.each(
    (["only", "last", null] as const).flatMap((kind) =>
      (["viewer", "revoked"] as const).map((access) => [kind, access] as const),
    ),
  )(
    "changes and answers nothing when the asker's access goes while a %s request waits: %s",
    async (kind, access) => {
      const page = await openPage("Plan\nBudget");
      const db = getDb();
      const shares = schema.documentShares;
      await db.insert(shares).values({
        id: nextId("waiting-share"),
        resourceId: page.id,
        principalType: "user",
        principalId: EDITOR,
        role: "editor",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });
      await page.type("Plan today\nBudget");
      const saved = await page.changeBudget();
      const request = await page.request(
        saved.content,
        kind,
        undefined,
        EDITOR,
      );
      const versions = await page.history();
      let release = () => {};
      const waits = new Promise<void>((resolve) => {
        release = resolve;
      });
      const holder = page.collab.withPreparedYDocMutation(
        page.id,
        undefined,
        () => waits,
      );
      const answer = request().then(
        (result) => ({ result }),
        (error: unknown) => ({ error }),
      );
      // fixed-sleep-ok: the request has to wait for the lock before its asker loses access
      await new Promise((resolve) => setTimeout(resolve, 50));
      if (access === "revoked")
        await db.delete(shares).where(eq(shares.resourceId, page.id));
      else
        await db
          .update(shares)
          .set({ role: "viewer" })
          .where(eq(shares.resourceId, page.id));
      release();
      await holder;
      expect(await answer).toEqual({
        error: expect.objectContaining({ statusCode: 403 }),
      });
      expect(await page.shown()).toBe("Plan today\nBudget");
      expect(await page.history()).toEqual(versions);
      expect(await page.read()).toEqual(saved);
    },
  );

  it("finds typing a saved body displaced under any operation, and none that was saved", async () => {
    const page = await openPage("Plan\nBudget");
    const typed = "Plan today\nBudget";
    const [row] = await getDb().select().from(schema.documentVersions).limit(1);
    const keep = (checkpointKind: "recovery" | "after", content = typed) =>
      getDb()
        .insert(schema.documentVersions)
        .values({
          id: nextId("kept"),
          ownerEmail: OWNER,
          documentId: page.id,
          title: row?.title ?? "Plan",
          content,
          operation: "update-document-preservation",
          checkpointKind,
          createdAt: new Date().toISOString(),
        });
    const { wentToHistory } = await import("../server/lib/live-page.js");
    const went = () =>
      wentToHistory({
        db: getDb(),
        ownerEmail: OWNER,
        documentId: page.id,
        was: "Plan\nBudget",
        typed,
        page: "Plan\nBudget approved",
      });
    await keep("after");
    await keep("recovery", "Plan tomorrow\nBudget");
    expect(await went()).toBe(false);
    await keep("recovery", "Plan next today\nBudget");
    expect(await went()).toBe(true);

    // Typing it again and taking it out on purpose are plain saves.
    let session = 0;
    for (const body of [typed, "Plan\nBudget", typed]) {
      session += 1;
      const save = await page.capture(body, `again-${session}`);
      await page.type(body);
      const saved = await save(await page.proof());
      expect(saved.content).toBe(body);
      expect(saved).not.toHaveProperty("preserved");
    }
  });

  it("sends no older draft to History once a later save holds its words", async () => {
    const page = await openPage("Alpha");
    const late = await page.capture("Alpha A1 A2", "a", 20);
    const newest = await page.capture("Alpha A1 A2 A3", "a", 30);
    expect((await newest()).content).toBe("Alpha A1 A2 A3");
    expect((await late()).content).toBe("Alpha A1 A2 A3");
    const kinds = await getDb()
      .select({ kind: schema.documentVersions.checkpointKind })
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, page.id));
    expect(kinds.filter((row) => row.kind === "recovery")).toEqual([]);
  });

  it("leaves a paragraph deleted when the live copy no longer shows the edit", async () => {
    const page = await openPage("Keep\nDraft");
    const save = await page.capture("Keep\nDraft WA", "a");
    await page.changeBudget("Draft", "");
    expect((await save()).content).toBe("Keep\n");
    expect((await page.read()).content).toBe("Keep\n");
  });

  it.each([
    ["Plan CW", "Plan agent CW ZW"],
    ["Plan CW", "Plan CW ZW agent"],
    ["Plan CW", "Plan CW ZW agent\nBudget AW"],
  ])(
    "keeps a word once when its page took in an agent's change between two saves (%s, %s)",
    async (typed, later) => {
      const page = await openPage("Plan\nBudget");
      const first = await page.capture(`${typed}\nBudget`, "c", 1);
      await page.changeBudget("Plan", "Plan agent");
      const agentBody = await page.read();
      await first();
      // The live copy takes in the agent's body, so the next save names it.
      const next = later.includes("\n") ? later : `${later}\nBudget`;
      const second = await page.capture(next, "c", 2, {
        ...createAuthoredContentBase(),
        base: () => ({ ...agentBody, observed: true as const }),
      });
      await page.type(next);
      const saved = (await second()).content;
      for (const word of ["CW", "agent", "ZW", "Budget"])
        expect(saved.split(word)).toHaveLength(2);
    },
  );

  it("takes an agent's change into an idle page touched after the agent saved", async () => {
    const page = await openPage("Plan\nBudget");
    const saved = await page.changeBudget();
    const collab = await import("@agent-native/core/collab");
    const touch = await page.open();
    // Nothing in the text changes, as when a tab sends its own copy again.
    touch.getMap("idle").set("seen", true);
    await collab.applyUpdate(page.id, Y.encodeStateAsUpdate(touch));
    touch.destroy();
    expect(await page.propose(saved.content)).toMatchObject({
      status: "adopted",
    });
  });

  describe.each([
    ["the live copy ahead and proven", true, true],
    ["the live copy equal, from a page that sends no proof", true, false],
    ["the live copy behind, from a page that sends no proof", false, false],
  ])("with %s", (_, reachesLive, proves) => {
    const words = async (id: string) =>
      (
        await getDb()
          .select({ content: schema.documentVersions.content })
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, id))
      ).map((row: { content: string }) => row.content);

    it.each([
      [
        "deletes words beside the agent's",
        "Plan: review budget and schedule",
        "Plan: review schedule",
        ["budget", "budget (approved)"],
      ],
      [
        "replaces the word the agent replaces",
        "Plan: review budget",
        "Plan: review costs",
        ["budget", "spending"],
      ],
      [
        "deletes the line the agent edits",
        "Plan: review budget",
        null,
        ["budget", "budget (approved)"],
      ],
    ])(
      "repeats no line when a person %s and types on",
      async (_name, plan, edited, [find, put]) => {
        const page = await openPage(`Intro\n${plan}\nClosing`);
        const start = edited === null ? "Intro" : `Intro\n${edited}`;
        const saves = [];
        for (const [index, closing] of [
          "Closing",
          "Closing one",
          "Closing one two",
          "Closing one two three",
        ].entries())
          saves.push({
            body: `${start}\n${closing}`,
            save: await page.capture(`${start}\n${closing}`, "a", index + 1),
          });
        await page.changeBudget(find, put);
        for (const { body, save } of saves) {
          if (reachesLive) await page.type(body);
          const proof = proves ? await page.proof() : undefined;
          if (proves) await page.type(`${body} more`);
          await save(proof);
        }
        const { content } = await page.read();
        for (const word of ["Intro", "Closing", "one", "two", "three"])
          expect(content.split(word).length - 1).toBeLessThanOrEqual(1);
        expect(content.split("Plan").length - 1).toBeLessThanOrEqual(1);
        const kept = [content, ...(await words(page.id))];
        expect(kept).toContainEqual(expect.stringContaining("one two three"));
        expect(kept).toContainEqual(expect.stringContaining(put));
      },
    );

    it("saves a word once after its tab saved it on an older body", async () => {
      const page = await openPage("P1 alpha\nP2 beta");
      const outside = await page.changeBudget("P1 alpha", "P1 alpha approved");
      expect(await page.propose(outside.content)).toMatchObject({
        status: "adopted",
      });
      const tracker = {
        ...createAuthoredContentBase(),
        base: () => ({ ...outside, observed: undefined }),
      };
      const first = await page.capture(
        "P1 alpha today\nP2 beta",
        "c",
        1,
        tracker,
      );
      const final = "P1 alpha now approved today\nP2 beta ready";
      const second = await page.capture(final, "c", 2, tracker);
      if (reachesLive)
        await page.type("P1 alpha approved today\nP2 beta ready");
      await first(proves ? await page.proof() : undefined);
      if (reachesLive) await page.type(final);
      const { content } = await second(proves ? await page.proof() : undefined);
      expect(reachesLive ? content : final).toBe(final);
      for (const word of ["alpha", "now", "approved", "today", "ready"])
        expect(content.split(word)).toHaveLength(2);
    });

    it("keeps a deletion when the tab's earlier saves arrive one after another", async () => {
      const page = await openPage("Plan\nBudget");
      const typed = await page.capture("Plan today\nBudget", "c", 1);
      const more = await page.capture("Plan today\nBudget approved", "c", 2);
      const removed = await page.capture("Plan\nBudget approved", "c", 3);
      if (reachesLive) await page.type("Plan\nBudget approved");
      for (const save of [typed, more])
        await save(proves ? await page.proof() : undefined);
      expect(
        (await removed(proves ? await page.proof() : undefined)).content,
      ).toBe("Plan\nBudget approved");
    });
  });

  it("puts an agent's word in the line a person types in, once", async () => {
    const page = await openPage("alpha omega");
    const other = await page.capture("alpha typed omega", "a");
    const first = await page.capture("alpha typed omega", "b");
    await page.type("alpha typed omega");
    await page.changeBudget("alpha", "agent");
    for (const save of [first, other])
      expect((await save(await page.proof())).content).toBe(
        "agent typed omega",
      );
  });

  it.each([
    [
      "deletes words beside the ones the agent changes",
      "Budget is ten thousand euros",
      "Budget is euros",
      ["ten thousand", "twelve thousand"],
      "Budget is euros",
      setAsideOutcome,
    ],
    [
      "deletes the line the agent changes",
      "Budget is ten thousand euros",
      null,
      ["ten", "twelve"],
      null,
      setAsideOutcome,
    ],
    [
      "deletes the word the agent writes beside",
      "Budget is ten thousand euros",
      "Budget is thousand euros",
      ["ten", "ten hundred"],
      "Budget is hundred thousand euros",
      { status: "applied" },
    ],
  ])(
    "saves what a person types elsewhere after one %s",
    async (_name, line, edited, [find, put], left, outcome) => {
      const page = await openPage(`Intro\n${line}\nClosing`);
      const body = (middle: string | null, closing: string) =>
        ["Intro", ...(middle === null ? [] : [middle]), closing].join("\n");
      const marked = await page.capture(`Intro\n${line}\nClosing now`, "a", 1);
      await page.type(`Intro\n${line}\nClosing now`);
      await marked();
      const save = await page.capture(body(edited, "Closing now"), "a", 2);
      await page.type(body(edited, "Closing now"));
      await page.changeBudget(find, put);
      const outcomes = [(await save(await page.proof())).outcome];
      let closing = "Closing now";
      for (const [index, word] of ["one", "two", "three"].entries()) {
        closing += ` ${word}`;
        const next = await page.capture(body(edited, closing), "a", 3 + index);
        await page.type(body(edited, closing));
        const saved = await next(await page.proof());
        expect(saved.content).toBe(body(left, closing));
        outcomes.push(saved.outcome);
      }
      expect(outcomes).toEqual([
        outcome,
        ...Array(3).fill({ status: "applied" }),
      ]);
      expect(await page.history()).toContainEqual(expect.stringContaining(put));
    },
  );

  it.each([
    ["in another row", "Row A\nRow B", "Row A yes\nRow B", "Row B yes"],
    [
      "in a sentence elsewhere",
      "Intro\nRow B",
      "Intro yes today\nRow B",
      "Row B yes",
    ],
    [
      "as part of a longer word",
      "Row B\nWords for the editor",
      "Row B\nWords for the editor now",
      "Row edit",
    ],
  ])(
    "saves an agent's word that the page already has %s",
    async (_name, start, typed, put) => {
      const page = await openPage(start);
      const save = await page.capture(typed, "a");
      await page.type(typed);
      const written = await page.changeBudget("Row B", put);
      const both = typed.replace("Row B", put);
      expect(await save(await page.proof())).toMatchObject({
        content: both,
        outcome: { status: "applied" },
      });
      await page.propose(written.content);
      expect(await page.shown()).toBe(both);
    },
  );

  // The same everyday words on both sides. Nothing may go without a notice.
  it.each([
    [
      "the person rewrote the line and the word stands alone below",
      "Bob\nEnd",
      "Bob open\nEnd",
      "Shop is open today\nopen\nEnd",
      { content: "Shop is open today\nopen\nEnd", aside: 1 },
    ],
    [
      "the person deleted the line and wrote the word in the next one",
      "plan new very\nplan call open\nEnd",
      "plan Kate new very\nplan call open\nEnd",
      "Kate plan call open\nEnd",
      { content: "Kate plan call open\nEnd", aside: 1 },
    ],
    [
      "the person wrote before a word the agent took out",
      "Kate milk\nBob call today\nvery\nEnd",
      "Kate\nBob call today\nvery\nEnd",
      "Kate rent milk\nvery\nEnd",
      { content: "Kate rent milk\nvery\nEnd", aside: 1 },
    ],
    [
      "both changed another line to the same words",
      "Milk\nBread\nEnd",
      "Milk\nEggs\nEnd",
      "Eggs\nBread\nEnd",
      { content: "Eggs\nEggs\nEnd", aside: 0 },
    ],
    [
      "the person typed in a line the agent deleted",
      "Names\nCall Bob\nEnd",
      "Names\nEnd",
      "Names\nCall Bob today\nEnd",
      { content: "Names\nCall Bob today\nEnd", aside: 1 },
    ],
  ])(
    "leaves nothing out silently when %s",
    async (_name, start, agent, typed, expected) => {
      const page = await openPage(start);
      const save = await page.capture(typed, "a");
      await page.type(typed);
      await page.changeBudget(start, agent);
      const { content } = await save(await page.proof());
      const aside = await page.history("update-document-set-aside");
      expect({ content, aside: aside.length }).toEqual(expected);
    },
  );

  it("tells once about the part of an agent's change that has no place", async () => {
    const line = "Budget is ten thousand euros";
    const page = await openPage(`Intro\n${line}\nClosing`);
    let intro = "Intro";
    const body = () => `${intro}\nBudget is euros\nClosing`;
    let save = await page.capture(body(), "a", 1);
    await page.type(body());
    const written = await page.changeBudget(
      `${line}\nClosing`,
      "Budget is twelve thousand euros\nClosing\nSigned by Kim",
    );
    const outcomes = [];
    for (const [index, word] of ["one", "two", "three"].entries()) {
      outcomes.push((await save(await page.proof())).outcome);
      intro += ` ${word}`;
      save = await page.capture(body(), "a", index + 2);
      await page.type(body());
    }
    const last = await save(await page.proof());
    expect(last.content).toBe(`${body()}\nSigned by Kim`);
    expect(await page.propose(written.content)).toMatchObject({
      status: "adopted",
    });
    expect(await page.shown()).toBe(last.content);
    expect((await page.read()).content).toBe(last.content);
    expect([...outcomes, last.outcome]).toEqual([
      setAsideOutcome,
      ...Array(3).fill({ status: "applied" }),
    ]);
    expect(await page.history("update-document-set-aside")).toEqual([
      expect.stringContaining("twelve"),
    ]);
  });

  it.each(["Middle line mine", "Middle mine"])(
    "settles in both tabs a change that only partly fits: %s",
    async (typed) => {
      const page = await openPage(
        "Opening\nBudget is ten thousand euros\nMiddle line\nClosing",
      );
      const body = (closing: string, middle = typed) =>
        `Opening\nBudget is euros\n${middle}\n${closing}`;
      const saves = [];
      for (const tab of ["a", "b"])
        saves.push(await page.capture(body("Closing"), tab));
      await page.type(body("Closing"));
      const written = await page.changeBudget(
        "ten thousand euros\nMiddle line",
        "twelve million euros\nMiddle line agentword",
      );
      const outcomes = [];
      for (const save of saves)
        outcomes.push((await save(await page.proof())).outcome);
      expect(outcomes).toEqual([setAsideOutcome, { status: "applied" }]);
      const { content } = await page.read();
      expect(content.match(/agentword/g)).toHaveLength(1);
      expect(await page.propose(written.content)).toMatchObject({
        status: "adopted",
      });
      expect(await page.shown()).toBe(content);
      const later = content.replace("Closing", "Closing now");
      const save = await page.capture(later, "b", 2);
      await page.type(later);
      expect(await save(await page.proof())).toMatchObject({
        content: later,
        outcome: { status: "applied" },
      });
    },
  );

  it("tells when a person replaces an agent's word their page never showed", async () => {
    const page = await openPage("Names\nReview prices today\nClosing");
    const first = await page.capture("Names\nReview prices today\nFinal", "a");
    await page.type("Names\nReview prices today\nFinal");
    await page.changeBudget("prices", "wages");
    expect(await first(await page.proof())).toMatchObject({
      content: "Names\nReview wages today\nFinal",
      outcome: { status: "applied" },
    });
    const next = await page.capture("Names\nReview costs today\nFinal", "a", 2);
    await page.type("Names\nReview costs today\nFinal");
    expect(await next(await page.proof())).toMatchObject({
      content: "Names\nReview costs today\nFinal",
      outcome: setAsideOutcome,
    });
  });

  it("keeps an agent's word that a live copy without a marker never showed", async () => {
    const page = await openPage("Plan\nBudget");
    await page.changeBudget();
    const save = await page.capture("Plan mine\nBudget", "a");
    await page.type("Plan mine\nBudget");
    const saved = await save(await page.proof());
    expect(saved.content).toContain("Plan mine");
    expect([saved.content, ...(await page.history())]).toContainEqual(
      expect.stringContaining("Budget approved"),
    );
  });

  it("adds an agent's words once however many saves come before the page shows them", async () => {
    const page = await openPage("Plan\nBudget");
    await page.changeBudget();
    let typed = "Plan";
    for (let generation = 1; generation <= 10; generation += 1) {
      typed += ` w${generation}`;
      const save = await page.capture(`${typed}\nBudget`, "a", generation);
      await page.type(`${typed}\nBudget`);
      const proof = await page.proof();
      expect((await save(proof)).content).toBe(`${typed}\nBudget approved`);
    }
  });

  it("sets an agent's change aside when a repeated line leaves no clear place", async () => {
    const page = await openPage("Intro\nBuy milk\nBuy milk\nClosing");
    const save = await page.capture("Intro\nBuy milk\nClosing now", "a");
    await page.type("Intro\nBuy milk\nClosing now");
    await page.changeBudget("Buy milk\nClosing", "Buy oat milk\nClosing");
    const saved = await save(await page.proof());
    expect(saved.content).toBe("Intro\nBuy milk\nClosing now");
    expect(saved.outcome).toEqual(setAsideOutcome);
    // The answer can get lost, so the page asks again.
    expect((await save(await page.proof())).outcome).toEqual(saved.outcome);
    expect(await page.history("update-document-set-aside")).toHaveLength(1);
    expect(await page.history()).toContainEqual(
      expect.stringContaining("Buy oat milk"),
    );
  });

  it.each([
    ["without a History row", true],
    ["without a new revision", false],
  ])("keeps a write %s and what a person types", async (_name, counts) => {
    const page = await openPage("Plan\nBudget");
    const first = await page.capture("Plan now\nBudget", "a");
    await page.type("Plan now\nBudget");
    await first();
    const save = await page.capture("Plan now mine\nBudget", "a", 2);
    await getDb()
      .update(schema.documents)
      .set({
        content: "Plan now\nBudget synced",
        ...(counts ? { bodyRevision: 2 } : {}),
      })
      .where(eq(schema.documents.id, page.id));
    await page.type("Plan now mine\nBudget");
    const saved = await save(await page.proof());
    expect(saved.content).toContain("Budget synced");
    expect([saved.content, ...(await page.history())]).toContainEqual(
      expect.stringContaining("mine"),
    );
  });

  it("doesn't bring back an agent's word a tab deleted in a save without proof", async () => {
    const page = await openPage("Plan\nBudget");
    const saved = await page.changeBudget("Plan", "Plan red");
    expect(await page.propose(saved.content)).toMatchObject({
      status: "adopted",
    });
    const deleted = await page.capture("Plan\nBudget", "a");
    const next = await page.capture("Plan\nBudget mine", "a", 2);
    await page.type("Plan\nBudget mine");
    await deleted();
    expect((await next(await page.proof())).content).toBe("Plan\nBudget mine");
  });

  it("saves and takes bodies in for an older page as before", async () => {
    const page = await openPage("Plan\nBudget");
    const tracker = {
      ...createAuthoredContentBase(),
      base: (saved: { revision?: string; content: string }) => saved,
    };
    const save = await page.capture(
      "Plan mine\nBudget",
      "a",
      1,
      tracker,
      OWNER,
      true,
    );
    await page.type("Plan mine\nBudget");
    await page.changeBudget();
    expect(await save()).toEqual({
      revision: expect.stringMatching(/^body:2:/),
      content: "Plan mine\nBudget approved",
      outcome: { status: "applied" },
    });
    // It takes in what the page proposes, even over newer typing.
    await page.type("Plan mine and more\nBudget");
    expect(
      await page.propose("Plan mine\nBudget approved", null),
    ).toMatchObject({ status: "adopted" });
    expect(await page.shown()).toBe("Plan mine\nBudget approved");
    expect(await page.history("collab-before-adopt")).toEqual([
      "Plan mine and more\nBudget",
    ]);
  });

  it.each([
    ["deleted a line and typed", "Plan typed"],
    ["emptied the page and typed", "typed"],
  ])(
    "keeps in History, once, what a dead tab that %s had, when an older page opens",
    async (_case, left) => {
      const page = await openPage("Plan\nBudget");
      await page.type(left);
      const saved = await page.changeBudget();
      for (let open = 0; open < 2; open += 1) {
        expect(await page.propose(saved.content, null)).toMatchObject({
          adoptedBody: saved.content,
        });
      }
      expect(await page.shown()).toBe(saved.content);
      expect(await page.history("collab-before-adopt")).toEqual([left]);
    },
  );

  it("keeps nothing extra when an older page takes in only an agent's change", async () => {
    const page = await openPage("Plan\nBudget");
    const saved = await page.changeBudget();
    expect(await page.propose(saved.content, null)).toMatchObject({
      status: "adopted",
    });
    expect(await page.history("collab-before-adopt")).toEqual([]);
  });

  it("saves when the proof is too long to check", async () => {
    const page = await openPage("Plan\nBudget");
    await page.changeBudget();
    const save = await page.capture("Plan mine\nBudget", "a");
    expect((await save("A".repeat(4_000_004))).content).toBe(
      "Plan mine\nBudget approved",
    );
  });

  it("doesn't save an empty live copy over what a tab shows", async () => {
    const page = await openPage("Plan\nBudget");
    await page.changeBudget();
    const save = await page.capture("Plan mine\nBudget", "a");
    await page.type("");
    expect((await save(await page.proof())).content).toBe(
      "Plan mine\nBudget approved",
    );
  });

  it("takes an agent's change into an open page after someone typed a letter and removed it", async () => {
    const page = await openPage("Intro\nBudget\nClosing");
    await page.changeBudget();
    await page.type("Intro\nBudget\nClosing x");
    await page.type("Intro\nBudget\nClosing");
    const saved = await page.read();
    expect(await page.propose(saved.content)).toMatchObject({
      status: "adopted",
    });
    expect(await page.shown()).toBe("Intro\nBudget approved\nClosing");
  });

  it("doesn't take a proof the live copy doesn't hold", async () => {
    const page = await openPage("Plan\nBudget");
    await page.changeBudget();
    const save = await page.capture("Plan mine\nBudget", "a");
    const ahead = await page.open();
    ahead.getXmlFragment("default").delete(1, 1);
    const proof = Buffer.from(Y.encodeStateAsUpdate(ahead)).toString("base64");
    ahead.destroy();
    expect((await save(proof)).content).toBe("Plan mine\nBudget approved");
  });

  it("merges as before when the proof can't be read", async () => {
    const page = await openPage("Plan\nBudget");
    await page.changeBudget();
    const save = await page.capture("Plan mine\nBudget", "a");
    expect((await save("AAAA////")).content).toBe("Plan mine\nBudget approved");
  });

  it("never counts an agent's write as taken in because a tab proved its typing", async () => {
    const page = await openPage("Plan\nBudget");
    const save = await page.capture("Plan mine\nBudget", "a");
    const next = await page.capture("Plan mine more\nBudget", "a", 2);
    await page.type("Plan mine\nBudget");
    await save(await page.proof());
    await page.changeBudget();
    await page.type("Plan mine more\nBudget");
    expect((await next(await page.proof())).content).toBe(
      "Plan mine more\nBudget approved",
    );
  });

  it("doesn't repeat words saved before saves recorded their proof", async () => {
    const page = await openPage("Plan\nBudget");
    await page.changeBudget();
    for (const [index, word] of ["one", "two", "three"].entries()) {
      const save = await page.capture(`Plan ${word}\nBudget`, `old${index}`);
      await page.type(`Plan ${word}\nBudget`);
      await save();
      await getDb()
        .update(schema.documentBodyIntents)
        .set({ liveSynced: false })
        .where(eq(schema.documentBodyIntents.documentId, page.id));
    }
    const save = await page.capture("Plan three four\nBudget", "new");
    await page.type("Plan three four now\nBudget");
    const { content } = await save(await page.proof());
    for (const word of ["Plan", "three", "four", "Budget", "approved"])
      expect(content.split(word)).toHaveLength(2);
  });

  it("keeps different words typed in two tabs", async () => {
    const page = await openPage("The plan for the launch");
    await page.changeBudget("The plan", "The first plan");
    const first = await page.capture("The plan for the launch mine", "one");
    const second = await page.capture("The plan for the launch theirs", "two");
    await first();
    expect((await second()).content).toBe(
      "The first plan for the launch theirs mine",
    );
  });

  it("keeps a new paragraph once when its writer finishes it after another writer saved", async () => {
    const page = await openPage();
    await page.changeBudget("Plan", "Plan approved");
    const first = await page.capture("Plan\nBudget\nNew", "writer");
    const other = await page.capture("Plan\nBudget theirs", "other");
    const second = await page.capture("Plan\nBudget\nNew line", "writer", 2);
    await first();
    await other();
    expect((await second()).content).toBe(
      "Plan approved\nBudget theirs\nNew line",
    );
  });

  it.each(["Plan now", "Plan now!"])(
    "keeps %s when a word is deleted and typed again during a save",
    async (retyped) => {
      const page = await openPage("Plan now");
      const remove = await page.capture("Plan", "writer");
      const restore = await page.capture(retyped, "writer", 2);
      expect((await remove()).content).toBe("Plan");
      expect((await restore()).content).toBe(retyped);
    },
  );

  it("does not bring back the writer's replaced words when a keepalive arrives last", async () => {
    const page = await openPage("Plan");
    const late = await page.capture("Plan tomorrow", "writer");
    const latest = await page.capture("Plan today", "writer", 2);
    expect((await latest()).content).toBe("Plan today");
    expect((await late()).content).toBe("Plan today");
  });

  it("keeps a replacement typed while the previous save is in flight", async () => {
    const page = await openPage();
    await page.changeBudget();
    const first = await page.capture("Plan\nBudget today", "writer");
    const second = await page.capture("Plan\nBudget tomorrow", "writer", 2);
    expect((await first()).content).toBe("Plan\nBudget today approved");
    expect((await second()).content).toBe("Plan\nBudget tomorrow approved");
  });

  it("includes each of two outside edits in a save captured on the original marker", async () => {
    const page = await openPage("Plan\nBudget\nSchedule");
    const saved = await page.changeBudget();
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocumentAction.run(
        {
          id: page.id,
          baseRevision: saved.revision,
          idempotencyKey: nextId("schedule"),
          contextModeOverride: "off",
          edits: [{ find: "Schedule", replace: "Schedule confirmed" }],
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const deliver = await page.capture("Plan today\nBudget\nSchedule", "early");
    expect(await page.propose((await page.read()).content)).toMatchObject({
      status: "adopted",
    });
    expect((await deliver()).content).toBe(
      "Plan today\nBudget approved\nSchedule confirmed",
    );
  });
});
