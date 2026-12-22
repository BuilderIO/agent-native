import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import type {
  BindContentDatabaseSourceFieldRequest,
  ContentDatabaseResponsePayload,
} from "../shared/api.js";
import {
  serializePropertyValue,
  type DocumentPropertyType,
} from "../shared/properties.js";
import { chunks } from "./_batch-utils.js";
import { resolveDatabaseForSourceMutation } from "./_database-source-utils.js";
import {
  contentDatabaseResponseForCaller,
  getContentDatabaseResponse,
} from "./_database-utils.js";
import { assertNotGitHubSource } from "./_document-source.js";
import { nanoid } from "./_property-utils.js";
import {
  propertyTypeForSourceField,
  sourceFieldPropertyValuesFromRows,
} from "./add-content-database-source-field-property.js";

const SOURCE_TAG_PROPERTY_NAME = "Source";

export default defineAction({
  description:
    "Bind a source field to an existing collection column (row-union per-source field binding), or unbind it. Binding routes the source's per-row values into the shared column; types must be compatible. Pass propertyId: null to unbind.",
  schema: z.object({
    databaseId: z.string().optional().describe("Collection ID"),
    documentId: z.string().optional().describe("Collection document/page ID"),
    sourceFieldId: z.string().describe("Source field mapping ID"),
    propertyId: z
      .string()
      .nullable()
      .describe(
        "Target column property to bind the field to, or null to unbind.",
      ),
  }),
  mcpTool: "search",
  run: async (
    args: BindContentDatabaseSourceFieldRequest,
    context,
  ): Promise<ContentDatabaseResponsePayload> => {
    const database = await resolveDatabaseForSourceMutation(args);
    if (!database) throw new Error("Database not found.");
    await assertAccess("document", database.documentId, "editor");

    const db = getDb();
    const [field] = await db
      .select()
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.id, args.sourceFieldId));
    if (!field) throw new Error("Source field not found.");

    const [source] = await db
      .select()
      .from(schema.contentDatabaseSources)
      .where(
        and(
          eq(schema.contentDatabaseSources.id, field.sourceId),
          eq(schema.contentDatabaseSources.databaseId, database.id),
        ),
      );
    if (!source) {
      throw new Error("Source field does not belong to this database.");
    }
    assertNotGitHubSource(source);
    if (field.mappingType === "title") {
      throw new Error("The title field is bound to Name and can't be rebound.");
    }
    if (field.mappingType === "system" || field.writeOwner === "derived") {
      throw new Error("Integration-managed fields can't be bound to a column.");
    }

    const now = new Date().toISOString();

    if (args.propertyId === null) {
      await db.transaction(async (tx) => {
        const [lockedDatabase] = await tx
          .update(schema.contentDatabases)
          .set({ updatedAt: sql`${schema.contentDatabases.updatedAt}` })
          .where(
            and(
              eq(schema.contentDatabases.id, database.id),
              eq(schema.contentDatabases.ownerEmail, database.ownerEmail),
              isNull(schema.contentDatabases.deletedAt),
            ),
          )
          .returning({ id: schema.contentDatabases.id });
        if (!lockedDatabase) throw new Error("Database is no longer active.");

        const [lockedField] = await tx
          .select()
          .from(schema.contentDatabaseSourceFields)
          .where(eq(schema.contentDatabaseSourceFields.id, field.id));
        if (
          !lockedField ||
          lockedField.sourceId !== source.id ||
          lockedField.mappingType === "title" ||
          lockedField.mappingType === "system" ||
          lockedField.writeOwner === "derived"
        ) {
          throw new Error(
            "Source field changed or was deleted before it could be unbound.",
          );
        }
        if (lockedField.propertyId) {
          const sourceRows = await tx
            .select({
              documentId: schema.contentDatabaseSourceRows.documentId,
            })
            .from(schema.contentDatabaseSourceRows)
            .where(eq(schema.contentDatabaseSourceRows.sourceId, source.id));
          const sourceDocumentIds = sourceRows
            .map((row) => row.documentId)
            .filter((id): id is string => Boolean(id));
          if (sourceDocumentIds.length > 0) {
            await tx
              .delete(schema.documentPropertyValues)
              .where(
                and(
                  eq(
                    schema.documentPropertyValues.propertyId,
                    lockedField.propertyId,
                  ),
                  inArray(
                    schema.documentPropertyValues.documentId,
                    sourceDocumentIds,
                  ),
                ),
              );
          }
        }
        const [updatedField] = await tx
          .update(schema.contentDatabaseSourceFields)
          .set({
            propertyId: null,
            localFieldKey: lockedField.sourceFieldKey,
            updatedAt: now,
          })
          .where(eq(schema.contentDatabaseSourceFields.id, lockedField.id))
          .returning({ id: schema.contentDatabaseSourceFields.id });
        if (!updatedField) {
          throw new Error(
            "Source field was deleted before its unbinding could be saved.",
          );
        }
        const [updatedSource] = await tx
          .update(schema.contentDatabaseSources)
          .set({ updatedAt: now })
          .where(
            and(
              eq(schema.contentDatabaseSources.id, source.id),
              eq(schema.contentDatabaseSources.databaseId, database.id),
            ),
          )
          .returning({ id: schema.contentDatabaseSources.id });
        if (!updatedSource) {
          throw new Error(
            "Source was deleted before its field unbinding could be saved.",
          );
        }
      });
      return contentDatabaseResponseForCaller(
        await getContentDatabaseResponse(database.id, {
          limit: 100,
          offset: 0,
        }),
        context,
      );
    }

    const [property] = await db
      .select()
      .from(schema.documentPropertyDefinitions)
      .where(
        and(
          eq(schema.documentPropertyDefinitions.id, args.propertyId),
          eq(schema.documentPropertyDefinitions.databaseId, database.id),
        ),
      );
    if (!property) {
      throw new Error("Target column does not belong to this database.");
    }
    if (property.systemRole) {
      throw new Error("System properties cannot be bound to source fields.");
    }
    if (
      property.name === SOURCE_TAG_PROPERTY_NAME &&
      property.type === "select"
    ) {
      throw new Error(
        "The Source tag column can't be bound to a source field.",
      );
    }
    if (field.propertyId && field.propertyId !== property.id) {
      throw new Error(
        "This source field is already bound to another column. Unbind it first.",
      );
    }
    const [conflictingField] = await db
      .select({ id: schema.contentDatabaseSourceFields.id })
      .from(schema.contentDatabaseSourceFields)
      .where(
        and(
          eq(schema.contentDatabaseSourceFields.sourceId, source.id),
          eq(schema.contentDatabaseSourceFields.propertyId, property.id),
          ne(schema.contentDatabaseSourceFields.id, field.id),
        ),
      );
    if (conflictingField) {
      throw new Error(
        "This source already feeds this column from another field. Unbind it first.",
      );
    }
    const fieldType = propertyTypeForSourceField(field.sourceFieldType);
    const fieldIsMultiValue = [
      "list",
      "array",
      "tags",
      "multi_select",
    ].includes(field.sourceFieldType.trim().toLowerCase());
    if (property.type === "text") {
      if (fieldIsMultiValue) {
        throw new Error(
          "A multi-value source field can't be bound to a text column.",
        );
      }
    } else if (property.type !== fieldType) {
      throw new Error(
        `Field type "${fieldType}" is not compatible with the "${property.type}" column.`,
      );
    }

    let federationRole: string | null = null;
    try {
      const parsed = JSON.parse(source.metadataJson ?? "{}") as {
        federation?: { role?: string };
      };
      federationRole = parsed.federation?.role ?? null;
    } catch {
      federationRole = null;
    }
    await db.transaction(async (tx) => {
      const [lockedDatabase] = await tx
        .update(schema.contentDatabases)
        .set({ updatedAt: sql`${schema.contentDatabases.updatedAt}` })
        .where(
          and(
            eq(schema.contentDatabases.id, database.id),
            eq(schema.contentDatabases.documentId, database.documentId),
            eq(schema.contentDatabases.ownerEmail, database.ownerEmail),
            isNull(schema.contentDatabases.deletedAt),
          ),
        )
        .returning({ id: schema.contentDatabases.id });
      if (!lockedDatabase) throw new Error("Database is no longer active.");

      const [lockedProperty] = await tx
        .update(schema.documentPropertyDefinitions)
        .set({
          updatedAt: sql`${schema.documentPropertyDefinitions.updatedAt}`,
        })
        .where(
          and(
            eq(schema.documentPropertyDefinitions.id, property.id),
            eq(schema.documentPropertyDefinitions.databaseId, database.id),
            eq(
              schema.documentPropertyDefinitions.ownerEmail,
              database.ownerEmail,
            ),
          ),
        )
        .returning();
      if (
        !lockedProperty ||
        lockedProperty.type !== property.type ||
        lockedProperty.systemRole !== property.systemRole ||
        lockedProperty.name !== property.name
      ) {
        throw new Error(
          "Target column changed or was deleted before the source field could be bound.",
        );
      }

      const [lockedField] = await tx
        .select()
        .from(schema.contentDatabaseSourceFields)
        .where(eq(schema.contentDatabaseSourceFields.id, field.id));
      if (
        !lockedField ||
        lockedField.sourceId !== source.id ||
        lockedField.mappingType === "title" ||
        lockedField.mappingType === "system" ||
        lockedField.writeOwner === "derived"
      ) {
        throw new Error(
          "Source field changed or was deleted before it could be bound.",
        );
      }
      if (
        lockedField.propertyId &&
        lockedField.propertyId !== lockedProperty.id
      ) {
        throw new Error(
          "This source field is already bound to another column. Unbind it first.",
        );
      }
      const [lockedConflictingField] = await tx
        .select({ id: schema.contentDatabaseSourceFields.id })
        .from(schema.contentDatabaseSourceFields)
        .where(
          and(
            eq(schema.contentDatabaseSourceFields.sourceId, source.id),
            eq(
              schema.contentDatabaseSourceFields.propertyId,
              lockedProperty.id,
            ),
            ne(schema.contentDatabaseSourceFields.id, lockedField.id),
          ),
        );
      if (lockedConflictingField) {
        throw new Error(
          "This source already feeds this column from another field. Unbind it first.",
        );
      }

      const [activeClaim] = await tx
        .select({ id: schema.contentDatabaseItemKeyClaims.id })
        .from(schema.contentDatabaseItemKeyClaims)
        .where(
          and(
            eq(schema.contentDatabaseItemKeyClaims.databaseId, database.id),
            eq(schema.contentDatabaseItemKeyClaims.propertyId, property.id),
          ),
        )
        .limit(1);
      if (activeClaim) {
        throw new Error(
          "A property with active stable-key claims cannot be bound to a source field.",
        );
      }

      const [updatedField] = await tx
        .update(schema.contentDatabaseSourceFields)
        .set({
          propertyId: property.id,
          localFieldKey: property.id,
          mappingType: "property",
          updatedAt: now,
        })
        .where(eq(schema.contentDatabaseSourceFields.id, lockedField.id))
        .returning({ id: schema.contentDatabaseSourceFields.id });
      if (!updatedField) {
        throw new Error(
          "Source field was deleted before its binding could be saved.",
        );
      }
      const [persistedField] = await tx
        .select({
          id: schema.contentDatabaseSourceFields.id,
          propertyId: schema.contentDatabaseSourceFields.propertyId,
          localFieldKey: schema.contentDatabaseSourceFields.localFieldKey,
          mappingType: schema.contentDatabaseSourceFields.mappingType,
        })
        .from(schema.contentDatabaseSourceFields)
        .where(eq(schema.contentDatabaseSourceFields.id, updatedField.id));
      if (
        !persistedField ||
        persistedField.propertyId !== property.id ||
        persistedField.localFieldKey !== property.id ||
        persistedField.mappingType !== "property"
      ) {
        throw new Error(
          "Source field was deleted before its binding could be saved.",
        );
      }
      const [updatedSource] = await tx
        .update(schema.contentDatabaseSources)
        .set({ updatedAt: now })
        .where(
          and(
            eq(schema.contentDatabaseSources.id, source.id),
            eq(schema.contentDatabaseSources.databaseId, database.id),
          ),
        )
        .returning({ id: schema.contentDatabaseSources.id });
      if (!updatedSource) {
        throw new Error(
          "Source was deleted before its field binding could be saved.",
        );
      }

      if (federationRole !== "secondary") {
        const sourceRows = await tx
          .select({
            databaseItemId: schema.contentDatabaseSourceRows.databaseItemId,
            documentId: schema.contentDatabaseSourceRows.documentId,
            sourceValuesJson: schema.contentDatabaseSourceRows.sourceValuesJson,
          })
          .from(schema.contentDatabaseSourceRows)
          .where(eq(schema.contentDatabaseSourceRows.sourceId, source.id));
        const itemValues = sourceFieldPropertyValuesFromRows(
          sourceRows,
          lockedField.sourceFieldKey,
          lockedProperty.type as DocumentPropertyType,
        );
        const sourceDocumentIds = sourceRows
          .map((row) => row.documentId)
          .filter((id): id is string => Boolean(id));
        if (sourceDocumentIds.length > 0) {
          await tx
            .delete(schema.documentPropertyValues)
            .where(
              and(
                eq(schema.documentPropertyValues.propertyId, property.id),
                inArray(
                  schema.documentPropertyValues.documentId,
                  sourceDocumentIds,
                ),
              ),
            );
        }
        if (itemValues.length > 0) {
          for (const chunk of chunks(itemValues, 200)) {
            await tx.insert(schema.documentPropertyValues).values(
              chunk.map((row) => ({
                id: nanoid(),
                ownerEmail: database.ownerEmail,
                documentId: row.documentId,
                propertyId: property.id,
                valueJson: serializePropertyValue(row.value),
                createdAt: now,
                updatedAt: now,
              })),
            );
          }
        }
      }
    });

    return contentDatabaseResponseForCaller(
      await getContentDatabaseResponse(database.id, { limit: 100, offset: 0 }),
      context,
    );
  },
});
