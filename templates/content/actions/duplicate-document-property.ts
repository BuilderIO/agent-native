import { defineAction } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  dependencyRole,
  isBlocksPropertyType,
  isSubItemsParentProperty,
  parsePropertyOptions,
  serializePropertyOptions,
  type DocumentPropertyType,
} from "../shared/properties.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import { lockDatabaseMemberships } from "./_database-membership-lock.js";
import { assertOrdinaryPropertySetupAllowed } from "./_database-setup-mutation.js";
import {
  nextAppendPosition,
  propertyDefinitionsPositionScope,
  withPositionLock,
} from "./_position-utils.js";
import {
  listPropertiesForDocument,
  nanoid,
  resolvePropertyDatabaseForDocument,
} from "./_property-utils.js";

export default defineAction({
  description:
    "Duplicate a Notion-style property definition and copy its stored values.",
  schema: z.object({
    documentId: z.string().describe("Document ID used to scope access"),
    databaseId: z
      .string()
      .optional()
      .describe(
        "Collection ID that owns the property; omit only for context-free entry points",
      ),
    propertyId: z.string().describe("Property definition ID to duplicate"),
  }),
  mcpTool: "search",
  run: async ({ documentId, databaseId, propertyId }) => {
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
      throw new Error("System properties cannot be duplicated.");
    }
    assertOrdinaryPropertySetupAllowed(database, definition.type);

    const now = new Date().toISOString();
    const newPropertyId = nanoid();
    await withPositionLock(
      propertyDefinitionsPositionScope(database.id),
      async () => {
        await db.transaction(async (tx) => {
          await lockContentDatabaseMutation(
            tx as unknown as ReturnType<typeof getDb>,
            database.id,
          );
          const memberships = await tx
            .select({ id: schema.contentDatabaseItems.id })
            .from(schema.contentDatabaseItems)
            .where(eq(schema.contentDatabaseItems.databaseId, database.id));
          await lockDatabaseMemberships(
            tx,
            memberships.map((membership) => membership.id),
          );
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
          if (!lockedDefinition) {
            throw new Error(`Property "${propertyId}" not found`);
          }
          if (lockedDefinition.systemRole) {
            throw new Error("System properties cannot be duplicated.");
          }
          const isBlocks = isBlocksPropertyType(
            lockedDefinition.type as DocumentPropertyType,
          );
          const lockedOptions = parsePropertyOptions(
            lockedDefinition.optionsJson,
          );
          const optionsJson = isBlocks
            ? serializePropertyOptions({ blocks: { primary: false } })
            : isSubItemsParentProperty({
                  type: lockedDefinition.type,
                  options: lockedOptions,
                }) ||
                dependencyRole({
                  type: lockedDefinition.type,
                  options: lockedOptions,
                })
              ? serializePropertyOptions({
                  relation: {
                    databaseId: lockedOptions.relation?.databaseId ?? null,
                  },
                })
              : lockedDefinition.optionsJson;

          const [maxPos] = await tx
            .select({
              max: sql<unknown>`COALESCE(MAX(position), -1)`,
            })
            .from(schema.documentPropertyDefinitions)
            .where(
              and(
                eq(
                  schema.documentPropertyDefinitions.ownerEmail,
                  document.ownerEmail,
                ),
                eq(schema.documentPropertyDefinitions.databaseId, database.id),
              ),
            );

          await tx.insert(schema.documentPropertyDefinitions).values({
            id: newPropertyId,
            ownerEmail: lockedDefinition.ownerEmail,
            orgId: lockedDefinition.orgId,
            databaseId: database.id,
            name: `${lockedDefinition.name} copy`,
            type: lockedDefinition.type,
            visibility: lockedDefinition.visibility,
            optionsJson,
            position: nextAppendPosition(maxPos?.max),
            createdAt: now,
            updatedAt: now,
          });

          if (!isBlocks) {
            const values = await tx
              .select()
              .from(schema.documentPropertyValues)
              .where(eq(schema.documentPropertyValues.propertyId, propertyId));
            if (values.length > 0) {
              await tx.insert(schema.documentPropertyValues).values(
                values.map((value) => ({
                  id: nanoid(),
                  ownerEmail: value.ownerEmail,
                  documentId: value.documentId,
                  propertyId: newPropertyId,
                  valueJson: value.valueJson,
                  createdAt: now,
                  updatedAt: now,
                })),
              );
            }
          }
        });
      },
    );

    await writeAppState("refresh-signal", { ts: Date.now() });

    return {
      documentId,
      databaseId: database.id,
      properties: await listPropertiesForDocument(document, database.id),
    };
  },
});
