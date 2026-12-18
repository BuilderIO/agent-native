import { fail, type ActionRunContext } from "@agent-native/core/action";
import { alias } from "@agent-native/core/db/schema";
import {
  getRequestOrgId,
  getRequestTimezone,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import {
  accessFilter,
  ROLE_RANK,
  resolveAccess,
  type ResolvedAccess,
  type ShareRole,
} from "@agent-native/core/sharing";
import {
  and,
  asc,
  desc,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  pagesAboveLeftOut,
  pagesAboveLeftOutFor,
} from "../server/lib/agent-leave-out.js";
import { getDocumentContextPath } from "../server/lib/document-context.js";
import {
  documentDiscoveryFilter,
  parseDocumentFavorite,
  parseDocumentHideFromSearch,
} from "../server/lib/documents.js";
import {
  CONTENT_DATABASE_FILTER_OPERATORS,
  type ContentDatabaseBodyHydration,
  type ContentDatabaseItem,
  type ContentDatabaseMembership,
  type ContentDatabaseResponse,
  type ContentDatabaseTableQuery,
  type ContentSidebarViewOrder,
  type DocumentProperty,
} from "../shared/api.js";
import { contentDatabaseViewsShowPageText } from "../shared/database-item-layout.js";
import {
  applyContentDatabaseTableQuery,
  contentDatabaseTableQueryUsesProperties,
} from "../shared/database-query.js";
import {
  compactContentDatabaseResponse,
  type ContentDatabaseRowsRead,
} from "../shared/database-row-properties.js";
import {
  buildListRowExcerpt,
  EXCERPT_SOURCE_CHARS,
} from "../shared/og-description.js";
import {
  evaluatePropertyFormula,
  isBlockingProperty,
  isBlocksPropertyType,
  isComputedPropertyType,
  isPrimaryBlocksField,
  parsePropertyValue,
  type DocumentPropertyType,
} from "../shared/properties.js";
import { deleteBlocksFieldIdentity } from "./_blocks-field-identity.js";
import {
  builderExecutionPayloadReference,
  cleanupBuilderPrivatePayload,
  enqueueBuilderPrivatePayloadCleanup,
  isBuilderPrivatePayloadBoundToSource,
} from "./_builder-cms-blob-custody.js";
import { favoriteDocumentIds } from "./_content-favorites.js";
import {
  listContentOrganizationMemberships,
  normalizeContentSpaceEmail,
  resolveContentSpaceAccess,
} from "./_content-space-access.js";
import { readOpenCommentSummaries } from "./_database-comment-summary.js";
import {
  CLOSED_KEY_OPERATION,
  databaseRowRevision,
  getDatabaseMutationContract,
} from "./_database-row-mutation.js";
import { getDatabaseSetupContract } from "./_database-setup-discovery.js";
import { configurationRevision } from "./_database-setup-mutation.js";
import { getAllContentDatabaseSourceSnapshots } from "./_database-source-utils.js";
import { softDeletedDatabaseDocumentExclusions } from "./_document-discovery-query.js";
import { serializeDocumentSource } from "./_document-source.js";
import {
  applyFederatedOverlayValues,
  federateSources,
} from "./_federation-join.js";
import {
  applyFilesSystemPropertyProjection,
  filesSystemPropertyProjection,
} from "./_files-system-properties.js";
import {
  propertyChangeIdsFor,
  propertyGenerationsFor,
  readPropertyTombstones,
  storedPropertyGenerations,
  type StoredPropertyChangeIds,
} from "./_property-generations.js";
import {
  listPropertiesForDatabaseDocuments,
  listPropertiesForDatabase,
  parseDatabaseViewConfig,
  readDatabasePropertySchema,
  serializeDatabase,
  type DatabasePropertySchema,
} from "./_property-utils.js";
export { getDocumentContextPath };

export const CONTENT_DATABASE_MAX_READ_LIMIT = 5_000;
/** Most rows one read loads page text for, since each page's text can be long. */
export const CONTENT_DATABASE_PAGE_TEXT_READ_LIMIT = 25;

const QUERY_PROJECTION_UNSUPPORTED_PROPERTY_TYPES =
  new Set<DocumentPropertyType>(["rollup", "form_response"]);

function boundedTableQueryProjectionPropertyIds(
  query: ContentDatabaseTableQuery,
  properties: DocumentProperty[],
) {
  let propertyIds = new Set(
    query.search.trim()
      ? properties.map((property) => property.definition.id)
      : [...query.filters, ...query.sorts]
          .map((constraint) => constraint.key)
          .filter((key) => key !== "name"),
  );
  if (
    properties.some(
      (property) =>
        propertyIds.has(property.definition.id) &&
        property.definition.type === "formula",
    )
  ) {
    propertyIds = new Set(properties.map((property) => property.definition.id));
  }
  for (const property of properties) {
    if (
      propertyIds.has(property.definition.id) &&
      QUERY_PROJECTION_UNSUPPORTED_PROPERTY_TYPES.has(property.definition.type)
    ) {
      return null;
    }
  }
  return propertyIds;
}

function projectedComputedPropertyValue(
  type: DocumentPropertyType,
  document: {
    ownerEmail: string;
    createdAt: string;
    updatedAt: string;
  },
) {
  if (type === "created_time") return document.createdAt;
  if (type === "created_by" || type === "last_edited_by") {
    return document.ownerEmail;
  }
  if (type === "last_edited_time") return document.updatedAt;
  return null;
}

export const contentDatabaseTableQuerySchema = z
  .object({
    search: z.string().max(500),
    filters: z
      .array(
        z.object({
          key: z.string(),
          label: z.string(),
          operator: z.enum(CONTENT_DATABASE_FILTER_OPERATORS),
          value: z.string(),
          filterGroupId: z.string().optional(),
          parentFilterGroupId: z.string().optional(),
          filterGroupMode: z.enum(["and", "or"]).optional(),
          parentFilterGroupMode: z.enum(["and", "or"]).optional(),
        }),
      )
      .max(50),
    sorts: z
      .array(
        z.object({
          key: z.string(),
          label: z.string(),
          direction: z.enum(["asc", "desc"]),
        }),
      )
      .max(20),
    filterMode: z.enum(["and", "or"]),
  })
  .optional();

/** A read's opt-in to compact rows; see `compactContentDatabaseRowsFor`. */
export const contentDatabaseQueryBooleanSchema = z.preprocess(
  // GET actions receive it as a query string. Other strings stay strings,
  // so a typo fails validation instead of reading as false.
  (value) => (value === "true" ? true : value === "false" ? false : value),
  z.boolean(),
);

export const contentDatabaseCompactRowsSchema =
  contentDatabaseQueryBooleanSchema
    .optional()
    .describe(
      "Name each row's property values by propertyId instead of repeating the definition (name, type, options) in every row; the definitions are in the top-level properties. Much smaller for collections whose select properties have many options.",
    );

function contentDatabaseTableQueryMode(
  query: ContentDatabaseTableQuery | undefined,
  sourceFields: DatabasePropertySchema["sourceFields"],
  derivedPropertyIds: ReadonlySet<string>,
) {
  if (!query) return undefined;
  if (
    [...query.filters, ...query.sorts].some((constraint) =>
      derivedPropertyIds.has(constraint.key),
    )
  ) {
    return "client-required";
  }
  const secondaryPropertyIds = new Set<string>();
  for (const field of sourceFields) {
    let role: unknown = null;
    try {
      role = JSON.parse(field.sourceMetadataJson || "{}").federation?.role;
    } catch {
      role = null;
    }
    if (role === "secondary" && field.propertyId) {
      secondaryPropertyIds.add(field.propertyId);
    }
  }
  const usesSecondaryField = contentDatabaseTableQueryUsesProperties(
    query,
    secondaryPropertyIds,
  );
  return usesSecondaryField ? "client-required" : "server";
}

function canManageRole(role: string | undefined) {
  return role === "owner" || role === "admin";
}

function canEditRole(role: string | undefined) {
  return role === "owner" || role === "admin" || role === "editor";
}

function canCommentRole(role: string | undefined) {
  return (
    role === "owner" ||
    role === "admin" ||
    role === "editor" ||
    role === "commenter"
  );
}

function strongerRole(current: ShareRole | null, next: ShareRole): ShareRole {
  if (!current || ROLE_RANK[next] > ROLE_RANK[current]) return next;
  return current;
}

type DatabaseMembershipRow = {
  item: typeof schema.contentDatabaseItems.$inferSelect;
  database: typeof schema.contentDatabases.$inferSelect;
  sourceId?: string | null;
  bodyHydrationQueueId?: string | null;
};

type DocumentListRow = Omit<
  typeof schema.documents.$inferSelect,
  | "content"
  | "collabBodyRevision"
  | "liveBodySwitchedAt"
  | "liveBodyOptedOutAt"
  | "liveCopyVersion"
  | "createdBy"
  | "updatedBy"
  | "creationRequestDigest"
  | "creationCreativeContext"
  | "fullWidth"
>;

export const contentDatabaseListDocumentSelection = {
  id: schema.documents.id,
  spaceId: schema.documents.spaceId,
  parentId: schema.documents.parentId,
  title: schema.documents.title,
  description: schema.documents.description,
  icon: schema.documents.icon,
  position: schema.documents.position,
  isFavorite: schema.documents.isFavorite,
  hideFromSearch: schema.documents.hideFromSearch,
  agentTextLocked: schema.documents.agentTextLocked,
  bodyRevision: schema.documents.bodyRevision,
  sourceMode: schema.documents.sourceMode,
  sourceWriteMode: schema.documents.sourceWriteMode,
  sourceKind: schema.documents.sourceKind,
  sourcePath: schema.documents.sourcePath,
  sourceRootPath: schema.documents.sourceRootPath,
  sourceUpdatedAt: schema.documents.sourceUpdatedAt,
  trashedAt: schema.documents.trashedAt,
  trashRootId: schema.documents.trashRootId,
  trashedBy: schema.documents.trashedBy,
  trashOrigin: schema.documents.trashOrigin,
  trashParentId: schema.documents.trashParentId,
  visibility: schema.documents.visibility,
  ownerEmail: schema.documents.ownerEmail,
  orgId: schema.documents.orgId,
  createdAt: schema.documents.createdAt,
  updatedAt: schema.documents.updatedAt,
};

export function serializeBodyHydration(
  item: typeof schema.contentDatabaseItems.$inferSelect,
  options: { queued?: boolean } = {},
): ContentDatabaseBodyHydration {
  const status = item.bodyHydrationStatus;
  return {
    status:
      status === "pending" ||
      status === "hydrating" ||
      status === "hydrated" ||
      status === "unavailable" ||
      status === "error"
        ? status
        : options.queued
          ? "pending"
          : "hydrated",
    attemptedAt: item.bodyHydrationAttemptedAt,
    error: item.bodyHydrationError,
    version: item.bodyHydrationVersion,
    reason:
      item.bodyHydrationReason === "empty_body" ||
      item.bodyHydrationReason === "not_found" ||
      item.bodyHydrationReason === "auth_failed" ||
      item.bodyHydrationReason === "access_denied" ||
      item.bodyHydrationReason === "transient_read_failure" ||
      item.bodyHydrationReason === "malformed_body" ||
      item.bodyHydrationReason === "unsupported_content" ||
      item.bodyHydrationReason === "conversion_failed"
        ? item.bodyHydrationReason
        : undefined,
    providerStatus: item.bodyHydrationProviderStatus ?? undefined,
    attemptCount:
      item.bodyHydrationAttemptCount > 0
        ? item.bodyHydrationAttemptCount
        : undefined,
    retryable:
      item.bodyHydrationRetryable === null
        ? undefined
        : item.bodyHydrationRetryable === 1,
  };
}

export function serializeDatabaseMembership(
  row: DatabaseMembershipRow,
): ContentDatabaseMembership {
  return {
    databaseId: row.database.id,
    databaseDocumentId: row.database.documentId,
    databaseTitle: row.database.title || "Untitled collection",
    systemRole: row.database.systemRole,
    position: row.item.position,
    sourceId: row.sourceId ?? null,
    bodyHydration: serializeBodyHydration(row.item, {
      queued: !!row.bodyHydrationQueueId,
    }),
  };
}

export function filterDatabaseContainedDocuments<
  TDocument extends { id: string; parentId: string | null },
>(
  documents: TDocument[],
  databaseItemDocumentIds: Iterable<string>,
): TDocument[] {
  const byId = new Map(documents.map((doc) => [doc.id, doc]));
  const hiddenIds = new Set(databaseItemDocumentIds);

  function isContained(doc: TDocument) {
    if (hiddenIds.has(doc.id)) return true;

    const seen = new Set([doc.id]);
    let parentId = doc.parentId;

    while (parentId && byId.has(parentId)) {
      if (seen.has(parentId)) return false;
      seen.add(parentId);

      if (hiddenIds.has(parentId)) {
        hiddenIds.add(doc.id);
        return true;
      }

      parentId = byId.get(parentId)?.parentId ?? null;
    }

    return false;
  }

  return documents.filter((doc) => !isContained(doc));
}

export function normalizeContentDatabasePageOptions(options: {
  limit?: number;
  offset?: number;
}) {
  const limit =
    typeof options.limit === "number" && Number.isFinite(options.limit)
      ? Math.max(
          0,
          Math.min(Math.floor(options.limit), CONTENT_DATABASE_MAX_READ_LIMIT),
        )
      : null;
  const offset =
    typeof options.offset === "number" && Number.isFinite(options.offset)
      ? Math.max(0, Math.floor(options.offset))
      : 0;
  return { limit, offset };
}

export function filterContentDatabaseSourceRowsForPage<
  TRow extends { documentId: string; databaseItemId: string },
  TChangeSet extends {
    documentId: string | null;
    databaseItemId: string | null;
    direction: string;
    state: string;
    executions: Array<{ state: string }>;
  },
>(args: {
  rows: TRow[];
  changeSets: TChangeSet[];
  visibleDocumentIds: ReadonlySet<string>;
}) {
  const actionableChangeSets = args.changeSets.filter(
    (changeSet) =>
      changeSet.direction === "outbound" &&
      !changeSet.executions.some(
        (execution) => execution.state === "succeeded",
      ) &&
      (changeSet.state === "pending_push" ||
        changeSet.state === "staged_revision" ||
        changeSet.state === "approved"),
  );
  const actionableDocumentIds = new Set(
    actionableChangeSets.flatMap((changeSet) =>
      changeSet.documentId ? [changeSet.documentId] : [],
    ),
  );
  const actionableItemIds = new Set(
    actionableChangeSets.flatMap((changeSet) =>
      changeSet.databaseItemId ? [changeSet.databaseItemId] : [],
    ),
  );

  return args.rows.filter(
    (row) =>
      !row.documentId ||
      args.visibleDocumentIds.has(row.documentId) ||
      actionableDocumentIds.has(row.documentId) ||
      actionableItemIds.has(row.databaseItemId),
  );
}

export function filterContentDatabaseSourceForVisibleDocuments<
  TSource extends {
    rows: Array<{ documentId: string }>;
    changeSets: Array<{ documentId: string | null }>;
  },
>(source: TSource, visibleDocumentIds: ReadonlySet<string>): TSource {
  return {
    ...source,
    rows: source.rows.filter(
      (row) => !row.documentId || visibleDocumentIds.has(row.documentId),
    ),
    changeSets: source.changeSets.filter(
      (changeSet) =>
        !changeSet.documentId || visibleDocumentIds.has(changeSet.documentId),
    ),
  };
}

function serializeDocument(
  doc: DocumentListRow,
  membership?: DatabaseMembershipRow,
  shareRole?: ShareRole,
  isFavorite?: boolean,
) {
  const isOwner =
    doc.ownerEmail.trim().toLowerCase() ===
    getRequestUserEmail()?.trim().toLowerCase();
  const hasVisibilityAccess =
    doc.visibility === "public" ||
    (doc.visibility === "org" &&
      !!doc.orgId &&
      doc.orgId === getRequestOrgId());
  const canView = isOwner || hasVisibilityAccess || shareRole !== undefined;
  const accessRole = isOwner
    ? ("owner" as const)
    : (shareRole ?? (hasVisibilityAccess ? ("viewer" as const) : undefined));
  return {
    id: doc.id,
    parentId: doc.parentId,
    title: doc.title,
    content: "",
    description: doc.description,
    icon: doc.icon,
    position: doc.position,
    isFavorite: isFavorite ?? parseDocumentFavorite(doc.isFavorite),
    hideFromSearch: parseDocumentHideFromSearch(doc.hideFromSearch),
    visibility: doc.visibility,
    accessRole,
    canView,
    canComment: canCommentRole(accessRole),
    canEdit: canEditRole(accessRole),
    canManage: canManageRole(accessRole),
    databaseMembership: membership
      ? serializeDatabaseMembership(membership)
      : undefined,
    source: serializeDocumentSource(doc),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export type ContentDatabasePageResponse = Pick<
  ContentDatabaseResponse,
  "items" | "source" | "sources" | "pagination" | "tableQueryMode"
>;

export type ContentDatabaseReadResolution =
  | {
      available: true;
      database: typeof schema.contentDatabases.$inferSelect;
      /** Null when read access comes from the Files space, not the page. */
      accessRole: ResolvedAccess["role"] | null;
    }
  | {
      available: false;
      reason: "not_found" | "deleted";
      databaseId: string;
      documentId: string | null;
      deletedAt?: string | null;
      message: string;
    };

export async function resolveContentDatabaseRead(args: {
  databaseId?: string;
  documentId?: string;
}): Promise<ContentDatabaseReadResolution> {
  const db = getDb();
  const [database] =
    args.databaseId || args.documentId
      ? await db
          .select()
          .from(schema.contentDatabases)
          .where(
            args.databaseId
              ? eq(schema.contentDatabases.id, args.databaseId)
              : eq(schema.contentDatabases.documentId, args.documentId!),
          )
      : [];
  const databaseId = args.databaseId || database?.id;
  if (!databaseId) {
    throw new Error("Either databaseId or documentId is required.");
  }
  if (!database) {
    return {
      available: false,
      reason: "not_found",
      databaseId,
      documentId: args.documentId ?? null,
      message: `Database "${databaseId}" not found`,
    };
  }

  const access = await resolveAccess(
    "document",
    database.documentId,
    undefined,
    { skipResourceBody: true },
  );
  let canRead = Boolean(access);
  if (!canRead && database.systemRole === "files" && database.spaceId) {
    try {
      await resolveContentSpaceAccess(database.spaceId);
      canRead = true;
    } catch (error) {
      // Only the space's refusal means no access. Any other failure, such as
      // the database being briefly unreachable, stays a server error, so the
      // browser keeps what it showed instead of treating it as a refusal.
      const status = (error as { statusCode?: unknown } | null)?.statusCode;
      if (status !== 401 && status !== 403 && status !== 404) throw error;
    }
  }
  // A reader without access gets the same typed 404 as a missing database, so
  // the browser treats it as a refusal and drops what it showed.
  if (!canRead) {
    fail(`Database "${databaseId}" not found`, {
      errorCode: "DATABASE_NOT_FOUND",
      statusCode: 404,
    });
  }

  if (database.deletedAt) {
    return {
      available: false,
      reason: "deleted",
      databaseId: database.id,
      documentId: database.documentId,
      deletedAt: database.deletedAt,
      message: `Database "${database.id}" has been deleted`,
    };
  }

  return { available: true, database, accessRole: access?.role ?? null };
}

type ContentDatabasePageBuild = ContentDatabasePageResponse & {
  databaseRecord: typeof schema.contentDatabases.$inferSelect;
  properties: ContentDatabaseResponse["properties"];
  hydratedItemCount: number;
};

const scopedFilesMemberships = alias(
  schema.contentDatabaseItems,
  "scoped_files_memberships",
);

export function contentDatabaseFilesMembershipFilter(filesDatabaseId: string) {
  return exists(
    getDb()
      .select({ id: scopedFilesMemberships.id })
      .from(scopedFilesMemberships)
      .where(
        and(
          eq(scopedFilesMemberships.databaseId, filesDatabaseId),
          eq(
            scopedFilesMemberships.documentId,
            schema.contentDatabaseItems.documentId,
          ),
        ),
      ),
  );
}

export function contentDatabaseCustomOrderRank(itemIds: string[]) {
  return itemIds.length > 0
    ? sql<number>`COALESCE(array_position(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(itemIds)}::jsonb)), ${schema.contentDatabaseItems.id}), ${itemIds.length + 1})`
    : sql<number>`CAST(1 AS integer)`;
}

export async function getContentDatabasePageResponse(
  databaseId: string,
  options: {
    limit?: number;
    offset?: number;
    tableQuery?: ContentDatabaseTableQuery;
    includeSources?: boolean;
    documentIds?: string[];
    filesMembershipDatabaseId?: string;
    sidebarOrder?: ContentSidebarViewOrder;
    database?: typeof schema.contentDatabases.$inferSelect;
    propertySchema?: DatabasePropertySchema;
    /**
     * The primary Content field of each returned row. A list read leaves page
     * bodies out, so without this the field reads "". "include" reads the text
     * of each returned row the reader can view; "omit" sends null, so a caller
     * can't mistake an unread page for an empty one.
     */
    pageText?: "include" | "omit";
  } = {},
): Promise<ContentDatabasePageBuild> {
  const db = getDb();
  const database =
    options.database ??
    (
      await db
        .select()
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, databaseId))
    )[0];

  if (!database || database.deletedAt) {
    throw new Error(`Database "${databaseId}" not found`);
  }

  const { limit, offset } = normalizeContentDatabasePageOptions(options);
  const tableQuery = options.tableQuery;
  const userEmail = getRequestUserEmail();
  const normalizedUserEmail = userEmail
    ? normalizeContentSpaceEmail(userEmail)
    : null;
  const activeOrgId = getRequestOrgId();
  const authorizedOrgIds =
    (database.systemRole === "favorites" ||
      database.systemRole === "workspaces") &&
    userEmail
      ? [
          ...new Set([
            ...(await listContentOrganizationMemberships(userEmail)).map(
              (membership) => membership.orgId,
            ),
            ...(activeOrgId ? [activeOrgId] : []),
          ]),
        ]
      : [];
  const workspacesVisibleDocumentIds =
    database.systemRole === "workspaces" && normalizedUserEmail
      ? (
          await db
            .select({
              documentId: schema.contentSpaceCatalogItems.documentId,
              ownerEmail: schema.contentSpaces.ownerEmail,
              orgId: schema.contentSpaces.orgId,
            })
            .from(schema.contentSpaceCatalogItems)
            .innerJoin(
              schema.contentSpaces,
              eq(
                schema.contentSpaces.id,
                schema.contentSpaceCatalogItems.spaceId,
              ),
            )
            .where(
              and(
                eq(
                  schema.contentSpaceCatalogItems.catalogDatabaseId,
                  databaseId,
                ),
                eq(
                  schema.contentSpaceCatalogItems.ownerEmail,
                  normalizedUserEmail,
                ),
                isNull(schema.contentSpaces.archivedAt),
              ),
            )
        )
          .filter(
            (row) =>
              normalizeContentSpaceEmail(row.ownerEmail) ===
                normalizedUserEmail ||
              (!!row.orgId && authorizedOrgIds.includes(row.orgId)),
          )
          .map((row) => row.documentId)
      : null;
  const favoritesVisibleDocumentQuery =
    database.systemRole === "favorites" && userEmail
      ? db
          .select({ id: schema.documents.id })
          .from(schema.documents)
          .where(
            and(
              or(
                accessFilter(schema.documents, schema.documentShares, {
                  userEmail,
                }),
                ...authorizedOrgIds.map((orgId) =>
                  accessFilter(schema.documents, schema.documentShares, {
                    userEmail,
                    orgId,
                  }),
                ),
              ),
              isNull(schema.documents.trashedAt),
              documentDiscoveryFilter({ userEmail, orgIds: authorizedOrgIds }),
            ),
          )
      : null;
  const organizationFilesItemFilter =
    database.systemRole === "files" && database.orgId
      ? sql`exists (
          select 1 from ${schema.documents}
          where ${schema.documents.id} = ${schema.contentDatabaseItems.documentId}
            and ${schema.documents.orgId} = ${database.orgId}
            and ${schema.documents.visibility} in ('org', 'public')
            and (${schema.documents.hideFromSearch} = 0 or ${schema.documents.hideFromSearch} is null)
        )`
      : undefined;
  const visibleItemFilter = and(
    eq(schema.contentDatabaseItems.databaseId, databaseId),
    options.documentIds !== undefined
      ? options.documentIds.length > 0
        ? inArray(schema.contentDatabaseItems.documentId, options.documentIds)
        : sql`1 = 0`
      : undefined,
    options.filesMembershipDatabaseId
      ? contentDatabaseFilesMembershipFilter(options.filesMembershipDatabaseId)
      : undefined,
    sql`exists (
      select 1 from ${schema.documents}
      where ${schema.documents.id} = ${schema.contentDatabaseItems.documentId}
        and ${schema.documents.trashedAt} is null
    )`,
    database.systemRole === "files"
      ? and(
          ...softDeletedDatabaseDocumentExclusions(
            schema.contentDatabaseItems.documentId,
          ),
        )
      : undefined,
    organizationFilesItemFilter,
    favoritesVisibleDocumentQuery
      ? inArray(
          schema.contentDatabaseItems.documentId,
          favoritesVisibleDocumentQuery,
        )
      : undefined,
    workspacesVisibleDocumentIds
      ? workspacesVisibleDocumentIds.length > 0
        ? inArray(
            schema.contentDatabaseItems.documentId,
            workspacesVisibleDocumentIds,
          )
        : sql`1 = 0`
      : undefined,
  );
  const [propertySchema, [itemCount]] = await Promise.all([
    options.propertySchema ?? readDatabasePropertySchema(db, databaseId),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(schema.contentDatabaseItems)
      .where(visibleItemFilter),
  ]);
  const totalVisibleItems = Number(itemCount?.count ?? 0);
  if (tableQuery && totalVisibleItems > CONTENT_DATABASE_MAX_READ_LIMIT) {
    throw new Error(
      `Table constraints support up to ${CONTENT_DATABASE_MAX_READ_LIMIT} rows; this database has ${totalVisibleItems}.`,
    );
  }
  const databaseProperties = await listPropertiesForDatabase(
    databaseId,
    undefined,
    { propertySchema },
  );
  const tableQueryMode = contentDatabaseTableQueryMode(
    tableQuery,
    propertySchema.sourceFields,
    new Set(
      databaseProperties
        .filter((property) => isBlockingProperty(property.definition))
        .map((property) => property.definition.id),
    ),
  );
  const serverTableQuery = tableQueryMode === "server" ? tableQuery : undefined;
  const boundedProjectionPropertyIds =
    serverTableQuery && !database.systemRole
      ? boundedTableQueryProjectionPropertyIds(
          serverTableQuery,
          databaseProperties,
        )
      : null;

  let itemsRead: Promise<
    Array<typeof schema.contentDatabaseItems.$inferSelect>
  >;
  if (options.sidebarOrder && !serverTableQuery) {
    const customItemIds = options.sidebarOrder.itemIds;
    const customRank = contentDatabaseCustomOrderRank(customItemIds);
    const order =
      options.sidebarOrder.mode === "custom"
        ? [
            asc(customRank),
            asc(schema.contentDatabaseItems.position),
            asc(schema.contentDatabaseItems.id),
          ]
        : options.sidebarOrder.mode === "name"
          ? [asc(schema.documents.title), asc(schema.contentDatabaseItems.id)]
          : options.sidebarOrder.mode === "created"
            ? [
                desc(schema.documents.createdAt),
                asc(schema.contentDatabaseItems.id),
              ]
            : [
                desc(schema.documents.updatedAt),
                asc(schema.contentDatabaseItems.id),
              ];
    let orderedItemsQuery = db
      .select({ item: schema.contentDatabaseItems })
      .from(schema.contentDatabaseItems)
      .innerJoin(
        schema.documents,
        eq(schema.documents.id, schema.contentDatabaseItems.documentId),
      )
      .where(visibleItemFilter)
      .orderBy(...order)
      .$dynamic();
    if (limit !== null) {
      orderedItemsQuery = orderedItemsQuery.limit(limit).offset(offset);
    }
    itemsRead = orderedItemsQuery.then((rows) => rows.map((row) => row.item));
  } else {
    let itemsQuery = db
      .select()
      .from(schema.contentDatabaseItems)
      .where(visibleItemFilter)
      .orderBy(
        asc(schema.contentDatabaseItems.position),
        asc(schema.contentDatabaseItems.createdAt),
        asc(schema.contentDatabaseItems.id),
      )
      .$dynamic();
    if (serverTableQuery) {
      itemsQuery = itemsQuery.limit(CONTENT_DATABASE_MAX_READ_LIMIT);
    } else if (limit !== null) {
      itemsQuery = itemsQuery.limit(limit).offset(offset);
    }
    itemsRead = itemsQuery.then((rows) => rows);
  }
  const queryProperties = boundedProjectionPropertyIds
    ? databaseProperties.filter((property) =>
        boundedProjectionPropertyIds.has(property.definition.id),
      )
    : [];
  const additionalBlocksPropertyIds = queryProperties.flatMap((property) =>
    isBlocksPropertyType(property.definition.type) &&
    !isPrimaryBlocksField(property.definition.options)
      ? [property.definition.id]
      : [],
  );
  const [itemRows, boundedCandidates] = await Promise.all([
    itemsRead,
    serverTableQuery && boundedProjectionPropertyIds
      ? Promise.all([
          db
            .select({
              id: schema.documents.id,
              title: schema.documents.title,
              ownerEmail: schema.documents.ownerEmail,
              createdAt: schema.documents.createdAt,
              updatedAt: schema.documents.updatedAt,
            })
            .from(schema.documents)
            .innerJoin(
              schema.contentDatabaseItems,
              eq(schema.contentDatabaseItems.documentId, schema.documents.id),
            )
            .where(
              and(
                visibleItemFilter,
                eq(schema.documents.ownerEmail, database.ownerEmail),
              ),
            ),
          boundedProjectionPropertyIds.size > 0
            ? db
                .select({
                  documentId: schema.documentPropertyValues.documentId,
                  propertyId: schema.documentPropertyValues.propertyId,
                  valueJson: schema.documentPropertyValues.valueJson,
                })
                .from(schema.documentPropertyValues)
                .innerJoin(
                  schema.contentDatabaseItems,
                  eq(
                    schema.contentDatabaseItems.documentId,
                    schema.documentPropertyValues.documentId,
                  ),
                )
                .where(
                  and(
                    visibleItemFilter,
                    inArray(schema.documentPropertyValues.propertyId, [
                      ...boundedProjectionPropertyIds,
                    ]),
                  ),
                )
            : [],
          additionalBlocksPropertyIds.length > 0
            ? db
                .select({
                  documentId: schema.documentBlockFieldContents.documentId,
                  propertyId: schema.documentBlockFieldContents.propertyId,
                  content: schema.documentBlockFieldContents.content,
                })
                .from(schema.documentBlockFieldContents)
                .innerJoin(
                  schema.contentDatabaseItems,
                  eq(
                    schema.contentDatabaseItems.documentId,
                    schema.documentBlockFieldContents.documentId,
                  ),
                )
                .where(
                  and(
                    visibleItemFilter,
                    inArray(
                      schema.documentBlockFieldContents.propertyId,
                      additionalBlocksPropertyIds,
                    ),
                  ),
                )
            : [],
        ])
      : null,
  ]);
  let items = itemRows;
  let boundedTableQueryTotal: number | null = null;
  if (serverTableQuery && boundedCandidates) {
    const [candidateDocuments, candidateValues, candidateBlockContents] =
      boundedCandidates;
    const candidateDocumentById = new Map(
      candidateDocuments.map((document) => [document.id, document]),
    );
    const candidateValueByDocumentAndProperty = new Map(
      candidateValues.map((value) => [
        `${value.documentId}\0${value.propertyId}`,
        parsePropertyValue(value.valueJson),
      ]),
    );
    const candidateBlockContentByDocumentAndProperty = new Map(
      candidateBlockContents.map((row) => [
        `${row.documentId}\0${row.propertyId}`,
        row.content ?? "",
      ]),
    );
    const candidateItems = items.flatMap((item, itemIndex) => {
      const document = candidateDocumentById.get(item.documentId);
      if (!document) return [];
      const properties = queryProperties.map((property) => {
        const type = property.definition.type;
        const value =
          type === "id"
            ? itemIndex + 1
            : isBlocksPropertyType(type)
              ? isPrimaryBlocksField(property.definition.options)
                ? ""
                : (candidateBlockContentByDocumentAndProperty.get(
                    `${document.id}\0${property.definition.id}`,
                  ) ?? "")
              : isComputedPropertyType(type)
                ? projectedComputedPropertyValue(type, document)
                : (candidateValueByDocumentAndProperty.get(
                    `${document.id}\0${property.definition.id}`,
                  ) ?? null);
        return { ...property, value };
      });
      const valuesByName = Object.fromEntries(
        properties
          .filter((property) => property.definition.type !== "formula")
          .map((property) => [property.definition.name, property.value]),
      );
      return [
        {
          id: item.id,
          databaseId: item.databaseId,
          document: { title: document.title },
          properties: properties.map((property) =>
            property.definition.type === "formula"
              ? {
                  ...property,
                  value: evaluatePropertyFormula(
                    property.definition.options.formula,
                    valuesByName,
                  ),
                }
              : property,
          ),
        } as ContentDatabaseItem,
      ];
    });
    const constrainedCandidates = applyContentDatabaseTableQuery(
      candidateItems,
      databaseProperties,
      serverTableQuery,
      { timeZone: getRequestTimezone(), viewerEmail: getRequestUserEmail() },
    );
    boundedTableQueryTotal = constrainedCandidates.length;
    const pageItemIds = new Set(
      limit === null
        ? constrainedCandidates.map((item) => item.id)
        : constrainedCandidates
            .slice(offset, offset + limit)
            .map((item) => item.id),
    );
    const itemById = new Map(items.map((item) => [item.id, item]));
    items = [...pageItemIds].flatMap((itemId) => {
      const item = itemById.get(itemId);
      return item ? [item] : [];
    });
  }

  // List rows draw from paged reads. Unpaged reads come from menus and pickers
  // that never show page text, so they skip the body reads.
  const includeExcerpts =
    limit !== null &&
    contentDatabaseViewsShowPageText(
      parseDatabaseViewConfig(database.viewConfigJson).views,
    );
  const documents =
    items.length > 0
      ? await db
          .select(contentDatabaseListDocumentSelection)
          .from(schema.documents)
          .where(
            and(
              inArray(
                schema.documents.id,
                items.map((item) => item.documentId),
              ),
              isNull(schema.documents.trashedAt),
              database.systemRole === "favorites"
                ? favoritesVisibleDocumentQuery
                  ? inArray(schema.documents.id, favoritesVisibleDocumentQuery)
                  : sql`1 = 0`
                : database.systemRole === "workspaces"
                  ? workspacesVisibleDocumentIds?.length
                    ? inArray(schema.documents.id, workspacesVisibleDocumentIds)
                    : sql`1 = 0`
                  : database.systemRole === "files" && database.orgId
                    ? and(
                        eq(schema.documents.orgId, database.orgId),
                        or(
                          eq(schema.documents.visibility, "org"),
                          eq(schema.documents.visibility, "public"),
                        ),
                        or(
                          eq(schema.documents.hideFromSearch, 0),
                          isNull(schema.documents.hideFromSearch),
                        ),
                      )
                    : eq(schema.documents.ownerEmail, database.ownerEmail),
            ),
          )
      : [];
  const documentById = new Map(documents.map((doc) => [doc.id, doc]));
  const documentIds = documents.map((document) => document.id);
  const sharePrincipalClauses: NonNullable<ReturnType<typeof and>>[] = [];
  if (userEmail) {
    sharePrincipalClauses.push(
      and(
        eq(schema.documentShares.principalType, "user"),
        eq(schema.documentShares.principalId, userEmail),
      )!,
    );
  }
  if (activeOrgId) {
    sharePrincipalClauses.push(
      and(
        eq(schema.documentShares.principalType, "org"),
        eq(schema.documentShares.principalId, activeOrgId),
      )!,
    );
  }
  // Before the values: see readPropertyTombstones.
  const tombstones = await readPropertyTombstones(db, documentIds);
  const changeIds: StoredPropertyChangeIds = new Map();
  const storedGenerations = storedPropertyGenerations(changeIds, tombstones);
  const [
    favorites,
    shareRows,
    propertiesByDocumentId,
    filesProjection,
    queuedBodyHydrationItemIds,
    workspaceMemberships,
    commentSummaries,
  ] = await Promise.all([
    database.systemRole === "favorites"
      ? new Set(documentIds)
      : userEmail
        ? favoriteDocumentIds(db, userEmail, documentIds)
        : new Set<string>(),
    documents.length > 0 && sharePrincipalClauses.length > 0
      ? db
          .select({
            resourceId: schema.documentShares.resourceId,
            role: schema.documentShares.role,
          })
          .from(schema.documentShares)
          .where(
            and(
              inArray(schema.documentShares.resourceId, documentIds),
              or(...sharePrincipalClauses),
            ),
          )
      : [],
    listPropertiesForDatabaseDocuments(
      databaseId,
      documents as Array<typeof schema.documents.$inferSelect>,
      { includeBlocksFieldIdentity: false, propertySchema, changeIds },
    ),
    filesSystemPropertyProjection({
      database,
      documents,
      properties: databaseProperties,
    }),
    items.length > 0
      ? db
          .select({
            databaseItemId:
              schema.contentDatabaseBodyHydrationQueue.databaseItemId,
          })
          .from(schema.contentDatabaseBodyHydrationQueue)
          .where(
            inArray(
              schema.contentDatabaseBodyHydrationQueue.databaseItemId,
              items.map((item) => item.id),
            ),
          )
          .then((rows) => new Set(rows.map((row) => row.databaseItemId)))
      : new Set<string>(),
    database.systemRole === "favorites" && documents.length > 0
      ? db
          .select({
            documentId: schema.contentDatabaseItems.documentId,
            databaseId: schema.contentDatabaseItems.databaseId,
          })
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
              inArray(schema.contentDatabaseItems.documentId, documentIds),
              eq(schema.contentDatabases.systemRole, "files"),
              isNull(schema.contentDatabases.deletedAt),
            ),
          )
      : [],
    readOpenCommentSummaries(documentIds),
  ]);
  const shareRoleByDocumentId = new Map<string, ShareRole>();
  for (const row of shareRows) {
    shareRoleByDocumentId.set(
      row.resourceId,
      strongerRole(shareRoleByDocumentId.get(row.resourceId) ?? null, row.role),
    );
  }
  const responseProperties = filesProjection
    ? applyFilesSystemPropertyProjection({
        properties: databaseProperties,
        projection: filesProjection,
      })
    : databaseProperties;
  if (filesProjection) {
    for (const document of documents) {
      propertiesByDocumentId.set(
        document.id,
        applyFilesSystemPropertyProjection({
          properties: propertiesByDocumentId.get(document.id) ?? [],
          projection: filesProjection,
          documentId: document.id,
        }),
      );
    }
  }
  const workspaceDatabaseIdByDocumentId = new Map(
    workspaceMemberships.map((membership) => [
      membership.documentId,
      membership.databaseId,
    ]),
  );

  const serializedCandidateItems = [];
  for (const item of items) {
    const document = documentById.get(item.documentId);
    if (!document) continue;
    const bodyHydrationQueued = queuedBodyHydrationItemIds.has(item.id);
    const comments = commentSummaries.get(document.id);
    serializedCandidateItems.push({
      ...(comments ? { comments } : {}),
      id: item.id,
      databaseId: item.databaseId,
      document: serializeDocument(
        document,
        {
          item,
          database,
          bodyHydrationQueueId: bodyHydrationQueued ? item.id : null,
        },
        shareRoleByDocumentId.get(document.id),
        favorites.has(document.id),
      ),
      position: item.position,
      workspaceFilesDatabaseId:
        workspaceDatabaseIdByDocumentId.get(document.id) ?? null,
      bodyHydration: serializeBodyHydration(item, {
        queued: bodyHydrationQueued,
      }),
      properties: propertiesByDocumentId.get(document.id) ?? [],
      propertyGenerations: propertyGenerationsFor(
        document.id,
        propertiesByDocumentId.get(document.id) ?? [],
        storedGenerations,
      ),
      propertyChangeIds: propertyChangeIdsFor(
        document.id,
        propertiesByDocumentId.get(document.id) ?? [],
        changeIds,
      ),
      rowRevision: databaseRowRevision({
        itemId: item.id,
        documentId: document.id,
        title: document.title,
        values: (propertiesByDocumentId.get(document.id) ?? [])
          .filter(
            (property) =>
              !isBlocksPropertyType(property.definition.type) &&
              !isComputedPropertyType(property.definition.type) &&
              !isBlockingProperty(property.definition),
          )
          .map((property) => ({
            propertyId: property.definition.id,
            value: property.value,
          })),
      }),
    });
  }

  const constrainedItems =
    serverTableQuery && boundedTableQueryTotal === null
      ? applyContentDatabaseTableQuery(
          serializedCandidateItems,
          responseProperties,
          serverTableQuery,
          {
            timeZone: getRequestTimezone(),
            viewerEmail: getRequestUserEmail(),
          },
        )
      : serializedCandidateItems;
  const serializedItems =
    boundedTableQueryTotal !== null
      ? serializedCandidateItems
      : serverTableQuery && limit !== null
        ? constrainedItems.slice(offset, offset + limit)
        : constrainedItems;

  const serializedDocumentIds = new Set(
    serializedItems.map((item) => item.document.id),
  );
  // Reading a collection doesn't open every row's page, so excerpts come only
  // from pages the reader can view.
  const excerptDocumentIds = includeExcerpts
    ? serializedItems
        .filter((item) => item.document.canView)
        .map((item) => item.document.id)
    : [];
  const reviewPages = serializedItems
    .filter(
      ({ document }) =>
        document.canView && document.source?.writeMode === "review",
    )
    .map(({ document }) => document);
  const [sourceSnapshots, github, bodyPrefixByDocumentId] = await Promise.all([
    options.includeSources === false
      ? []
      : getAllContentDatabaseSourceSnapshots(database, {
          ...(limit !== null
            ? { documentIds: [...serializedDocumentIds] }
            : {}),
        }),
    reviewPages.length
      ? import("./_github-sender.js").then(({ readGitHubPageStatuses }) =>
          readGitHubPageStatuses(reviewPages, database.id),
        )
      : undefined,
    // Only the start of each returned page's body, and only when a view
    // shows it. Filters and sorts that run here have already cut the page.
    // The read takes one character more to tell a longer body from one that
    // fits.
    excerptDocumentIds.length > 0
      ? db
          .select({
            id: schema.documents.id,
            bodyPrefix: sql<
              string | null
            >`substr(${schema.documents.content}, 1, ${sql.raw(String(EXCERPT_SOURCE_CHARS + 1))})`,
          })
          .from(schema.documents)
          .where(inArray(schema.documents.id, excerptDocumentIds))
          .then(
            (rows) =>
              new Map(rows.map((row) => [row.id, row.bodyPrefix ?? ""])),
          )
      : new Map<string, string>(),
  ]);
  const excerptItems = includeExcerpts
    ? serializedItems.map((item) => ({
        ...item,
        excerpt: item.document.canView
          ? buildListRowExcerpt({
              content: bodyPrefixByDocumentId.get(item.document.id),
              title: item.document.title,
            })
          : "",
      }))
    : serializedItems;
  const primaryBlocksPropertyId = options.pageText
    ? responseProperties.find(
        (property) =>
          isBlocksPropertyType(property.definition.type) &&
          isPrimaryBlocksField(property.definition.options),
      )?.definition.id
    : undefined;
  const pageTextDocumentIds =
    primaryBlocksPropertyId && options.pageText === "include"
      ? serializedItems
          .filter((item) => item.document.canView)
          .map((item) => item.document.id)
      : [];
  const bodyByDocumentId =
    pageTextDocumentIds.length > 0
      ? new Map(
          (
            await db
              .select({
                id: schema.documents.id,
                content: schema.documents.content,
              })
              .from(schema.documents)
              .where(inArray(schema.documents.id, pageTextDocumentIds))
          ).map((row) => [row.id, row.content]),
        )
      : new Map<string, string>();
  const pageItems = primaryBlocksPropertyId
    ? excerptItems.map((item) => ({
        ...item,
        properties: item.properties.map((property) =>
          property.definition.id === primaryBlocksPropertyId
            ? {
                ...property,
                value: bodyByDocumentId.get(item.document.id) ?? null,
              }
            : property,
        ),
      }))
    : excerptItems;
  const organizationVisibleDocumentIds =
    organizationFilesItemFilter && sourceSnapshots.length > 0
      ? new Set(
          (
            await db
              .select({ documentId: schema.contentDatabaseItems.documentId })
              .from(schema.contentDatabaseItems)
              .where(visibleItemFilter)
          ).map((item) => item.documentId),
        )
      : null;
  const sources = organizationVisibleDocumentIds
    ? sourceSnapshots.map((source) =>
        filterContentDatabaseSourceForVisibleDocuments(
          source,
          organizationVisibleDocumentIds,
        ),
      )
    : sourceSnapshots;
  const pagedSources =
    limit !== null
      ? sources.map((source) => {
          const rows = filterContentDatabaseSourceRowsForPage({
            rows: source.rows,
            changeSets: source.changeSets,
            visibleDocumentIds: serializedDocumentIds,
          });
          return {
            ...source,
            rows,
            projection: {
              rows: "page" as const,
              changeSets: source.projection?.changeSets ?? "complete",
            },
          };
        })
      : sources;
  const pagedPrimary = pagedSources[0] ?? null;
  if (github) {
    for (const { document } of pageItems) {
      const status = github.get(document.id);
      if (status && document.source) {
        document.source = { ...document.source, ...status };
      }
    }
  }

  const federatedItems = federateSources({
    items: pageItems,
    sources: pagedSources,
  });
  const itemsWithOverlay = applyFederatedOverlayValues(
    federatedItems,
    pagedSources,
  );
  return {
    databaseRecord: database,
    properties: responseProperties,
    items: itemsWithOverlay,
    source: pagedPrimary,
    sources: pagedSources,
    pagination:
      limit !== null
        ? {
            offset,
            limit,
            totalItems:
              boundedTableQueryTotal ??
              (serverTableQuery ? constrainedItems.length : totalVisibleItems),
            returnedItems: serializedItems.length,
            hasMore:
              offset + serializedItems.length <
              (boundedTableQueryTotal ??
                (serverTableQuery
                  ? constrainedItems.length
                  : totalVisibleItems)),
          }
        : undefined,
    tableQueryMode,
    hydratedItemCount: documents.length,
  };
}

export async function getContentDatabaseResponse(
  databaseId: string,
  options: {
    limit?: number;
    offset?: number;
    tableQuery?: ContentDatabaseTableQuery;
    includeSources?: boolean;
    documentIds?: string[];
    filesMembershipDatabaseId?: string;
    sidebarOrder?: ContentSidebarViewOrder;
    database?: typeof schema.contentDatabases.$inferSelect;
    /** The caller's role on the database page, when it already resolved it. */
    accessRole?: ResolvedAccess["role"] | null;
    /** See `getContentDatabasePageResponse`. */
    pageText?: "include" | "omit";
    onScreen?: boolean;
  } = {},
): Promise<ContentDatabaseResponse> {
  const db = getDb();
  const database =
    options.database ??
    (
      await db
        .select()
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, databaseId))
    )[0];
  if (!database || database.deletedAt) {
    fail(`Database "${databaseId}" not found`, {
      errorCode: "DATABASE_NOT_FOUND",
      statusCode: 404,
    });
  }
  const [propertySchema, [databaseDocument]] = await Promise.all([
    readDatabasePropertySchema(db, database.id),
    db
      .select({
        id: schema.documents.id,
        parentId: schema.documents.parentId,
        description: schema.documents.description,
      })
      .from(schema.documents)
      .where(
        and(
          eq(schema.documents.id, database.documentId),
          accessFilter(schema.documents, schema.documentShares),
        ),
      ),
  ]);
  const [page, contextPath, contracts, contextPathLeftOut] = await Promise.all([
    getContentDatabasePageResponse(database.id, {
      ...options,
      database,
      propertySchema,
    }),
    databaseDocument ? getDocumentContextPath(databaseDocument) : [],
    database.spaceId && !database.systemRole
      ? getDatabaseMutationContract(
          {
            authorityScope: database.orgId
              ? { kind: "organization", id: database.orgId }
              : { kind: "personal", id: database.ownerEmail },
            spaceId: database.spaceId,
            databaseId: database.id,
            databaseDocumentId: database.documentId,
          },
          {
            accessAlreadyResolved: true,
            loaded: {
              database,
              definitions: propertySchema.definitions,
              sourceManagedPropertyIds: propertySchema.sourceManagedPropertyIds,
              sourceWritebackPropertyIds:
                propertySchema.sourceWritebackPropertyIds,
            },
          },
        ).then(async (mutationContract) => ({
          mutationContract,
          setupContract: await getDatabaseSetupContract(
            database,
            mutationContract,
            { accessRole: options.accessRole },
          ),
        }))
      : undefined,
    options.onScreen
      ? pagesAboveLeftOut()
      : pagesAboveLeftOutFor(database.documentId),
  ]);
  return {
    database: serializeDatabase(database, databaseDocument?.description ?? ""),
    contextPath: contextPathLeftOut ? [] : contextPath,
    properties: page.properties,
    items: page.items,
    source: page.source,
    sources: page.sources,
    pagination: page.pagination,
    tableQueryMode: page.tableQueryMode,
    mutationContract: contracts?.mutationContract,
    configurationRevision: configurationRevision(database),
    setupContract: contracts?.setupContract,
  };
}

/**
 * Whether a Collection read or write sends compact rows. A compact row names
 * each Property by `propertyId`, and the response sends each definition once,
 * in `properties`; otherwise a select's options repeat in every row, which on
 * a large Collection runs to megabytes per page. Content's own frontend gets
 * compact rows unless it passes `compactRows: false`: the server answers a tab
 * on an older client compatibility version with a 409, so every frontend call
 * comes from a client whose query cache puts the definitions back. Agents, MCP
 * and HTTP callers keep rows that carry their definitions unless they pass
 * `compactRows: true`.
 */
export function compactContentDatabaseRowsFor(
  context: Pick<ActionRunContext, "caller"> | undefined,
  compactRows?: boolean,
): boolean {
  return compactRows ?? context?.caller === "frontend";
}

/** A Collection read or write result, in the row shape its caller reads. */
export function contentDatabaseResponseForCaller<
  T extends ContentDatabaseRowsRead,
>(
  response: T,
  context: Pick<ActionRunContext, "caller"> | undefined,
  options: { compactRows?: boolean } = {},
) {
  return compactContentDatabaseRowsFor(context, options.compactRows)
    ? compactContentDatabaseResponse(response)
    : response;
}

export async function isSoftDeletedDatabaseDocument(documentId: string) {
  const db = getDb();
  const [deletedDatabase] = await db
    .select({ id: schema.contentDatabases.id })
    .from(schema.contentDatabases)
    .leftJoin(
      schema.contentDatabaseItems,
      and(
        eq(schema.contentDatabaseItems.databaseId, schema.contentDatabases.id),
        eq(schema.contentDatabaseItems.documentId, documentId),
      ),
    )
    .where(
      and(
        isNotNull(schema.contentDatabases.deletedAt),
        or(
          eq(schema.contentDatabases.documentId, documentId),
          isNotNull(schema.contentDatabaseItems.id),
        ),
      ),
    )
    .limit(1);
  return !!deletedDatabase;
}

export async function getDatabaseByDocumentId(
  documentId: string,
  options: { includeDeleted?: boolean } = {},
  db = getDb(),
): Promise<typeof schema.contentDatabases.$inferSelect | null> {
  const clauses = [eq(schema.contentDatabases.documentId, documentId)];
  if (!options.includeDeleted) {
    clauses.push(isNull(schema.contentDatabases.deletedAt));
  }
  const [database] = await db
    .select()
    .from(schema.contentDatabases)
    .where(and(...clauses));
  return database ?? null;
}

export async function getDatabaseItemByDocumentId(
  documentId: string,
  options: { includeDeleted?: boolean; databaseId?: string } = {},
  db = getDb(),
) {
  const [row] = await listDatabaseItemsByDocumentId(documentId, options, db);
  return row ?? null;
}

/** Every membership row of the document, in getDatabaseItemByDocumentId order. */
export function listDatabaseItemsByDocumentId(
  documentId: string,
  options: { includeDeleted?: boolean; databaseId?: string } = {},
  db = getDb(),
) {
  const clauses = [eq(schema.contentDatabaseItems.documentId, documentId)];
  if (options.databaseId) {
    clauses.push(
      eq(schema.contentDatabaseItems.databaseId, options.databaseId),
    );
  }
  if (!options.includeDeleted) {
    clauses.push(isNull(schema.contentDatabases.deletedAt));
  }
  return db
    .select({
      item: schema.contentDatabaseItems,
      database: schema.contentDatabases,
      sourceId: schema.contentDatabaseSourceRows.sourceId,
      sourceRowId: schema.contentDatabaseSourceRows.sourceRowId,
      sourceDocumentId: schema.contentDatabaseSourceRows.documentId,
      sourceType: schema.contentDatabaseSources.sourceType,
      bodyHydrationQueueId: schema.contentDatabaseBodyHydrationQueue.id,
      queueSourceId: schema.contentDatabaseBodyHydrationQueue.sourceId,
      queueSourceRowId: schema.contentDatabaseBodyHydrationQueue.sourceRowId,
      bodyHydrationQueueExists: exists(
        db
          .select({ id: schema.contentDatabaseBodyHydrationQueue.id })
          .from(schema.contentDatabaseBodyHydrationQueue)
          .where(
            eq(
              schema.contentDatabaseBodyHydrationQueue.databaseItemId,
              schema.contentDatabaseItems.id,
            ),
          ),
      ),
    })
    .from(schema.contentDatabaseItems)
    .innerJoin(
      schema.contentDatabases,
      eq(schema.contentDatabases.id, schema.contentDatabaseItems.databaseId),
    )
    .leftJoin(
      schema.contentDatabaseSourceRows,
      eq(
        schema.contentDatabaseSourceRows.databaseItemId,
        schema.contentDatabaseItems.id,
      ),
    )
    .leftJoin(
      schema.contentDatabaseSources,
      eq(
        schema.contentDatabaseSources.id,
        schema.contentDatabaseSourceRows.sourceId,
      ),
    )
    .leftJoin(
      schema.contentDatabaseBodyHydrationQueue,
      and(
        eq(
          schema.contentDatabaseBodyHydrationQueue.databaseItemId,
          schema.contentDatabaseItems.id,
        ),
        eq(
          schema.contentDatabaseBodyHydrationQueue.sourceId,
          schema.contentDatabaseSourceRows.sourceId,
        ),
        eq(
          schema.contentDatabaseBodyHydrationQueue.sourceRowId,
          schema.contentDatabaseSourceRows.sourceRowId,
        ),
      ),
    )
    .where(and(...clauses))
    .orderBy(
      sql`CASE
        WHEN ${schema.contentDatabaseSourceRows.sourceId} IS NOT NULL
          AND (
            ${schema.contentDatabaseItems.bodyHydrationStatus} IN ('pending', 'hydrating')
            OR ${schema.contentDatabaseBodyHydrationQueue.id} IS NOT NULL
          ) THEN 0
        WHEN ${schema.contentDatabaseSourceRows.sourceId} IS NOT NULL
          AND ${schema.contentDatabaseItems.bodyHydrationStatus} = 'error' THEN 1
        ELSE 2
      END`,
      sql`CASE WHEN ${schema.contentDatabaseSourceRows.sourceId} IS NOT NULL THEN 0 ELSE 1 END`,
      sql`CASE WHEN ${schema.contentDatabases.systemRole} IS NULL THEN 0 ELSE 1 END`,
      sql`CASE WHEN ${schema.contentDatabases.systemRole} = 'files' THEN 0 ELSE 1 END`,
      asc(schema.contentDatabases.id),
    );
}

export function getBuilderBodyHydrationMembershipFromDatabaseItems(
  documentId: string,
  rows: Awaited<ReturnType<typeof listDatabaseItemsByDocumentId>>,
) {
  const boundRows = rows.filter(
    (row) =>
      row.sourceType === "builder-cms" &&
      row.sourceDocumentId === documentId &&
      row.sourceId !== null &&
      row.sourceRowId !== null &&
      (!row.bodyHydrationQueueExists ||
        (row.bodyHydrationQueueId !== null &&
          row.queueSourceId === row.sourceId &&
          row.queueSourceRowId === row.sourceRowId)),
  );
  if (boundRows.length === 0) return null;

  const priority = (row: (typeof boundRows)[number]) => {
    if (
      row.bodyHydrationQueueId ||
      row.item.bodyHydrationStatus === "pending" ||
      row.item.bodyHydrationStatus === "hydrating"
    ) {
      return 0;
    }
    if (row.item.bodyHydrationStatus === "error") return 1;
    return 2;
  };
  const topPriority = Math.min(...boundRows.map(priority));
  const candidates = boundRows
    .filter((row) => priority(row) === topPriority)
    .sort((left, right) =>
      `${left.database.id}:${left.sourceId}:${left.sourceRowId}`.localeCompare(
        `${right.database.id}:${right.sourceId}:${right.sourceRowId}`,
      ),
    );
  const sourceIds = new Set(candidates.map((row) => row.sourceId));

  return {
    membership: candidates[0]!,
    hydrationSourceId: sourceIds.size === 1 ? candidates[0]!.sourceId : null,
  };
}

export async function deleteDatabaseDataForDocument(
  documentId: string,
  ownerEmail: string,
  db = getDb(),
) {
  const database = await getDatabaseByDocumentId(
    documentId,
    {
      includeDeleted: true,
    },
    db,
  );
  if (database) {
    await db
      .delete(schema.contentDatabaseItemKeyClaims)
      .where(eq(schema.contentDatabaseItemKeyClaims.databaseId, database.id));
    const definitions = await db
      .select({ id: schema.documentPropertyDefinitions.id })
      .from(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.databaseId, database.id));

    const definitionIds = definitions.map((definition) => definition.id);
    if (definitionIds.length > 0) {
      await deleteBlocksFieldIdentity({ db, propertyIds: definitionIds });
      await db
        .delete(schema.documentPropertyValues)
        .where(
          inArray(schema.documentPropertyValues.propertyId, definitionIds),
        );
      // After the values: deleting them records a tombstone for each one.
      await db
        .delete(schema.documentPropertyValueTombstones)
        .where(
          inArray(
            schema.documentPropertyValueTombstones.propertyId,
            definitionIds,
          ),
        );
      await db
        .delete(schema.documentBlockFieldContents)
        .where(
          inArray(schema.documentBlockFieldContents.propertyId, definitionIds),
        );
    }
    const sources = await db
      .select({ id: schema.contentDatabaseSources.id })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.databaseId, database.id));
    const deletedBlobReferences = new Set<string>();
    for (const source of sources) {
      await db
        .delete(schema.contentDatabaseBodyHydrationQueue)
        .where(
          eq(schema.contentDatabaseBodyHydrationQueue.sourceId, source.id),
        );
      await db.transaction(async (tx) => {
        const deletedExecutions = await tx
          .delete(schema.contentDatabaseSourceExecutions)
          .where(eq(schema.contentDatabaseSourceExecutions.sourceId, source.id))
          .returning({
            ownerEmail: schema.contentDatabaseSourceExecutions.ownerEmail,
            payloadJson: schema.contentDatabaseSourceExecutions.payloadJson,
            sourceId: schema.contentDatabaseSourceExecutions.sourceId,
          });
        for (const row of deletedExecutions) {
          const reference = builderExecutionPayloadReference(row.payloadJson);
          if (
            reference &&
            isBuilderPrivatePayloadBoundToSource(
              reference,
              row.ownerEmail,
              row.sourceId,
            )
          ) {
            deletedBlobReferences.add(reference);
            await enqueueBuilderPrivatePayloadCleanup(
              tx as unknown as ReturnType<typeof getDb>,
              reference,
            );
          }
        }
      });
      await db
        .delete(schema.contentDatabaseSourceChangeReviews)
        .where(
          eq(schema.contentDatabaseSourceChangeReviews.sourceId, source.id),
        );
      await db
        .delete(schema.contentDatabaseSourceChangeSets)
        .where(eq(schema.contentDatabaseSourceChangeSets.sourceId, source.id));
      await db
        .delete(schema.contentDatabaseSourceRows)
        .where(eq(schema.contentDatabaseSourceRows.sourceId, source.id));
      await db
        .delete(schema.contentDatabaseSourceFields)
        .where(eq(schema.contentDatabaseSourceFields.sourceId, source.id));
    }
    for (const reference of deletedBlobReferences) {
      await cleanupBuilderPrivatePayload(reference, "deleted database source");
    }
    await db
      .delete(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.databaseId, database.id));
    await db
      .delete(schema.contentDatabaseMigrationReceipts)
      .where(
        eq(schema.contentDatabaseMigrationReceipts.databaseId, database.id),
      );
    await db
      .delete(schema.contentDatabaseRowMutationReceipts)
      .where(
        and(
          eq(schema.contentDatabaseRowMutationReceipts.databaseId, database.id),
          ne(
            schema.contentDatabaseRowMutationReceipts.operation,
            CLOSED_KEY_OPERATION,
          ),
        ),
      );
    await db
      .delete(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.databaseId, database.id));
    await db
      .delete(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, database.id));
    await db
      .delete(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, database.id));
  }

  const item = await getDatabaseItemByDocumentId(
    documentId,
    {
      includeDeleted: true,
    },
    db,
  );
  if (item) {
    await deleteBlocksFieldIdentity({ db, documentId });
    await db
      .delete(schema.contentDatabaseItemKeyClaims)
      .where(eq(schema.contentDatabaseItemKeyClaims.documentId, documentId));
    await db
      .delete(schema.contentDatabaseBodyHydrationQueue)
      .where(
        eq(schema.contentDatabaseBodyHydrationQueue.documentId, documentId),
      );
    await db
      .delete(schema.documentPropertyValues)
      .where(
        and(
          eq(schema.documentPropertyValues.documentId, documentId),
          eq(schema.documentPropertyValues.ownerEmail, ownerEmail),
        ),
      );
    await db
      .delete(schema.documentBlockFieldContents)
      .where(eq(schema.documentBlockFieldContents.documentId, documentId));
    await db
      .delete(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.documentId, documentId));
  }
}
