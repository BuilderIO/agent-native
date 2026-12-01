import {
  actionCallIntent,
  preparedCallNeedsApproval,
} from "@agent-native/core/action";
import { describe, expect, it } from "vitest";

import { mcpToolInputSchema } from "../../../packages/core/src/mcp/tool-input-schema.js";
import {
  MAX_MIGRATION_PLAN_BYTES,
  MAX_MIGRATION_ROWS,
} from "./_content-database-row-migration.js";
import {
  DATABASE_ROW_PATCH_LIMIT,
  rowPatchReceiptLocator,
} from "./_database-row-mutation.js";
import addComment from "./add-comment.js";
import addContentDatabaseSourceFieldProperty from "./add-content-database-source-field-property.js";
import addDatabaseItem from "./add-database-item.js";
import addGitHubPullRequests from "./add-github-pull-requests.js";
import addMailNote from "./add-mail-note.js";
import clearContentFormDraft from "./clear-content-form-draft.js";
import configureContentForm from "./configure-content-form.js";
import configureDocumentProperty from "./configure-document-property.js";
import connectNotionStatus from "./connect-notion-status.js";
import createContentDatabase from "./create-content-database.js";
import createDocument from "./create-document.js";
import createGitHubCollection from "./create-github-collection.js";
import createGitHubPullRequestCollection from "./create-github-pull-request-collection.js";
import deleteContentDatabase from "./delete-content-database.js";
import deleteDocument from "./delete-document.js";
import describeContentDatabase from "./describe-content-database.js";
import editDocument from "./edit-document.js";
import executeContentTrashPurge from "./execute-content-trash-purge.js";
import getBlocksFieldWordCount from "./get-blocks-field-word-count.js";
import getContentDatabaseSource from "./get-content-database-source.js";
import getContentDatabase from "./get-content-database.js";
import { resolveContentDatabaseReadLimit } from "./get-content-database.js";
import getContentFormDraft from "./get-content-form-draft.js";
import getContentFormLocation from "./get-content-form-location.js";
import getContentFormSettings from "./get-content-form-settings.js";
import getContentForm from "./get-content-form.js";
import getDocumentHistoryChange from "./get-document-history-change.js";
import getDocumentHistoryCheckpoint from "./get-document-history-checkpoint.js";
import getDocument from "./get-document.js";
import getMailNote from "./get-mail-note.js";
import linkGitHubFolder from "./link-github-folder.js";
import listComments from "./list-comments.js";
import listContentDatabaseBlocks from "./list-content-database-blocks.js";
import listContentDatabaseComments from "./list-content-database-comments.js";
import listContentDatabases from "./list-content-databases.js";
import listContentSpaces from "./list-content-spaces.js";
import listContentTrash from "./list-content-trash.js";
import listDocumentHistoryCheckpoints from "./list-document-history-checkpoints.js";
import listDocumentHistory from "./list-document-history.js";
import listDocuments from "./list-documents.js";
import listTrashedContentDatabases from "./list-trashed-content-databases.js";
import manageContentDatabaseMigration from "./manage-content-database-migration.js";
import migrateContentDatabaseRows from "./migrate-content-database-rows.js";
import navigate from "./navigate.js";
import patchDatabaseItems from "./patch-database-items.js";
import permanentlyDeleteDocument from "./permanently-delete-document.js";
import pullDocument from "./pull-document.js";
import readComposerSource from "./read-composer-source.js";
import readDocumentFile from "./read-document-file.js";
import refreshList from "./refresh-list.js";
import restoreContentDatabase from "./restore-content-database.js";
import restoreDocument from "./restore-document.js";
import saveContentFormDraft from "./save-content-form-draft.js";
import searchContentDatabaseRows from "./search-content-database-rows.js";
import searchDocuments from "./search-documents.js";
import setDocumentProperty from "./set-document-property.js";
import shareLocalFileDocument from "./share-local-file-document.js";
import showContentFormAnswers from "./show-content-form-answers.js";
import submitContentForm from "./submit-content-form.js";
import syncGitHubFolder from "./sync-github-folder.js";
import undoDocumentChange from "./undo-document-change.js";
import updateComment from "./update-comment.js";
import updateContentDatabaseView from "./update-content-database-view.js";
import updateDatabaseItem from "./update-database-item.js";
import updateDatabaseItems from "./update-database-items.js";
import updateDocument from "./update-document.js";
import upsertDatabaseItemByKey from "./upsert-database-item-by-key.js";
import viewScreen from "./view-screen.js";

describe("Content action-owned agent catalogs", () => {
  const directMcpActions = {
    "share-local-file-document": shareLocalFileDocument,
    "create-content-database": createContentDatabase,
    "configure-document-property": configureDocumentProperty,
    "update-content-database-view": updateContentDatabaseView,
    "list-content-spaces": listContentSpaces,
    "get-content-database-source": getContentDatabaseSource,
    "delete-content-database": deleteContentDatabase,
    "restore-content-database": restoreContentDatabase,
    "list-trashed-content-databases": listTrashedContentDatabases,
    "delete-document": deleteDocument,
    "restore-document": restoreDocument,
    "list-content-trash": listContentTrash,
    "list-documents": listDocuments,
    "search-documents": searchDocuments,
    "get-document": getDocument,
    "get-blocks-field-word-count": getBlocksFieldWordCount,
    "list-content-database-blocks": listContentDatabaseBlocks,
    "set-document-property": setDocumentProperty,
    "pull-document": pullDocument,
    "create-document": createDocument,
    "edit-document": editDocument,
    "update-document": updateDocument,
    "list-document-history": listDocumentHistory,
    "list-document-history-checkpoints": listDocumentHistoryCheckpoints,
    "get-document-history-checkpoint": getDocumentHistoryCheckpoint,
    "get-document-history-change": getDocumentHistoryChange,
    "undo-document-change": undoDocumentChange,
    "list-comments": listComments,
    "list-content-database-comments": listContentDatabaseComments,
    "add-comment": addComment,
    "update-comment": updateComment,
    "list-content-databases": listContentDatabases,
    "describe-content-database": describeContentDatabase,
    "get-content-database": getContentDatabase,
    "add-database-item": addDatabaseItem,
    "update-database-item": updateDatabaseItem,
    "update-database-items": updateDatabaseItems,
    "patch-database-items": patchDatabaseItems,
    "upsert-database-item-by-key": upsertDatabaseItemByKey,
    "migrate-content-database-rows": migrateContentDatabaseRows,
    "link-github-folder": linkGitHubFolder,
    "create-github-collection": createGitHubCollection,
    "sync-github-folder": syncGitHubFolder,
    "create-github-pull-request-collection": createGitHubPullRequestCollection,
    "add-github-pull-requests": addGitHubPullRequests,
    "read-composer-source": readComposerSource,
    "read-document-file": readDocumentFile,
    "get-mail-note": getMailNote,
    "add-mail-note": addMailNote,
    "get-content-form": getContentForm,
    "submit-content-form": submitContentForm,
  };

  const deferredDatabaseActions = {
    "add-content-database-source-field-property":
      addContentDatabaseSourceFieldProperty,
    "manage-content-database-migration": manageContentDatabaseMigration,
  };

  it("requires approval for outside calls while preserving ordinary in-app tools", async () => {
    const call = await actionCallIntent(shareLocalFileDocument, {
      id: "local-file-test",
    });
    if (!call.valid) throw call.error;
    for (const [ctx, expected] of [
      [{ caller: "frontend" }, false],
      [{ caller: "tool" }, false],
      [{ caller: "http" }, true],
      [{ caller: "cli" }, true],
      [{ caller: "mcp-widget" }, true],
      [{ caller: "mcp-widget-write" }, true],
      [{ caller: "automation" }, true],
      [{ caller: "mcp" }, true],
      [{ caller: "webmcp" }, true],
      [{ caller: "a2a" }, true],
      [{ caller: "tool", networkProtocol: "mcp" }, true],
      [{ caller: "tool", networkProtocol: "a2a" }, true],
      [{ caller: "tool", networkProtocol: "provider-api" }, true],
      [
        {
          caller: "tool",
          automation: {
            triggerId: "trigger-test",
            triggerName: "Test automation",
            policyId: "policy-test",
          },
        },
        true,
      ],
    ] as const) {
      expect(
        await preparedCallNeedsApproval(shareLocalFileDocument, call, ctx),
        JSON.stringify(ctx),
      ).toBe(expected);
    }
  });

  it("owns compact MCP membership beside each directly callable action", () => {
    for (const action of Object.values(directMcpActions)) {
      expect(action.mcpTool).toBe(true);
      expect(action.tool.description.length).toBeGreaterThan(80);
    }
  });

  it("serves agents one read-and-submit pair for every form, answerable without a session", () => {
    expect(getContentForm.readOnly).toBe(true);
    expect(submitContentForm.readOnly).not.toBe(true);
    expect(getContentForm.requiresAuth).toBe(false);
    expect(submitContentForm.requiresAuth).toBe(false);
    expect(getContentForm.tool.description).toContain("submit-content-form");
    expect(submitContentForm.tool.description).toContain("get-content-form");
    expect(submitContentForm.audit).toEqual({ enabled: false });

    const readInput = mcpToolInputSchema(
      "get-content-form",
      getContentForm.tool.parameters,
    );
    expect(readInput.required).toEqual(["link"]);
    const submitInput = mcpToolInputSchema(
      "submit-content-form",
      submitContentForm.tool.parameters,
    );
    expect(submitInput.required).toEqual(
      expect.arrayContaining(["link", "idempotencyKey", "answers"]),
    );
    expect(
      submitContentForm.schema.safeParse({
        link: "https://content.example/form/abc",
        idempotencyKey: "too-short",
        answers: [],
      }).success,
    ).toBe(false);

    expect(configureContentForm.mcpTool).toBe("search");
    expect(getContentFormSettings.mcpTool).toBe("search");
    expect(getContentFormLocation.mcpTool).toBe("search");
    expect(showContentFormAnswers.mcpTool).toBe("search");
    for (const draftAction of [
      saveContentFormDraft,
      getContentFormDraft,
      clearContentFormDraft,
    ]) {
      expect(draftAction.agentTool).toBe(false);
      expect(draftAction.mcpTool).not.toBe(true);
    }
  });

  it("publishes no change marker for a link submit or a draft, which would name the sender", () => {
    for (const linkWrite of [
      submitContentForm,
      saveContentFormDraft,
      clearContentFormDraft,
    ]) {
      expect(linkWrite.changeEvents).toBe(false);
    }
  });

  it("classifies shareable local-file copies as disclosure-capable writes", () => {
    expect(shareLocalFileDocument.mcpAnnotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: true,
    });
  });

  it("returns migration receipts as structured MCP content", () => {
    expect(migrateContentDatabaseRows.mcpApp?.structuredContent).toBe(true);
  });

  it("flattens Content's composed MCP input schemas into object roots every provider accepts", () => {
    const migrationParameters = migrateContentDatabaseRows.tool.parameters;
    const batchParameters = updateDatabaseItems.tool.parameters;
    const migrationInputSchema = mcpToolInputSchema(
      "migrate-content-database-rows",
      migrationParameters,
    );
    const batchInputSchema = mcpToolInputSchema(
      "update-database-items",
      batchParameters,
    );

    expect(migrationParameters?.anyOf).toBeDefined();
    expect(migrationInputSchema.type).toBe("object");
    expect(migrationInputSchema).not.toHaveProperty("anyOf");
    expect(migrationInputSchema.properties).toEqual(
      expect.objectContaining({
        phase: {
          anyOf: expect.arrayContaining([
            expect.objectContaining({ enum: ["validate"] }),
            expect.objectContaining({ enum: ["verify"] }),
          ]),
        },
        plan: expect.anything(),
        databaseId: expect.anything(),
        idempotencyKey: expect.anything(),
        expectedPostDigest: expect.anything(),
      }),
    );
    expect(migrationInputSchema.required).toEqual(["phase"]);
    expect(migrationInputSchema.description).toContain(
      'phase="validate": requires plan',
    );
    expect(migrationInputSchema.description).toContain(
      'phase="verify": requires databaseId, idempotencyKey, expectedPostDigest',
    );

    expect(batchParameters?.allOf).toBeDefined();
    expect(batchInputSchema.type).toBe("object");
    expect(batchInputSchema).not.toHaveProperty("allOf");
    expect(batchInputSchema.properties).toEqual(
      expect.objectContaining({
        databaseId: expect.anything(),
        propertyId: expect.anything(),
        value: expect.anything(),
      }),
    );
    expect(batchInputSchema.required).toEqual(
      expect.arrayContaining(["propertyId", "value"]),
    );
  });

  it("retains Content action validation for composed MCP input schemas", () => {
    expect(
      migrateContentDatabaseRows.schema.safeParse({
        phase: "verify",
        databaseId: "database_1",
        idempotencyKey: "migration_1",
        expectedPostDigest: "digest_1",
      }).success,
    ).toBe(true);
    expect(
      migrateContentDatabaseRows.schema.safeParse({
        phase: "verify",
        databaseId: "database_1",
        idempotencyKey: "migration_1",
      }).success,
    ).toBe(false);
    expect(
      migrateContentDatabaseRows.schema.safeParse({ phase: "unknown" }).success,
    ).toBe(false);
    expect(migrateContentDatabaseRows.schema.safeParse("verify").success).toBe(
      false,
    );

    expect(
      updateDatabaseItems.schema.safeParse({
        databaseId: "database_1",
        itemIds: ["item_1"],
        propertyId: "property_1",
        value: { nested: ["unchanged JSON"] },
      }).success,
    ).toBe(true);
    expect(
      updateDatabaseItems.schema.safeParse({
        databaseId: "database_1",
        propertyId: "property_1",
        value: "missing selection",
      }).success,
    ).toBe(false);
    expect(updateDatabaseItems.schema.safeParse([]).success).toBe(false);
  });

  it("advertises and accepts complete migrations above 100 rows", () => {
    const migrationPlan = {
      databaseId: "database_1",
      databaseDocumentId: "document_1",
      idempotencyKey: "migration_1",
      expectedRowCount: 143,
      propertyDefinitions: [],
      rows: Array.from({ length: 143 }, (_, index) => ({
        itemId: `item_${index}`,
        documentId: `document_${index}`,
        expectedUpdatedAt: "2026-09-14T00:00:00.000Z",
        content: `Row ${index}`,
        propertyValues: [],
        protectedPropertyValues: [],
      })),
      legacyPropertyIds: [],
    };

    expect(
      migrateContentDatabaseRows.schema.safeParse({
        phase: "validate",
        plan: migrationPlan,
      }).success,
    ).toBe(true);
    expect(
      migrateContentDatabaseRows.schema.safeParse({
        phase: "validate",
        plan: {
          ...migrationPlan,
          expectedRowCount: 101,
          rows: migrationPlan.rows.slice(0, 101),
        },
      }).success,
    ).toBe(true);
    expect(
      migrateContentDatabaseRows.schema.safeParse({
        phase: "validate",
        plan: {
          ...migrationPlan,
          expectedRowCount: MAX_MIGRATION_ROWS + 1,
          rows: Array.from({ length: MAX_MIGRATION_ROWS + 1 }, (_, index) => ({
            ...migrationPlan.rows[0],
            itemId: `oversized_item_${index}`,
            documentId: `oversized_document_${index}`,
          })),
        },
      }).success,
    ).toBe(false);
    const oversizedPlan = migrateContentDatabaseRows.schema.safeParse({
      phase: "validate",
      plan: {
        ...migrationPlan,
        rows: [
          {
            ...migrationPlan.rows[0],
            content: "x".repeat(MAX_MIGRATION_PLAN_BYTES),
          },
        ],
        expectedRowCount: 1,
      },
    });
    expect(oversizedPlan.success).toBe(false);
    if (!oversizedPlan.success)
      expect(oversizedPlan.error.issues[0]?.message).toContain(
        `${MAX_MIGRATION_PLAN_BYTES} bytes`,
      );

    const validateVariant =
      migrateContentDatabaseRows.tool.parameters?.anyOf?.find(
        (variant: any) => variant.properties?.phase?.const === "validate",
      ) as any;
    expect(
      validateVariant.properties.plan.properties.expectedRowCount.maximum,
    ).toBe(MAX_MIGRATION_ROWS);
    expect(validateVariant.properties.plan.properties.rows.maxItems).toBe(
      MAX_MIGRATION_ROWS,
    );
  });

  it("advertises distinct per-row patches up to the batch limit", () => {
    const envelope = {
      target: {
        spaceId: "space_1",
        databaseId: "database_1",
        databaseDocumentId: "document_database_1",
      },
      expectedSchemaRevision: "schema_1",
      idempotencyKey: "rank_refresh_1",
    };
    const row = (index: number) => ({
      itemId: `item_${index}`,
      documentId: `document_${index}`,
      expectedRowRevision: `revision_${index}`,
      propertyEntries: [
        { propertyId: "rank", propertyType: "number", value: index + 1 },
      ],
    });
    const rows = Array.from({ length: DATABASE_ROW_PATCH_LIMIT }, (_, index) =>
      row(index),
    );

    expect(
      patchDatabaseItems.schema.safeParse({ ...envelope, rows }).success,
    ).toBe(true);
    expect(
      patchDatabaseItems.schema.safeParse({
        ...envelope,
        rows: [...rows, row(DATABASE_ROW_PATCH_LIMIT)],
      }).success,
    ).toBe(false);
    expect(
      patchDatabaseItems.schema.safeParse({ ...envelope, rows: [] }).success,
    ).toBe(false);

    const parameters = patchDatabaseItems.tool.parameters as any;
    expect(parameters.properties.rows.maxItems).toBe(DATABASE_ROW_PATCH_LIMIT);
    expect(parameters.properties.rows.items.properties).not.toHaveProperty(
      "propertyValues",
    );
    expect(parameters.properties.target.properties).toHaveProperty(
      "authorityScope",
    );
    expect(parameters.properties.target.required).not.toContain(
      "authorityScope",
    );
    expect(patchDatabaseItems.tool.description).toContain("atomic");
    expect(updateDatabaseItems.tool.description).toContain(
      "patch-database-items",
    );
  });

  it("advertises an MCP output contract on every code-mode pilot action", () => {
    for (const action of [
      getDocument,
      getContentDatabase,
      listContentDatabases,
      searchDocuments,
      searchContentDatabaseRows,
      patchDatabaseItems,
    ]) {
      expect(action.mcpOutputContract?.response).toBeDefined();
    }
  });

  it("opens only the code-mode pilot to scripts, with the row patch as its one write", () => {
    const scriptable = Object.fromEntries(
      Object.entries({
        ...directMcpActions,
        ...deferredDatabaseActions,
        "search-content-database-rows": searchContentDatabaseRows,
      })
        .filter(([, action]) => action.mcpScript !== undefined)
        .map(([name, action]) => [name, action.mcpScript]),
    );
    expect(scriptable).toEqual({
      "get-document": "read",
      "get-content-database": "read",
      "list-content-databases": "read",
      "search-documents": "read",
      "search-content-database-rows": "read",
      "patch-database-items": "write",
    });
  });

  it("bounds a scripted row patch by its rows and locates its receipt by its key", () => {
    const args = patchDatabaseItems.schema.parse({
      target: {
        spaceId: "space_1",
        databaseId: "database_1",
        databaseDocumentId: "document_database_1",
      },
      expectedSchemaRevision: "schema_1",
      idempotencyKey: "rank_refresh_1",
      rows: [1, 2, 3].map((index) => ({
        itemId: `item_${index}`,
        documentId: `document_${index}`,
        expectedRowRevision: `revision_${index}`,
        propertyEntries: [
          { propertyId: "rank", propertyType: "number", value: index },
        ],
      })),
    });
    const contract = patchDatabaseItems.mcpScriptWrite;

    expect(contract?.rowBound(args)).toBe(3);
    expect(contract?.receiptLocator(args)).toEqual(
      rowPatchReceiptLocator(args),
    );
    expect(contract?.receiptLocator(args)).toMatchObject({
      scope: "database_1",
      idempotencyKey: "rank_refresh_1",
    });
    expect(contract?.destructive).toBe(true);
  });

  it("keeps source composition and destructive migration actions out of compact MCP discovery", () => {
    for (const action of Object.values(deferredDatabaseActions)) {
      expect(action.mcpTool).not.toBe(true);
    }
  });

  it("keeps external Trash recoverable and permanent deletion off MCP", () => {
    for (const action of [
      permanentlyDeleteDocument,
      executeContentTrashPurge,
    ]) {
      expect(action.mcpTool).not.toBe(true);
    }
    expect(deleteDocument.mcpAnnotations?.destructiveHint).toBe(true);
    expect(deleteContentDatabase.mcpAnnotations?.destructiveHint).toBe(true);
    expect(deleteDocument.tool.parameters?.required).toEqual(
      expect.arrayContaining(["id", "expectedUpdatedAt", "idempotencyKey"]),
    );
    expect(restoreDocument.tool.parameters?.required).toEqual(
      expect.arrayContaining(["id", "expectedTrashedAt", "idempotencyKey"]),
    );
  });

  it("gives external agents pull-document as a write, since it saves an open editor first", () => {
    expect(pullDocument.mcpAnnotations?.readOnlyHint).toBe(false);
    expect(pullDocument.publicAgent?.readOnly).toBe(false);
    expect(getBlocksFieldWordCount.mcpAnnotations?.readOnlyHint).toBe(false);
    expect(getBlocksFieldWordCount.publicAgent?.readOnly).toBe(false);
  });

  it("classifies direct comment reads and writes for MCP authorization", () => {
    expect(listComments.readOnly).toBe(true);
    expect(addComment.readOnly).not.toBe(true);
    expect(updateComment.readOnly).not.toBe(true);
  });

  it("describes the identifiers required for safe comment-thread mutations", () => {
    expect(addComment.tool.description).toContain("threadId");
    expect(addComment.tool.description).toContain("both threadId and parentId");
    expect(updateComment.tool.description).toContain("exact");
    expect(updateComment.tool.description).toContain("mismatched pair");

    const addProperties = addComment.tool.parameters?.properties;
    const updateProperties = updateComment.tool.parameters?.properties;
    expect(listComments.tool.parameters?.required).toContain("documentId");
    expect(addComment.tool.parameters?.required).toEqual(
      expect.arrayContaining(["documentId", "content"]),
    );
    expect(addProperties?.documentId?.description).toBe("Document ID");
    expect(addProperties?.authorName).toBeUndefined();
    expect(addProperties?.threadId?.description).toContain("parentId");
    expect(updateProperties?.id?.description).toBe("Comment ID");
    expect(updateProperties?.documentId?.description).toBe("Document ID");
    expect(updateComment.tool.description).toContain(
      "calls without a mutation fail",
    );
  });

  it("describes a fresh, identifier-safe database read-to-write handoff", () => {
    expect(getContentDatabase.tool.description).toContain("mutation target");
    expect(getContentDatabase.tool.description).toContain(
      "membership id as itemId",
    );
    expect(getContentDatabase.tool.description).toContain(
      "document.id as documentId",
    );
    expect(getContentDatabase.tool.description).toContain(
      "rowRevision as expectedRowRevision",
    );
    expect(getContentDatabase.tool.parameters?.properties?.limit?.default).toBe(
      100,
    );
    expect(
      getContentDatabase.tool.parameters?.properties?.limit?.description,
    ).toContain("Paginate");

    const updateProperties = updateDatabaseItem.tool.parameters?.properties;
    expect(updateProperties?.itemId?.description).toContain(
      "never use the row page document ID",
    );
    expect(updateProperties?.documentId?.description).toContain(
      "distinct from itemId",
    );
    expect(updateDatabaseItem.tool.description).toContain("fresh schema");
    expect(updateDatabaseItem.tool.description).toContain(
      "preserves omitted properties",
    );
    expect(addDatabaseItem.tool.description).toContain("fresh idempotency key");
    expect(upsertDatabaseItemByKey.tool.description).toContain(
      "expectedRowRevision null only to assert the key is absent",
    );
  });

  it("bounds agent reads without truncating the unpaginated frontend", () => {
    expect(resolveContentDatabaseReadLimit(undefined, "mcp")).toBe(100);
    expect(resolveContentDatabaseReadLimit(undefined, "tool")).toBe(100);
    expect(resolveContentDatabaseReadLimit(undefined, "frontend")).toBe(
      undefined,
    );
    expect(resolveContentDatabaseReadLimit(25, "frontend")).toBe(25);
  });

  it("keeps the existing Content starter surface action-owned", () => {
    const eagerActions = [
      viewScreen,
      listDocuments,
      searchDocuments,
      getDocument,
      createDocument,
      editDocument,
      updateDocument,
      addComment,
      listComments,
      refreshList,
      navigate,
      connectNotionStatus,
    ];

    for (const action of eagerActions) {
      expect(action.deferLoading).toBe(false);
    }
  });

  it("gives direct document writes agent-readable selection and input guidance", () => {
    expect(createDocument.tool.description).toContain("Create and persist");
    expect(createDocument.tool.description).toContain("edit-document");
    expect(editDocument.tool.description).toContain(
      "initialize a literally empty body",
    );
    expect(editDocument.tool.description).toContain("match exactly");
    expect(updateDocument.tool.description).toContain(
      "Agents must use get-document followed by edit-document",
    );

    const createProperties = createDocument.tool.parameters?.properties;
    const editProperties = editDocument.tool.parameters?.properties;
    expect(createProperties?.content?.description).toContain("Markdown");
    expect(createProperties?.parentId?.description).toContain("root page");
    expect(editProperties?.find?.description).toContain("Exact");
    expect(editProperties?.edits?.description).toContain(
      "snapshot-stable batch",
    );
    expect(editProperties?.initializeContent?.description).toContain(
      "literally empty document body",
    );
    expect(editProperties?.initializeContent?.minLength).toBe(1);
    expect(editDocument.tool.parameters?.required).toEqual(
      expect.arrayContaining(["id", "baseRevision", "idempotencyKey"]),
    );
    expect(editProperties?.baseRevision?.description).toContain("get-document");
    expect(editProperties?.idempotencyKey?.description).toContain("stable key");
  });

  it("lets agents chain document writes from their receipts without a readback", () => {
    // create-document and edit-document already return the saved revision, and
    // an applied edit's receipt is read back inside its transaction, so their
    // guidance must not send agents to get-document after a successful write.
    expect(createDocument.tool.description).not.toContain(
      "for subsequent get-document",
    );
    expect(createDocument.tool.description).toContain(
      "pass that revision to edit-document as baseRevision",
    );
    expect(editDocument.tool.description).not.toContain(
      "First call get-document",
    );
    expect(editDocument.tool.description).toContain(
      "an applied receipt needs no readback",
    );
    const baseRevision =
      editDocument.tool.parameters?.properties?.baseRevision?.description;
    expect(baseRevision).toContain("create-document");
    expect(baseRevision).toContain("receipt.revisions.after");
    expect(baseRevision).toContain("don't call get-document to check the edit");
  });
});
