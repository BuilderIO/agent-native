import { ActionContractError } from "@agent-native/core";
import { defineAction } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { iconValueSchema, serializeIconValue } from "@agent-native/core/icons";
import { assertLabEnabled } from "@agent-native/core/labs/server";
import { buildDeepLink } from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import { firstRow } from "../server/lib/first-row.js";
import {
  syncPrivateIconReference,
  verifyPrivateIconAssignment,
} from "../server/lib/private-icon-references.js";
import { CONTENT_DEPENDENCIES, CONTENT_SUB_ITEMS } from "../shared/labs.js";
import {
  CREATABLE_DOCUMENT_PROPERTY_TYPES,
  DEPENDENCY_ROLES,
  DOCUMENT_PROPERTY_TYPES,
  dependencyColumnConflict,
  dependencyRole,
  DOCUMENT_PROPERTY_VISIBILITIES,
  isBlocksPropertyType,
  isComputedPropertyType,
  isPrimaryBlocksField,
  isSubItemsParentProperty,
  parsePropertyOptions,
  serializePropertyOptions,
  normalizePropertyVisibility,
  type DocumentPropertyOption,
  type DocumentPropertyType,
} from "../shared/properties.js";
import { contentDatabaseSourceWritebackPropertyIds } from "../shared/source-field-policy.js";
import { deleteBlocksFieldIdentity } from "./_blocks-field-identity.js";
import {
  assertKeepsRuledOptions,
  assertNoColumnRuleOn,
  columnRuleDefinitions,
} from "./_column-rules.js";
import { lockDatabaseMemberships } from "./_database-membership-lock.js";
import {
  configureDocumentPropertyAgentSchema,
  lockRowsAndAssertAgentsMayEditTabs,
  runConfigureDocumentProperty,
} from "./_database-property-setup.js";
import {
  assertOrdinaryPropertySetupAllowed,
  refreshAfterSetup,
  setupAuditSummary,
} from "./_database-setup-mutation.js";
import { lockPagesAndAssertAgentsMayEditText } from "./_document-agent-lock.js";
import {
  nextAppendPosition,
  propertyDefinitionsPositionScope,
  withPositionLock,
} from "./_position-utils.js";
import {
  listPropertiesForDocument,
  nanoid,
  optionsForNewProperty,
  resolvePropertyDatabaseForDocument,
} from "./_property-utils.js";
import {
  assertRelationTargetDatabase,
  lockRelationCollections,
} from "./_relation-values.js";

type PropertyCollection = typeof schema.contentDatabases.$inferSelect;

function optionListKey(
  options:
    | ReadonlyArray<Pick<DocumentPropertyOption, "id" | "name">>
    | undefined,
) {
  return (options ?? [])
    .map((option) => `${option.id}\0${option.name}`)
    .sort()
    .join("\n");
}

export async function propertySavesValueEditsToSource(
  tx: ReturnType<typeof getDb>,
  propertyId: string,
) {
  const fields = await tx
    .select({
      propertyId: schema.contentDatabaseSourceFields.propertyId,
      writeOwner: schema.contentDatabaseSourceFields.writeOwner,
      readOnly: schema.contentDatabaseSourceFields.readOnly,
      mappingType: schema.contentDatabaseSourceFields.mappingType,
      sourceFieldKey: schema.contentDatabaseSourceFields.sourceFieldKey,
      sourceType: schema.contentDatabaseSources.sourceType,
      sourceTable: schema.contentDatabaseSources.sourceTable,
      sourceMetadataJson: schema.contentDatabaseSources.metadataJson,
    })
    .from(schema.contentDatabaseSourceFields)
    .innerJoin(
      schema.contentDatabaseSources,
      eq(
        schema.contentDatabaseSources.id,
        schema.contentDatabaseSourceFields.sourceId,
      ),
    )
    .where(eq(schema.contentDatabaseSourceFields.propertyId, propertyId));
  return contentDatabaseSourceWritebackPropertyIds(fields).has(propertyId);
}

/**
 * Lock the collection, and the one a relation links to, then check neither
 * moved to another workspace since it was read: a Property written now would
 * keep the old owner, or link across workspaces.
 */
async function lockPropertyCollection(
  tx: ReturnType<typeof getDb>,
  database: PropertyCollection,
  relationTarget: PropertyCollection | null,
): Promise<PropertyCollection> {
  await lockRelationCollections(tx, [database.id, relationTarget?.id]);
  const lockedDatabase = firstRow(
    await tx
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, database.id)),
  );
  if (!lockedDatabase) {
    throw new ActionContractError("Collection not found.", {
      errorCode: "DATABASE_NOT_FOUND",
      statusCode: 404,
    });
  }
  if (
    (lockedDatabase.spaceId ?? null) !== (database.spaceId ?? null) ||
    (lockedDatabase.orgId ?? null) !== (database.orgId ?? null)
  ) {
    throw new ActionContractError(
      "This collection moved to another workspace. Open it there and try again.",
      { errorCode: "DATABASE_MOVED", statusCode: 409 },
    );
  }
  if (relationTarget) {
    await assertRelationTargetDatabase(tx, {
      sourceDatabase: lockedDatabase,
      targetDatabaseId: relationTarget.id,
    });
  }
  return lockedDatabase;
}

const legacyConfigureDocumentPropertySchema = z
  .object({
    id: z.string().optional().describe("Existing property definition ID"),
    documentId: z
      .string()
      .describe("Document ID used to scope the property workspace"),
    databaseId: z
      .string()
      .optional()
      .describe(
        "Collection ID that owns the property; omit only for context-free entry points",
      ),
    name: z.string().min(1).describe("Property name"),
    description: z
      .string()
      .optional()
      .describe(
        "Stable guidance describing what this property means and which value belongs here",
      ),
    icon: iconValueSchema.nullable().optional(),
    type: z.enum(CREATABLE_DOCUMENT_PROPERTY_TYPES).describe("Property type"),
    expectedType: z
      .enum(DOCUMENT_PROPERTY_TYPES)
      .optional()
      .describe(
        "The type this caller last read; an update is refused with PROPERTY_CHANGED when the property's type differs",
      ),
    expectedOptions: z
      .array(z.object({ id: z.string(), name: z.string() }).strict())
      .optional()
      .describe(
        "The options this caller last read; an update is refused with PROPERTY_CHANGED when they differ",
      ),
    expectedName: z
      .string()
      .optional()
      .describe(
        "The name this caller last read; an update is refused with PROPERTY_CHANGED when the property's name differs",
      ),
    naturalKey: z
      .boolean()
      .optional()
      .describe(
        "Declare or clear this ordinary text property as the collection's single natural key",
      ),
    visibility: z
      .enum(DOCUMENT_PROPERTY_VISIBILITIES)
      .optional()
      .describe("When this property should appear on document pages"),
    options: z
      .object({
        options: z
          .array(
            z
              .object({
                id: z.string(),
                name: z.string(),
                color: z.string(),
                description: z.string().optional(),
              })
              .strict(),
          )
          .optional(),
        formula: z.string().optional(),
        relation: z
          .object({
            databaseId: z.string().nullable().optional(),
            parent: z.boolean().optional(),
            dependency: z.enum(DEPENDENCY_ROLES).optional(),
          })
          .strict()
          .optional(),
        rollup: z
          .object({
            relationPropertyId: z.string().nullable().optional(),
            targetPropertyId: z.string().nullable().optional(),
            aggregation: z
              .enum([
                "count",
                "count_values",
                "count_unique",
                "sum",
                "average",
                "min",
                "max",
              ])
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional()
      .describe(
        "Select/status/multi-select options, formula expression, relation target, or rollup config",
      ),
  })
  .strict();

export default defineAction({
  searchHints: ["add a column", "table column", "database field"],
  description:
    "Create an ordinary Content collection property (a `blocks` property adds an empty tab to every row's page) or safely update its metadata, select options (add, update, reorder, or remove one no row or saved view filter uses), and natural-key role using an exact target, fresh schema revision, and idempotency key.",
  mcpTool: true,
  mcpApp: { structuredContent: true },
  agentInputSchema: configureDocumentPropertyAgentSchema,
  schema: z.union([
    configureDocumentPropertyAgentSchema,
    legacyConfigureDocumentPropertySchema,
  ]),
  audit: {
    recordInputs: false,
    target: (args) => ({
      type: "content-database",
      id:
        "operation" in args
          ? args.target.databaseId
          : (args.databaseId ?? args.documentId),
      visibility: "private",
    }),
    summary: (_args, result) =>
      setupAuditSummary(result, "Configured a Content database property"),
  },
  // The app's own calls, whose documentId may be a row, name nothing.
  changeResource: (input) =>
    "operation" in input
      ? documentChangeResource(input.target.databaseDocumentId)
      : null,
  run: async (args, context) => {
    if (context?.caller === "mcp") {
      configureDocumentPropertyAgentSchema.parse(args);
    }
    if ("operation" in args) {
      if (
        args.operation === "create" &&
        args.definition.type === "relation" &&
        args.definition.parent === true
      ) {
        await assertLabEnabled(CONTENT_SUB_ITEMS, context);
      }
      if (
        args.operation === "create" &&
        args.definition.type === "relation" &&
        args.definition.dependency !== undefined
      ) {
        await assertLabEnabled(CONTENT_DEPENDENCIES, context);
      }
      const result = await runConfigureDocumentProperty(args, context);
      await refreshAfterSetup(result.receipt);
      return result;
    }
    const access = await assertAccess("document", args.documentId, "editor");
    const document = access.resource;
    const db = getDb();
    const now = new Date().toISOString();
    const name = args.name.trim();
    const type = args.type as DocumentPropertyType;
    const propertyId = args.id ?? nanoid();
    let optionsJson = optionsForNewProperty(type, args.options as any);
    const database = await resolvePropertyDatabaseForDocument(
      document,
      args.databaseId,
      "editor",
    );
    if (!database) {
      throw new Error(
        "Properties belong to databases. Create or open a database before adding properties.",
      );
    }
    // Without an id this creates a property. Edits to one a system collection
    // already has still go through, so it can be renamed or cleaned up.
    if (!args.id) assertOrdinaryPropertySetupAllowed(database, type);
    if (args.icon !== undefined) {
      const userEmail = getRequestUserEmail();
      if (!userEmail) throw new Error("Authentication is required.");
      await verifyPrivateIconAssignment({
        icon: args.icon,
        userEmail,
        orgId: database.orgId,
      });
    }
    const createsParent =
      !args.id &&
      type === "relation" &&
      args.options?.relation?.parent === true;
    if (createsParent) await assertLabEnabled(CONTENT_SUB_ITEMS, context);
    const createsDependency =
      !args.id && type === "relation"
        ? (args.options?.relation?.dependency ?? null)
        : null;
    if (createsDependency) {
      await assertLabEnabled(CONTENT_DEPENDENCIES, context);
      if (createsParent) {
        throw new ActionContractError(
          "A Parent column can't also be a Dependencies column.",
          { errorCode: "UNSUPPORTED_SCHEMA_CHANGE", statusCode: 400 },
        );
      }
    }
    let requestedRelationTarget =
      createsParent || createsDependency
        ? (args.options?.relation?.databaseId ?? database.id)
        : args.options?.relation?.databaseId;
    if (createsParent && requestedRelationTarget !== database.id) {
      throw new ActionContractError(
        "A Parent column links rows of its own collection.",
        { errorCode: "UNSUPPORTED_SCHEMA_CHANGE", statusCode: 400 },
      );
    }
    if (createsDependency && requestedRelationTarget !== database.id) {
      throw new ActionContractError(
        "Blocked by and Blocking link rows of their own collection.",
        { errorCode: "UNSUPPORTED_SCHEMA_CHANGE", statusCode: 400 },
      );
    }
    if (type === "relation" && !requestedRelationTarget && args.id) {
      // Metadata-only updates (rename, visibility) keep the existing target.
      const [current] = await db
        .select({
          type: schema.documentPropertyDefinitions.type,
          optionsJson: schema.documentPropertyDefinitions.optionsJson,
        })
        .from(schema.documentPropertyDefinitions)
        .where(
          and(
            eq(schema.documentPropertyDefinitions.id, args.id),
            eq(
              schema.documentPropertyDefinitions.ownerEmail,
              document.ownerEmail,
            ),
            eq(schema.documentPropertyDefinitions.databaseId, database.id),
          ),
        );
      if (current?.type === "relation") {
        requestedRelationTarget = parsePropertyOptions(current.optionsJson)
          .relation?.databaseId;
      }
    }
    const relationTarget =
      type === "relation"
        ? await assertRelationTargetDatabase(db, {
            sourceDatabase: database,
            targetDatabaseId: requestedRelationTarget,
          })
        : null;
    if (relationTarget) {
      optionsJson = serializePropertyOptions({
        relation: {
          databaseId: relationTarget.id,
          ...(createsParent ? { parent: true } : {}),
          ...(createsDependency ? { dependency: createsDependency } : {}),
        },
      });
    }
    if (args.naturalKey === true && type !== "text") {
      throw new Error(
        "A database natural key must be an ordinary text property.",
      );
    }
    if (args.naturalKey !== undefined && database.systemRole) {
      throw new Error("System databases cannot configure a natural key.");
    }

    if (args.id) {
      const [existing] = await db
        .select()
        .from(schema.documentPropertyDefinitions)
        .where(
          and(
            eq(schema.documentPropertyDefinitions.id, args.id),
            eq(
              schema.documentPropertyDefinitions.ownerEmail,
              document.ownerEmail,
            ),
            eq(schema.documentPropertyDefinitions.databaseId, database.id),
          ),
        );
      if (!existing) throw new Error(`Property "${args.id}" not found`);
      await db.transaction(async (tx) => {
        const lockedDatabase = await lockPropertyCollection(
          tx as unknown as ReturnType<typeof getDb>,
          database,
          relationTarget,
        );
        let [lockedDefinition] = await tx
          .select()
          .from(schema.documentPropertyDefinitions)
          .where(
            and(
              eq(schema.documentPropertyDefinitions.id, args.id!),
              eq(
                schema.documentPropertyDefinitions.ownerEmail,
                document.ownerEmail,
              ),
              eq(schema.documentPropertyDefinitions.databaseId, database.id),
            ),
          );
        if (!lockedDefinition)
          throw new Error(`Property "${args.id}" not found`);
        if (
          lockedDatabase.naturalKeyPropertyId === args.id &&
          type !== "text"
        ) {
          throw new Error(
            "Clear the database natural key before changing this property's type.",
          );
        }
        if (lockedDefinition.systemRole) {
          throw new Error("System properties cannot be changed.");
        }
        if (lockedDefinition.type !== type) {
          assertOrdinaryPropertySetupAllowed(database, type);
        }
        if (
          isComputedPropertyType(
            lockedDefinition.type as DocumentPropertyType,
          ) &&
          lockedDefinition.type !== type
        ) {
          throw new Error("Computed property types cannot be changed.");
        }

        const lockedOptions = parsePropertyOptions(
          lockedDefinition.optionsJson,
        );
        if (
          (args.expectedType !== undefined &&
            lockedDefinition.type !== args.expectedType) ||
          (args.expectedName !== undefined &&
            lockedDefinition.name !== args.expectedName) ||
          (args.expectedOptions !== undefined &&
            optionListKey(lockedOptions.options) !==
              optionListKey(args.expectedOptions))
        ) {
          throw new ActionContractError(
            `"${lockedDefinition.name}" changed since it was read. Read it again, then make the change.`,
            {
              errorCode: "PROPERTY_CHANGED",
              statusCode: 409,
              details: {
                propertyId: lockedDefinition.id,
                type: lockedDefinition.type,
              },
            },
          );
        }
        const lockedRelationTarget =
          lockedDefinition.type === "relation"
            ? (lockedOptions.relation?.databaseId ?? null)
            : null;
        if (
          type === "relation" &&
          isSubItemsParentProperty({
            type: lockedDefinition.type,
            options: lockedOptions,
          })
        ) {
          optionsJson = serializePropertyOptions({
            relation: { databaseId: lockedRelationTarget, parent: true },
          });
        }
        const lockedDependencyRole = dependencyRole({
          type: lockedDefinition.type,
          options: lockedOptions,
        });
        if (type === "relation" && lockedDependencyRole) {
          optionsJson = serializePropertyOptions({
            relation: {
              databaseId: lockedRelationTarget,
              dependency: lockedDependencyRole,
            },
          });
        }
        if (
          relationTarget &&
          lockedRelationTarget &&
          lockedRelationTarget !== relationTarget.id
        ) {
          throw new ActionContractError(
            "Create a new relation property to link a different database.",
            { errorCode: "RELATION_TARGET_IMMUTABLE", statusCode: 400 },
          );
        }
        const lockedIsPrimaryBlocks =
          isBlocksPropertyType(lockedDefinition.type as DocumentPropertyType) &&
          isPrimaryBlocksField(lockedOptions);
        if (lockedIsPrimaryBlocks && lockedDefinition.type !== type) {
          throw new Error(
            "The primary Content (Blocks) field cannot change type. Delete it from the database view to remove the body.",
          );
        }
        // Renaming or hiding a Blocks field renames or hides every row's tab.
        if (
          lockedDefinition.type === type &&
          isBlocksPropertyType(type) &&
          (name !== lockedDefinition.name ||
            (args.visibility !== undefined &&
              normalizePropertyVisibility(args.visibility) !==
                normalizePropertyVisibility(lockedDefinition.visibility)))
        )
          await lockRowsAndAssertAgentsMayEditTabs(
            tx as unknown as ReturnType<typeof getDb>,
            database.id,
            context,
          );
        const ruleDefinitions = await columnRuleDefinitions(
          tx as unknown as ReturnType<typeof getDb>,
          database.id,
        );
        if (lockedDefinition.type !== type) {
          assertNoColumnRuleOn(ruleDefinitions, propertyId, "type");
        } else {
          assertKeepsRuledOptions(
            ruleDefinitions,
            propertyId,
            parsePropertyOptions(optionsJson).options,
          );
        }
        if (
          lockedDefinition.type === type &&
          optionListKey(lockedOptions.options) !==
            optionListKey(parsePropertyOptions(optionsJson).options) &&
          (await propertySavesValueEditsToSource(
            tx as unknown as ReturnType<typeof getDb>,
            propertyId,
          ))
        ) {
          throw new ActionContractError(
            `The options of "${lockedDefinition.name}" come from Builder. Add the option in Builder, then refresh the source.`,
            { errorCode: "SOURCE_OPTIONS_LOCKED", statusCode: 400 },
          );
        }
        // The rule isn't part of this action's options: a rename keeps it.
        const keptFreezeRule =
          lockedDefinition.type === type
            ? lockedOptions.blocks?.freezeWhen
            : undefined;
        if (keptFreezeRule) {
          optionsJson = serializePropertyOptions({
            ...parsePropertyOptions(optionsJson),
            blocks: { primary: false, freezeWhen: keptFreezeRule },
          });
        }
        if (lockedDefinition.type !== type) {
          const memberships = await tx
            .select({
              id: schema.contentDatabaseItems.id,
              documentId: schema.contentDatabaseItems.documentId,
            })
            .from(schema.contentDatabaseItems)
            .where(eq(schema.contentDatabaseItems.databaseId, database.id));
          await lockDatabaseMemberships(
            tx,
            memberships.map((membership) => membership.id),
          );
          // Leaving Blocks deletes the text this field holds on every row, and
          // entering it adds a tab to every row.
          if (
            isBlocksPropertyType(
              lockedDefinition.type as DocumentPropertyType,
            ) !== isBlocksPropertyType(type)
          )
            await lockPagesAndAssertAgentsMayEditText(
              tx as unknown as ReturnType<typeof getDb>,
              memberships.map((membership) => membership.documentId),
              context,
            );
          [lockedDefinition] = await tx
            .select()
            .from(schema.documentPropertyDefinitions)
            .where(
              and(
                eq(schema.documentPropertyDefinitions.id, args.id!),
                eq(
                  schema.documentPropertyDefinitions.ownerEmail,
                  document.ownerEmail,
                ),
                eq(schema.documentPropertyDefinitions.databaseId, database.id),
              ),
            );
          if (!lockedDefinition) {
            throw new Error(`Property "${args.id}" not found`);
          }
          const [mappedSourceField] = await tx
            .select({ id: schema.contentDatabaseSourceFields.id })
            .from(schema.contentDatabaseSourceFields)
            .where(eq(schema.contentDatabaseSourceFields.propertyId, args.id!))
            .limit(1);
          if (mappedSourceField) {
            throw new Error(
              "A property bound to a source field must be unbound before changing its type.",
            );
          }
          await tx
            .delete(schema.documentPropertyValues)
            .where(
              and(
                eq(schema.documentPropertyValues.propertyId, args.id!),
                eq(
                  schema.documentPropertyValues.ownerEmail,
                  document.ownerEmail,
                ),
              ),
            );
          await tx
            .delete(schema.contentDatabaseItemKeyClaims)
            .where(
              and(
                eq(schema.contentDatabaseItemKeyClaims.databaseId, database.id),
                eq(schema.contentDatabaseItemKeyClaims.propertyId, args.id!),
              ),
            );
          if (
            isBlocksPropertyType(
              lockedDefinition.type as DocumentPropertyType,
            ) &&
            !isBlocksPropertyType(type)
          ) {
            await deleteBlocksFieldIdentity({
              db: tx as unknown as ReturnType<typeof getDb>,
              propertyId: args.id!,
            });
            await tx
              .delete(schema.documentBlockFieldContents)
              .where(
                eq(schema.documentBlockFieldContents.propertyId, args.id!),
              );
          }
        }

        await tx
          .update(schema.documentPropertyDefinitions)
          .set({
            name,
            ...(args.description === undefined
              ? {}
              : { description: args.description.trim() }),
            ...(args.icon === undefined
              ? {}
              : {
                  icon:
                    args.icon === null ? null : serializeIconValue(args.icon),
                }),
            type,
            visibility:
              args.visibility === undefined
                ? normalizePropertyVisibility(lockedDefinition.visibility)
                : normalizePropertyVisibility(args.visibility),
            optionsJson:
              lockedIsPrimaryBlocks && isBlocksPropertyType(type)
                ? serializePropertyOptions({ blocks: { primary: true } })
                : optionsJson,
            updatedAt: now,
          })
          .where(eq(schema.documentPropertyDefinitions.id, args.id!));
        if (args.icon !== undefined) {
          await syncPrivateIconReference(
            tx as unknown as ReturnType<typeof getDb>,
            {
              elementType: "property",
              elementId: args.id!,
              documentId: database.documentId,
              icon: args.icon,
              ownerEmail: document.ownerEmail,
              orgId: database.orgId,
            },
          );
        }
        await configureNaturalKey(tx, {
          database: lockedDatabase,
          propertyId,
          naturalKey: args.naturalKey,
          ownerEmail: document.ownerEmail,
          now,
        });
      });
    } else {
      await withPositionLock(
        propertyDefinitionsPositionScope(database.id),
        async () => {
          await db.transaction(async (tx) => {
            const lockedDatabase = await lockPropertyCollection(
              tx as unknown as ReturnType<typeof getDb>,
              database,
              relationTarget,
            );
            if (createsDependency) {
              const conflict = dependencyColumnConflict(
                await tx
                  .select({
                    type: schema.documentPropertyDefinitions.type,
                    optionsJson: schema.documentPropertyDefinitions.optionsJson,
                  })
                  .from(schema.documentPropertyDefinitions)
                  .where(
                    eq(
                      schema.documentPropertyDefinitions.databaseId,
                      database.id,
                    ),
                  ),
                createsDependency,
              );
              if (conflict) {
                throw new ActionContractError(conflict, {
                  errorCode: "UNSUPPORTED_SCHEMA_CHANGE",
                  statusCode: 400,
                });
              }
            }
            if (createsParent) {
              const definitions = await tx
                .select({
                  type: schema.documentPropertyDefinitions.type,
                  optionsJson: schema.documentPropertyDefinitions.optionsJson,
                })
                .from(schema.documentPropertyDefinitions)
                .where(
                  eq(
                    schema.documentPropertyDefinitions.databaseId,
                    database.id,
                  ),
                );
              if (
                definitions.some((definition) =>
                  isSubItemsParentProperty({
                    type: definition.type,
                    options: parsePropertyOptions(definition.optionsJson),
                  }),
                )
              ) {
                throw new ActionContractError(
                  "This collection already has a Parent column.",
                  { errorCode: "UNSUPPORTED_SCHEMA_CHANGE", statusCode: 400 },
                );
              }
            }
            // A new Blocks field adds a tab to every row.
            if (isBlocksPropertyType(type))
              await lockRowsAndAssertAgentsMayEditTabs(
                tx as unknown as ReturnType<typeof getDb>,
                database.id,
                context,
              );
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
                  eq(
                    schema.documentPropertyDefinitions.databaseId,
                    database.id,
                  ),
                ),
              );

            await tx.insert(schema.documentPropertyDefinitions).values({
              id: propertyId,
              ownerEmail: document.ownerEmail,
              orgId: document.orgId ?? null,
              databaseId: database.id,
              name,
              description: args.description?.trim() ?? "",
              icon:
                args.icon === undefined || args.icon === null
                  ? null
                  : serializeIconValue(args.icon),
              type,
              visibility: normalizePropertyVisibility(args.visibility),
              optionsJson,
              position: nextAppendPosition(maxPos?.max),
              createdAt: now,
              updatedAt: now,
            });
            await syncPrivateIconReference(
              tx as unknown as ReturnType<typeof getDb>,
              {
                elementType: "property",
                elementId: propertyId,
                documentId: database.documentId,
                icon: args.icon ?? null,
                ownerEmail: document.ownerEmail,
                orgId: database.orgId,
              },
            );
            await configureNaturalKey(tx, {
              database: lockedDatabase,
              propertyId,
              naturalKey: args.naturalKey,
              ownerEmail: document.ownerEmail,
              now,
            });
          });
        },
      );
    }

    await writeAppState("refresh-signal", { ts: Date.now() });

    return {
      documentId: args.documentId,
      databaseId: database.id,
      // The property this call created or updated. A collaborator's create can
      // land in `properties` too, so callers read this rather than guessing.
      propertyId,
      properties: await listPropertiesForDocument(document, database.id),
    };
  },
  link: ({ result }) => {
    const receipt = (
      result as {
        receipt?: { target?: { databaseDocumentId?: string } };
      } | null
    )?.receipt;
    const documentId = receipt?.target?.databaseDocumentId;
    if (!documentId) return null;
    return {
      url: buildDeepLink({
        app: "content",
        view: "editor",
        to: `/page/${encodeURIComponent(documentId)}`,
        params: { documentId },
      }),
      label: "Open in Content",
      view: "editor",
    };
  },
});

async function configureNaturalKey(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  args: {
    database: typeof schema.contentDatabases.$inferSelect;
    propertyId: string;
    naturalKey: boolean | undefined;
    ownerEmail: string;
    now: string;
  },
) {
  if (args.naturalKey === undefined) return;
  if (!args.naturalKey) {
    if (args.database.naturalKeyPropertyId === args.propertyId) {
      await tx
        .delete(schema.contentDatabaseItemKeyClaims)
        .where(
          and(
            eq(
              schema.contentDatabaseItemKeyClaims.databaseId,
              args.database.id,
            ),
            eq(schema.contentDatabaseItemKeyClaims.propertyId, args.propertyId),
          ),
        );
      await tx
        .update(schema.contentDatabases)
        .set({ naturalKeyPropertyId: null, updatedAt: args.now })
        .where(eq(schema.contentDatabases.id, args.database.id));
    }
    return;
  }
  if (
    args.database.naturalKeyPropertyId &&
    args.database.naturalKeyPropertyId !== args.propertyId
  ) {
    throw new Error(
      "Clear the existing database natural key before configuring another one.",
    );
  }
  const [sourceField] = await tx
    .select({ id: schema.contentDatabaseSourceFields.id })
    .from(schema.contentDatabaseSourceFields)
    .where(eq(schema.contentDatabaseSourceFields.propertyId, args.propertyId))
    .limit(1);
  if (sourceField) {
    throw new Error("A source-managed property cannot be a natural key.");
  }
  const values = await tx
    .select({
      valueJson: schema.documentPropertyValues.valueJson,
      itemId: schema.contentDatabaseItems.id,
      documentId: schema.contentDatabaseItems.documentId,
    })
    .from(schema.contentDatabaseItems)
    .innerJoin(
      schema.documentPropertyValues,
      and(
        eq(
          schema.documentPropertyValues.documentId,
          schema.contentDatabaseItems.documentId,
        ),
        eq(schema.documentPropertyValues.propertyId, args.propertyId),
      ),
    )
    .where(eq(schema.contentDatabaseItems.databaseId, args.database.id));
  const claims = new Map<string, (typeof values)[number]>();
  for (const value of values) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(value.valueJson);
    } catch {
      throw new Error("Natural key values must be readable strings.");
    }
    if (parsed === null || parsed === "") continue;
    if (typeof parsed !== "string") {
      throw new Error("Natural key values must be non-empty strings.");
    }
    if (!parsed.trim()) {
      throw new Error("Natural key values must be non-empty strings.");
    }
    if (claims.has(value.valueJson)) {
      throw new Error(
        `Natural key value ${value.valueJson} belongs to more than one row.`,
      );
    }
    claims.set(value.valueJson, value);
  }
  await tx
    .delete(schema.contentDatabaseItemKeyClaims)
    .where(
      and(
        eq(schema.contentDatabaseItemKeyClaims.databaseId, args.database.id),
        eq(schema.contentDatabaseItemKeyClaims.propertyId, args.propertyId),
      ),
    );
  if (claims.size > 0) {
    await tx.insert(schema.contentDatabaseItemKeyClaims).values(
      [...claims.entries()].map(([keyValueJson, value]) => ({
        id: nanoid(),
        ownerEmail: args.ownerEmail,
        orgId: args.database.orgId,
        databaseId: args.database.id,
        propertyId: args.propertyId,
        keyValueJson,
        itemId: value.itemId,
        documentId: value.documentId,
        createdAt: args.now,
        updatedAt: args.now,
      })),
    );
  }
  await tx
    .update(schema.contentDatabases)
    .set({ naturalKeyPropertyId: args.propertyId, updatedAt: args.now })
    .where(eq(schema.contentDatabases.id, args.database.id));
}
