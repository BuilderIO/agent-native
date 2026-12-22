import {
  actionErrorMessage,
  callActionWithRetry,
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import type {
  ConfigureDocumentPropertyRequest,
  ConfigureDocumentPropertyResponse,
  ContentDatabaseMutationTarget,
  ContentDatabaseItemsPageResponse,
  ContentDatabaseResponse,
  ContentDatabaseTableQuery,
  DocumentDiscoveryPagination,
  DeleteDocumentPropertyRequest,
  DocumentProperty,
  DocumentPropertyDefinition,
  DocumentPropertyOption,
  DocumentPropertiesResponse,
  DocumentPropertyValue,
  DuplicateDocumentPropertyRequest,
  ReorderDocumentPropertyRequest,
  SetBuilderEntryStatusRequest,
  SetBuilderEntryStatusResponse,
  SetDocumentPropertyRequest,
  SetDocumentPropertyResponse,
  UpdateDatabaseItemsRequest,
  UpdateDatabaseItemsResponse,
} from "@shared/api";
import {
  addablePropertyTypes,
  dependencyRole,
  isSubItemsParentProperty,
  type BlocksFieldFreezeRule,
  type DocumentPropertyType,
} from "@shared/properties";
import {
  useInfiniteQuery,
  useQueryClient,
  type Query,
  type QueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { toast } from "sonner";

import { dependencyErrorMessage } from "../components/editor/database/dependencies";
import { subItemErrorMessage } from "../components/editor/database/sub-items";
import { dbText } from "../components/editor/database/text";
import { isStalePropertyRead } from "../lib/content-action-errors";
import { trackDocumentPropertyWrite } from "./document-property-persistence";
import {
  cachedDocumentPropertyState,
  documentPropertyState,
  forgetDocumentPropertyChanges,
  isPropertyGenerationConflict,
  recordDocumentPropertyChange,
  startDocumentPropertySave,
  withExpectedGeneration,
} from "./document-property-undo";
import {
  invalidateContentQueries,
  useContentActionMutation,
} from "./use-content-action-mutation";
import {
  applyDocumentPropertiesToDatabaseResponse,
  applyDocumentPropertyValueToDatabaseResponse,
  contentDatabaseQueryFilter,
  contentDatabaseConstrainedQueryFilter,
  contentDatabaseQueryKey,
  invalidateContentDatabaseNavigationQueries,
  isContentDatabaseUnavailable,
  removeDocumentPropertyFromDatabaseResponse,
} from "./use-content-database";
import {
  documentPropertiesQueryKey,
  documentQueryFilter,
} from "./use-documents";

type DatabaseScopedRequest = { databaseId: string };

type DocumentPropertyMutationContext = {
  previous?: Array<[readonly unknown[], unknown]>;
  mutationKey: string;
  sequence: number;
};

type DatabaseItemsMutationContext = {
  previous: Array<[readonly unknown[], unknown]>;
  rows: Array<{ documentId: string; mutationKey: string; sequence: number }>;
};

type SetDocumentPropertyOptions = {
  errorNotification?: "shared" | "caller";
};

type GuardedConfigurePropertyInput =
  | {
      operation: "create";
      target: {
        spaceId: string;
        databaseId: string;
        databaseDocumentId: string;
      };
      expectedSchemaRevision: string;
      idempotencyKey: string;
      definition: Record<string, unknown>;
    }
  | {
      operation: "update";
      target: {
        spaceId: string;
        databaseId: string;
        databaseDocumentId: string;
      };
      expectedSchemaRevision: string;
      idempotencyKey: string;
      propertyId: string;
      patch: Record<string, unknown>;
    };

type GuardedConfigurePropertyResult = {
  receipt: {
    revisions: { schemaAfter: string; configurationAfter: string };
  };
  value: DocumentPropertyDefinition & { naturalKey?: boolean };
};

const guardedOrdinaryPropertyTypes = new Set([
  "text",
  "number",
  "select",
  "multi_select",
  "status",
  "date",
  "person",
  "place",
  "files_media",
  "checkbox",
  "url",
  "email",
  "phone",
]);

// A property read carries a Blocks field's `blocks` options, but the configure
// action takes none: it decides which field is the page body itself. Sending
// them back, as a rename from a property menu does, fails validation.
function withoutBlocksOptions(
  request: ConfigureDocumentPropertyRequest,
): ConfigureDocumentPropertyRequest {
  if (request.options?.blocks === undefined) return request;
  const { blocks: _blocks, ...options } = request.options;
  return {
    ...request,
    options: Object.keys(options).length > 0 ? options : undefined,
  };
}

function guardedConfigurePropertyInput(
  request: ConfigureDocumentPropertyRequest,
  snapshot: ContentDatabaseResponse | undefined,
): GuardedConfigurePropertyInput | ConfigureDocumentPropertyRequest {
  const contract = snapshot?.mutationContract;
  if (
    !contract ||
    contract.target.databaseId !== request.databaseId ||
    !guardedOrdinaryPropertyTypes.has(request.type)
  ) {
    return request;
  }
  const { authorityScope: _authorityScope, ...target } = contract.target;
  const guard = {
    target,
    expectedSchemaRevision: contract.schemaRevision,
    idempotencyKey: crypto.randomUUID(),
  };
  const options = request.options?.options;
  if (!request.id) {
    if (
      request.options?.formula !== undefined ||
      request.options?.relation !== undefined ||
      request.options?.rollup !== undefined
    ) {
      throw new Error(
        "Ordinary properties cannot use computed property configuration.",
      );
    }
    return {
      ...guard,
      operation: "create",
      definition: {
        name: request.name,
        type: request.type,
        ...(request.icon === undefined ? {} : { icon: request.icon }),
        ...(request.description === undefined
          ? {}
          : { description: request.description }),
        ...(request.visibility === undefined
          ? {}
          : { visibility: request.visibility }),
        ...(request.naturalKey === undefined
          ? {}
          : { naturalKey: request.naturalKey }),
        ...(options === undefined ? {} : { options }),
      },
    };
  }

  const existing = snapshot.properties.find(
    (property) => property.definition.id === request.id,
  )?.definition;
  if (!existing) {
    throw new Error("The property is unavailable. Refresh before editing it.");
  }
  if (existing.type !== request.type) {
    throw new Error(
      "Property type changes are unavailable in ordinary database setup.",
    );
  }
  const patch: Record<string, unknown> = {};
  if (request.icon !== undefined) patch.icon = request.icon;
  if (request.name !== existing.name) patch.name = request.name;
  if (
    request.description !== undefined &&
    request.description !== existing.description
  ) {
    patch.description = request.description;
  }
  if (
    request.visibility !== undefined &&
    request.visibility !== existing.visibility
  ) {
    patch.visibility = request.visibility;
  }
  if (request.naturalKey !== undefined) patch.naturalKey = request.naturalKey;
  if (options !== undefined) {
    const current = existing.options.options ?? [];
    const requestedIds = new Set(options.map((option) => option.id));
    const kept = current.filter((option) => requestedIds.has(option.id));
    const currentById = new Map(current.map((option) => [option.id, option]));
    const optionEdits: Array<Record<string, unknown>> = current
      .filter((option) => !requestedIds.has(option.id))
      .map((option) => ({ operation: "remove", optionId: option.id }));
    for (const option of options) {
      const saved = currentById.get(option.id);
      if (!saved) {
        optionEdits.push({ operation: "add", option });
        continue;
      }
      const optionPatch: Partial<DocumentPropertyOption> = {};
      if (option.name !== saved.name) optionPatch.name = option.name;
      if (option.color !== saved.color) optionPatch.color = option.color;
      if (option.description !== saved.description) {
        optionPatch.description = option.description;
      }
      if (Object.keys(optionPatch).length > 0) {
        optionEdits.push({
          operation: "update",
          optionId: option.id,
          patch: optionPatch,
        });
      }
    }
    if (options.some((option, index) => kept[index]?.id !== option.id)) {
      optionEdits.push({
        operation: "reorder",
        optionIds: options.map((option) => option.id),
      });
    }
    if (optionEdits.length > 0) patch.optionEdits = optionEdits;
  }
  if (Object.keys(patch).length === 0) patch.name = existing.name;
  return {
    ...guard,
    operation: "update",
    propertyId: request.id,
    patch,
  };
}

const documentPropertyMutationSequences = new WeakMap<
  object,
  Map<string, number>
>();

function nextDocumentPropertyMutationSequence(
  queryClient: object,
  documentId: string,
  propertyId: string,
) {
  let sequences = documentPropertyMutationSequences.get(queryClient);
  if (!sequences) {
    sequences = new Map();
    documentPropertyMutationSequences.set(queryClient, sequences);
  }
  const mutationKey = `${documentId}:${propertyId}`;
  const sequence = (sequences.get(mutationKey) ?? 0) + 1;
  sequences.set(mutationKey, sequence);
  return { mutationKey, sequence };
}

function isLatestDocumentPropertyMutation(
  queryClient: object,
  context: DocumentPropertyMutationContext | undefined,
) {
  if (!context?.mutationKey) return true;
  return (
    documentPropertyMutationSequences
      .get(queryClient)
      ?.get(context.mutationKey) === context.sequence
  );
}

function documentPropertiesScopeId(databaseId: string) {
  return `content-document-properties:${databaseId}`;
}

function contentDatabaseTableQueries(databaseDocumentId: string) {
  const main = contentDatabaseQueryFilter(databaseDocumentId);
  const constrained = contentDatabaseConstrainedQueryFilter(databaseDocumentId);
  return {
    queryKey: ["action"],
    predicate: (query: Query) =>
      main.predicate(query) || constrained.predicate(query),
  };
}

const heldDatabaseRefetches = new WeakMap<object, Set<string>>();

function holdDatabaseRefetch(
  queryClient: QueryClient,
  databaseDocumentId: string,
  includeBase: boolean,
) {
  void queryClient.invalidateQueries({
    ...(includeBase
      ? contentDatabaseTableQueries(databaseDocumentId)
      : contentDatabaseConstrainedQueryFilter(databaseDocumentId)),
    refetchType: "none",
  });
  if (!includeBase) return;
  let held = heldDatabaseRefetches.get(queryClient);
  if (!held) {
    held = new Set();
    heldDatabaseRefetches.set(queryClient, held);
  }
  held.add(databaseDocumentId);
}

function refetchSettledDatabaseQueries(
  queryClient: QueryClient,
  databaseDocumentId: string,
  databaseId: string,
) {
  const scopeId = documentPropertiesScopeId(databaseId);
  if (
    queryClient.isMutating({
      predicate: (mutation) => mutation.options.scope?.id === scopeId,
    }) > 1
  ) {
    return;
  }
  const tables =
    heldDatabaseRefetches.get(queryClient)?.delete(databaseDocumentId) === true
      ? contentDatabaseTableQueries(databaseDocumentId)
      : contentDatabaseConstrainedQueryFilter(databaseDocumentId);
  void queryClient
    .cancelQueries({
      ...tables,
      type: "active",
      predicate: (query) =>
        tables.predicate(query) && query.state.data === undefined,
    })
    .then(() => queryClient.invalidateQueries(tables));
}

function databaseItemsRequestDocumentIds(
  request: UpdateDatabaseItemsRequest,
  cached: Array<[readonly unknown[], unknown]>,
) {
  const documentIds = new Set(request.documentIds);
  const itemIds = new Set(request.itemIds);
  for (const [, data] of cached) {
    const items = (
      data as
        | ContentDatabaseResponse
        | ContentDatabaseItemsPageResponse
        | undefined
    )?.items;
    if (!Array.isArray(items)) continue;
    for (const item of items) {
      if (itemIds.has(item.id)) documentIds.add(item.document.id);
    }
  }
  return [...documentIds];
}

function restoreDatabaseCells(
  queryClient: QueryClient,
  previous: Array<[readonly unknown[], unknown]>,
  propertyId: string,
  documentIds: string[],
) {
  if (documentIds.length === 0) return;
  for (const [queryKey, previousData] of previous) {
    const previousItems = (
      previousData as
        | ContentDatabaseResponse
        | ContentDatabaseItemsPageResponse
        | undefined
    )?.items;
    if (!Array.isArray(previousItems)) continue;
    queryClient.setQueryData<
      ContentDatabaseResponse | ContentDatabaseItemsPageResponse
    >(queryKey, (current) =>
      documentIds.reduce((data, documentId) => {
        const item = previousItems.find(
          (row) => row.document.id === documentId,
        );
        if (!item) return data;
        const property = item.properties.find(
          (candidate) => candidate.definition.id === propertyId,
        );
        return applyDocumentPropertyValueToDatabaseResponse(data, {
          documentId,
          propertyId,
          value: property?.value ?? null,
          ...(property?.relationTargets
            ? { relationTargets: property.relationTargets }
            : {}),
        });
      }, current),
    );
  }
}

function rollBackDatabaseItems(
  queryClient: QueryClient,
  context: DatabaseItemsMutationContext | undefined,
  propertyId: string,
  documentIds: Set<string>,
) {
  if (!context) return;
  restoreDatabaseCells(
    queryClient,
    context.previous,
    propertyId,
    context.rows
      .filter(
        (row) =>
          documentIds.has(row.documentId) &&
          isLatestDocumentPropertyMutation(queryClient, row),
      )
      .map((row) => row.documentId),
  );
}

export function documentPropertiesResponseMatchesScope(
  documentId: string,
  databaseId: string | null,
  data: DocumentPropertiesResponse | undefined,
): data is DocumentPropertiesResponse {
  return data?.documentId === documentId && data.databaseId === databaseId;
}

// True once a read has stopped without an answer anyone can stand on. A row's
// early copy from its collection carries no timestamp, so it doesn't count as
// one. A failed refresh of a confirmed answer changes nothing on screen, and a
// retry still running or paused offline hasn't failed yet.
export function documentPropertiesReadFailed(
  documentId: string,
  databaseId: string | null,
  query: Pick<
    UseQueryResult<DocumentPropertiesResponse>,
    "data" | "dataUpdatedAt" | "fetchStatus" | "isError" | "isPlaceholderData"
  >,
): boolean {
  const confirmed =
    documentPropertiesResponseMatchesScope(
      documentId,
      databaseId,
      query.data,
    ) &&
    !query.isPlaceholderData &&
    query.dataUpdatedAt > 0;
  return query.isError && query.fetchStatus === "idle" && !confirmed;
}

function withDatabaseScope<
  TData,
  TVariables extends DatabaseScopedRequest,
  TContext,
>(
  mutation: UseMutationResult<TData, Error, TVariables, TContext>,
  databaseId: string,
) {
  type ScopedVariables = Omit<TVariables, "databaseId">;
  return {
    ...mutation,
    mutate: (variables: ScopedVariables, options?: unknown) =>
      mutation.mutate(
        { ...variables, databaseId } as TVariables,
        options as never,
      ),
    mutateAsync: (variables: ScopedVariables, options?: unknown) =>
      mutation.mutateAsync(
        { ...variables, databaseId } as TVariables,
        options as never,
      ),
  } as UseMutationResult<TData, Error, ScopedVariables, TContext>;
}

export interface ContentDatabaseRowSearchResponse {
  databaseId: string;
  databaseDocumentId: string;
  rows: Array<{ documentId: string; title: string; icon: string | null }>;
  pagination: DocumentDiscoveryPagination;
  /** Present when the viewer may add rows to the related database. */
  rowCreation: {
    target: ContentDatabaseMutationTarget;
    schemaRevision: string;
  } | null;
}

/** Search a collection's rows by title, for picking relation values. */
export function useContentDatabaseRowSearch(
  databaseId: string | null | undefined,
  query: string,
  enabled: boolean,
) {
  return useInfiniteQuery({
    queryKey: [
      "action",
      "search-content-database-rows",
      { databaseId, query: query.trim() ? query : undefined },
    ],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => {
      if (!databaseId) throw new Error("databaseId is required");
      return callActionWithRetry<ContentDatabaseRowSearchResponse>(
        "search-content-database-rows",
        {
          databaseId,
          limit: 25,
          offset: pageParam,
          ...(query.trim() ? { query } : {}),
        },
        { signal },
      );
    },
    getNextPageParam: (page) =>
      page.pagination.hasMore
        ? (page.pagination.nextOffset ?? undefined)
        : undefined,
    enabled: enabled && !!databaseId,
    placeholderData: (prev) => prev,
    staleTime: 10_000,
  });
}

export function useDocumentProperties(
  documentId: string | null,
  databaseId: string | null,
  options: {
    enabled?: boolean;
    placeholder?: DocumentPropertiesResponse;
  } = {},
) {
  return useActionQuery<DocumentPropertiesResponse>(
    "list-document-properties",
    documentId
      ? { documentId, ...(databaseId ? { databaseId } : {}) }
      : undefined,
    {
      enabled: options.enabled !== false && !!documentId,
      placeholderData: (prev) => options.placeholder ?? prev,
      // A row's early copy counts as data, but its first real read is still
      // what edit rights wait on, so it doesn't queue behind a batch.
      batchRefetches: false,
    },
  );
}

// The page read already carries the page's fields for the collection it was
// read in, so the body need not wait on a second read to learn which field
// owns it. It stands in only when every field belongs to this scope, and it
// grants no edit rights until the property read answers.
export function documentPropertiesPlaceholder(
  documentId: string,
  databaseId: string | null,
  properties: DocumentProperty[] | undefined,
): DocumentPropertiesResponse | undefined {
  if (
    !databaseId ||
    !properties?.length ||
    properties.some((property) => property.definition.databaseId !== databaseId)
  ) {
    return undefined;
  }
  return {
    documentId,
    databaseId,
    canEditValues: false,
    canManageSchema: false,
    properties,
  };
}

export function useCollectionAddablePropertyTypes(
  databaseDocumentId: string,
  databaseId: string,
  known?: readonly DocumentPropertyType[],
): readonly DocumentPropertyType[] {
  const queryClient = useQueryClient();
  if (known) return known;
  for (const [, value] of queryClient.getQueriesData<ContentDatabaseResponse>(
    contentDatabaseQueryFilter(databaseDocumentId),
  )) {
    if (
      value &&
      !isContentDatabaseUnavailable(value) &&
      value.database.id === databaseId
    )
      return addablePropertyTypes(value.database.systemRole);
  }
  return addablePropertyTypes(null);
}

export function propertyReadPrecondition(
  definition: Pick<DocumentPropertyDefinition, "name" | "type" | "options">,
): Pick<
  ConfigureDocumentPropertyRequest,
  "expectedName" | "expectedType" | "expectedOptions"
> {
  return {
    expectedName: definition.name,
    expectedType: definition.type,
    expectedOptions: (definition.options.options ?? []).map(({ id, name }) => ({
      id,
      name,
    })),
  };
}

export function useConfigureDocumentProperty(
  documentId: string,
  databaseId: string,
  databaseDocumentId = documentId,
) {
  const t = useT();
  const queryClient = useQueryClient();
  const getSetupSnapshot = () =>
    queryClient
      .getQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(databaseDocumentId),
      )
      .map(([, value]) => value)
      .find(
        (value) =>
          !!value &&
          !isContentDatabaseUnavailable(value) &&
          value.database.id === databaseId,
      );
  const mutation = useActionMutation<
    ConfigureDocumentPropertyResponse | GuardedConfigurePropertyResult,
    ConfigureDocumentPropertyRequest | GuardedConfigurePropertyInput
  >("configure-document-property", {
    skipActionQueryInvalidation: true,
    onError: (error) => {
      if (!isStalePropertyRead(error)) return;
      reportWriteFailure(error, {
        label: t("editor.properties.propertyChangedElsewhere"),
      });
      invalidateContentQueries(queryClient, [
        contentDatabaseQueryFilter(databaseDocumentId),
        contentDatabaseConstrainedQueryFilter(databaseDocumentId),
        documentPropertiesQueryKey(documentId, databaseId),
      ]);
    },
    onSuccess: (data) => {
      if ("receipt" in data) {
        queryClient.setQueriesData<ContentDatabaseResponse>(
          contentDatabaseQueryFilter(databaseDocumentId),
          (current) => {
            if (
              !current ||
              isContentDatabaseUnavailable(current) ||
              current.database.id !== databaseId
            )
              return current;
            const existing = current.properties.find(
              (property) => property.definition.id === data.value.id,
            );
            const property = {
              definition: data.value,
              value: existing?.value ?? null,
              editable: existing?.editable ?? true,
              ...(existing?.blocksField
                ? { blocksField: existing.blocksField }
                : {}),
            };
            const properties = existing
              ? current.properties.map((candidate) =>
                  candidate.definition.id === data.value.id
                    ? property
                    : candidate,
                )
              : [...current.properties, property];
            return {
              ...current,
              configurationRevision: data.receipt.revisions.configurationAfter,
              mutationContract: current.mutationContract
                ? {
                    ...current.mutationContract,
                    schemaRevision: data.receipt.revisions.schemaAfter,
                  }
                : current.mutationContract,
              properties,
              items: current.items.map((item) => ({
                ...item,
                properties: item.properties.map((candidate) =>
                  candidate.definition.id === data.value.id
                    ? { ...candidate, definition: data.value }
                    : candidate,
                ),
              })),
            };
          },
        );
      } else {
        queryClient.setQueriesData<ContentDatabaseResponse>(
          contentDatabaseQueryFilter(databaseDocumentId),
          (current) => applyDocumentPropertiesToDatabaseResponse(current, data),
        );
        void queryClient.invalidateQueries(
          contentDatabaseQueryFilter(databaseDocumentId),
        );
      }
      void queryClient.invalidateQueries({
        queryKey: documentPropertiesQueryKey(documentId, databaseId),
      });
      void queryClient.invalidateQueries(documentQueryFilter(documentId));
      void queryClient.invalidateQueries(
        contentDatabaseConstrainedQueryFilter(databaseDocumentId),
      );
    },
  });
  type ScopedVariables = Omit<ConfigureDocumentPropertyRequest, "databaseId">;
  return {
    ...mutation,
    mutate: (variables: ScopedVariables, options?: unknown) =>
      mutation.mutate(
        guardedConfigurePropertyInput(
          withoutBlocksOptions({ ...variables, databaseId }),
          getSetupSnapshot(),
        ),
        options as never,
      ),
    mutateAsync: (variables: ScopedVariables, options?: unknown) =>
      mutation.mutateAsync(
        guardedConfigurePropertyInput(
          withoutBlocksOptions({ ...variables, databaseId }),
          getSetupSnapshot(),
        ),
        options as never,
      ),
  } as UseMutationResult<
    ConfigureDocumentPropertyResponse | GuardedConfigurePropertyResult,
    Error,
    ScopedVariables,
    unknown
  >;
}

function invalidateSubItemLists(queryClient: QueryClient, databaseId: string) {
  void queryClient.invalidateQueries({
    queryKey: ["action", "list-document-properties", { databaseId }],
  });
}

function cachedSubItemsParentProperty(
  queryClient: QueryClient,
  databaseDocumentId: string,
  propertyId: string,
) {
  return queryClient
    .getQueriesData<Partial<Pick<ContentDatabaseResponse, "properties">>>(
      contentDatabaseQueryFilter(databaseDocumentId),
    )
    .some(([, data]) =>
      data?.properties?.some(
        (property) =>
          property.definition.id === propertyId &&
          (isSubItemsParentProperty(property.definition) ||
            dependencyRole(property.definition) !== null),
      ),
    );
}

export function useSetDocumentProperty(
  documentId: string,
  databaseId: string,
  databaseDocumentId = documentId,
  options: SetDocumentPropertyOptions = {},
) {
  const queryClient = useQueryClient();
  const mutation = useActionMutation<
    SetDocumentPropertyResponse,
    SetDocumentPropertyRequest
  >("set-document-property", {
    skipActionQueryInvalidation: true,
    scope: {
      id: documentPropertiesScopeId(databaseId),
    },
    onMutate: async (variables) => {
      const sequence = nextDocumentPropertyMutationSequence(
        queryClient,
        variables.documentId,
        variables.propertyId,
      );
      await Promise.all([
        queryClient.cancelQueries(
          contentDatabaseQueryFilter(databaseDocumentId),
        ),
        queryClient.cancelQueries(
          contentDatabaseConstrainedQueryFilter(databaseDocumentId),
        ),
      ]);
      const previous: Array<[readonly unknown[], unknown]> = [
        ...queryClient.getQueriesData<ContentDatabaseResponse>(
          contentDatabaseQueryFilter(databaseDocumentId),
        ),
        ...queryClient.getQueriesData<ContentDatabaseItemsPageResponse>(
          contentDatabaseConstrainedQueryFilter(databaseDocumentId),
        ),
      ];
      queryClient.setQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(databaseDocumentId),
        (current) =>
          applyDocumentPropertyValueToDatabaseResponse(current, {
            documentId: variables.documentId,
            propertyId: variables.propertyId,
            value: variables.value,
            relationTargets: variables.relationTargets,
          }),
      );
      queryClient.setQueriesData<ContentDatabaseItemsPageResponse>(
        contentDatabaseConstrainedQueryFilter(databaseDocumentId),
        (current) =>
          applyDocumentPropertyValueToDatabaseResponse(current, {
            documentId: variables.documentId,
            propertyId: variables.propertyId,
            value: variables.value,
            relationTargets: variables.relationTargets,
          }),
      );
      return { previous, ...sequence };
    },
    onError: (error, variables, context) => {
      const guardedConflict =
        variables.expectedGeneration !== undefined &&
        isPropertyGenerationConflict(error);
      if (options.errorNotification !== "caller" && !guardedConflict) {
        toast.error(dbText("somethingWentWrong"), {
          description:
            subItemErrorMessage(error) ??
            dependencyErrorMessage(error) ??
            error.message,
        });
      }
      const rollback = context as DocumentPropertyMutationContext | undefined;
      if (!isLatestDocumentPropertyMutation(queryClient, rollback)) return;
      restoreDatabaseCells(
        queryClient,
        rollback?.previous ?? [],
        variables.propertyId,
        [variables.documentId],
      );
      void queryClient.invalidateQueries({
        queryKey: documentPropertiesQueryKey(variables.documentId, databaseId),
      });
      holdDatabaseRefetch(queryClient, databaseDocumentId, true);
    },
    onSuccess: (data, variables, context) => {
      const mutationContext = context as
        | DocumentPropertyMutationContext
        | undefined;
      const savedProperty = data.properties.find(
        (property) => property.definition.id === variables.propertyId,
      );
      // The refresh below can fail, and the save has already answered. Writes
      // here run in order and nothing is shown ahead of them, so a superseded
      // one still counts: the write after it can fail. One Property doesn't
      // confirm the rest of a row's early copy, so its timestamp stays and a
      // failed read of that copy stays failed, which setting data would clear.
      const propertiesKey = documentPropertiesQueryKey(
        variables.documentId,
        databaseId,
      );
      const propertiesState = queryClient.getQueryState(propertiesKey);
      if (
        savedProperty &&
        propertiesState &&
        (propertiesState.dataUpdatedAt > 0 || !propertiesState.error)
      ) {
        queryClient.setQueryData<DocumentPropertiesResponse>(
          propertiesKey,
          (current) =>
            current && {
              ...current,
              properties: current.properties.map((property) =>
                property.definition.id === variables.propertyId
                  ? { ...property, ...savedProperty }
                  : property,
              ),
            },
          { updatedAt: propertiesState.dataUpdatedAt },
        );
      }
      const dependencyWrite =
        !!savedProperty && dependencyRole(savedProperty.definition) !== null;
      if (
        savedProperty &&
        (isSubItemsParentProperty(savedProperty.definition) || dependencyWrite)
      ) {
        invalidateSubItemLists(queryClient, databaseId);
      }
      const affectsMatch = queryClient
        .getQueriesData<ContentDatabaseResponse>(
          contentDatabaseQueryFilter(databaseDocumentId),
        )
        .some(([, response]) => {
          const source = response?.source;
          const join = source?.metadata.federation;
          return (
            source?.sourceType === "mock-local" &&
            source.sourceTable === databaseId &&
            join?.role === "primary" &&
            (join.keyField === variables.propertyId ||
              join.join.normalizationFormula.includes(
                `{${variables.propertyId}}`,
              ))
          );
        });
      if (dependencyWrite || affectsMatch) {
        holdDatabaseRefetch(queryClient, databaseDocumentId, true);
      }
      if (!isLatestDocumentPropertyMutation(queryClient, mutationContext)) {
        return;
      }
      const savedValue = savedProperty?.value ?? variables.value;
      const savedRelationTargets = savedProperty?.relationTargets;
      queryClient.setQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(databaseDocumentId),
        (current) =>
          applyDocumentPropertyValueToDatabaseResponse(current, {
            documentId: variables.documentId,
            propertyId: variables.propertyId,
            value: savedValue as DocumentPropertyValue,
            relationTargets: savedRelationTargets,
          }),
      );
      queryClient.setQueriesData<ContentDatabaseItemsPageResponse>(
        contentDatabaseConstrainedQueryFilter(databaseDocumentId),
        (current) =>
          applyDocumentPropertyValueToDatabaseResponse(current, {
            documentId: variables.documentId,
            propertyId: variables.propertyId,
            value: savedValue as DocumentPropertyValue,
            relationTargets: savedRelationTargets,
          }),
      );
      void queryClient.invalidateQueries({
        queryKey: documentPropertiesQueryKey(variables.documentId, databaseId),
      });
      void queryClient.invalidateQueries(
        documentQueryFilter(variables.documentId),
      );
      holdDatabaseRefetch(queryClient, databaseDocumentId, false);
      void queryClient.invalidateQueries({
        queryKey: [
          "action",
          "get-content-database-source",
          { documentId: databaseDocumentId },
        ],
      });
      if (savedProperty?.definition.type !== "blocks") {
        invalidateContentDatabaseNavigationQueries(queryClient, { databaseId });
      }
    },
    onSettled: () =>
      refetchSettledDatabaseQueries(
        queryClient,
        databaseDocumentId,
        databaseId,
      ),
  });
  const scoped = withDatabaseScope(mutation, databaseId);
  const save = (...args: Parameters<typeof scoped.mutateAsync>) =>
    trackDocumentPropertyWrite(args[0].documentId, args[0].propertyId, () =>
      scoped.mutateAsync(...args),
    );
  return {
    ...scoped,
    mutateAsync: async (...args: Parameters<typeof scoped.mutateAsync>) => {
      const [request] = args;
      const target = {
        documentId: request.documentId,
        databaseId,
        databaseDocumentId,
        propertyId: request.propertyId,
      };
      const before =
        request.expectedBlocksFieldRevision === undefined
          ? cachedDocumentPropertyState(queryClient, target)
          : null;
      const run = startDocumentPropertySave(queryClient, target);
      let response: SetDocumentPropertyResponse;
      try {
        response = await save(...args);
      } catch (error) {
        run.failed();
        throw error;
      } finally {
        run.settled();
      }
      if (run.leftPage()) return response;
      if (before && run.trusted()) {
        const saved = response.properties.find(
          (property) => property.definition.id === request.propertyId,
        );
        recordDocumentPropertyChange(queryClient, {
          target,
          before,
          after: saved
            ? documentPropertyState(saved.value, saved.relationTargets)
            : documentPropertyState(request.value, request.relationTargets),
          generation: response.generation,
          write: (state, expectedGeneration) =>
            save(
              withExpectedGeneration(
                {
                  documentId: request.documentId,
                  propertyId: request.propertyId,
                  ...state,
                },
                expectedGeneration,
              ),
            ),
          reportsErrors: options.errorNotification !== "caller",
        });
      } else if (request.expectedBlocksFieldRevision === undefined) {
        forgetDocumentPropertyChanges(queryClient);
      }
      return response;
    },
    saveWithoutUndo: save,
  };
}

export function useUpdateDatabaseItems(
  databaseDocumentId: string,
  databaseId: string,
) {
  const queryClient = useQueryClient();
  const tables = contentDatabaseTableQueries(databaseDocumentId);
  return useActionMutation<
    UpdateDatabaseItemsResponse,
    UpdateDatabaseItemsRequest
  >("update-database-items", {
    skipActionQueryInvalidation: true,
    scope: {
      id: documentPropertiesScopeId(databaseId),
    },
    onMutate: async (variables): Promise<DatabaseItemsMutationContext> => {
      const documentIds = databaseItemsRequestDocumentIds(
        variables,
        queryClient.getQueriesData(tables),
      );
      const rows = documentIds.map((documentId) => ({
        documentId,
        ...nextDocumentPropertyMutationSequence(
          queryClient,
          documentId,
          variables.propertyId,
        ),
      }));
      await queryClient.cancelQueries(tables);
      const previous = queryClient.getQueriesData<
        ContentDatabaseResponse | ContentDatabaseItemsPageResponse
      >(tables);
      queryClient.setQueriesData<
        ContentDatabaseResponse | ContentDatabaseItemsPageResponse
      >(tables, (current) =>
        documentIds.reduce(
          (data, documentId) =>
            applyDocumentPropertyValueToDatabaseResponse(data, {
              documentId,
              propertyId: variables.propertyId,
              value: variables.value,
            }),
          current,
        ),
      );
      return { previous, rows };
    },
    onError: (_error, variables, context) => {
      const rollback = context as DatabaseItemsMutationContext | undefined;
      rollBackDatabaseItems(
        queryClient,
        rollback,
        variables.propertyId,
        new Set(rollback?.rows.map((row) => row.documentId)),
      );
      holdDatabaseRefetch(queryClient, databaseDocumentId, true);
    },
    onSuccess: (data, variables, context) => {
      rollBackDatabaseItems(
        queryClient,
        context as DatabaseItemsMutationContext | undefined,
        variables.propertyId,
        new Set(
          data.results
            .filter((result) => !result.success)
            .map((result) => result.documentId),
        ),
      );
      const savedDocumentIds = new Set(
        data.results
          .filter((result) => result.success)
          .map((result) => result.documentId),
      );
      void queryClient.invalidateQueries({
        queryKey: ["action", "list-document-properties"],
        predicate: (query) => {
          const params = query.queryKey[2] as
            | { documentId?: unknown }
            | undefined;
          return (
            typeof params?.documentId === "string" &&
            savedDocumentIds.has(params.documentId)
          );
        },
      });
      if (
        cachedSubItemsParentProperty(
          queryClient,
          databaseDocumentId,
          variables.propertyId,
        )
      ) {
        invalidateSubItemLists(queryClient, databaseId);
      }
      holdDatabaseRefetch(queryClient, databaseDocumentId, true);
      void queryClient.invalidateQueries({
        queryKey: ["action", "list-documents"],
      });
      invalidateContentDatabaseNavigationQueries(queryClient, {
        databaseId: data.databaseId,
      });
    },
    onSettled: () =>
      refetchSettledDatabaseQueries(
        queryClient,
        databaseDocumentId,
        databaseId,
      ),
  });
}

export function useDuplicateDocumentProperty(
  documentId: string,
  databaseId: string,
  databaseDocumentId = documentId,
) {
  const queryClient = useQueryClient();
  const mutation = useActionMutation<
    DocumentPropertiesResponse,
    DuplicateDocumentPropertyRequest
  >("duplicate-document-property", {
    skipActionQueryInvalidation: true,
    onSuccess: (data) => {
      queryClient.setQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(databaseDocumentId),
        (current) => applyDocumentPropertiesToDatabaseResponse(current, data),
      );
      void queryClient.invalidateQueries({
        queryKey: documentPropertiesQueryKey(documentId, databaseId),
      });
      void queryClient.invalidateQueries(documentQueryFilter(documentId));
      void queryClient.invalidateQueries({
        ...contentDatabaseQueryFilter(databaseDocumentId),
      });
    },
  });
  return withDatabaseScope(mutation, databaseId);
}

export function useReorderDocumentProperty(
  documentId: string,
  databaseId: string,
  databaseDocumentId = documentId,
) {
  const mutation = useContentActionMutation<
    DocumentPropertiesResponse,
    ReorderDocumentPropertyRequest
  >("reorder-document-property", {
    invalidates: [
      documentPropertiesQueryKey(documentId, databaseId),
      documentQueryFilter(documentId),
      contentDatabaseQueryKey(databaseDocumentId),
      contentDatabaseConstrainedQueryFilter(databaseDocumentId),
    ],
  });
  return withDatabaseScope(mutation, databaseId);
}

export function useDeleteDocumentProperty(
  documentId: string,
  databaseId: string,
  databaseDocumentId = documentId,
) {
  const queryClient = useQueryClient();
  const mutation = useActionMutation<
    DocumentPropertiesResponse,
    DeleteDocumentPropertyRequest
  >("delete-document-property", {
    skipActionQueryInvalidation: true,
    onMutate: async (variables) => {
      await queryClient.cancelQueries(
        contentDatabaseQueryFilter(databaseDocumentId),
      );
      const previous = queryClient.getQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(databaseDocumentId),
      );
      queryClient.setQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(databaseDocumentId),
        (current) =>
          removeDocumentPropertyFromDatabaseResponse(
            current,
            variables.propertyId,
          ),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      const rollback = context as
        | {
            previous?: Array<[readonly unknown[], unknown]>;
          }
        | undefined;
      for (const [queryKey, data] of rollback?.previous ?? []) {
        queryClient.setQueryData(queryKey, data);
      }
    },
    onSuccess: (data, variables) => {
      queryClient.setQueriesData<ContentDatabaseResponse>(
        contentDatabaseQueryFilter(databaseDocumentId),
        (current) => applyDocumentPropertiesToDatabaseResponse(current, data),
      );
      void queryClient.invalidateQueries({
        queryKey: documentPropertiesQueryKey(documentId, databaseId),
      });
      void queryClient.invalidateQueries(documentQueryFilter(documentId));
      const databaseQueries = contentDatabaseQueryFilter(databaseDocumentId);
      const constrainedQueries =
        contentDatabaseConstrainedQueryFilter(databaseDocumentId);
      void queryClient.invalidateQueries({
        queryKey: ["action"],
        predicate: (query) => {
          if (!constrainedQueries.predicate(query)) {
            return databaseQueries.predicate(query);
          }
          // A table read that sorts or filters on the property reads again
          // under a new key once the refetched view drops it. Refetching it
          // first reruns a filter on a missing property, which matches no
          // rows.
          const { tableQuery } = (query.queryKey[2] ?? {}) as {
            tableQuery?: ContentDatabaseTableQuery;
          };
          return ![
            ...(tableQuery?.filters ?? []),
            ...(tableQuery?.sorts ?? []),
          ].some((constraint) => constraint.key === variables.propertyId);
        },
      });
      // The cached personal view, and the Files sidebar pages read through
      // it, can still sort or filter on the property.
      void queryClient.invalidateQueries({
        queryKey: [
          "action",
          "get-content-database-personal-view",
          { databaseId },
        ],
      });
      invalidateContentDatabaseNavigationQueries(queryClient, { databaseId });
    },
  });
  return withDatabaseScope(mutation, databaseId);
}

/** Stages a publish or unpublish for the page's Builder entry by its status. */
export function useSetBuilderEntryStatus(
  documentId: string,
  databaseId: string,
  databaseDocumentId: string,
) {
  const queryClient = useQueryClient();
  const queryKey = documentPropertiesQueryKey(documentId, databaseId);
  return useActionMutation<
    SetBuilderEntryStatusResponse,
    SetBuilderEntryStatusRequest
  >("set-builder-entry-status", {
    skipActionQueryInvalidation: true,
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey });
      const previous =
        queryClient.getQueryData<DocumentPropertiesResponse>(queryKey);
      queryClient.setQueryData<DocumentPropertiesResponse>(
        queryKey,
        (current) =>
          current && {
            ...current,
            properties: current.properties.map((property) =>
              property.definition.systemRole === "builder_status"
                ? { ...property, value: variables.status }
                : property,
            ),
          },
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      toast.error(dbText("somethingWentWrong"), {
        description: error.message,
      });
      const rollback = context as
        | { previous?: DocumentPropertiesResponse }
        | undefined;
      if (rollback?.previous) {
        queryClient.setQueryData(queryKey, rollback.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries(
        contentDatabaseQueryFilter(databaseDocumentId),
      );
      void queryClient.invalidateQueries(
        contentDatabaseConstrainedQueryFilter(databaseDocumentId),
      );
      void queryClient.invalidateQueries({
        queryKey: ["action", "get-content-database-source"],
      });
    },
  });
}

export interface SetBlocksFieldFreezeRuleRequest {
  databaseId: string;
  propertyId: string;
  rule: BlocksFieldFreezeRule | null;
}

/** Sets or clears the rule that freezes a tab while the row has chosen values. */
export function useSetBlocksFieldFreezeRule(
  documentId: string,
  databaseId: string,
  databaseDocumentId = documentId,
) {
  const queryClient = useQueryClient();
  const queryKey = documentPropertiesQueryKey(documentId, databaseId);
  const scopeId = `content-column-rules:${databaseId}`;
  return useActionMutation<
    { ok: true; propertyId: string; rule: BlocksFieldFreezeRule | null },
    SetBlocksFieldFreezeRuleRequest
  >("set-blocks-field-freeze-rule", {
    skipActionQueryInvalidation: true,
    // Each change sends the whole rule, so they must land in click order.
    scope: { id: scopeId },
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<DocumentPropertiesResponse>(
        queryKey,
        (current) =>
          current && {
            ...current,
            properties: current.properties.map((property) =>
              property.definition.id === variables.propertyId
                ? {
                    ...property,
                    definition: {
                      ...property.definition,
                      options: withFreezeRule(
                        property.definition.options,
                        variables.rule,
                      ),
                    },
                  }
                : property,
            ),
          },
      );
    },
    // A later click may already have moved past this one's starting point, so
    // a failure rereads the rule rather than restoring that point.
    onError: (error) => {
      toast.error(dbText("somethingWentWrong"), {
        description: actionErrorMessage(error) ?? error.message,
      });
    },
    onSettled: () => {
      // While a later click waits its turn, a reread would show the rule
      // without it, and the click after that would send that older rule.
      // The last change to settle rereads for all of them.
      const pending = queryClient.isMutating({
        predicate: (mutation) => mutation.options.scope?.id === scopeId,
      });
      if (pending > 1) return;
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries(
        contentDatabaseQueryFilter(databaseDocumentId),
      );
    },
  });
}

function withFreezeRule(
  options: DocumentPropertyDefinition["options"],
  rule: BlocksFieldFreezeRule | null,
): DocumentPropertyDefinition["options"] {
  return {
    ...options,
    blocks: { primary: false, ...(rule ? { freezeWhen: rule } : {}) },
  };
}
