import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, asc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import type {
  BuilderCmsModelFieldSummary,
  ContentDatabaseResponsePayload,
  ContentDatabaseSourceFederation,
  ContentDatabaseSourceType,
} from "../shared/api.js";
import { sanitizeNormalizationFormula } from "../shared/properties.js";
import {
  ANALYTICS_SOURCE_MAX_ROWS,
  analyticsMatchColumnProblem,
  analyticsSourceStillFits,
  readAnalyticsPanelSource,
} from "./_analytics-panel-source-adapter.js";
import {
  BUILDER_CMS_MAX_READ_LIMIT,
  readBuilderCmsContentEntries,
  readBuilderCmsModelFields,
} from "./_builder-cms-read-client.js";
import type { BuilderCmsSourceEntry } from "./_builder-cms-source-adapter.js";
import { getContentDatabaseSourceAdapter } from "./_content-database-source-adapters.js";
import {
  READ_ONLY_SOURCE_REFRESH_CLAIM_LEASE_MS,
  assertCompatibleLocalJoin,
  enqueueBuilderBodyHydrationForItems,
  ensureDatabaseSourceProperty,
  importBuilderCmsEntriesAsDatabaseItems,
  mapBuilderCmsEntriesToLocalItems,
  mutateContentDatabaseSourceMetadata,
  replaceMockSourceRows,
  resolveDatabaseForSourceMutation,
  seedMockSourceFields,
  seedSecondarySourceFields,
  sourceSetupPayload,
  storeSecondarySourceRows,
  updateBuilderCmsSourceReadMetadata,
  updateReadOnlySourceMetadata,
  writeSourceFederation,
} from "./_database-source-utils.js";
import {
  contentDatabaseResponseForCaller,
  getContentDatabaseResponse,
} from "./_database-utils.js";
import { assertNotGitHubSource } from "./_document-source.js";
import { readLocalTableEntries } from "./_local-table-source.js";

const normalizationFormulaSchema = z
  .string()
  .max(1000)
  .refine((value) => sanitizeNormalizationFormula(value) !== null, {
    message:
      "Normalization formula contains an unsafe regex or invalid expression.",
  });

const joinSideSchema = z.object({
  keyField: z.string(),
  normalizationFormula: normalizationFormulaSchema,
});

const joinSchema = z.object({
  canonicalKey: z.object({
    propertyId: z.string().nullable().optional(),
    label: z.string(),
    type: z.string().default("text"),
  }),
  primary: joinSideSchema,
  secondary: joinSideSchema,
  columnBindings: z
    .array(
      z.object({
        propertyId: z.string().nullable().optional(),
        localFieldKey: z.string().nullable().optional(),
        role: z.enum(["primary", "mirror"]),
        primarySourceId: z.string().nullable().optional(),
        sourceFieldKey: z.string(),
      }),
    )
    .optional(),
});

type SourceRecord = typeof schema.contentDatabaseSources.$inferSelect;

function identityFederation(
  role: "primary" | "secondary",
  side: z.infer<typeof joinSideSchema>,
  canonicalKey: {
    propertyId?: string | null;
    label: string;
    type?: string;
  },
  columnBindings?: z.infer<typeof joinSchema>["columnBindings"],
): ContentDatabaseSourceFederation {
  return {
    role,
    keyField: side.keyField,
    normalizationFormula: side.normalizationFormula,
    join: {
      kind: "identity",
      collection: null,
      localExpr: "{canonical}",
      remoteKeyField: side.keyField,
      normalizationFormula: side.normalizationFormula,
    },
    canonicalKey: {
      propertyId: canonicalKey.propertyId ?? null,
      label: canonicalKey.label,
      type: canonicalKey.type ?? "text",
    },
    columnBindings:
      role === "secondary"
        ? columnBindings?.map((binding) => ({
            propertyId: binding.propertyId ?? null,
            localFieldKey: binding.localFieldKey ?? null,
            role: binding.role,
            primarySourceId: binding.primarySourceId ?? null,
            sourceFieldKey: binding.sourceFieldKey,
          }))
        : undefined,
  };
}

function sourceType(value: string): ContentDatabaseSourceType {
  if (
    value === "builder-cms" ||
    value === "local-table" ||
    value === "notion-database" ||
    value === "analytics-panel"
  )
    return value;
  return "mock-local";
}

function sourceRole(source: SourceRecord): "primary" | "secondary" | null {
  try {
    const parsed = JSON.parse(source.metadataJson ?? "{}") as {
      federation?: { role?: string };
    };
    return parsed.federation?.role === "primary" ||
      parsed.federation?.role === "secondary"
      ? parsed.federation.role
      : null;
  } catch {
    return null;
  }
}

function builderSourceReadBinding(source: SourceRecord) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(source.metadataJson ?? "{}");
  } catch {
    fail("Builder source connection metadata is unreadable.", {
      errorCode: "builder_source_binding_invalid",
      statusCode: 412,
    });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    fail("Builder source connection metadata is unreadable.", {
      errorCode: "builder_source_binding_invalid",
      statusCode: 412,
    });
  }
  const metadata = parsed as Record<string, unknown>;
  return {
    expectedSourceSpace:
      typeof metadata.builderSpacePublicKey === "string"
        ? metadata.builderSpacePublicKey
        : null,
    expectedSourceConnectionId:
      typeof metadata.connectionId === "string" ? metadata.connectionId : null,
  };
}

async function clearSourceFederation(sourceId: string, now: string) {
  await mutateContentDatabaseSourceMetadata({
    sourceId,
    now,
    buildPatch: (current) => {
      let metadata: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(current.metadataJson ?? "{}") as unknown;
        metadata =
          parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : {};
      } catch {
        metadata = {};
      }
      // This compare-and-swap must win before replacing any fields or rows.
      if (
        metadata.readOnlyRefreshClaimId &&
        typeof metadata.readOnlyRefreshClaimedAt === "string" &&
        Date.now() - Date.parse(metadata.readOnlyRefreshClaimedAt) <
          READ_ONLY_SOURCE_REFRESH_CLAIM_LEASE_MS
      ) {
        fail(
          "A refresh is in progress. Wait for it to finish before changing how this source is used.",
          { errorCode: "source_refresh_in_progress", statusCode: 409 },
        );
      }
      delete metadata.readOnlyRefreshClaimId;
      delete metadata.readOnlyRefreshClaimedAt;
      delete metadata.federation;
      return { metadataJson: JSON.stringify(metadata) };
    },
    failureMessage:
      "Source metadata changed repeatedly while clearing federation settings.",
  });
}

export async function removeRowsOwnedOnlyBySource(args: {
  databaseId: string;
  sourceId: string;
}) {
  const db = getDb();
  await db.transaction(async (tx) => {
    const [lockedDatabase] = await tx
      .update(schema.contentDatabases)
      .set({ updatedAt: sql`${schema.contentDatabases.updatedAt}` })
      .where(
        and(
          eq(schema.contentDatabases.id, args.databaseId),
          isNull(schema.contentDatabases.deletedAt),
        ),
      )
      .returning({ id: schema.contentDatabases.id });
    if (!lockedDatabase) throw new Error("Database is no longer active.");

    const targetRows = await tx
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, args.sourceId));
    const siblingSources = await tx
      .select({ id: schema.contentDatabaseSources.id })
      .from(schema.contentDatabaseSources)
      .where(
        and(
          eq(schema.contentDatabaseSources.databaseId, args.databaseId),
          ne(schema.contentDatabaseSources.id, args.sourceId),
        ),
      );
    const otherRows = siblingSources.length
      ? await tx
          .select()
          .from(schema.contentDatabaseSourceRows)
          .where(
            inArray(
              schema.contentDatabaseSourceRows.sourceId,
              siblingSources.map((source) => source.id),
            ),
          )
      : [];
    const otherDocumentIds = new Set(
      otherRows.map((row) => row.documentId).filter(Boolean),
    );
    const itemIds = targetRows
      .filter(
        (row) =>
          row.databaseItemId &&
          row.documentId &&
          !otherDocumentIds.has(row.documentId),
      )
      .map((row) => row.databaseItemId as string);
    if (itemIds.length === 0) return;
    await tx
      .delete(schema.contentDatabaseItemKeyClaims)
      .where(
        and(
          eq(schema.contentDatabaseItemKeyClaims.databaseId, args.databaseId),
          inArray(schema.contentDatabaseItemKeyClaims.itemId, itemIds),
        ),
      );
    await tx
      .delete(schema.contentDatabaseItems)
      .where(
        and(
          eq(schema.contentDatabaseItems.databaseId, args.databaseId),
          inArray(schema.contentDatabaseItems.id, itemIds),
        ),
      );
  });
}

export async function readBuilderCmsEntriesForRoleChange(
  args: {
    model: string;
    existingFieldPaths?: readonly string[];
    expectedSourceSpace?: string | null;
    expectedSourceConnectionId?: string | null;
  },
  dependencies: {
    readModelFields?: typeof readBuilderCmsModelFields;
    readEntries?: typeof readBuilderCmsContentEntries;
  } = {},
) {
  const readModelFields =
    dependencies.readModelFields ?? readBuilderCmsModelFields;
  const readEntries = dependencies.readEntries ?? readBuilderCmsContentEntries;
  let modelFields: BuilderCmsModelFieldSummary[] = [];
  let modelFieldsError: unknown = null;
  try {
    modelFields = await readModelFields({
      model: args.model,
      expectedSourceSpace: args.expectedSourceSpace,
      expectedSourceConnectionId: args.expectedSourceConnectionId,
    });
  } catch (error) {
    modelFieldsError = error;
  }
  const read = await readEntries({
    model: args.model,
    fieldPaths: [
      ...(args.existingFieldPaths ?? []),
      ...modelFields.map((field) => `data.${field.name}`),
    ],
    expectedSourceSpace: args.expectedSourceSpace,
    expectedSourceConnectionId: args.expectedSourceConnectionId,
    requireBoundOAuth: true,
    limit: BUILDER_CMS_MAX_READ_LIMIT,
  });
  if (modelFieldsError) throw modelFieldsError;
  if (read.state !== "live") {
    throw new Error(
      read.message ??
        "Builder source could not be read for this role change; no source changes were made.",
    );
  }
  return { read, modelFields };
}

export async function readDetailsSourceEntries(args: {
  sourceType: ContentDatabaseSourceType;
  source: SourceRecord;
  limit: number;
  offset: number;
  documentId: string;
}): Promise<{
  entries: BuilderCmsSourceEntry[];
  modelFields: BuilderCmsModelFieldSummary[];
  readState: "live" | "unconfigured" | "error" | null;
  fetchedAt: string | null;
  message: string | null;
  metadata?: Record<string, unknown>;
}> {
  if (args.sourceType === "builder-cms") {
    const { read, modelFields } = await readBuilderCmsEntriesForRoleChange({
      model: args.source.sourceTable,
      ...builderSourceReadBinding(args.source),
    });
    if (read.progress.hasMore || read.progress.partial) {
      fail(
        "Builder returned only part of the details source. The collection has not changed.",
        {
          errorCode: "builder_details_incomplete",
          statusCode: 422,
        },
      );
    }
    return {
      entries: read.state === "live" ? read.entries : [],
      modelFields,
      readState: read.state,
      fetchedAt: read.fetchedAt,
      message: read.message,
    };
  }
  if (args.sourceType === "local-table") {
    const { entries, modelFields } = await readLocalTableEntries(
      args.source.sourceTable,
      { all: true },
    );
    return {
      entries,
      modelFields,
      readState: null,
      fetchedAt: null,
      message: null,
    };
  }
  if (args.sourceType === "analytics-panel") {
    const read = await readAnalyticsPanelSource({
      sourceTable: args.source.sourceTable,
      limit: ANALYTICS_SOURCE_MAX_ROWS,
      offset: 0,
      documentId: args.documentId,
    });
    return {
      entries: read.entries,
      modelFields: read.fields,
      readState: read.state,
      fetchedAt: read.fetchedAt,
      message: read.message,
      ...(read.metadata ? { metadata: read.metadata } : {}),
    };
  }
  if (args.sourceType === "notion-database") {
    const read = await getContentDatabaseSourceAdapter("notion-database")!.read(
      {
        sourceTable: args.source.sourceTable,
        limit: args.limit,
        offset: args.offset,
      },
    );
    return {
      entries: read.entries,
      modelFields: read.fields,
      readState: read.state,
      fetchedAt: read.fetchedAt,
      message: read.message,
    };
  }
  return {
    entries: [],
    modelFields: [],
    readState: null,
    fetchedAt: null,
    message: null,
  };
}

export default defineAction({
  description:
    "Change how an attached content collection source participates: add more item rows, or add details to existing rows through a confirmed match key.",
  schema: z.object({
    databaseId: z.string().optional().describe("Collection ID"),
    documentId: z.string().optional().describe("Collection document/page ID"),
    sourceId: z.string().describe("Attached source ID to change."),
    relationshipMode: z
      .enum(["items", "details"])
      .describe("items adds rows; details joins fields onto existing rows."),
    join: joinSchema
      .optional()
      .describe("Required when changing a source to add details."),
    limit: z.coerce.number().int().min(1).max(500).default(100),
    offset: z.coerce.number().int().min(0).default(0),
  }),
  needsApproval: ({ relationshipMode }, ctx) =>
    relationshipMode === "details" && isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (args, context): Promise<ContentDatabaseResponsePayload> => {
    const database = await resolveDatabaseForSourceMutation(args);
    if (!database) throw new Error("Database not found.");
    await assertAccess("document", database.documentId, "editor");

    const db = getDb();
    const now = new Date().toISOString();
    const sources = await db
      .select()
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.databaseId, database.id))
      .orderBy(asc(schema.contentDatabaseSources.createdAt));
    const source = sources.find((item) => item.id === args.sourceId) ?? null;
    if (!source) throw new Error("Source not found.");
    assertNotGitHubSource(source);

    const normalizedType = sourceType(source.sourceType);

    if (args.relationshipMode === "details") {
      if (!args.join) {
        throw new Error("Choose a match key before adding source details.");
      }
      const primary =
        sources.find(
          (item) => item.id !== source.id && sourceRole(item) !== "secondary",
        ) ?? null;
      if (!primary) {
        throw new Error("Add an item source before adding source details.");
      }

      assertCompatibleLocalJoin(primary, args.join.primary);
      const read = await readDetailsSourceEntries({
        sourceType: normalizedType,
        source,
        limit: args.limit ?? 100,
        offset: args.offset ?? 0,
        documentId: database.documentId,
      });
      const { entries, modelFields } = read;
      if (normalizedType === "analytics-panel") {
        await updateReadOnlySourceMetadata({
          sourceId: source.id,
          sourceType: normalizedType,
          sourceTable: source.sourceTable,
          fetchedAt: read.fetchedAt ?? now,
          now,
          message: read.message,
          metadata: read.metadata,
        });
        const tooWide = await analyticsSourceStillFits({
          documentId: database.documentId,
          metadata: read.metadata ?? {},
        });
        if (tooWide) {
          fail(tooWide, {
            errorCode: "analytics_source_too_wide",
            statusCode: 403,
          });
        }
        const missingKey = analyticsMatchColumnProblem({
          fields: modelFields,
          keyField: args.join.secondary.keyField,
          metadata: read.metadata,
        });
        if (missingKey) {
          fail(missingKey, {
            errorCode: "analytics_source_key_missing",
            statusCode: 400,
          });
        }
      }
      await removeRowsOwnedOnlyBySource({
        databaseId: database.id,
        sourceId: source.id,
      });
      await storeSecondarySourceRows({
        sourceId: source.id,
        ownerEmail: database.ownerEmail,
        sourceType: normalizedType,
        sourceTable: source.sourceTable,
        entries,
        now,
      });
      if (normalizedType !== "analytics-panel" || modelFields.length > 0) {
        await seedSecondarySourceFields({
          sourceId: source.id,
          ownerEmail: database.ownerEmail,
          sourceType: normalizedType,
          modelFields,
          sampleEntry: entries[0],
          now,
        });
      }
      await writeSourceFederation({
        sourceId: source.id,
        federation: identityFederation(
          "secondary",
          args.join.secondary,
          args.join.canonicalKey,
          args.join.columnBindings,
        ),
        now,
      });
      await writeSourceFederation({
        sourceId: primary.id,
        federation: identityFederation(
          "primary",
          args.join.primary,
          args.join.canonicalKey,
        ),
        now,
      });
      await ensureDatabaseSourceProperty({ database, now });
    } else {
      if (normalizedType !== "builder-cms") {
        throw new Error("Only Builder sources can add more items right now.");
      }

      const existingSourceFields = await db
        .select({
          sourceFieldKey: schema.contentDatabaseSourceFields.sourceFieldKey,
        })
        .from(schema.contentDatabaseSourceFields)
        .where(eq(schema.contentDatabaseSourceFields.sourceId, source.id));
      const { read, modelFields: builderModelFields } =
        await readBuilderCmsEntriesForRoleChange({
          model: source.sourceTable,
          existingFieldPaths: existingSourceFields.map(
            (field) => field.sourceFieldKey,
          ),
          ...builderSourceReadBinding(source),
        });
      const entries = read.state === "live" ? read.entries : [];
      await clearSourceFederation(source.id, now);
      await db
        .delete(schema.contentDatabaseSourceFields)
        .where(eq(schema.contentDatabaseSourceFields.sourceId, source.id));

      let importedEntriesByDocumentId = new Map<
        string,
        BuilderCmsSourceEntry
      >();
      if (read.state === "live") {
        const importResult = await importBuilderCmsEntriesAsDatabaseItems({
          database,
          sourceId: source.id,
          entries,
          now,
          sourceTable: source.sourceTable,
          existingSourceRows: [],
          skipTitleDedup: true,
        });
        importedEntriesByDocumentId = importResult.importedEntriesByDocumentId;
      }
      const refreshedSetup = await sourceSetupPayload(database.id);
      const builderEntriesByDocumentId =
        read.state === "live"
          ? mapBuilderCmsEntriesToLocalItems({
              entries,
              items: refreshedSetup.response.items,
              sourceTable: source.sourceTable,
              now,
              existingRows: [],
              importedEntriesByDocumentId,
            })
          : new Map<string, BuilderCmsSourceEntry>();
      await seedMockSourceFields({
        sourceId: source.id,
        ownerEmail: database.ownerEmail,
        sourceType: "builder-cms",
        properties: refreshedSetup.properties,
        builderModelFields,
        builderSampleEntries: entries,
        now,
      });
      await replaceMockSourceRows({
        sourceId: source.id,
        ownerEmail: database.ownerEmail,
        sourceType: "builder-cms",
        sourceTable: source.sourceTable,
        items: refreshedSetup.response.items.filter((item) =>
          builderEntriesByDocumentId.has(item.document.id),
        ),
        now,
        builderEntriesByDocumentId,
      });
      if (read.state === "live") {
        await enqueueBuilderBodyHydrationForItems({
          sourceId: source.id,
          ownerEmail: database.ownerEmail,
          orgId: database.orgId,
          sourceTable: source.sourceTable,
          items: refreshedSetup.response.items.filter((item) =>
            builderEntriesByDocumentId.has(item.document.id),
          ),
          builderEntriesByDocumentId,
          now,
        });
      }
      await updateBuilderCmsSourceReadMetadata({
        sourceId: source.id,
        sourceTable: source.sourceTable,
        readState: read.state,
        entryCount: entries.length,
        matchedRowCount: builderEntriesByDocumentId.size,
        fetchedAt: read.fetchedAt,
        now,
        message: read.message,
        syncState: "linked",
        builderModelFields,
      });

      const latestSources = await db
        .select()
        .from(schema.contentDatabaseSources)
        .where(eq(schema.contentDatabaseSources.databaseId, database.id));
      const hasOtherDetails = latestSources.some(
        (item) => item.id !== source.id && sourceRole(item) === "secondary",
      );
      if (!hasOtherDetails) {
        for (const item of latestSources) {
          if (sourceRole(item) === "primary") {
            await clearSourceFederation(item.id, now);
          }
        }
      }
      await ensureDatabaseSourceProperty({ database, now });
    }

    return contentDatabaseResponseForCaller(
      await getContentDatabaseResponse(database.id, {
        limit: args.limit ?? 100,
        offset: args.offset ?? 0,
      }),
      context,
    );
  },
});
