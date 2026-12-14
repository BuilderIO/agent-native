import {
  callAction,
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import type {
  AddContentDatabaseSourceFieldPropertyRequest,
  AddDatabaseItemRequest,
  AttachContentDatabaseSourceRequest,
  BuilderCmsAttachPreviewResponse,
  BuilderCmsModelsResponse,
  CancelPreparedBuilderSourceUpdateRequest,
  CancelPreparedBuilderSourceUpdateResponse,
  ChangeContentDatabaseSourceRoleRequest,
  ContentDatabaseResponse,
  ContentDatabaseResponsePayload,
  ContentDatabaseRowMutationResult,
  ContentDatabaseSourceAttachmentAck,
  ContentDatabaseSourceAttachmentResult,
  ContentDatabaseItemsPageResponse,
  ContentDatabaseNavigationItem,
  ContentDatabaseNavigationPageResponse,
  ContentDatabaseTableQuery,
  ContentDatabaseItem,
  ContentDatabasePersonalViewResponse,
  ContentDatabaseSourceFieldMapping,
  ContentDatabaseSourceOverlay,
  CreateInlineDatabaseRequest,
  CreateInlineDatabaseResponse,
  DocumentPropertyType,
  ListTrashedContentDatabasesResponse,
  ListContentDatabasesResponse,
  ContentDatabaseSourceFieldPropertyResponse,
  ContentDatabaseSourceStatusResponse,
  CreateDatabaseRequest,
  DatabaseItemsBatchRequest,
  DisconnectContentDatabaseSourceRequest,
  DocumentPropertiesResponse,
  ExecuteBuilderSourceBatchRequest,
  ExecuteBuilderSourceBatchResponse,
  DuplicateDatabaseItemRequest,
  ExecuteBuilderSourceExecutionRequest,
  MoveDatabaseItemRequest,
  PrepareBuilderSourceExecutionRequest,
  PreviewBuilderSourceReviewResponse,
  PrepareBuilderSourceReviewRequest,
  PrepareBuilderSourceReviewResponse,
  ProcessBuilderBodyHydrationRequest,
  ProcessBuilderBodyHydrationResponse,
  RefreshContentDatabaseSourceRequest,
  ReviewContentDatabaseSourceChangeSetRequest,
  SetContentDatabaseSourceWriteModeRequest,
  StageBuilderSourceBulkUpdateRequest,
  StageBuilderSourceBulkUpdateResponse,
  StageBuilderRevisionRequest,
  SubmitContentDatabaseFormRequest,
  SubmitContentDatabaseFormResponse,
  SuggestSourceJoinKeyResponse,
  UpdateDatabaseItemRequest,
  UpdateContentDatabasePersonalViewRequest,
  ValidateBuilderSourceExecutionRequest,
  DocumentPropertyRelationTarget,
} from "@shared/api";
import { contentDatabaseViewsShowPageText } from "@shared/database-item-layout";
import { OPENING_DATABASE_ROW_LIMIT } from "@shared/database-open-table-query";
import { hydrateContentDatabaseResponse } from "@shared/database-row-properties";
import type { Query, QueryClient } from "@tanstack/react-query";
import {
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";

import { documentQueryFilter } from "../lib/document-query";
import {
  confirmCreatedFilesRow,
  forgetCreatedFilesRows,
  removeCreatedFilesRows,
} from "../lib/files-navigation";
import {
  openingDatabaseQueryKey,
  usePageOpenCollectionClaim,
} from "../lib/page-open-collection";
import {
  contentNavigationBranchFilter,
  contentNavigationContextInDatabaseFilter,
  contentNavigationContextFilter,
  contentPlacementTargets,
  contentSpaceFilesDatabaseId,
  invalidateContentQueries,
  SEARCH_QUERY_KEYS,
  useContentActionMutation,
  type ContentQueryTarget,
} from "./use-content-action-mutation";
import { removeTrashedFromCachedRecent } from "./use-content-recent";
import { DELETE_CONTENT_DATABASE_MUTATION_KEY } from "./use-pending-trash";

export function contentDatabaseQueryKey(documentId: string) {
  return ["action", "get-content-database", { documentId }] as const;
}

export function contentDatabaseByIdQueryKey(
  databaseId: string,
  limit?: number,
) {
  return [
    "action",
    "get-content-database",
    { databaseId, ...(limit !== undefined ? { limit } : {}) },
  ] as const;
}

export const contentDatabaseItemsPageQueryKey = [
  "action",
  "query-content-database-items",
] as const;

export function applyOptimisticItemToContentDatabase(
  current: ContentDatabaseResponse | undefined,
  item: ContentDatabaseItem,
): ContentDatabaseResponse | undefined {
  if (!current) return current;
  if (
    current.items.some(
      (candidate) =>
        candidate.id === item.id || candidate.document.id === item.document.id,
    )
  ) {
    return current;
  }

  return {
    ...current,
    items: [...current.items, item],
    pagination: current.pagination
      ? {
          ...current.pagination,
          totalItems: current.pagination.totalItems + 1,
          returnedItems: current.pagination.returnedItems + 1,
        }
      : current.pagination,
  };
}

export function removeOptimisticItemFromContentDatabase<
  T extends ContentDatabaseResponse | ContentDatabaseItemsPageResponse,
>(current: T | undefined, documentId: string): T | undefined {
  if (!current) return current;
  const items = current.items.filter(
    (candidate) => candidate.document.id !== documentId,
  );
  if (items.length === current.items.length) return current;

  return {
    ...current,
    items,
    pagination: current.pagination
      ? {
          ...current.pagination,
          totalItems: Math.max(0, current.pagination.totalItems - 1),
          returnedItems: Math.max(0, current.pagination.returnedItems - 1),
        }
      : current.pagination,
  };
}

export function moveOptimisticContentDatabaseItem(
  current: ContentDatabaseResponse | undefined,
  itemId: string,
  position: number,
) {
  if (!current) return current;
  const currentIndex = current.items.findIndex((item) => item.id === itemId);
  if (currentIndex < 0 || current.items.length < 2) return current;
  const nextIndex = Math.min(Math.max(position, 0), current.items.length - 1);
  if (currentIndex === nextIndex) return current;
  const items = [...current.items];
  const [moved] = items.splice(currentIndex, 1);
  items.splice(nextIndex, 0, moved);
  return {
    ...current,
    items: items.map((item, index) => ({ ...item, position: index })),
  };
}

export function preserveScopedDatabasePlaceholder<T>(
  previous: T | undefined,
  previousQuery: Pick<Query, "queryKey"> | undefined,
  scope: {
    documentId?: string;
    databaseId?: string;
    contentSpaceId?: string;
  },
): T | undefined {
  const previousParams = previousQuery?.queryKey[2];
  if (!previousParams || typeof previousParams !== "object") return undefined;

  const params = previousParams as {
    documentId?: unknown;
    databaseId?: unknown;
    contentSpaceId?: unknown;
  };
  if (scope.documentId !== undefined) {
    return params.documentId === scope.documentId ? previous : undefined;
  }
  if (scope.databaseId !== undefined) {
    return params.databaseId === scope.databaseId &&
      params.contentSpaceId === scope.contentSpaceId
      ? previous
      : undefined;
  }
  return undefined;
}

function isContentDatabaseQueryForDocument(
  queryKey: readonly unknown[],
  documentId: string,
) {
  if (
    queryKey[0] !== "action" ||
    queryKey[1] !== "get-content-database" ||
    !queryKey[2] ||
    typeof queryKey[2] !== "object"
  ) {
    return false;
  }
  const params = queryKey[2] as { documentId?: unknown };
  return params.documentId === documentId;
}

export function contentDatabaseQueryFilter(documentId: string) {
  return {
    queryKey: ["action", "get-content-database"],
    predicate: (query: Query) =>
      isContentDatabaseQueryForDocument(query.queryKey, documentId),
  };
}

export function contentDatabaseConstrainedQueryFilter(documentId?: string) {
  return {
    queryKey: ["action"],
    predicate: (query: Query) => {
      const params = query.queryKey[2] as
        | { documentId?: unknown; tableQuery?: unknown; navigation?: unknown }
        | undefined;
      if (documentId !== undefined && params?.documentId !== documentId) {
        return false;
      }
      return (
        (query.queryKey[1] === "query-content-database-items" &&
          params?.navigation === undefined) ||
        (query.queryKey[1] === "get-content-database" &&
          params?.tableQuery !== undefined)
      );
    },
  };
}

export function contentDatabaseItemsContainingDocumentFilter(
  documentId: string,
) {
  return {
    queryKey: contentDatabaseItemsPageQueryKey,
    predicate: (query: Query) => {
      const data = query.state.data as
        | ContentDatabaseItemsPageResponse
        | ContentDatabaseNavigationPageResponse
        | undefined;
      if (!data || isContentDatabaseUnavailable(data)) return false;
      return data.items.some((item) =>
        "document" in item
          ? item.document.id === documentId
          : item.documentId === documentId,
      );
    },
  };
}

/**
 * Collection reads whose row for a page shows its page text. The server skips
 * a first paragraph that repeats the title, so a rename can change that text.
 */
export function contentDatabaseExcerptContainingDocumentFilter(
  documentId: string,
) {
  return {
    queryKey: ["action", "get-content-database"],
    predicate: (query: Query) => {
      const data = query.state.data as
        | Partial<ContentDatabaseResponse>
        | undefined;
      return (
        data?.items?.some(
          (item) =>
            item.document.id === documentId && item.excerpt !== undefined,
        ) === true
      );
    },
  };
}

export function invalidateContentDatabaseNavigationQueries(
  queryClient: Pick<QueryClient, "invalidateQueries">,
  scope: { databaseId?: string; parentId?: string | null } = {},
) {
  void queryClient.invalidateQueries(
    contentDatabaseNavigationQueryFilter(scope),
  );
  // A path entry's `hasChildren` follows the same view and rows.
  if (scope.databaseId) {
    void queryClient.invalidateQueries(
      contentNavigationContextInDatabaseFilter(scope.databaseId),
    );
  }
}

export function contentDatabaseNavigationQueryFilter(
  scope: { databaseId?: string; parentId?: string | null } = {},
) {
  return {
    queryKey: contentDatabaseItemsPageQueryKey,
    predicate: (query: Query) => {
      const params = query.queryKey[2];
      if (!params || typeof params !== "object") return false;
      const args = params as {
        databaseId?: unknown;
        navigation?: { parentId?: unknown };
      };
      if (!args.navigation) return false;
      if (scope.databaseId && args.databaseId !== scope.databaseId)
        return false;
      return (
        scope.parentId === undefined ||
        args.navigation.parentId === scope.parentId
      );
    },
  };
}

/**
 * Takes pages the server just moved to Trash out of every cached collection
 * read, collection table page and Files tree page, so Favorites, an open table
 * and the Files tree don't show them again between the end of the pending move
 * and their next read. A delete's refresh finds the branches to reread by the
 * page's cached rows, so this runs after that refresh starts, and a read it
 * marked stale stays marked.
 */
export function removeTrashedPagesFromCachedCollections(
  queryClient: Pick<QueryClient, "getQueryCache" | "setQueryData">,
  documentIds: readonly string[],
) {
  const trashed = new Set(documentIds);
  const queryCache = queryClient.getQueryCache();
  const isNavigationPage = contentDatabaseNavigationQueryFilter().predicate;
  for (const query of [
    ...queryCache.findAll({ queryKey: ["action", "get-content-database"] }),
    ...queryCache.findAll({ queryKey: contentDatabaseItemsPageQueryKey }),
  ]) {
    const current = query.state.data;
    if (!current || isContentDatabaseUnavailable(current)) continue;
    const next = isNavigationPage(query)
      ? withoutTrashedNavigationRows(
          current as ContentDatabaseNavigationPageResponse,
          trashed,
        )
      : documentIds.reduce<
          ContentDatabaseResponse | ContentDatabaseItemsPageResponse | undefined
        >(
          removeOptimisticItemFromContentDatabase,
          current as ContentDatabaseResponse | ContentDatabaseItemsPageResponse,
        );
    if (next === current) continue;
    const stale = query.state.isInvalidated;
    queryClient.setQueryData(query.queryKey, next, {
      updatedAt: query.state.dataUpdatedAt,
    });
    if (stale) query.invalidate();
  }
}

function withoutTrashedNavigationRows(
  page: ContentDatabaseNavigationPageResponse,
  trashed: ReadonlySet<string>,
) {
  const listsTrashed = (items: ContentDatabaseNavigationItem[]) =>
    items.some((item) => trashed.has(item.documentId));
  if (
    !listsTrashed(page.items) &&
    !page.groups?.some((group) => listsTrashed(group.page.items))
  ) {
    return page;
  }
  const untrashed = (items: ContentDatabaseNavigationItem[]) =>
    items.filter((item) => !trashed.has(item.documentId));
  return {
    ...page,
    items: untrashed(page.items),
    ...(page.groups
      ? {
          groups: page.groups.map((group) => {
            const items = untrashed(group.page.items);
            return items.length === group.page.items.length
              ? group
              : {
                  ...group,
                  count: group.count - (group.page.items.length - items.length),
                  page: { ...group.page, items },
                };
          }),
        }
      : {}),
  };
}

export function writeContentDatabaseResponseToCache(
  queryClient: Pick<QueryClient, "setQueryData" | "setQueriesData">,
  documentId: string,
  response: ContentDatabaseResponse | ContentDatabaseResponsePayload,
) {
  const data = hydrateContentDatabaseResponse(response);
  if (!data.pagination) {
    queryClient.setQueryData<ContentDatabaseResponse>(
      contentDatabaseQueryKey(documentId),
      data,
    );
  }
  queryClient.setQueriesData<ContentDatabaseResponse>(
    {
      queryKey: ["action", "get-content-database"],
      predicate: (query) =>
        contentDatabaseResponseCanSeedQuery(query.queryKey, documentId, data),
    },
    data,
  );
}

export function contentDatabaseResponseCanSeedQuery(
  queryKey: readonly unknown[],
  documentId: string,
  data: ContentDatabaseResponse,
) {
  if (!isContentDatabaseQueryForDocument(queryKey, documentId)) return false;
  const params = queryKey[2] as {
    limit?: unknown;
    offset?: unknown;
    tableQuery?: unknown;
  };
  if (params.tableQuery !== undefined) return false;
  if (!data.pagination) return params.limit === undefined;
  return (
    params.limit === data.pagination.limit &&
    (params.offset ?? 0) === data.pagination.offset
  );
}

export function applyOptimisticBuilderWriteMode(
  current: ContentDatabaseResponse | undefined,
  request: SetContentDatabaseSourceWriteModeRequest,
) {
  if (!current || !request.writeMode) return current;
  const sourceId = request.sourceId ?? current.source?.id;
  if (!sourceId) return current;
  const writeMode = request.writeMode;
  const liveWritesEnabled = writeMode !== "read_only";
  const allowPublicationTransitions =
    writeMode === "publish_updates" &&
    request.allowPublicationTransitions === true;
  const allowedWriteModes =
    writeMode === "publish_updates"
      ? (["autosave", "publish"] as const)
      : writeMode === "stage_only"
        ? (["autosave"] as const)
        : ([] as const);
  const patchSource = (
    source: ContentDatabaseResponse["source"],
  ): ContentDatabaseResponse["source"] =>
    source?.id === sourceId
      ? {
          ...source,
          capabilities: {
            ...source.capabilities,
            liveWritesEnabled,
          },
          metadata: {
            ...source.metadata,
            writeMode,
            allowPublicationTransitions,
            allowedWriteModes: [...allowedWriteModes],
            allowDraftWrites: false,
            allowPublishWrites: writeMode === "publish_updates",
            pushMode:
              writeMode === "publish_updates"
                ? "publish"
                : writeMode === "stage_only"
                  ? "autosave"
                  : "none",
          },
        }
      : source;
  return {
    ...current,
    source: patchSource(current.source),
    sources: current.sources?.map((source) => patchSource(source)!),
  };
}

export function applyDocumentPropertyValueToDatabaseResponse<
  T extends ContentDatabaseResponse | ContentDatabaseItemsPageResponse,
>(
  current: T | undefined,
  patch: {
    documentId: string;
    propertyId: string;
    value: ContentDatabaseResponse["properties"][number]["value"];
    relationTargets?: DocumentPropertyRelationTarget[];
  },
): T | undefined {
  if (!current || !Array.isArray(current.items)) return current;
  const databaseProperty =
    "properties" in current
      ? current.properties.find(
          (property) => property.definition.id === patch.propertyId,
        )
      : undefined;

  let changed = false;
  const items = current.items.map((item) => {
    if (item.document.id !== patch.documentId) return item;

    const existingIndex = item.properties.findIndex(
      (property) => property.definition.id === patch.propertyId,
    );
    if (existingIndex >= 0) {
      const properties = item.properties.map((property, index) =>
        index === existingIndex
          ? {
              ...property,
              value: patch.value,
              ...(patch.relationTargets
                ? { relationTargets: patch.relationTargets }
                : {}),
            }
          : property,
      );
      changed = true;
      return { ...item, properties };
    }

    if (!databaseProperty) return item;

    changed = true;
    return {
      ...item,
      properties: [
        ...item.properties,
        {
          ...databaseProperty,
          value: patch.value,
          ...(patch.relationTargets
            ? { relationTargets: patch.relationTargets }
            : {}),
        },
      ]
        .slice()
        .sort((a, b) => a.definition.position - b.definition.position),
    };
  });

  return changed ? ({ ...current, items } as T) : current;
}

export function applyDocumentPropertiesToDatabaseResponse(
  current: ContentDatabaseResponse | undefined,
  response: Pick<DocumentPropertiesResponse, "databaseId" | "properties">,
): ContentDatabaseResponse | undefined {
  if (!current) return current;
  if (response.databaseId && current.database.id !== response.databaseId) {
    return current;
  }

  const sortedProperties = [...response.properties].sort(
    (a, b) => a.definition.position - b.definition.position,
  );
  const propertyById = new Map(
    sortedProperties.map((property) => [property.definition.id, property]),
  );

  return {
    ...current,
    properties: sortedProperties,
    items: current.items.map((item) => ({
      ...item,
      properties: item.properties
        .filter((property) => propertyById.has(property.definition.id))
        .map((property) => ({
          ...propertyById.get(property.definition.id)!,
          value: property.value,
        })),
    })),
  };
}

export function removeDocumentPropertyFromDatabaseResponse(
  current: ContentDatabaseResponse | undefined,
  propertyId: string,
): ContentDatabaseResponse | undefined {
  if (!current) return current;

  return {
    ...current,
    properties: current.properties.filter(
      (property) => property.definition.id !== propertyId,
    ),
    items: current.items.map((item) => ({
      ...item,
      properties: item.properties.filter(
        (property) => property.definition.id !== propertyId,
      ),
    })),
  };
}

export function isContentDatabaseUnavailable(
  data: unknown,
): data is { available: false; reason: string } {
  return (
    !!data &&
    typeof data === "object" &&
    (data as { available?: unknown }).available === false
  );
}

/**
 * Unpaged reads (row menus, pickers) leave out page text, so one can't stand
 * in for the List's read of a collection whose List view shows it.
 */
function canSeedContentDatabaseRead(
  data: ContentDatabaseResponse | undefined,
): data is ContentDatabaseResponse {
  if (!data || isContentDatabaseUnavailable(data)) return false;
  return (
    !contentDatabaseViewsShowPageText(data.database?.viewConfig?.views ?? []) ||
    data.items.every((item) => item.excerpt !== undefined)
  );
}

export function readCachedContentDatabaseResponse(
  queryClient: Pick<QueryClient, "getQueryData" | "getQueriesData">,
  documentId: string,
  limit?: number,
) {
  const exact = queryClient.getQueryData<ContentDatabaseResponse>(
    contentDatabaseQueryKey(documentId),
  );
  const seed = canSeedContentDatabaseRead(exact)
    ? exact
    : largestContentDatabaseRead(
        queryClient.getQueriesData<ContentDatabaseResponse>(
          contentDatabaseQueryFilter(documentId),
        ),
      );
  return seed && limit !== undefined
    ? firstContentDatabaseRows(seed, limit)
    : seed;
}

function largestContentDatabaseRead(
  reads: ReadonlyArray<readonly [unknown, ContentDatabaseResponse | undefined]>,
) {
  let largest: ContentDatabaseResponse | undefined;
  for (const [, data] of reads) {
    if (
      canSeedContentDatabaseRead(data) &&
      (!largest || data.items.length > largest.items.length)
    ) {
      largest = data;
    }
  }
  return largest;
}

function firstContentDatabaseRows(
  response: ContentDatabaseResponse,
  limit: number,
): ContentDatabaseResponse {
  if (response.items.length <= limit) return response;
  const totalItems = response.pagination?.totalItems ?? response.items.length;
  return {
    ...response,
    items: response.items.slice(0, limit),
    pagination: {
      offset: 0,
      limit,
      totalItems,
      returnedItems: limit,
      hasMore: totalItems > limit,
    },
  };
}

export function clearDeletedContentDatabaseFromCache(
  queryClient: Pick<QueryClient, "removeQueries" | "invalidateQueries">,
  documentId: string,
) {
  queryClient.removeQueries(contentDatabaseQueryFilter(documentId));
  queryClient.removeQueries(documentQueryFilter(documentId));
  void queryClient.invalidateQueries({
    queryKey: ["action", "get-content-database"],
  });
  void queryClient.invalidateQueries({
    queryKey: ["action", "get-document"],
  });
  void queryClient.invalidateQueries({
    queryKey: ["action", "list-documents"],
  });
  void queryClient.invalidateQueries({
    queryKey: ["action", "list-trashed-content-databases"],
  });
  void queryClient.invalidateQueries({
    queryKey: ["action", "list-content-databases"],
  });
}

export function applySourceFieldPropertyToDatabaseResponse(
  current: ContentDatabaseResponse | undefined,
  patch: ContentDatabaseSourceFieldPropertyResponse,
): ContentDatabaseResponse | undefined {
  if (!current || current.database.id !== patch.databaseId) return current;
  const patchSource = (source: ContentDatabaseResponse["source"]) =>
    source
      ? {
          ...source,
          fields: source.fields.map((field) =>
            field.id === patch.sourceField.id ? patch.sourceField : field,
          ),
        }
      : source;

  const hasProperty = current.properties.some(
    (property) => property.definition.id === patch.property.definition.id,
  );
  const properties = hasProperty
    ? current.properties.map((property) =>
        property.definition.id === patch.property.definition.id
          ? patch.property
          : property,
      )
    : [...current.properties, patch.property].sort(
        (a, b) => a.definition.position - b.definition.position,
      );

  const valueByItemId = new Map(
    (patch.itemValues ?? []).map((itemValue) => [
      itemValue.itemId,
      itemValue.value,
    ]),
  );

  return {
    ...current,
    properties,
    items: current.items.map((item) => {
      const itemHasProperty = item.properties.some(
        (property) => property.definition.id === patch.property.definition.id,
      );
      const propertyValue = valueByItemId.has(item.id)
        ? valueByItemId.get(item.id)!
        : patch.property.value;
      const nextProperty = { ...patch.property, value: propertyValue };
      return {
        ...item,
        properties: itemHasProperty
          ? item.properties.map((property) =>
              property.definition.id === patch.property.definition.id
                ? nextProperty
                : property,
            )
          : [...item.properties, nextProperty],
      };
    }),
    source: patchSource(current.source),
    sources: current.sources?.map((source) => patchSource(source)!),
  };
}

function propertyTypeForOptimisticSourceField(
  sourceFieldType: string,
): DocumentPropertyType {
  if (sourceFieldType === "number") return "number";
  if (sourceFieldType === "datetime" || sourceFieldType === "date") {
    return "date";
  }
  if (sourceFieldType === "url") return "url";
  if (sourceFieldType === "boolean" || sourceFieldType === "checkbox") {
    return "checkbox";
  }
  return "text";
}

function optimisticSourceFieldPropertyId(sourceFieldId: string) {
  return `optimistic-source-field-property:${sourceFieldId}`;
}

function findSourceFieldById(
  current: ContentDatabaseResponse,
  sourceFieldId: string,
): ContentDatabaseSourceFieldMapping | null {
  const sources = current.sources ?? (current.source ? [current.source] : []);
  for (const source of sources) {
    const field = source.fields.find(
      (candidate) => candidate.id === sourceFieldId,
    );
    if (field) return field;
  }
  return null;
}

export function applyOptimisticSourceFieldPropertyToDatabaseResponse(
  current: ContentDatabaseResponse | undefined,
  variables: AddContentDatabaseSourceFieldPropertyRequest,
): ContentDatabaseResponse | undefined {
  if (
    !current ||
    (current.database.id !== variables.documentId &&
      current.database.documentId !== variables.documentId)
  ) {
    return current;
  }
  const field = findSourceFieldById(current, variables.sourceFieldId);
  if (!field || field.propertyId) return current;

  const propertyId = optimisticSourceFieldPropertyId(field.id);
  const now = new Date().toISOString();
  const position =
    Math.max(
      -1,
      ...current.properties.map((property) => property.definition.position),
    ) + 1;
  const property = {
    definition: {
      id: propertyId,
      databaseId: current.database.id,
      name: field.sourceFieldLabel,
      type: propertyTypeForOptimisticSourceField(field.sourceFieldType),
      visibility: "always_show" as const,
      options: {},
      position,
      createdAt: now,
      updatedAt: now,
    },
    value: null,
    editable: false,
  };
  const sourceField = {
    ...field,
    propertyId,
    propertyName: field.sourceFieldLabel,
    localFieldKey: propertyId,
    freshness: "unknown" as const,
  };

  return applySourceFieldPropertyToDatabaseResponse(current, {
    databaseId: current.database.id,
    documentId: variables.documentId,
    property,
    sourceField,
    itemValues: current.items.map((item) => ({
      itemId: item.id,
      documentId: item.document.id,
      value: null,
    })),
  });
}

function removeOptimisticSourceFieldProperty(
  current: ContentDatabaseResponse | undefined,
  sourceFieldId: string,
): ContentDatabaseResponse | undefined {
  if (!current) return current;
  const propertyId = optimisticSourceFieldPropertyId(sourceFieldId);
  const removeFromSource = (source: ContentDatabaseResponse["source"]) =>
    source
      ? {
          ...source,
          fields: source.fields.map((field) =>
            field.id === sourceFieldId && field.propertyId === propertyId
              ? {
                  ...field,
                  propertyId: null,
                  propertyName: null,
                  localFieldKey: field.sourceFieldKey,
                  freshness: "fresh" as const,
                }
              : field,
          ),
        }
      : source;
  return {
    ...current,
    properties: current.properties.filter(
      (property) => property.definition.id !== propertyId,
    ),
    items: current.items.map((item) => ({
      ...item,
      properties: item.properties.filter(
        (property) => property.definition.id !== propertyId,
      ),
    })),
    source: removeFromSource(current.source),
    sources: current.sources?.map((source) => removeFromSource(source)!),
  };
}

export function useContentDatabase(
  documentId: string | null,
  limit?: number,
  tableQuery?: ContentDatabaseTableQuery,
  options?: { refetchOnMount?: "always"; systemRole?: string | null },
) {
  const queryClient = useQueryClient();
  // A mount that refreshes its table every time still takes this open's own
  // read of it rather than reading it again.
  const openingRead = usePageOpenCollectionClaim(
    documentId &&
      limit === OPENING_DATABASE_ROW_LIMIT &&
      options?.refetchOnMount === "always"
      ? openingDatabaseQueryKey(documentId)
      : null,
  );
  const baseQuery = useActionQuery<ContentDatabaseResponse>(
    "get-content-database",
    documentId ? { documentId, limit } : undefined,
    {
      enabled: !!documentId,
      retry: false,
      placeholderData: (previous, previousQuery) =>
        preserveScopedDatabasePlaceholder(previous, previousQuery, {
          documentId: documentId ?? undefined,
        }),
      initialData: () =>
        documentId
          ? readCachedContentDatabaseResponse(queryClient, documentId, limit)
          : undefined,
      initialDataUpdatedAt: 0,
      refetchOnMount: openingRead === "fresh" ? false : options?.refetchOnMount,
      meta: { contentDatabaseSystemRole: options?.systemRole },
    },
  );
  const pageQuery = useActionQuery<ContentDatabaseItemsPageResponse>(
    "query-content-database-items",
    documentId && tableQuery ? { documentId, limit, tableQuery } : undefined,
    {
      enabled: Boolean(documentId && tableQuery),
      retry: false,
      placeholderData: (previous) => previous,
      meta: { contentDatabaseSystemRole: options?.systemRole },
    },
  );
  const pageRead = tableQuery
    ? contentDatabaseItemsPageReadState(
        pageQuery.data,
        pageQuery.isPlaceholderData,
        pageQuery.isError,
      )
    : undefined;
  const page = pageRead?.page;
  const baseFailed = baseQuery.isError && baseQuery.data === undefined;
  const pageFailed = Boolean(tableQuery) && pageRead?.failed === true;
  const data =
    page &&
    baseQuery.data &&
    !baseQuery.data.attachPreview &&
    !isContentDatabaseUnavailable(baseQuery.data)
      ? {
          ...baseQuery.data,
          items: page.items,
          source: page.source,
          sources: page.sources,
          pagination: page.pagination,
          tableQueryMode: page.tableQueryMode,
        }
      : baseQuery.data;
  return {
    ...baseQuery,
    data,
    // Whether `data` holds the requested rows or a read failed. A sorted or
    // filtered view reads its own rows; until that read first answers, `data`
    // holds the base read's rows in stored order.
    itemsSettled:
      baseQuery.isError ||
      (tableQuery
        ? pageRead?.settled === true || (page !== undefined && !!baseQuery.data)
        : baseQuery.data !== undefined),
    // No rows for the requested view could be read. After a failed sorted or
    // filtered read, `data` still holds the base read's rows in stored order;
    // they are not this view's rows and must not draw as them.
    itemsFailed: baseFailed || pageFailed,
    retryItems: () =>
      Promise.all([
        baseFailed ? baseQuery.refetch() : null,
        pageFailed ? pageQuery.refetch() : null,
      ]),
    itemsRetrying: baseQuery.isFetching || pageQuery.isFetching,
    isLoading: tableQuery ? pageQuery.isLoading && !data : baseQuery.isLoading,
    isFetching: tableQuery ? pageQuery.isFetching : baseQuery.isFetching,
    isError: tableQuery ? pageQuery.isError : baseQuery.isError,
    error: tableQuery ? pageQuery.error : baseQuery.error,
    refetch: tableQuery ? pageQuery.refetch : baseQuery.refetch,
  };
}

export function contentDatabaseItemsPageReadState<T>(
  data: T | undefined,
  isPlaceholderData: boolean,
  isError: boolean,
) {
  const page = isPlaceholderData ? undefined : data;
  return {
    page,
    failed: isError && page === undefined,
    settled: isError || page !== undefined,
  };
}

export function isContentDatabaseByIdQueryEnabled(
  databaseId: string | null,
  options?: { enabled?: boolean },
): boolean {
  return !!databaseId && options?.enabled !== false;
}

export function useContentDatabaseById(
  databaseId: string | null,
  options?: {
    enabled?: boolean;
    limit?: number;
    contentSpaceId?: string;
    systemRole?: string | null;
  },
) {
  return useActionQuery<ContentDatabaseResponse>(
    "get-content-database",
    databaseId
      ? {
          databaseId,
          ...(options?.limit !== undefined ? { limit: options.limit } : {}),
          ...(options?.contentSpaceId
            ? { contentSpaceId: options.contentSpaceId }
            : {}),
        }
      : undefined,
    {
      enabled: isContentDatabaseByIdQueryEnabled(databaseId, options),
      retry: false,
      placeholderData: (previous, previousQuery) =>
        preserveScopedDatabasePlaceholder(previous, previousQuery, {
          databaseId: databaseId ?? undefined,
          contentSpaceId: options?.contentSpaceId,
        }),
      meta: { contentDatabaseSystemRole: options?.systemRole },
    },
  );
}

export function useContentDatabaseRowSourceOverlays(
  databaseId: string | null,
  rowDocumentId: string,
):
  | { state: "pending" }
  | { state: "unreadable"; retry: () => void }
  | { state: "read"; overlays: ContentDatabaseSourceOverlay[] } {
  const read = useActionQuery<ContentDatabaseItemsPageResponse>(
    "query-content-database-items",
    databaseId ? { databaseId, rowDocumentId, limit: 1 } : undefined,
    { enabled: !!databaseId, retry: false },
  );
  if (read.data && !isContentDatabaseUnavailable(read.data)) {
    const row = read.data.items.find(
      (item) => item.document.id === rowDocumentId,
    );
    return { state: "read", overlays: row?.sourceOverlays ?? [] };
  }
  if (read.data || read.isError) {
    return { state: "unreadable", retry: () => void read.refetch() };
  }
  return { state: "pending" };
}

/**
 * The view a row's full page was opened from, named in the page's address. It
 * needs only the collection's metadata; what the collection already read shows
 * it at once. A view that can't be read leaves the page's own layout.
 */
export function useContentDatabaseRowView(
  databaseId: string | null,
  databaseDocumentId: string | null,
  viewId: string | null,
) {
  const queryClient = useQueryClient();
  const read = useContentDatabaseById(viewId ? databaseId : null, {
    limit: 0,
  });
  const cached = useMemo(
    () =>
      viewId && databaseDocumentId
        ? readCachedContentDatabaseResponse(queryClient, databaseDocumentId)
        : undefined,
    [databaseDocumentId, queryClient, viewId],
  );
  const response =
    read.data && !isContentDatabaseUnavailable(read.data) ? read.data : cached;
  return {
    view:
      response?.database.viewConfig.views.find((view) => view.id === viewId) ??
      null,
    pending: !response && read.isLoading,
  };
}

export function useCreateContentDatabase(
  documentId: string | null,
  options?: { skipListDocumentsInvalidation?: boolean },
) {
  const queryClient = useQueryClient();
  return useActionMutation<
    ContentDatabaseResponsePayload,
    CreateDatabaseRequest
  >("create-content-database", {
    skipActionQueryInvalidation: true,
    onSuccess: (data, variables) => {
      // Before the rereads below start, so they can settle the sidebar row.
      confirmCreatedFilesRow(queryClient, data.database.documentId);
      if (
        variables.newDocumentId &&
        variables.newDocumentId !== data.database.documentId
      ) {
        removeCreatedFilesRows(queryClient, [variables.newDocumentId]);
      }
      if (documentId) {
        void queryClient.invalidateQueries(documentQueryFilter(documentId));
        void queryClient.invalidateQueries({
          queryKey: contentDatabaseQueryKey(documentId),
        });
      }
      void queryClient.invalidateQueries(
        documentQueryFilter(data.database.documentId),
      );
      if (!options?.skipListDocumentsInvalidation) {
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-documents"],
        });
      }
      const parentId = variables.parentId ?? null;
      invalidateContentQueries(queryClient, [
        ...contentPlacementTargets(queryClient, {
          documentIds: [data.database.documentId],
          parentIds: [parentId],
          databaseId: parentId
            ? undefined
            : contentSpaceFilesDatabaseId(queryClient, variables.spaceId),
        }),
        ["action", "list-content-databases"],
      ]);
    },
  });
}

export function contentDatabaseCreationRequest(args: {
  newDocumentId: string;
  parentId?: string | null;
  spaceId: string | undefined;
  title: string;
}): CreateDatabaseRequest {
  const parentId = args.parentId ?? null;
  if (!args.spaceId) {
    throw new Error("Choose a Content space before creating a collection");
  }
  return {
    newDocumentId: args.newDocumentId,
    idempotencyKey: args.newDocumentId,
    parentId,
    spaceId: args.spaceId,
    title: args.title,
  };
}

export function useCreateInlineContentDatabase(hostDocumentId: string | null) {
  const queryClient = useQueryClient();
  return useContentActionMutation<
    CreateInlineDatabaseResponse,
    CreateInlineDatabaseRequest
  >("create-inline-content-database", {
    invalidates: (data, variables) => [
      ...(hostDocumentId ? [documentQueryFilter(hostDocumentId)] : []),
      ...contentPlacementTargets(queryClient, {
        documentIds: [data.block.databaseDocumentId],
        parentIds: [variables.hostDocumentId],
      }),
      documentQueryFilter(data.block.databaseDocumentId),
      contentDatabaseQueryKey(data.block.databaseDocumentId),
      ["action", "list-documents"],
      ["action", "list-content-databases"],
    ],
  });
}

export function useDeleteContentDatabase() {
  const queryClient = useQueryClient();
  return useContentActionMutation<
    {
      success: boolean;
      databaseId: string;
      documentId: string;
      deletedAt: string;
      activeTargetDeleted: boolean;
      navigationPath: string | null;
    },
    { databaseId: string; activeDocumentId?: string }
  >("delete-content-database", {
    mutationKey: DELETE_CONTENT_DATABASE_MUTATION_KEY,
    onSuccess: (data) => {
      forgetCreatedFilesRows(queryClient, [data.documentId]);
      removeTrashedFromCachedRecent(queryClient, {
        documentIds: [data.documentId],
        databaseIds: [data.databaseId],
      });
      return clearDeletedContentDatabaseFromCache(queryClient, data.documentId);
    },
    onSettled: (data) => {
      if (data) {
        removeTrashedPagesFromCachedCollections(queryClient, [data.documentId]);
      }
    },
    invalidates: (data) => [
      ...contentPlacementTargets(queryClient, {
        documentIds: [data.documentId],
      }),
      contentDatabaseNavigationQueryFilter({ databaseId: data.databaseId }),
      ["action", "list-trashed-documents"],
      ["action", "list-content-trash"],
      ["action", "get-content-recent"],
      ...SEARCH_QUERY_KEYS,
    ],
  });
}

export function useRestoreContentDatabase() {
  return useContentActionMutation<
    {
      success: boolean;
      databaseId: string;
      documentId: string;
      deletedAt: null;
    },
    | { databaseId: string; expectedDeletedAt?: string }
    | {
        target: {
          spaceId: string;
          databaseId: string;
          databaseDocumentId: string;
        };
        expectedConfigurationRevision: string;
        idempotencyKey: string;
      }
  >("restore-content-database", {
    invalidates: (data) => [
      ["action", "get-content-database"],
      ["action", "get-document"],
      ["action", "list-documents"],
      ["action", "list-trashed-content-databases"],
      ["action", "list-trashed-documents"],
      ["action", "list-content-trash"],
      ["action", "list-content-databases"],
      ["action", "get-content-recent"],
      contentDatabaseNavigationQueryFilter(),
      contentNavigationContextFilter([data.documentId]),
      ...SEARCH_QUERY_KEYS,
    ],
  });
}

export function useTrashedContentDatabases(options?: { enabled?: boolean }) {
  return useActionQuery<ListTrashedContentDatabasesResponse>(
    "list-trashed-content-databases",
    {},
    {
      enabled: options?.enabled !== false,
      retry: false,
      placeholderData: (previous) => previous,
    },
  );
}

export function useAddDatabaseItem(documentId: string) {
  const queryClient = useQueryClient();
  return useActionMutation<
    ContentDatabaseRowMutationResult,
    AddDatabaseItemRequest
  >("add-database-item", {
    skipActionQueryInvalidation: true,
    onSuccess: (data) => {
      if (data.createdItem) {
        queryClient.setQueriesData<ContentDatabaseResponse>(
          {
            queryKey: ["action", "get-content-database"],
            predicate: (query) => {
              if (
                !isContentDatabaseQueryForDocument(query.queryKey, documentId)
              ) {
                return false;
              }
              const params = query.queryKey[2] as {
                tableQuery?: unknown;
              };
              return params.tableQuery === undefined;
            },
          },
          (current) =>
            applyOptimisticItemToContentDatabase(current, data.createdItem!),
        );
      }
      void queryClient.invalidateQueries({
        queryKey: contentDatabaseQueryKey(documentId),
      });
      void queryClient.invalidateQueries(
        contentDatabaseConstrainedQueryFilter(documentId),
      );
      void queryClient.invalidateQueries({
        queryKey: ["action", "list-documents"],
      });
      invalidateContentDatabaseNavigationQueries(queryClient, {
        databaseId: data.receipt.target.databaseId,
      });
      invalidateContentQueries(queryClient, SEARCH_QUERY_KEYS);
    },
  });
}

export function useUpdateDatabaseItem(documentId: string) {
  const queryClient = useQueryClient();
  return useActionMutation<
    ContentDatabaseRowMutationResult,
    UpdateDatabaseItemRequest
  >("update-database-item", {
    skipActionQueryInvalidation: true,
    onSuccess: (data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: contentDatabaseQueryKey(documentId),
      });
      void queryClient.invalidateQueries(
        contentDatabaseConstrainedQueryFilter(documentId),
      );
      void queryClient.invalidateQueries({
        queryKey: ["action", "list-documents"],
      });
      invalidateContentDatabaseNavigationQueries(queryClient, {
        databaseId: data.receipt.target.databaseId,
      });
      if (variables.title !== undefined)
        invalidateContentQueries(queryClient, SEARCH_QUERY_KEYS);
    },
  });
}

/** Reads of one collection's rows: its responses, table pages, and sidebar branches. */
function contentDatabaseRowTargets(
  documentId: string,
  databaseId?: string,
): ContentQueryTarget[] {
  return [
    contentDatabaseQueryKey(documentId),
    contentDatabaseConstrainedQueryFilter(documentId),
    ...(databaseId
      ? [contentDatabaseNavigationQueryFilter({ databaseId })]
      : []),
    ["action", "list-documents"],
  ];
}

export function useSubmitContentDatabaseForm(documentId: string) {
  return useContentActionMutation<
    SubmitContentDatabaseFormResponse,
    SubmitContentDatabaseFormRequest
  >("submit-content-database-form", {
    invalidates: [
      ...contentDatabaseRowTargets(documentId),
      ...SEARCH_QUERY_KEYS,
    ],
  });
}

export function useDuplicateDatabaseItem(documentId: string) {
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    DuplicateDatabaseItemRequest
  >("duplicate-database-item", {
    invalidates: (data) => [
      ...contentDatabaseRowTargets(documentId, data.database.id),
      ...SEARCH_QUERY_KEYS,
    ],
  });
}

export function useDuplicateDatabaseItems(documentId: string) {
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    DatabaseItemsBatchRequest
  >("duplicate-database-items", {
    invalidates: (data) => [
      ...contentDatabaseRowTargets(documentId, data.database.id),
      ...SEARCH_QUERY_KEYS,
    ],
  });
}

export function useRemoveDatabaseItems(documentId: string) {
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    DatabaseItemsBatchRequest
  >("remove-database-items", {
    invalidates: (data, variables) => {
      const removed = data.removedDocumentIds ?? variables.documentIds ?? [];
      return [
        ...contentDatabaseRowTargets(documentId, data.database.id),
        // The sidebar lists Favorites by collection id rather than page id.
        ["action", "get-content-database", { databaseId: data.database.id }],
        ...removed.flatMap((id) => [
          documentQueryFilter(id),
          ["action", "list-document-properties", { documentId: id }],
        ]),
        contentNavigationContextFilter(removed),
        // Search lists a page in its collection, but not in Favorites.
        ...(data.database.systemRole === "favorites"
          ? [contentNavigationBranchFilter({ documentIds: removed })]
          : SEARCH_QUERY_KEYS),
      ];
    },
  });
}

export function useMoveDatabaseItem(documentId: string) {
  const queryClient = useQueryClient();
  return useActionMutation<
    ContentDatabaseResponsePayload,
    MoveDatabaseItemRequest
  >("move-database-item", {
    skipActionQueryInvalidation: true,
    onMutate: async (variables) => {
      await queryClient.cancelQueries({
        queryKey: ["action", "get-content-database"],
      });
      const previous = queryClient.getQueriesData<ContentDatabaseResponse>({
        queryKey: ["action", "get-content-database"],
      });
      if (variables.itemId) {
        queryClient.setQueriesData<ContentDatabaseResponse>(
          { queryKey: ["action", "get-content-database"] },
          (current) => {
            if (
              variables.databaseId &&
              current?.database.id !== variables.databaseId
            ) {
              return current;
            }
            return moveOptimisticContentDatabaseItem(
              current,
              variables.itemId!,
              variables.position,
            );
          },
        );
      }
      return { previous };
    },
    onError: (_error, _variables, context) => {
      const rollback = context as
        | {
            previous?: Array<
              [readonly unknown[], ContentDatabaseResponse | undefined]
            >;
          }
        | undefined;
      for (const [queryKey, data] of rollback?.previous ?? []) {
        queryClient.setQueryData(queryKey, data);
      }
    },
    onSuccess: (data) => {
      writeContentDatabaseResponseToCache(queryClient, documentId, data);
      queryClient.setQueryData(
        contentDatabaseByIdQueryKey(data.database.id),
        data,
      );
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({
        queryKey: contentDatabaseQueryKey(documentId),
      });
      if (variables.databaseId) {
        void queryClient.invalidateQueries({
          queryKey: contentDatabaseByIdQueryKey(variables.databaseId),
        });
      }
      void queryClient.invalidateQueries({
        queryKey: ["action", "list-documents"],
      });
      invalidateContentDatabaseNavigationQueries(queryClient, {
        databaseId: variables.databaseId,
      });
    },
  });
}

export type ContentDatabaseViewSaveResponse =
  | ContentDatabaseResponsePayload
  | {
      receipt: {
        revisions: {
          schemaAfter: string;
          configurationAfter: string;
        };
      };
      value: ContentDatabaseResponse["database"]["viewConfig"];
    };

export type ContentDatabaseViewSaveRequest =
  | {
      operation: "replace";
      target: {
        spaceId: string;
        databaseId: string;
        databaseDocumentId: string;
      };
      expectedSchemaRevision: string;
      expectedConfigurationRevision: string;
      idempotencyKey: string;
      viewConfig: ContentDatabaseResponse["database"]["viewConfig"];
    }
  | {
      databaseId: string;
      viewConfig: ContentDatabaseResponse["database"]["viewConfig"];
    };

export function useUpdateContentDatabaseView(documentId: string) {
  const queryClient = useQueryClient();
  const mutationSequences =
    contentDatabaseViewMutationSequencesFor(queryClient);
  return useActionMutation<
    ContentDatabaseViewSaveResponse,
    ContentDatabaseViewSaveRequest
  >("update-content-database-view", {
    skipActionQueryInvalidation: true,
    scope: { id: `content-database-view:${documentId}` },
    onMutate: async () => {
      const sequence = (mutationSequences.get(documentId) ?? 0) + 1;
      mutationSequences.set(documentId, sequence);
      await queryClient.cancelQueries(contentDatabaseQueryFilter(documentId));
      return { sequence };
    },
    onSuccess: (data, variables, context) => {
      if (
        (context as { sequence?: number } | undefined)?.sequence !==
        mutationSequences.get(documentId)
      ) {
        return;
      }
      if (!("receipt" in data)) {
        writeContentDatabaseResponseToCache(queryClient, documentId, data);
        queryClient.setQueryData(
          contentDatabaseByIdQueryKey(data.database.id),
          data,
        );
        return;
      }
      queryClient.setQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(documentId),
        (current) =>
          current
            ? {
                ...current,
                configurationRevision:
                  data.receipt.revisions.configurationAfter,
                mutationContract: current.mutationContract
                  ? {
                      ...current.mutationContract,
                      schemaRevision: data.receipt.revisions.schemaAfter,
                    }
                  : current.mutationContract,
                database: {
                  ...current.database,
                  viewConfig: data.value,
                },
              }
            : current,
      );
    },
    onSettled: (_data, _error, variables, context) => {
      if (
        (context as { sequence?: number } | undefined)?.sequence !==
        mutationSequences.get(documentId)
      ) {
        return;
      }
      void queryClient.invalidateQueries(
        contentDatabaseQueryFilter(documentId),
      );
      const databaseId =
        "target" in variables
          ? variables.target.databaseId
          : variables.databaseId;
      void queryClient.invalidateQueries({
        queryKey: contentDatabaseByIdQueryKey(databaseId),
      });
      // The Files tree, and the paths through it, read the view's filter.
      invalidateContentDatabaseNavigationQueries(queryClient, { databaseId });
    },
  });
}

const contentDatabaseViewMutationSequences = new WeakMap<
  object,
  Map<string, number>
>();

function contentDatabaseViewMutationSequencesFor(queryClient: object) {
  let sequences = contentDatabaseViewMutationSequences.get(queryClient);
  if (!sequences) {
    sequences = new Map();
    contentDatabaseViewMutationSequences.set(queryClient, sequences);
  }
  return sequences;
}

export function useContentDatabasePersonalView(
  databaseId: string | null,
  options?: { enabled?: boolean },
) {
  return useActionQuery<ContentDatabasePersonalViewResponse>(
    "get-content-database-personal-view",
    databaseId ? { databaseId } : undefined,
    {
      enabled: !!databaseId && options?.enabled !== false,
      retry: false,
      placeholderData: (previous, previousQuery) =>
        preserveScopedDatabasePlaceholder(previous, previousQuery, {
          databaseId: databaseId ?? undefined,
        }),
    },
  );
}

// Every save of one database's personal view is keyed under this prefix, so a
// save that settles can tell whether another one is still in flight.
export function contentPersonalViewSaveKey(databaseId: string | null) {
  return ["content-personal-view-save", databaseId] as const;
}

/**
 * Once the last in-flight save of a database's personal view settles, reads
 * that view and the Files tree it orders again. The tree is not keyed by the
 * view, and a read during a save can still see the view from before it.
 */
export function refreshAfterPersonalViewSave(
  queryClient: QueryClient,
  databaseId: string,
) {
  // The save calling this is still counted while it settles.
  if (
    queryClient.isMutating({
      mutationKey: contentPersonalViewSaveKey(databaseId),
    }) > 1
  ) {
    return;
  }
  void queryClient.invalidateQueries({
    queryKey: ["action", "get-content-database-personal-view", { databaseId }],
  });
  invalidateContentDatabaseNavigationQueries(queryClient, { databaseId });
}

export function useUpdateContentDatabasePersonalView(
  databaseId: string | null,
) {
  const queryClient = useQueryClient();
  return useActionMutation<
    ContentDatabasePersonalViewResponse,
    UpdateContentDatabasePersonalViewRequest
  >("update-content-database-personal-view", {
    mutationKey: [...contentPersonalViewSaveKey(databaseId), "overrides"],
    skipActionQueryInvalidation: true,
    onMutate: async (variables) => {
      if (!databaseId) return undefined;
      const queryKey = [
        "action",
        "get-content-database-personal-view",
        { databaseId },
      ] as const;
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, {
        databaseId,
        overrides: variables.overrides,
      });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (!databaseId) return;
      const previous = (context as { previous?: unknown } | undefined)
        ?.previous;
      queryClient.setQueryData(
        ["action", "get-content-database-personal-view", { databaseId }],
        previous,
      );
    },
    onSuccess: (data) => {
      if (!databaseId) return;
      queryClient.setQueryData(
        ["action", "get-content-database-personal-view", { databaseId }],
        data,
      );
    },
    onSettled: () => {
      if (databaseId) refreshAfterPersonalViewSave(queryClient, databaseId);
    },
  });
}

export function useAttachContentDatabaseSource(
  documentId: string,
  fallbackData?: ContentDatabaseResponse,
) {
  const queryClient = useQueryClient();
  return useActionMutation<
    ContentDatabaseSourceAttachmentResult,
    AttachContentDatabaseSourceRequest
  >("attach-content-database-source", {
    skipActionQueryInvalidation: true,
    onMutate: async (variables) => {
      const previous = queryClient.getQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(documentId),
      );
      const cancelPending = queryClient.cancelQueries(
        contentDatabaseQueryFilter(documentId),
        { revert: false },
      );
      if (variables.sourceType === "builder-cms" && variables.sourceTable) {
        const preview =
          queryClient.getQueryData<BuilderCmsAttachPreviewResponse>([
            "action",
            "preview-content-database-source-attach",
            {
              documentId,
              sourceTable: variables.sourceTable,
              fieldPaths: variables.builderFieldPaths,
            },
          ]);
        if (preview) {
          writeBuilderAttachPreviewToCache(
            queryClient,
            documentId,
            preview,
            fallbackData,
          );
        }
      }
      await cancelPending;
      return { previous };
    },
    onError: (_error, _variables, context) => {
      const previous = (
        context as
          | {
              previous?: Array<
                [readonly unknown[], ContentDatabaseResponse | undefined]
              >;
            }
          | undefined
      )?.previous;
      for (const [queryKey, data] of previous ?? []) {
        queryClient.setQueryData(queryKey, data);
      }
    },
    onSuccess: (data) => {
      if (!("responseProjection" in data)) {
        writeContentDatabaseResponseToCache(queryClient, documentId, data);
      } else {
        queryClient.setQueriesData<ContentDatabaseResponse>(
          contentDatabaseQueryFilter(documentId),
          (current) => applyBuilderAttachCompletion(current, data),
        );
      }
      void queryClient.invalidateQueries({
        queryKey: contentDatabaseQueryKey(documentId),
      });
      void queryClient.invalidateQueries({
        queryKey: contentDatabaseItemsPageQueryKey,
      });
      void queryClient.invalidateQueries({
        queryKey: ["action", "get-content-database-source", { documentId }],
      });
    },
  });
}

export function applyBuilderAttachCompletion(
  current: ContentDatabaseResponse | undefined,
  completion: ContentDatabaseSourceAttachmentAck,
) {
  if (!current) return current;
  return {
    ...current,
    pagination: current.pagination
      ? {
          ...current.pagination,
          totalItems: completion.importedItemCount,
          hasMore:
            current.pagination.returnedItems < completion.importedItemCount,
        }
      : current.pagination,
    attachPreview: {
      sourceTable: completion.sourceTable,
      fetchedAt: completion.fetchedAt,
      importedItemCount: completion.importedItemCount,
      complete: true,
    },
  };
}

export function useBuilderCmsAttachPreview(args: {
  documentId: string;
  sourceTable: string | null;
  fieldPaths?: string[];
  enabled?: boolean;
}) {
  return useActionQuery<BuilderCmsAttachPreviewResponse>(
    "preview-content-database-source-attach",
    args.sourceTable
      ? {
          documentId: args.documentId,
          sourceTable: args.sourceTable,
          fieldPaths: args.fieldPaths,
        }
      : undefined,
    {
      enabled: args.enabled !== false && Boolean(args.sourceTable),
      retry: false,
      staleTime: 30_000,
    },
  );
}

export function writeBuilderAttachPreviewToCache(
  queryClient: Pick<QueryClient, "setQueriesData">,
  documentId: string,
  preview: BuilderCmsAttachPreviewResponse,
  fallbackData?: ContentDatabaseResponse,
) {
  queryClient.setQueriesData<ContentDatabaseResponse>(
    contentDatabaseQueryFilter(documentId),
    (current) => {
      const base =
        current ?? fallbackData ?? hydrateContentDatabaseResponse(preview.base);
      return base
        ? {
            ...base,
            items: preview.items,
            pagination: {
              offset: 0,
              limit: preview.items.length || 1,
              totalItems: preview.items.length,
              returnedItems: preview.items.length,
              hasMore: preview.hasMore,
            },
            attachPreview: {
              sourceTable: preview.sourceTable,
              fetchedAt: preview.fetchedAt,
            },
          }
        : current;
    },
  );
}

export function useChangeContentDatabaseSourceRole(documentId: string) {
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    ChangeContentDatabaseSourceRoleRequest
  >("change-content-database-source-role", {
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function useAddContentDatabaseSourceFieldProperty(documentId: string) {
  const queryClient = useQueryClient();
  return useActionMutation<
    ContentDatabaseSourceFieldPropertyResponse,
    AddContentDatabaseSourceFieldPropertyRequest
  >("add-content-database-source-field-property", {
    skipActionQueryInvalidation: true,
    onMutate: async (variables) => {
      await queryClient.cancelQueries({
        queryKey: contentDatabaseQueryKey(documentId),
      });
      const previous = queryClient.getQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(documentId),
      );
      queryClient.setQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(documentId),
        (current) =>
          applyOptimisticSourceFieldPropertyToDatabaseResponse(
            current,
            variables,
          ),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      const rollback = context as
        | {
            previous?: Array<
              [readonly unknown[], ContentDatabaseResponse | undefined]
            >;
          }
        | undefined;
      for (const [queryKey, data] of rollback?.previous ?? []) {
        queryClient.setQueryData(queryKey, data);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(documentId),
        (current) =>
          applySourceFieldPropertyToDatabaseResponse(
            removeOptimisticSourceFieldProperty(current, data.sourceField.id),
            data,
          ),
      );
      void queryClient.invalidateQueries({
        queryKey: contentDatabaseQueryKey(documentId),
      });
      void queryClient.invalidateQueries({
        queryKey: contentDatabaseItemsPageQueryKey,
      });
      void queryClient.invalidateQueries({
        queryKey: ["action", "get-content-database-source", { documentId }],
      });
      void queryClient.invalidateQueries({
        queryKey: [
          "action",
          "list-document-properties",
          { documentId, databaseId: data.databaseId },
        ],
      });
    },
  });
}

export function useMaterializeBuilderRequiredFields(documentId: string) {
  const queryClient = useQueryClient();
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    { documentId: string; sourceId: string }
  >("materialize-builder-required-fields", {
    onSuccess: (data) =>
      writeContentDatabaseResponseToCache(queryClient, documentId, data),
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function useBuilderCmsModels(enabled: boolean) {
  return useActionQuery<BuilderCmsModelsResponse>(
    "list-builder-cms-models",
    enabled ? {} : undefined,
    {
      enabled,
      retry: false,
      placeholderData: (previous) => previous,
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
    },
  );
}

export function useNotionDatabaseSources(enabled: boolean) {
  return useActionQuery(
    "list-notion-database-sources",
    enabled ? { limit: 50 } : undefined,
    {
      enabled,
      retry: false,
      placeholderData: (previous) => previous,
      staleTime: 60_000,
    },
  );
}

export function useContentDatabases(args: {
  excludeDatabaseId?: string;
  excludeDatabaseIds?: string[];
  enabled: boolean;
}) {
  const filters = {
    excludeDatabaseId: args.excludeDatabaseId ?? undefined,
    excludeDatabaseIds: args.excludeDatabaseIds ?? undefined,
  };
  return useQuery({
    queryKey: ["action", "list-content-databases", filters],
    queryFn: async ({ signal }) => ({
      databases: await fetchCompleteContentDatabaseList((offset, limit) =>
        callAction<ListContentDatabasesResponse>(
          "list-content-databases",
          { ...filters, offset, limit },
          { method: "GET", signal },
        ),
      ),
    }),
    enabled: args.enabled,
    retry: false,
  });
}

const CONTENT_DATABASE_LIST_PAGE_SIZE = 50;

export async function fetchCompleteContentDatabaseList(
  fetchPage: (
    offset: number,
    limit: number,
  ) => Promise<ListContentDatabasesResponse>,
) {
  const databases: ListContentDatabasesResponse["databases"] = [];
  const databaseIds = new Set<string>();
  let offset = 0;
  let expectedTotal: number | null = null;

  while (true) {
    const page = await fetchPage(offset, CONTENT_DATABASE_LIST_PAGE_SIZE);
    const { pagination } = page;
    if (!pagination) {
      throw new Error(
        "list-content-databases returned no pagination boundary; refusing to treat the result as complete.",
      );
    }
    if (
      pagination.offset !== offset ||
      pagination.limit !== CONTENT_DATABASE_LIST_PAGE_SIZE ||
      pagination.returnedItems !== page.databases.length
    ) {
      throw new Error(
        "list-content-databases returned inconsistent pagination metadata; retry the complete read.",
      );
    }
    if (expectedTotal === null) expectedTotal = pagination.totalItems;
    if (pagination.totalItems !== expectedTotal) {
      throw new Error(
        "Content databases changed during paginated discovery; retry the complete read.",
      );
    }
    for (const database of page.databases) {
      if (databaseIds.has(database.databaseId)) {
        throw new Error(
          `list-content-databases repeated database "${database.databaseId}" across pages; refusing an ambiguous result.`,
        );
      }
      databaseIds.add(database.databaseId);
      databases.push(database);
    }

    const expectedNextOffset = offset + page.databases.length;
    if (!pagination.hasMore) {
      if (
        pagination.nextOffset !== null ||
        expectedNextOffset !== expectedTotal ||
        databases.length !== expectedTotal
      ) {
        throw new Error(
          "list-content-databases claimed exhaustion before every declared database was returned.",
        );
      }
      return databases;
    }
    if (
      pagination.nextOffset !== expectedNextOffset ||
      pagination.nextOffset <= offset
    ) {
      throw new Error(
        "list-content-databases returned a non-advancing continuation; refusing a clipped result.",
      );
    }
    offset = pagination.nextOffset;
  }
}

export function useSuggestSourceJoinKey(args: {
  documentId: string;
  candidateSourceType:
    | "mock-local"
    | "builder-cms"
    | "local-table"
    | "notion-database"
    | "analytics-panel";
  candidateSourceTable: string;
  enabled: boolean;
}) {
  return useActionQuery<SuggestSourceJoinKeyResponse>(
    "suggest-source-join-key",
    args.enabled
      ? {
          documentId: args.documentId,
          candidateSourceType: args.candidateSourceType,
          candidateSourceTable: args.candidateSourceTable,
        }
      : undefined,
    {
      enabled: args.enabled,
      retry: false,
    },
  );
}

const SOURCE_REFRESH_MUTATION_KEY = ["content", "source-refresh"];

export function githubSyncNowMutationOptions(sourceId: string) {
  return {
    mutationKey: [...SOURCE_REFRESH_MUTATION_KEY, "sync-github-folder"],
    meta: { sourceId },
  };
}

export function useRefreshContentDatabaseSource(documentId: string) {
  const queryClient = useQueryClient();
  return useActionMutation<
    ContentDatabaseSourceStatusResponse,
    RefreshContentDatabaseSourceRequest
  >("refresh-content-database-source", {
    mutationKey: [
      ...SOURCE_REFRESH_MUTATION_KEY,
      "refresh-content-database-source",
    ],
    skipActionQueryInvalidation: true,
    // A GitHub refresh that fails stores the problem on the source first, so
    // the status line rereads after a failure too.
    onSettled: () => {
      invalidateContentDatabaseSourceRefreshQueries(queryClient, documentId);
    },
  });
}

export function useContentDatabaseSourceRefreshing(sourceId: string | null) {
  const refreshing = useMutationState({
    filters: {
      mutationKey: SOURCE_REFRESH_MUTATION_KEY,
      status: "pending",
    },
    select: (mutation) =>
      mutation.options.meta?.sourceId ??
      (mutation.state.variables as RefreshContentDatabaseSourceRequest)
        .sourceId,
  });
  return sourceId !== null && refreshing.includes(sourceId);
}

const rowPageSourcesQueryFilter = {
  queryKey: ["action", "get-content-database"],
  predicate: (query: Query) => {
    const params = query.queryKey[2] as
      | { databaseId?: unknown; limit?: unknown }
      | undefined;
    return params?.databaseId !== undefined && params.limit === 0;
  },
};

/**
 * A source-connection write changes the collection's rows, source status, and
 * which properties are editable, including on a row open in the page view.
 */
function contentDatabaseSourceTargets(
  documentId: string,
): ContentQueryTarget[] {
  return [
    contentDatabaseQueryKey(documentId),
    contentDatabaseConstrainedQueryFilter(documentId),
    rowPageSourcesQueryFilter,
    ["action", "get-content-database-source", { documentId }],
    ["action", "preview-builder-source-review", { documentId }],
    ["action", "list-document-properties"],
    ["action", "get-document"],
  ];
}

export function invalidateContentDatabaseSourceRefreshQueries(
  queryClient: {
    invalidateQueries: (filters: { queryKey: readonly unknown[] }) => unknown;
  },
  documentId: string,
) {
  queryClient.invalidateQueries({
    queryKey: contentDatabaseQueryKey(documentId),
  });
  queryClient.invalidateQueries({ queryKey: contentDatabaseItemsPageQueryKey });
  queryClient.invalidateQueries({
    queryKey: ["action", "get-content-database-source", { documentId }],
  });
}

export function useProcessBuilderBodyHydration(documentId: string) {
  const queryClient = useQueryClient();
  return useActionMutation<
    ProcessBuilderBodyHydrationResponse,
    ProcessBuilderBodyHydrationRequest
  >("process-builder-body-hydration", {
    skipActionQueryInvalidation: true,
    errorNotification: "caller",
    onSuccess: (data, variables) => {
      if (data.remaining === 0 || variables.documentId) {
        invalidateBuilderBodyHydrationQueries(
          queryClient,
          documentId,
          variables,
        );
      }
    },
  });
}

export function invalidateBuilderBodyHydrationQueries(
  queryClient: {
    invalidateQueries: (filters: {
      queryKey?: readonly unknown[];
      predicate?: (query: { queryKey: readonly unknown[] }) => boolean;
    }) => unknown;
  },
  documentId: string,
  variables?: Pick<ProcessBuilderBodyHydrationRequest, "documentId"> | null,
) {
  queryClient.invalidateQueries({
    queryKey: contentDatabaseQueryKey(documentId),
  });
  queryClient.invalidateQueries({ queryKey: contentDatabaseItemsPageQueryKey });
  queryClient.invalidateQueries({
    queryKey: ["action", "get-content-database-source", { documentId }],
  });
  if (variables?.documentId) {
    queryClient.invalidateQueries(documentQueryFilter(variables.documentId));
  }
}

export function useDisconnectContentDatabaseSource(documentId: string) {
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    DisconnectContentDatabaseSourceRequest
  >("disconnect-content-database-source", {
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function useStageBuilderRevision(documentId: string) {
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    StageBuilderRevisionRequest
  >("stage-builder-revision", {
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function useReviewContentDatabaseSourceChangeSet(documentId: string) {
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    ReviewContentDatabaseSourceChangeSetRequest
  >("review-content-database-source-change-set", {
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function usePrepareBuilderSourceExecution(documentId: string) {
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    PrepareBuilderSourceExecutionRequest
  >("prepare-builder-source-execution", {
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function useCancelPreparedBuilderSourceUpdate(documentId: string) {
  return useContentActionMutation<
    CancelPreparedBuilderSourceUpdateResponse,
    CancelPreparedBuilderSourceUpdateRequest
  >("cancel-prepared-builder-source-update", {
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function useValidateBuilderSourceExecution(documentId: string) {
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    ValidateBuilderSourceExecutionRequest
  >("validate-builder-source-execution", {
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function useExecuteBuilderSourceExecution(documentId: string) {
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    ExecuteBuilderSourceExecutionRequest
  >("execute-builder-source-execution", {
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function useExecuteBuilderSourceBatch(documentId: string) {
  return useContentActionMutation<
    ExecuteBuilderSourceBatchResponse,
    ExecuteBuilderSourceBatchRequest
  >("execute-builder-source-batch", {
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function useSetContentDatabaseSourceWriteMode(documentId: string) {
  const queryClient = useQueryClient();
  return useContentActionMutation<
    ContentDatabaseResponsePayload,
    SetContentDatabaseSourceWriteModeRequest
  >("set-content-database-source-write-mode", {
    onSuccess: (data) =>
      writeContentDatabaseResponseToCache(queryClient, documentId, data),
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function usePrepareBuilderSourceReview(documentId: string) {
  return useContentActionMutation<
    PrepareBuilderSourceReviewResponse,
    PrepareBuilderSourceReviewRequest
  >("prepare-builder-source-review", {
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}

export function usePreviewBuilderSourceReview(args: {
  documentId: string;
  sourceId: string | null;
  scope: "selected" | "all";
  documentIds?: string[];
  enabled: boolean;
}) {
  return useActionQuery<PreviewBuilderSourceReviewResponse>(
    "preview-builder-source-review",
    args.enabled && args.sourceId
      ? {
          documentId: args.documentId,
          sourceId: args.sourceId,
          scope: args.scope,
          documentIds: args.documentIds,
        }
      : undefined,
    {
      enabled: args.enabled && !!args.sourceId,
      retry: false,
      staleTime: 0,
      gcTime: 0,
      refetchOnWindowFocus: false,
    },
  );
}

export function useStageBuilderSourceBulkUpdate(documentId: string) {
  return useContentActionMutation<
    StageBuilderSourceBulkUpdateResponse,
    StageBuilderSourceBulkUpdateRequest
  >("stage-builder-source-bulk-update", {
    invalidates: contentDatabaseSourceTargets(documentId),
  });
}
