import { ActionContractError } from "@agent-native/core";
import { defineAction, type ActionRunContext } from "@agent-native/core/action";
import type { DbExec } from "@agent-native/core/db";
import {
  assertAccess,
  currentAccess,
  ROLE_RANK,
} from "@agent-native/core/sharing";
import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { syncAnalyticsChartCitations } from "../server/lib/analytics-chart-citations.js";
import {
  enqueuePropertyChangeRuleRuns,
  scheduleContentRuleRuns,
} from "../server/lib/content-rule-outbox.js";
import { documentAttributionActor } from "../server/lib/document-attribution.js";
import { lockLegacyBodyWrites } from "../server/lib/document-body-revision.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import {
  documentRevisionToken,
  parseDocumentRevisionToken,
} from "../server/lib/document-revision.js";
import { firstRow } from "../server/lib/first-row.js";
import { assertInteractiveHtmlBlocks } from "../server/lib/interactive-html-blocks.js";
import { isLiveBodyWriterPage } from "../server/lib/live-body-writer.js";
import { syncPageLinks } from "../server/lib/page-links.js";
import { syncPrivateMediaReferences } from "../server/lib/private-media-references.js";
import { assertNoNewlySharedVideoIds } from "../server/lib/video-block-ids.js";
import { CONTENT_LIVE_COPY_EDITS } from "../server/live-copy/binding.js";
import { drizzleOverExec } from "../server/live-copy/exec-db.js";
import {
  editContentLiveCopy,
  liveCopyBaseChanged,
  liveCopyWriteLeftPath,
  unrepresentableBodyError,
} from "../server/live-copy/write.js";
import {
  blocksStorageTarget,
  isBlockedByProperty,
  isBlockingProperty,
  isBlocksPropertyType,
  isComputedPropertyType,
  normalizePropertyValue,
  parsePropertyOptions,
  parsePropertyValue,
  serializePropertyValue,
  type DocumentPropertyType,
} from "../shared/properties.js";
import {
  BlocksFieldRevisionConflictError,
  lockPrimaryBlocksFields,
  persistBlocksFieldIdentity,
  readBlocksFieldIdentity,
} from "./_blocks-field-identity.js";
import {
  assertPropertyWritableByRowMutation,
  writeStoredBlocksField,
} from "./_blocks-field-write.js";
import {
  assertBlocksFieldNotFrozen,
  columnRuleDefinitions,
  keysAFreezeRule,
} from "./_column-rules.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import { resolveContentDocumentAccess } from "./_content-document-access.js";
import {
  contentChangeActor,
  enqueuePropertyChangeWebhooks,
  scheduleContentWebhookDelivery,
} from "./_content-webhooks.js";
import { lockDatabaseMemberships } from "./_database-membership-lock.js";
import { assertAgentsMayEditPageText } from "./_document-agent-lock.js";
import { assertEditableDocument } from "./_document-edit-mutation.js";
import { assertLocalFolderAllowsPageEdit } from "./_document-source.js";
import {
  NFM_CONTAINER_SYNTAX,
  NFM_INTERACTIVE_HTML_SYNTAX,
} from "./_nfm-syntax.js";
import {
  assertPropertyGenerations,
  propertyChangeIdOf,
  propertyChangeIdsFor,
  propertyGenerationsFor,
  readPropertyGenerations,
  readPropertyTombstones,
  readWrittenPropertyChangeIds,
  storedPropertyGenerations,
  type StoredPropertyChangeIds,
} from "./_property-generations.js";
import {
  getDatabaseById,
  listPropertiesForDatabaseDocuments,
  nanoid,
  normalizedValueJson,
} from "./_property-utils.js";
import {
  planBlockingWrite,
  validateRelationWrite,
} from "./_relation-values.js";
import { lockDocumentRows } from "./_row-lock-order.js";

type PropertyDefinitionRow =
  typeof schema.documentPropertyDefinitions.$inferSelect;

async function blockedByDefinitionOf(
  db: ReturnType<typeof getDb>,
  databaseId: string,
): Promise<PropertyDefinitionRow> {
  const definitions: PropertyDefinitionRow[] = await db
    .select()
    .from(schema.documentPropertyDefinitions)
    .where(eq(schema.documentPropertyDefinitions.databaseId, databaseId));
  const blockedBy = definitions.find((definition) =>
    isBlockedByProperty({
      type: definition.type,
      options: parsePropertyOptions(definition.optionsJson),
    }),
  );
  if (!blockedBy) {
    throw new ActionContractError(
      "This collection has no Blocked by column, so Blocking has nothing to change. Turn on Dependencies first.",
      { errorCode: "DEPENDENCY_BLOCKED_BY_MISSING", statusCode: 400 },
    );
  }
  return blockedBy;
}

async function assertDependencyRowEditable(documentId: string) {
  const rowAccess = await resolveContentDocumentAccess(documentId);
  if (!rowAccess || ROLE_RANK[rowAccess.role] < ROLE_RANK.editor) {
    throw new ActionContractError(
      "You can't edit one of the rows this would change.",
      {
        errorCode: "DEPENDENCY_ROW_NOT_EDITABLE",
        details: { documentId },
        statusCode: 403,
      },
    );
  }
}

function assertPageRevision(
  baseRevision: string,
  page: { content: string; bodyRevision: number },
) {
  const currentRevision = documentRevisionToken(
    page.bodyRevision,
    page.content,
  );
  if (baseRevision !== currentRevision) {
    throw new ActionContractError(
      "The page changed after it was read. Read it again and retry.",
      {
        errorCode: "DOCUMENT_REVISION_CONFLICT",
        details: { currentRevision },
        statusCode: 409,
      },
    );
  }
}

/**
 * Writes a primary Blocks value, which is the page's body, to a switched page
 * through its live copy, as edit-document does; the live copy's commit keeps
 * the identity of every primary Blocks field the page has. Returns the body
 * the commit stored, which the live copy writes in its own canonical form.
 * False when the page isn't switched or left its live copy before anything
 * committed.
 */
async function setPrimaryBlocksThroughLiveCopy(args: {
  ctx: ActionRunContext | undefined;
  documentId: string;
  databaseId: string;
  definition: typeof schema.documentPropertyDefinitions.$inferSelect;
  propertyId: string;
  content: string;
  expectedRevision: number | undefined;
  baseRevision: string | undefined;
}): Promise<string | false> {
  if (!(await isLiveBodyWriterPage(args.documentId))) return false;
  const { baseRevision } = args;
  // guard:allow-unscoped — the caller's editor access was checked above.
  const rows = await getDb()
    .select({
      content: schema.documents.content,
      bodyRevision: schema.documents.bodyRevision,
    })
    .from(schema.documents)
    .where(eq(schema.documents.id, args.documentId));
  const current = firstRow(rows);
  if (!current) {
    throw new ActionContractError(`Document "${args.documentId}" not found`, {
      errorCode: "DOCUMENT_NOT_FOUND",
      statusCode: 404,
    });
  }
  assertNoNewlySharedVideoIds(current.content, args.content);
  assertInteractiveHtmlBlocks(args.ctx, current.content, args.content);
  if (baseRevision !== undefined) assertPageRevision(baseRevision, current);
  if (args.expectedRevision !== undefined) {
    const { revision } = await readBlocksFieldIdentity({
      documentId: args.documentId,
      propertyId: args.propertyId,
      markdown: current.content,
    });
    // The commit checks the revision again under the page lock, so a body
    // that went A→B→A after this read is refused rather than overwritten.
    if (revision !== args.expectedRevision) {
      throw new BlocksFieldRevisionConflictError(
        `Blocks field revision conflict: expected ${args.expectedRevision}, current ${revision}`,
      );
    }
  }
  try {
    const result = await editContentLiveCopy(args.documentId, {
      cause: {
        ctx: args.ctx,
        operation: "set-document-property",
        lockCollections: [args.databaseId],
        // replace-body compares text only, so a body that went A→B→A after
        // the read above still matches it; the page row is locked here.
        ...(baseRevision !== undefined
          ? {
              beforeWrite: async (tx: DbExec) => {
                const locked = firstRow(
                  await drizzleOverExec(tx)
                    .select({
                      content: schema.documents.content,
                      bodyRevision: schema.documents.bodyRevision,
                    })
                    .from(schema.documents)
                    .where(eq(schema.documents.id, args.documentId)),
                );
                if (!locked) {
                  throw new ActionContractError(
                    `Document "${args.documentId}" not found`,
                    { errorCode: "DOCUMENT_NOT_FOUND", statusCode: 404 },
                  );
                }
                assertPageRevision(baseRevision, locked);
              },
            }
          : {}),
        ...(args.expectedRevision !== undefined
          ? {
              expectedBlocksFieldRevision: {
                propertyId: args.propertyId,
                revision: args.expectedRevision,
              },
            }
          : {}),
      },
      edit: CONTENT_LIVE_COPY_EDITS.replaceBody,
      input: { content: args.content, expected: current.content },
      persist: async (tx) => {
        await assertAccess("document", args.documentId, "editor", {
          ...currentAccess(),
          transaction: tx,
        });
        const db = drizzleOverExec(tx);
        // The commit locked this collection, then the page's memberships,
        // before the page. A source-policy change locks the collection first,
        // so both reads hold until this commit ends.
        const primary = await db
          .select({ id: schema.contentDatabases.id })
          .from(schema.contentDatabaseItems)
          .innerJoin(
            schema.contentDatabases,
            eq(
              schema.contentDatabases.id,
              schema.contentDatabaseItems.databaseId,
            ),
          )
          .where(
            and(
              eq(schema.contentDatabaseItems.documentId, args.documentId),
              eq(schema.contentDatabaseItems.databaseId, args.databaseId),
              eq(
                schema.contentDatabases.primaryBlocksPropertyId,
                args.propertyId,
              ),
            ),
          )
          .limit(1);
        if (primary.length === 0) {
          throw new ActionContractError(
            "Primary Blocks membership changed before the operation completed.",
            { errorCode: "DOCUMENT_METADATA_SCOPE_CHANGED", statusCode: 409 },
          );
        }
        await assertPropertyWritableByRowMutation(
          db,
          args.databaseId,
          args.definition,
        );
      },
    });
    return result.text;
  } catch (error) {
    if (liveCopyBaseChanged(error)) {
      // guard:allow-unscoped — the caller's editor access was checked above.
      const page = firstRow(
        await getDb()
          .select({
            content: schema.documents.content,
            bodyRevision: schema.documents.bodyRevision,
          })
          .from(schema.documents)
          .where(eq(schema.documents.id, args.documentId)),
      );
      throw new ActionContractError(
        "The page changed before this value could be written. Read it again and retry.",
        {
          errorCode: "DOCUMENT_REVISION_CONFLICT",
          ...(page
            ? {
                details: {
                  currentRevision: documentRevisionToken(
                    page.bodyRevision,
                    page.content,
                  ),
                },
              }
            : {}),
          statusCode: 409,
        },
      );
    }
    if (liveCopyWriteLeftPath(error)) return false;
    throw unrepresentableBodyError(error) ?? error;
  }
}

export default defineAction({
  description:
    "Set one property value on a Content collection document, including an additional Blocks field. Blocks values are NFM: each line is a block, <br> inserts a hard break, and <empty-block/> preserves an empty paragraph. Plain CommonMark blank lines are not preserved. A collection rule can freeze a Blocks field while the row's status has certain values; a save to it is then refused with COLUMN_RULE_FROZEN; leave a comment on the page instead.",
  mcpTool: true,
  publicAgent: {
    expose: true,
    readOnly: false,
    requiresAuth: true,
    isConsequential: true,
    title: "Set Content Document Property",
    description:
      "Delegate one property update on an existing Content collection document.",
  },
  schema: z.object({
    documentId: z.string().describe("Document ID (required)"),
    databaseId: z
      .string()
      .optional()
      .describe(
        "Collection ID that owns the property; omit only for context-free entry points",
      ),
    propertyId: z.string().describe("Property definition ID"),
    value: z
      .unknown()
      .describe(
        "Value for the property type; Blocks fields take an NFM string: one block per line, <br> for hard breaks, <empty-block/> for empty paragraphs. " +
          `${NFM_CONTAINER_SYNTAX} ${NFM_INTERACTIVE_HTML_SYNTAX}`,
      ),
    expectedBlocksFieldRevision: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe(
        "Expected Blocks field revision from list-content-database-blocks; required for writes to a collection's other Blocks fields from anything other than the app's own UI (agents, CLI, automations, HTTP)",
      ),
    baseRevision: z
      .string()
      .optional()
      .describe(
        "The page's baseRevision from get-document or list-content-database-blocks. A collection's main Blocks field is the page's body, so writes to it from anything other than the app's own UI send this instead of expectedBlocksFieldRevision.",
      ),
    expectedGeneration: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe(
        "Write only if the property's generation still equals this one, from propertyGenerations on get-document or get-content-database. A mismatch writes nothing and fails with PROPERTY_GENERATION_CONFLICT. Not for Blocks fields or a Blocking column.",
      ),
  }),
  changeResource: (input) => documentChangeResource(input.documentId),
  run: async (
    {
      documentId,
      databaseId,
      propertyId,
      value,
      expectedBlocksFieldRevision,
      expectedGeneration,
      baseRevision,
    },
    ctx,
  ) => {
    const db = getDb();
    const [definition] = await db
      .select()
      .from(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.id, propertyId));
    if (!definition) throw new Error(`Property "${propertyId}" not found`);
    if (!definition.databaseId) {
      throw new Error(`Property "${propertyId}" is not attached to a database`);
    }
    if (databaseId && definition.databaseId !== databaseId) {
      throw new Error(`Property "${propertyId}" not found`);
    }
    const database = await getDatabaseById(definition.databaseId);
    if (!database) throw new Error("Document database not found.");
    await assertAccess("document", database.documentId, "editor");
    if (definition.systemRole) {
      throw new Error("System properties are derived and cannot be edited.");
    }
    const access = await resolveContentDocumentAccess(documentId);
    if (!access) throw new Error(`Document "${documentId}" not found`);
    const document = access.resource;
    const [membership] = await db
      .select({ id: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .where(
        and(
          eq(schema.contentDatabaseItems.databaseId, database.id),
          eq(schema.contentDatabaseItems.documentId, documentId),
        ),
      );
    if (!membership) throw new Error("Document is not part of this database.");
    const type = definition.type as DocumentPropertyType;
    if (isComputedPropertyType(type)) {
      throw new Error("Computed properties cannot be edited.");
    }

    const now = new Date().toISOString();

    if (isBlocksPropertyType(type)) {
      assertAgentsMayEditPageText(document, ctx);
      if (expectedGeneration !== undefined) {
        throw new ActionContractError(
          "Blocks fields are guarded by expectedBlocksFieldRevision, not expectedGeneration.",
          {
            errorCode: "PROPERTY_GENERATION_UNSUPPORTED",
            details: { propertyId },
            statusCode: 400,
          },
        );
      }
      // A whole-field write must name the revision it read, so a stale copy
      // can't replace newer text. Only the app's own UI (in the browser or an
      // MCP widget) and internal server calls without a caller are exempt;
      // agents, CLI runs, automations and HTTP requests are not.
      const isOutsideCaller =
        ctx !== undefined &&
        ctx.caller !== "frontend" &&
        ctx.caller !== "mcp-widget" &&
        ctx.caller !== "mcp-widget-write";
      const checkedTarget = blocksStorageTarget(
        parsePropertyOptions(definition.optionsJson),
      );
      let target = checkedTarget;
      if (baseRevision !== undefined) {
        if (target !== "document_body") {
          throw new ActionContractError(
            "baseRevision guards a page's body; this Blocks field takes expectedBlocksFieldRevision from list-content-database-blocks.",
            {
              errorCode: "BASE_REVISION_UNSUPPORTED",
              details: { propertyId },
              statusCode: 400,
            },
          );
        }
        if (!parseDocumentRevisionToken(baseRevision)) {
          throw new ActionContractError(
            "baseRevision is not a valid document revision token.",
            { errorCode: "INVALID_BASE_REVISION", statusCode: 400 },
          );
        }
      }
      // A field's own revision can't vouch for the page's body: an alias the
      // body commit didn't see keeps an old revision while the text moves on.
      if (
        isOutsideCaller &&
        target === "document_body" &&
        baseRevision === undefined
      ) {
        throw new ActionContractError(
          "Writing a collection's main Blocks field changes the page's body, so it requires baseRevision from get-document or list-content-database-blocks.",
          {
            errorCode: "BASE_REVISION_REQUIRED",
            details: { propertyId },
            statusCode: 400,
          },
        );
      }
      if (
        isOutsideCaller &&
        target !== "document_body" &&
        expectedBlocksFieldRevision === undefined
      ) {
        throw new ActionContractError(
          "Blocks field writes from outside the app require expectedBlocksFieldRevision from list-content-database-blocks.",
          {
            errorCode: "BLOCKS_FIELD_REVISION_REQUIRED",
            details: { propertyId },
            statusCode: 400,
          },
        );
      }
      if (target === "document_body") {
        await assertLocalFolderAllowsPageEdit(document);
      }
      const fieldRevision =
        baseRevision === undefined ? expectedBlocksFieldRevision : undefined;
      await assertAccess("document", documentId, "editor");
      const normalized = normalizePropertyValue(type, value);
      const content = typeof normalized === "string" ? normalized : "";
      const blocksResult = async (stored: string) => ({
        documentId,
        databaseId: database.id,
        properties:
          (
            await listPropertiesForDatabaseDocuments(
              database.id,
              [
                {
                  ...document,
                  content:
                    target === "document_body" ? stored : document.content,
                  updatedAt: now,
                },
              ],
              { includeBlocksFieldIdentity: true },
            )
          ).get(documentId) ?? [],
      });
      const stored =
        target === "document_body" &&
        (await setPrimaryBlocksThroughLiveCopy({
          ctx,
          documentId,
          databaseId: database.id,
          definition,
          propertyId,
          content,
          expectedRevision: fieldRevision,
          baseRevision,
        }));
      if (stored !== false) return blocksResult(stored);
      await db.transaction(async (tx) => {
        await lockContentDatabaseMutation(
          tx as unknown as ReturnType<typeof getDb>,
          database.id,
        );
        const primaryBlocksFields = await lockPrimaryBlocksFields(
          tx as unknown as ReturnType<typeof getDb>,
          documentId,
        );
        // A Blocks value is the page's body or one of its fields, so a page
        // in Trash refuses it as edit-document does.
        await lockDocumentRows(tx as unknown as ReturnType<typeof getDb>, [
          documentId,
        ]);
        const [lockedPage] = await tx
          .select({
            trashedAt: schema.documents.trashedAt,
            agentTextLocked: schema.documents.agentTextLocked,
            sourceMode: schema.documents.sourceMode,
            sourceKind: schema.documents.sourceKind,
          })
          .from(schema.documents)
          .where(eq(schema.documents.id, documentId));
        assertEditableDocument(lockedPage);
        assertAgentsMayEditPageText(lockedPage, ctx);
        const [lockedDefinition] = await tx
          .select()
          .from(schema.documentPropertyDefinitions)
          .where(eq(schema.documentPropertyDefinitions.id, propertyId));
        const [lockedMembership] = await tx
          .select({ id: schema.contentDatabaseItems.id })
          .from(schema.contentDatabaseItems)
          .where(
            and(
              eq(schema.contentDatabaseItems.id, membership.id),
              eq(schema.contentDatabaseItems.databaseId, database.id),
              eq(schema.contentDatabaseItems.documentId, documentId),
            ),
          );
        if (!lockedDefinition || lockedDefinition.databaseId !== database.id) {
          throw new Error(`Property "${propertyId}" not found`);
        }
        if (!lockedMembership) {
          throw new Error("Document is not part of this database.");
        }
        if (
          !isBlocksPropertyType(lockedDefinition.type as DocumentPropertyType)
        ) {
          throw new Error(
            "Property type changed before the operation completed.",
          );
        }
        await assertPropertyWritableByRowMutation(
          tx as unknown as ReturnType<typeof getDb>,
          database.id,
          lockedDefinition,
        );
        // Under the page's row lock, which a change to the rule's column takes too.
        await assertBlocksFieldNotFrozen(
          tx as unknown as ReturnType<typeof getDb>,
          { databaseId: database.id, documentId, propertyId },
        );
        target = blocksStorageTarget(
          parsePropertyOptions(lockedDefinition.optionsJson),
        );
        // The caller proved freshness for the storage it read: a page token
        // can't guard a field, and a field revision can't guard the body.
        if (target !== checkedTarget) {
          throw new ActionContractError(
            "Property storage changed before the operation completed.",
            { errorCode: "PROPERTY_STORAGE_CHANGED", statusCode: 409 },
          );
        }
        if (target === "block_field_store") {
          await writeStoredBlocksField(
            tx as unknown as ReturnType<typeof getDb>,
            {
              ownerEmail: database.ownerEmail,
              documentId,
              propertyId,
              content,
              expectedRevision: expectedBlocksFieldRevision,
              now,
              ctx,
            },
          );
          return;
        }
        await assertLocalFolderAllowsPageEdit(
          { id: documentId, ...lockedPage },
          "edit",
          tx as unknown as ReturnType<typeof getDb>,
        );
        const legacy = await lockLegacyBodyWrites(tx, [documentId], {
          operation: "set-document-property",
          content,
        });
        const currentDocument = firstRow(
          await tx
            .select({
              content: schema.documents.content,
              bodyRevision: schema.documents.bodyRevision,
            })
            .from(schema.documents)
            .where(eq(schema.documents.id, documentId)),
        );
        if (!currentDocument) {
          throw new ActionContractError(`Document "${documentId}" not found`, {
            errorCode: "DOCUMENT_NOT_FOUND",
            statusCode: 404,
          });
        }
        if (baseRevision !== undefined) {
          assertPageRevision(baseRevision, currentDocument);
        }
        const previousContent = currentDocument.content;
        assertNoNewlySharedVideoIds(previousContent, content);
        assertInteractiveHtmlBlocks(ctx, previousContent, content);
        await tx
          .update(schema.documents)
          .set({
            content,
            bodyRevision: legacy.bodyRevision(content),
            updatedAt: now,
          })
          .where(eq(schema.documents.id, documentId));
        await syncPrivateMediaReferences(
          tx as unknown as ReturnType<typeof getDb>,
          {
            documentId,
            after: content,
            userEmail: documentAttributionActor(ctx),
          },
        );
        await syncAnalyticsChartCitations(
          tx as unknown as ReturnType<typeof getDb>,
          { documentId, before: previousContent, after: content },
        );
        await syncPageLinks(tx as unknown as ReturnType<typeof getDb>, {
          documentId,
          before: previousContent,
          after: content,
        });
        if (
          !primaryBlocksFields.some((field) => field.propertyId === propertyId)
        ) {
          throw new Error(
            "Primary Blocks membership changed before the operation completed.",
          );
        }
        for (const field of primaryBlocksFields) {
          await persistBlocksFieldIdentity({
            db: tx as unknown as ReturnType<typeof getDb>,
            ownerEmail: field.ownerEmail,
            documentId,
            propertyId: field.propertyId,
            previousMarkdown: previousContent,
            markdown: content,
            expectedRevision:
              field.propertyId === propertyId ? fieldRevision : undefined,
            now,
          });
        }
      });
      return blocksResult(content);
    }

    const dependencyColumn = {
      type,
      options: parsePropertyOptions(definition.optionsJson),
    };
    const writesBlocking =
      type === "relation" && isBlockingProperty(dependencyColumn);
    if (type === "relation" && isBlockedByProperty(dependencyColumn)) {
      await assertDependencyRowEditable(documentId);
    }
    const checkedBlockingRows = new Set<string>();
    if (writesBlocking && expectedGeneration !== undefined) {
      throw new ActionContractError(
        "Blocking is worked out from other rows' Blocked by, so it has no generation to guard. Guard Blocked by on those rows instead.",
        {
          errorCode: "PROPERTY_GENERATION_UNSUPPORTED",
          details: { propertyId },
          statusCode: 400,
        },
      );
    }
    if (writesBlocking) {
      const changes = await planBlockingWrite(db, {
        databaseId: database.id,
        blockedByDefinition: await blockedByDefinitionOf(db, database.id),
        documentId,
        nextValue: value,
      });
      for (const change of changes) {
        await assertDependencyRowEditable(change.documentId);
        checkedBlockingRows.add(change.documentId);
      }
    }

    let valueJson = normalizedValueJson(type, value);
    let webhookEvents = 0;
    let ruleRuns = 0;
    let generation: number | undefined = 0;
    let changeId: number | null = null;
    await db.transaction(async (tx) => {
      await lockContentDatabaseMutation(
        tx as unknown as ReturnType<typeof getDb>,
        database.id,
      );
      const [lockedDatabase] = await tx
        .select({
          id: schema.contentDatabases.id,
          naturalKeyPropertyId: schema.contentDatabases.naturalKeyPropertyId,
        })
        .from(schema.contentDatabases)
        .where(
          and(
            eq(schema.contentDatabases.id, database.id),
            eq(schema.contentDatabases.documentId, database.documentId),
            eq(schema.contentDatabases.ownerEmail, database.ownerEmail),
            isNull(schema.contentDatabases.deletedAt),
          ),
        );
      if (!lockedDatabase) throw new Error("Database is no longer active.");
      await lockDatabaseMemberships(tx, [membership.id]);
      const [lockedDefinition] = await tx
        .select()
        .from(schema.documentPropertyDefinitions)
        .where(eq(schema.documentPropertyDefinitions.id, propertyId));
      const [lockedMembership] = await tx
        .select({ id: schema.contentDatabaseItems.id })
        .from(schema.contentDatabaseItems)
        .where(
          and(
            eq(schema.contentDatabaseItems.id, membership.id),
            eq(schema.contentDatabaseItems.databaseId, database.id),
            eq(schema.contentDatabaseItems.documentId, documentId),
          ),
        );
      if (!lockedDefinition || lockedDefinition.databaseId !== database.id) {
        throw new Error(`Property "${propertyId}" not found`);
      }
      if (!lockedMembership) {
        throw new Error("Document is not part of this database.");
      }
      const lockedType = lockedDefinition.type as DocumentPropertyType;
      if (lockedType !== type) {
        throw new Error(
          "Property type changed before the operation completed.",
        );
      }
      if (isBlocksPropertyType(lockedType)) {
        throw new Error(
          "Property type changed before the operation completed.",
        );
      }
      if (isComputedPropertyType(lockedType)) {
        throw new Error("Computed properties cannot be edited.");
      }
      await assertPropertyWritableByRowMutation(
        tx as unknown as ReturnType<typeof getDb>,
        database.id,
        lockedDefinition,
        { value: parsePropertyValue(valueJson) },
      );
      // A tab frozen by this column checks it under the page's row lock, so
      // the change takes that lock too: a save to the tab that started before
      // this change can't land after it.
      if (
        keysAFreezeRule(
          await columnRuleDefinitions(
            tx as unknown as ReturnType<typeof getDb>,
            database.id,
          ),
          propertyId,
        )
      ) {
        await lockDocumentRows(tx as unknown as ReturnType<typeof getDb>, [
          documentId,
        ]);
      }
      if (expectedGeneration !== undefined) {
        await assertPropertyGenerations(
          tx as unknown as ReturnType<typeof getDb>,
          documentId,
          { [propertyId]: expectedGeneration },
        );
      }
      if (
        writesBlocking &&
        isBlockingProperty({
          type: lockedType,
          options: parsePropertyOptions(lockedDefinition.optionsJson),
        })
      ) {
        const lockedDb = tx as unknown as ReturnType<typeof getDb>;
        const blockedByDefinition = await blockedByDefinitionOf(
          lockedDb,
          database.id,
        );
        const changes = await planBlockingWrite(tx, {
          databaseId: database.id,
          blockedByDefinition,
          documentId,
          nextValue: value,
        });
        if (
          changes.some((change) => !checkedBlockingRows.has(change.documentId))
        ) {
          throw new ActionContractError(
            "Blocked by changed on another row while this was saving. Read the row again and retry.",
            { errorCode: "DEPENDENCY_CHANGED", statusCode: 409 },
          );
        }
        if (
          keysAFreezeRule(
            await columnRuleDefinitions(lockedDb, database.id),
            blockedByDefinition.id,
          )
        ) {
          await lockDocumentRows(
            lockedDb,
            changes.map((change) => change.documentId),
          );
        }
        const rows = [];
        for (const change of changes) {
          await assertPropertyWritableByRowMutation(
            lockedDb,
            database.id,
            blockedByDefinition,
            { value: change.ids },
          );
          const nextValueJson = serializePropertyValue(change.ids);
          const existing = firstRow(
            await tx
              .select({
                id: schema.documentPropertyValues.id,
                valueJson: schema.documentPropertyValues.valueJson,
              })
              .from(schema.documentPropertyValues)
              .where(
                and(
                  eq(
                    schema.documentPropertyValues.documentId,
                    change.documentId,
                  ),
                  eq(
                    schema.documentPropertyValues.propertyId,
                    blockedByDefinition.id,
                  ),
                ),
              ),
          );
          if (existing) {
            await tx
              .update(schema.documentPropertyValues)
              .set({ valueJson: nextValueJson, updatedAt: now })
              .where(eq(schema.documentPropertyValues.id, existing.id));
          } else {
            await tx.insert(schema.documentPropertyValues).values({
              id: nanoid(),
              ownerEmail: database.ownerEmail,
              documentId: change.documentId,
              propertyId: blockedByDefinition.id,
              valueJson: nextValueJson,
              createdAt: now,
              updatedAt: now,
            });
          }
          rows.push({
            documentId: change.documentId,
            changes: [
              {
                definition: blockedByDefinition,
                oldValueJson: existing?.valueJson,
                newValueJson: nextValueJson,
              },
            ],
          });
        }
        if (rows.length > 0) {
          const propertyChanges = {
            databaseId: database.id,
            rows,
            actor: contentChangeActor(ctx),
          };
          webhookEvents = await enqueuePropertyChangeWebhooks(
            lockedDb,
            propertyChanges,
          );
          ruleRuns = await enqueuePropertyChangeRuleRuns(
            lockedDb,
            propertyChanges,
          );
        }
        generation = undefined;
        return;
      }
      if (lockedType === "relation") {
        const [stored] = await tx
          .select({ valueJson: schema.documentPropertyValues.valueJson })
          .from(schema.documentPropertyValues)
          .where(
            and(
              eq(schema.documentPropertyValues.documentId, documentId),
              eq(schema.documentPropertyValues.propertyId, propertyId),
            ),
          );
        const ids = await validateRelationWrite(tx, {
          definition: lockedDefinition,
          documentId,
          nextValue: value,
          previousValue: parsePropertyValue(stored?.valueJson),
        });
        valueJson = serializePropertyValue(ids);
      }
      const isNaturalKey = lockedDatabase.naturalKeyPropertyId === propertyId;
      if (isNaturalKey) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(valueJson);
        } catch {
          parsed = null;
        }
        if (typeof parsed !== "string" || !parsed.trim()) {
          throw new ActionContractError(
            "A database natural key must remain a non-empty string.",
            { errorCode: "INVALID_NATURAL_KEY", statusCode: 400 },
          );
        }
        const [existingNaturalKeyClaim] = await tx
          .select({
            keyValueJson: schema.contentDatabaseItemKeyClaims.keyValueJson,
          })
          .from(schema.contentDatabaseItemKeyClaims)
          .where(
            and(
              eq(schema.contentDatabaseItemKeyClaims.databaseId, database.id),
              eq(schema.contentDatabaseItemKeyClaims.propertyId, propertyId),
              eq(schema.contentDatabaseItemKeyClaims.documentId, documentId),
            ),
          )
          .limit(1);
        if (
          existingNaturalKeyClaim &&
          existingNaturalKeyClaim.keyValueJson !== valueJson
        ) {
          throw new ActionContractError(
            "A claimed database natural key cannot be changed. Create a new row instead.",
            { errorCode: "NATURAL_KEY_IMMUTABLE", statusCode: 409 },
          );
        }
      }
      const [conflictingClaim] = await tx
        .select({ id: schema.contentDatabaseItemKeyClaims.id })
        .from(schema.contentDatabaseItemKeyClaims)
        .where(
          and(
            eq(schema.contentDatabaseItemKeyClaims.databaseId, database.id),
            eq(schema.contentDatabaseItemKeyClaims.propertyId, propertyId),
            eq(schema.contentDatabaseItemKeyClaims.keyValueJson, valueJson),
            ne(schema.contentDatabaseItemKeyClaims.documentId, documentId),
          ),
        )
        .limit(1);
      if (conflictingClaim) {
        throw new Error(
          "This value is already claimed as another row's stable key.",
        );
      }
      const existing = firstRow(
        await tx
          .select({
            id: schema.documentPropertyValues.id,
            valueJson: schema.documentPropertyValues.valueJson,
          })
          .from(schema.documentPropertyValues)
          .where(
            and(
              eq(schema.documentPropertyValues.documentId, documentId),
              eq(schema.documentPropertyValues.propertyId, propertyId),
            ),
          ),
      );
      if (existing) {
        await tx
          .update(schema.documentPropertyValues)
          .set({ valueJson, updatedAt: now })
          .where(eq(schema.documentPropertyValues.id, existing.id));
      } else {
        await tx.insert(schema.documentPropertyValues).values({
          id: nanoid(),
          ownerEmail: database.ownerEmail,
          documentId,
          propertyId,
          valueJson,
          createdAt: now,
          updatedAt: now,
        });
      }
      await syncPrivateMediaReferences(
        tx as unknown as ReturnType<typeof getDb>,
        {
          documentId,
          after: valueJson,
          userEmail: documentAttributionActor(ctx),
        },
      );
      if (isNaturalKey) {
        await tx
          .insert(schema.contentDatabaseItemKeyClaims)
          .values({
            id: nanoid(),
            ownerEmail: database.ownerEmail,
            orgId: database.orgId,
            databaseId: database.id,
            propertyId,
            keyValueJson: valueJson,
            itemId: membership.id,
            documentId,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoNothing();
        const [claim] = await tx
          .select({
            itemId: schema.contentDatabaseItemKeyClaims.itemId,
            documentId: schema.contentDatabaseItemKeyClaims.documentId,
          })
          .from(schema.contentDatabaseItemKeyClaims)
          .where(
            and(
              eq(schema.contentDatabaseItemKeyClaims.databaseId, database.id),
              eq(schema.contentDatabaseItemKeyClaims.propertyId, propertyId),
              eq(schema.contentDatabaseItemKeyClaims.keyValueJson, valueJson),
            ),
          );
        if (
          !claim ||
          claim.itemId !== membership.id ||
          claim.documentId !== documentId
        ) {
          throw new Error(
            "This natural key is already claimed by another database row.",
          );
        }
      }
      await tx
        .delete(schema.contentDatabaseItemKeyClaims)
        .where(
          and(
            eq(schema.contentDatabaseItemKeyClaims.databaseId, database.id),
            eq(schema.contentDatabaseItemKeyClaims.propertyId, propertyId),
            eq(schema.contentDatabaseItemKeyClaims.documentId, documentId),
            ne(schema.contentDatabaseItemKeyClaims.keyValueJson, valueJson),
          ),
        );
      const propertyChanges = {
        databaseId: database.id,
        rows: [
          {
            documentId,
            changes: [
              {
                definition: lockedDefinition,
                oldValueJson: existing?.valueJson,
                newValueJson: valueJson,
              },
            ],
          },
        ],
        actor: contentChangeActor(ctx),
      };
      webhookEvents = await enqueuePropertyChangeWebhooks(
        tx as unknown as ReturnType<typeof getDb>,
        propertyChanges,
      );
      ruleRuns = await enqueuePropertyChangeRuleRuns(
        tx as unknown as ReturnType<typeof getDb>,
        propertyChanges,
      );
      // Read before commit, while this write still holds the value's row, so
      // a later writer's generation can't be returned as this one's.
      generation = (
        await readPropertyGenerations(
          tx as unknown as ReturnType<typeof getDb>,
          [documentId],
          { propertyIds: [propertyId] },
        )
      ).of(documentId, propertyId);
      changeId = propertyChangeIdOf(
        await readWrittenPropertyChangeIds(
          tx as unknown as ReturnType<typeof getDb>,
          [documentId],
          [propertyId],
        ),
        documentId,
        propertyId,
      );
    });
    if (webhookEvents) scheduleContentWebhookDelivery();
    if (ruleRuns) scheduleContentRuleRuns();

    // `generation` and `changeId` are this write's. The page is read after
    // commit, so it carries its own maps from the same read; a write that
    // landed in between shows there.
    const tombstones = await readPropertyTombstones(db, [documentId]);
    const changeIds: StoredPropertyChangeIds = new Map();
    const properties =
      (
        await listPropertiesForDatabaseDocuments(database.id, [document], {
          includeBlocksFieldIdentity: true,
          changeIds,
        })
      ).get(documentId) ?? [];
    return {
      documentId,
      databaseId: database.id,
      generation,
      changeId,
      properties,
      propertyGenerations: propertyGenerationsFor(
        documentId,
        properties,
        storedPropertyGenerations(changeIds, tombstones),
      ),
      propertyChangeIds: propertyChangeIdsFor(
        documentId,
        properties,
        changeIds,
      ),
    };
  },
});
