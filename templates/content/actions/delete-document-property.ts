import { defineAction, isOutsideAgentCall } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { clearAnalyticsChartCitations } from "../server/lib/analytics-chart-citations.js";
import { lockLegacyBodyWrites } from "../server/lib/document-body-revision.js";
import { clearPageLinks } from "../server/lib/page-links.js";
import { withoutDeletedDatabaseProperty } from "../shared/database-table-columns.js";
import {
  isBlocksPropertyType,
  isPrimaryBlocksField,
  parsePropertyOptions,
  type DocumentPropertyType,
} from "../shared/properties.js";
import {
  deleteBlocksFieldIdentity,
  lockPrimaryBlocksFieldsForDocuments,
} from "./_blocks-field-identity.js";
import {
  assertNoColumnRuleOn,
  columnRuleDefinitions,
} from "./_column-rules.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import { lockDatabaseMemberships } from "./_database-membership-lock.js";
import { lockPagesAndAssertAgentsMayEditText } from "./_document-agent-lock.js";
import { assertLocalFolderAllowsPagesEdit } from "./_document-source.js";
import {
  listPropertiesForDocument,
  parseDatabaseViewConfig,
  resolvePropertyDatabaseForDocument,
  serializeDatabaseViewConfig,
} from "./_property-utils.js";
import { lockDocumentRows } from "./_row-lock-order.js";

export default defineAction({
  description:
    "Delete a Notion-style property definition and its stored document values. Deleting a `blocks` property removes that tab and its text from every row.",
  schema: z.object({
    documentId: z.string().describe("Document ID used to scope access"),
    databaseId: z
      .string()
      .optional()
      .describe(
        "Collection ID that owns the property; omit only for context-free entry points",
      ),
    propertyId: z.string().describe("Property definition ID to delete"),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async ({ documentId, databaseId, propertyId }, ctx) => {
    const access = await assertAccess("document", documentId, "editor");
    const document = access.resource;
    const db = getDb();
    const database = await resolvePropertyDatabaseForDocument(
      document,
      databaseId,
      "editor",
    );
    if (!database) throw new Error("Document is not part of a database.");

    const [definition] = await db
      .select()
      .from(schema.documentPropertyDefinitions)
      .where(
        and(
          eq(schema.documentPropertyDefinitions.id, propertyId),
          eq(
            schema.documentPropertyDefinitions.ownerEmail,
            document.ownerEmail,
          ),
          eq(schema.documentPropertyDefinitions.databaseId, database.id),
        ),
      );
    if (!definition) throw new Error(`Property "${propertyId}" not found`);
    if (definition.systemRole) {
      throw new Error("System properties cannot be deleted.");
    }

    await db.transaction(async (tx) => {
      await lockContentDatabaseMutation(
        tx as unknown as ReturnType<typeof getDb>,
        database.id,
      );
      const [lockedDatabase] = await tx
        .select({
          naturalKeyPropertyId: schema.contentDatabases.naturalKeyPropertyId,
          viewConfigJson: schema.contentDatabases.viewConfigJson,
        })
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, database.id));
      if (!lockedDatabase)
        throw new Error(`Database "${database.id}" not found`);
      const [lockedDefinition] = await tx
        .select()
        .from(schema.documentPropertyDefinitions)
        .where(
          and(
            eq(schema.documentPropertyDefinitions.id, propertyId),
            eq(
              schema.documentPropertyDefinitions.ownerEmail,
              document.ownerEmail,
            ),
            eq(schema.documentPropertyDefinitions.databaseId, database.id),
          ),
        );
      if (!lockedDefinition)
        throw new Error(`Property "${propertyId}" not found`);
      if (lockedDefinition.systemRole) {
        throw new Error("System properties cannot be deleted.");
      }
      assertNoColumnRuleOn(
        await columnRuleDefinitions(
          tx as unknown as ReturnType<typeof getDb>,
          database.id,
        ),
        propertyId,
        "delete",
      );

      const isBlocks = isBlocksPropertyType(
        lockedDefinition.type as DocumentPropertyType,
      );
      const isPrimaryBlocks =
        isBlocks &&
        isPrimaryBlocksField(
          parsePropertyOptions(lockedDefinition.optionsJson),
        );
      const items = await tx
        .select({
          id: schema.contentDatabaseItems.id,
          documentId: schema.contentDatabaseItems.documentId,
        })
        .from(schema.contentDatabaseItems)
        .where(eq(schema.contentDatabaseItems.databaseId, database.id));
      const primaryFieldsByDocument = isPrimaryBlocks
        ? await lockPrimaryBlocksFieldsForDocuments(
            tx as unknown as ReturnType<typeof getDb>,
            items.map((item) => item.documentId),
          )
        : new Map();
      if (!isPrimaryBlocks) {
        await lockDatabaseMemberships(
          tx,
          items.map((item) => item.id),
        );
      }

      // A Blocks property holds rows' text, and its last one holds their bodies.
      if (isBlocks)
        await lockPagesAndAssertAgentsMayEditText(
          tx as unknown as ReturnType<typeof getDb>,
          items.map((item) => item.documentId),
          ctx,
        );

      await tx
        .delete(schema.documentPropertyValues)
        .where(eq(schema.documentPropertyValues.propertyId, propertyId));
      // After the values: deleting them records a tombstone for each one.
      await tx
        .delete(schema.documentPropertyValueTombstones)
        .where(
          eq(schema.documentPropertyValueTombstones.propertyId, propertyId),
        );
      await tx
        .delete(schema.contentDatabaseItemKeyClaims)
        .where(
          and(
            eq(schema.contentDatabaseItemKeyClaims.databaseId, database.id),
            eq(schema.contentDatabaseItemKeyClaims.propertyId, propertyId),
          ),
        );
      await tx
        .delete(schema.documentPropertyDefinitions)
        .where(eq(schema.documentPropertyDefinitions.id, propertyId));

      const viewConfig = parseDatabaseViewConfig(lockedDatabase.viewConfigJson);
      await tx
        .update(schema.contentDatabases)
        .set({
          viewConfigJson: serializeDatabaseViewConfig({
            ...viewConfig,
            views: viewConfig.views.map((view) =>
              withoutDeletedDatabaseProperty(view, propertyId),
            ),
          }),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(schema.contentDatabases.id, database.id));

      if (lockedDatabase.naturalKeyPropertyId === propertyId) {
        await tx
          .update(schema.contentDatabases)
          .set({
            naturalKeyPropertyId: null,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(schema.contentDatabases.id, database.id));
      }

      if (isBlocks) {
        await deleteBlocksFieldIdentity({
          db: tx as unknown as ReturnType<typeof getDb>,
          propertyId,
        });
        await tx
          .delete(schema.documentBlockFieldContents)
          .where(eq(schema.documentBlockFieldContents.propertyId, propertyId));

        if (isPrimaryBlocks) {
          await tx
            .update(schema.contentDatabases)
            .set({
              primaryBlocksPropertyId: null,
              updatedAt: new Date().toISOString(),
            })
            .where(eq(schema.contentDatabases.id, database.id));

          const documentsWithoutSurvivingPrimary = items
            .filter(
              (item) =>
                !(primaryFieldsByDocument.get(item.documentId) ?? []).some(
                  (field: { propertyId: string }) =>
                    field.propertyId !== propertyId,
                ),
            )
            .map((item) => item.documentId);
          if (documentsWithoutSurvivingPrimary.length > 0) {
            await assertLocalFolderAllowsPagesEdit(
              tx as unknown as ReturnType<typeof getDb>,
              documentsWithoutSurvivingPrimary,
            );
            const legacy = await lockLegacyBodyWrites(
              tx,
              documentsWithoutSurvivingPrimary,
              { operation: "delete-document-property", content: "" },
            );
            const now = new Date().toISOString();
            await lockDocumentRows(
              tx as unknown as ReturnType<typeof getDb>,
              documentsWithoutSurvivingPrimary,
            );
            await tx
              .update(schema.documents)
              .set({
                content: "",
                bodyRevision: legacy.bodyRevision(""),
                updatedAt: now,
              })
              .where(
                inArray(schema.documents.id, documentsWithoutSurvivingPrimary),
              );
            await clearAnalyticsChartCitations(
              tx as unknown as ReturnType<typeof getDb>,
              documentsWithoutSurvivingPrimary,
            );
            await clearPageLinks(
              tx as unknown as ReturnType<typeof getDb>,
              documentsWithoutSurvivingPrimary,
            );
          }
        }
      }

      const mappedFields = await tx
        .select({
          id: schema.contentDatabaseSourceFields.id,
          sourceFieldKey: schema.contentDatabaseSourceFields.sourceFieldKey,
        })
        .from(schema.contentDatabaseSourceFields)
        .where(eq(schema.contentDatabaseSourceFields.propertyId, propertyId));
      const now = new Date().toISOString();
      for (const mapped of mappedFields) {
        await tx
          .update(schema.contentDatabaseSourceFields)
          .set({
            propertyId: null,
            localFieldKey: mapped.sourceFieldKey,
            mappingType: "property",
            updatedAt: now,
          })
          .where(eq(schema.contentDatabaseSourceFields.id, mapped.id));
      }
    });

    await writeAppState("refresh-signal", { ts: Date.now() });

    return {
      documentId,
      databaseId: database.id,
      properties: await listPropertiesForDocument(document, database.id),
    };
  },
});
