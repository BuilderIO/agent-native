import { isOpenAiMcpAppHost } from "@agent-native/core/client/agent-chat";
import { prefetchCollabState } from "@agent-native/core/client/collab/prefetch";
import {
  callAction,
  callActionWithRetry,
  useActionQuery,
  useActionMutation,
} from "@agent-native/core/client/hooks";
import { isEmbedMcpChatBridgeActive } from "@agent-native/core/client/host";
import { useT } from "@agent-native/core/client/i18n";
import {
  sessionReadIdentity,
  sessionReadIdentityStatus,
  subscribeSessionReadIdentity,
} from "@agent-native/core/client/use-session";
import { serializeIconValue } from "@agent-native/core/icons";
import type {
  ContentDatabaseItemsPageResponse,
  ContentDatabaseNavigationPageResponse,
  ContentDatabaseResponse,
  ContentDatabaseItem,
  ContentLinkTarget,
  ContentNavigationContext,
  ContentNavigationPathEntry,
  Document,
  DocumentCreateRequest,
  DocumentCreateResult,
  DocumentListResponse,
  DocumentPropertiesResponse,
  DocumentUpdateRequest,
  DocumentUpdateResponse,
  DocumentMoveRequest,
  ListTrashedDocumentsResponse,
  DocumentTreeNode,
} from "@shared/api";
import type { ContentSidebarSections } from "@shared/content-personal-navigation";
import type { ContentRecentResult } from "@shared/content-personal-navigation";
import { applyContentPersonalNavigationPatch } from "@shared/content-personal-navigation-patch";
import { buildListRowExcerpt } from "@shared/og-description";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import {
  hashKey,
  isCancelledError,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { toast } from "sonner";

import type { DocumentTitlesResponse } from "@/lib/content-command-search";
import { contentSaveTelemetryHeaders } from "@/lib/content-save-telemetry";

import type {
  DocumentUpdateConflictResponse,
  DocumentUpdateSupersededResponse,
} from "../../actions/update-document";
import type { ContentTrashPurgePlanResponse } from "../../shared/content-trash";
import type {
  ImportContentArgs,
  ImportContentResult,
  UndoContentImportResult,
} from "../../shared/import/api";
import {
  documentQueryFilter,
  documentQueryKey,
  type DocumentQueryContext,
} from "../lib/document-query";
import { trackDocumentReadFailures } from "../lib/document-read-failures";
import {
  documentScopedReadRetryOptions,
  isWithinCreateSettlingWindow,
} from "../lib/document-scoped-read-retry";
import {
  cachedFilesRow,
  confirmCreatedFilesRow,
  filesRowDocument,
  filesRowMove,
  forgetCreatedFilesRows,
  keepMovedFilesRow,
  moveCachedFilesRow,
  removeCreatedFilesRows,
  showCreatedFilesRow,
} from "../lib/files-navigation";
import {
  isDocumentCreationConfirmed,
  isDocumentCreationPending,
} from "../lib/optimistic-document";
import {
  pageOpenReadOwner,
  seedPageOpenCollection,
  type PageOpenReadAnswer,
  type PageOpenReadOwner,
} from "../lib/page-open-collection";
import {
  abortedByEither,
  adoptPageOpenRead,
  claimPageOpenRead,
  endPageOpen,
  invalidatePageOpenReadOnLanding,
  isAwaitingSession,
  releasePageOpenRead,
  spoilPageOpenReads,
  startPageOpenRead,
  readFromStartupPageRead,
  takeStartupPageRead,
  whenReadIdentityCurrent,
  type PageOpenRead,
  type PageOpenReadAdoption,
} from "../lib/page-open-reads";
import {
  contentFilesCollectionFilter,
  contentNavigationBranchFilter,
  contentNavigationContextFilter,
  contentPlacementTargets,
  contentRowTargets,
  contentSpaceFilesDatabaseId,
  documentScopedQueryFilter,
  invalidateContentQueries,
  SEARCH_QUERY_KEYS,
  useContentActionMutation,
  type ContentQueryTarget,
} from "./use-content-action-mutation";
import {
  contentDatabaseConstrainedQueryFilter,
  contentDatabaseExcerptContainingDocumentFilter,
  contentDatabaseItemsContainingDocumentFilter,
  contentDatabaseNavigationQueryFilter,
  invalidateContentDatabaseNavigationQueries,
  isContentDatabaseUnavailable,
  removeOptimisticItemFromContentDatabase,
  removeTrashedPagesFromCachedCollections,
  useRestoreContentDatabase,
} from "./use-content-database";
import { CONTENT_LINK_TARGETS_QUERY_KEY } from "./use-content-links";
import { removeTrashedFromCachedRecent } from "./use-content-recent";
import type { ListContentSpacesResponse } from "./use-content-spaces";
import {
  MOVE_DOCUMENT_MUTATION_KEY,
  type MoveDocumentContext,
} from "./use-pending-moves";
import { DELETE_DOCUMENT_MUTATION_KEY } from "./use-pending-trash";

export {
  documentQueryFilter,
  documentQueryKey,
  type DocumentQueryContext,
} from "../lib/document-query";

export type {
  DocumentUpdateConflictResponse,
  DocumentUpdateSupersededResponse,
};

export type PageOwnedDocumentCachePatch = Pick<
  Partial<Document>,
  | "id"
  | "parentId"
  | "title"
  | "content"
  | "description"
  | "icon"
  | "position"
  | "isFavorite"
  | "hideFromSearch"
  | "visibility"
  | "accessRole"
  | "canComment"
  | "canSuggest"
  | "canEdit"
  | "canManage"
  | "source"
  | "createdAt"
  | "updatedAt"
  | "revision"
  | "bodyRevision"
  | "collabContentRevision"
  | "contentHash"
>;

export const LIST_DOCUMENTS_QUERY_KEY = [
  "action",
  "list-documents",
  undefined,
] as const;

export function restoreListDocumentsSnapshot(
  queryClient: Pick<QueryClient, "removeQueries" | "setQueryData">,
  snapshot: unknown,
) {
  if (snapshot === undefined) {
    queryClient.removeQueries({ queryKey: LIST_DOCUMENTS_QUERY_KEY });
    return;
  }
  queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, snapshot);
}

export function rollbackOptimisticCreatedDocument(
  queryClient: Pick<
    QueryClient,
    "getQueryData" | "removeQueries" | "setQueryData"
  >,
  documentId: string,
  hadListSnapshot: boolean,
) {
  const current = queryClient.getQueryData(LIST_DOCUMENTS_QUERY_KEY);
  const documents: Document[] = Array.isArray(current)
    ? current
    : ((current as DocumentListResponse | undefined)?.documents ?? []);
  const remaining = documents.filter((document) => document.id !== documentId);

  if (!hadListSnapshot && remaining.length === 0) {
    queryClient.removeQueries({ queryKey: LIST_DOCUMENTS_QUERY_KEY });
    return;
  }

  if (Array.isArray(current)) {
    queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, remaining);
    return;
  }

  queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, {
    ...(current && typeof current === "object" ? current : {}),
    documents: remaining,
  });
}

export function restoreDeletedDocumentSnapshots(
  queryClient: Pick<QueryClient, "getQueryData" | "setQueryData">,
  listSnapshot: unknown,
  documentSnapshots: Array<[readonly unknown[], unknown]>,
  deletedDocumentIds: Iterable<string>,
) {
  const deletedIds = new Set(deletedDocumentIds);
  const snapshotDocuments: Document[] = Array.isArray(listSnapshot)
    ? listSnapshot
    : ((listSnapshot as DocumentListResponse | undefined)?.documents ?? []);
  const current = queryClient.getQueryData(LIST_DOCUMENTS_QUERY_KEY);
  const currentDocuments: Document[] = Array.isArray(current)
    ? current
    : ((current as DocumentListResponse | undefined)?.documents ?? []);
  const currentDocumentIds = new Set(
    currentDocuments.map((document) => document.id),
  );
  const restoredDocuments = snapshotDocuments.filter(
    (document) =>
      deletedIds.has(document.id) && !currentDocumentIds.has(document.id),
  );
  const documents = [...currentDocuments, ...restoredDocuments];

  if (Array.isArray(current)) {
    queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, documents);
  } else {
    queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, {
      ...(current && typeof current === "object"
        ? current
        : listSnapshot && typeof listSnapshot === "object"
          ? listSnapshot
          : {}),
      documents,
    });
  }
  for (const [queryKey, data] of documentSnapshots) {
    if (queryClient.getQueryData(queryKey) === undefined) {
      queryClient.setQueryData(queryKey, data);
    }
  }
}

const DOCUMENT_LIST_PAGE_SIZE = 200;
const DOCUMENT_TITLES_STALE_MS = 5 * 60 * 1000;

export async function fetchCompleteDocumentList(
  fetchPage: (offset: number, limit: number) => Promise<DocumentListResponse>,
) {
  const documents: Document[] = [];
  const documentIds = new Set<string>();
  let offset = 0;
  let expectedTotal: number | null = null;

  while (true) {
    const page = await fetchPage(offset, DOCUMENT_LIST_PAGE_SIZE);
    const { pagination } = page;
    if (!pagination) {
      throw new Error(
        "list-documents returned no pagination boundary; refusing to treat the result as complete.",
      );
    }
    if (
      pagination.offset !== offset ||
      pagination.limit !== DOCUMENT_LIST_PAGE_SIZE ||
      pagination.returnedItems !== page.documents.length
    ) {
      throw new Error(
        "list-documents returned inconsistent pagination metadata; retry the complete read.",
      );
    }
    if (expectedTotal === null) expectedTotal = pagination.totalItems;
    if (pagination.totalItems !== expectedTotal) {
      throw new Error(
        "Documents changed during paginated discovery; retry the complete read.",
      );
    }
    for (const document of page.documents) {
      if (documentIds.has(document.id)) {
        throw new Error(
          `list-documents repeated document "${document.id}" across pages; refusing an ambiguous result.`,
        );
      }
      documentIds.add(document.id);
      documents.push(document);
    }

    const expectedNextOffset = offset + page.documents.length;
    if (!pagination.hasMore) {
      if (
        pagination.nextOffset !== null ||
        expectedNextOffset !== expectedTotal ||
        documents.length !== expectedTotal
      ) {
        throw new Error(
          "list-documents claimed exhaustion before every declared document was returned.",
        );
      }
      return documents;
    }
    if (
      pagination.nextOffset !== expectedNextOffset ||
      pagination.nextOffset <= offset
    ) {
      throw new Error(
        "list-documents returned a non-advancing continuation; refusing a clipped result.",
      );
    }
    offset = pagination.nextOffset;
  }
}

export function documentPropertiesQueryKey(
  documentId: string,
  databaseId: string | null,
) {
  return [
    "action",
    "list-document-properties",
    { documentId, databaseId },
  ] as const;
}

export type DocumentUpdateRequestWithCas = DocumentUpdateRequest & {
  id: string;
  baseUpdatedAt?: string;
  baseRevision?: string;
  baseTitle?: string;
  editorSessionId?: string | undefined;
  editorEditGeneration?: number | undefined;
  browserSaveAttemptId?: string | undefined;
  authoredBaseRevision?: string | undefined;
  authoredBaseContent?: string | undefined;
  authoredCandidateContent?: string | undefined;
  authoredBaseObserved?: true | undefined;
  authoredBaseReviewed?: true | undefined;
  authoredLiveStateBase64?: string;
  authoredLiveSnapshotBase64?: string;
  liveCopyAware?: true;
  editorSnapshotTitle?: string | undefined;
  editorSnapshotTitleBase?: string | undefined;
  editorSnapshotContent?: string | undefined;
  localSourceRevision?: string;
};

export type DocumentUpdateResult =
  | DocumentUpdateResponse
  | DocumentUpdateConflictResponse
  | DocumentUpdateSupersededResponse
  | DocumentUpdatePreservationResponse;

export type DocumentUpdatePreservationResponse = {
  preservationRequired: true;
  id: string;
  document: DocumentUpdateResponse;
  reason: "structure" | "provenance";
  checkpointId: string;
};

export function isDocumentUpdatePreservationRequired(
  result: Document | DocumentUpdateResult,
): result is DocumentUpdatePreservationResponse {
  return (
    (result as DocumentUpdatePreservationResponse)?.preservationRequired ===
    true
  );
}

export function isDocumentUpdateConflict(
  result: Document | DocumentUpdateResult,
): result is DocumentUpdateConflictResponse {
  return (result as DocumentUpdateConflictResponse)?.conflict === true;
}

export function isDocumentUpdateSuperseded(
  result: Document | DocumentUpdateResult,
): result is DocumentUpdateSupersededResponse {
  return (result as DocumentUpdateSupersededResponse)?.superseded === true;
}

export function isDocumentUpdateDisplacedPreserved(
  result: Document | DocumentUpdateResult,
): boolean {
  return (
    ("bodyIntentOutcome" in result &&
      result.bodyIntentOutcome?.status === "displaced-preserved") ||
    ("browserSaveAttempt" in result &&
      (result as { browserSaveAttempt?: { result?: string } })
        .browserSaveAttempt?.result === "displaced-preserved")
  );
}

export function mergeDocumentIntoDocumentCache(
  old: unknown,
  document: Document,
) {
  const pageOwnedPatch: PageOwnedDocumentCachePatch = {
    id: document.id,
    parentId: document.parentId,
    title: document.title,
    content: document.content,
    description: document.description,
    icon: document.icon,
    position: document.position,
    isFavorite: document.isFavorite,
    hideFromSearch: document.hideFromSearch,
    visibility: document.visibility,
    accessRole: document.accessRole,
    canComment: document.canComment,
    ...(document.canSuggest !== undefined
      ? { canSuggest: document.canSuggest }
      : {}),
    canEdit: document.canEdit,
    canManage: document.canManage,
    source: document.source,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
    revision: document.revision,
    bodyRevision: document.bodyRevision,
    contentHash: document.contentHash,
  };
  return old && typeof old === "object"
    ? { ...old, ...pageOwnedPatch }
    : pageOwnedPatch;
}

export function mergeDocumentIntoListDocumentsCache(
  old: unknown,
  document: Document,
) {
  return patchDocumentInListDocumentsCache(old, document.id, document);
}

export function patchDocumentInListDocumentsCache(
  old: unknown,
  documentId: string,
  patch: Partial<Document>,
) {
  if (Array.isArray(old)) {
    return old.map((item: Document) =>
      item.id === documentId ? { ...item, ...patch } : item,
    );
  }

  if (!old || typeof old !== "object") return old;
  const cached = old as { documents?: unknown };
  if (!Array.isArray(cached.documents)) return old;

  const nextDocuments = cached.documents.map((item: Document) =>
    item.id === documentId ? { ...item, ...patch } : item,
  );

  return { ...(old as object), documents: nextDocuments };
}

export function setDocumentFavoriteInListCache(
  old: unknown,
  documentId: string,
  isFavorite: boolean,
) {
  return patchDocumentInListDocumentsCache(old, documentId, { isFavorite });
}

export function patchDocumentInDatabaseCache<
  T extends
    | ContentDatabaseResponse
    | ContentDatabaseItemsPageResponse
    | import("@shared/api").ContentDatabaseNavigationPageResponse,
>(
  current: T | undefined,
  documentId: string,
  patch: Partial<Document>,
): T | undefined {
  if (!current || isContentDatabaseUnavailable(current)) return current;
  let changed = false;
  const items = current.items.map((item) => {
    if (!("document" in item)) {
      if (item.documentId !== documentId) return item;
      changed = true;
      return {
        ...item,
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.icon !== undefined ? { icon: patch.icon } : {}),
        ...(patch.isFavorite !== undefined
          ? { isFavorite: patch.isFavorite }
          : {}),
        ...(patch.updatedAt !== undefined
          ? { updatedAt: patch.updatedAt }
          : {}),
      };
    }
    if (item.document.id !== documentId) return item;
    changed = true;
    return {
      ...item,
      document: { ...item.document, ...patch },
      // A saved body, even an empty one, replaces the excerpt the read sent.
      ...(patch.content !== undefined &&
      "excerpt" in item &&
      item.excerpt !== undefined
        ? {
            excerpt: buildListRowExcerpt({
              content: patch.content,
              title: patch.title ?? item.document.title,
            }),
          }
        : {}),
    };
  });
  return changed ? ({ ...current, items } as T) : current;
}

export function setDocumentFavoriteInDatabaseCache(
  current: ContentDatabaseResponse | undefined,
  documentId: string,
  isFavorite: boolean,
): ContentDatabaseResponse | undefined {
  if (current?.database?.systemRole === "favorites" && !isFavorite) {
    return removeOptimisticItemFromContentDatabase(current, documentId);
  }
  return patchDocumentInDatabaseCache(current, documentId, { isFavorite });
}

export function isFavoritesDatabaseCache(
  current: unknown,
): current is ContentDatabaseResponse {
  if (!current || typeof current !== "object") return false;
  return (
    (current as Partial<ContentDatabaseResponse>).database?.systemRole ===
    "favorites"
  );
}

function patchDocumentWithFavoriteMembershipInDatabaseCache(
  current: ContentDatabaseResponse | undefined,
  documentId: string,
  patch: Partial<Document>,
): ContentDatabaseResponse | undefined {
  const patched = patchDocumentInDatabaseCache(current, documentId, patch);
  return patch.isFavorite === undefined
    ? patched
    : setDocumentFavoriteInDatabaseCache(patched, documentId, patch.isFavorite);
}

// Only the page's own reads hold its body; lists, database rows and navigation
// carry none. `pagePatch` lets the page copies keep a body and its revision
// together while the rest take the answer's metadata.
export function patchDocumentCaches(
  queryClient: Pick<QueryClient, "setQueryData" | "setQueriesData">,
  documentId: string,
  patch: PageOwnedDocumentCachePatch,
  pagePatch: PageOwnedDocumentCachePatch = patch,
) {
  queryClient.setQueriesData(documentQueryFilter(documentId), (old: unknown) =>
    old && typeof old === "object" ? { ...old, ...pagePatch } : old,
  );
  queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, (old: unknown) =>
    patchDocumentInListDocumentsCache(old, documentId, patch),
  );
  queryClient.setQueriesData<ContentDatabaseResponse>(
    { queryKey: ["action", "get-content-database"] },
    (current) =>
      patchDocumentWithFavoriteMembershipInDatabaseCache(
        current,
        documentId,
        patch,
      ),
  );
  queryClient.setQueriesData<ContentDatabaseItemsPageResponse>(
    contentDatabaseItemsContainingDocumentFilter(documentId),
    (current) => patchDocumentInDatabaseCache(current, documentId, patch),
  );
  if (patch.title !== undefined) {
    queryClient.setQueriesData<ContentLinkTarget | null>(
      { queryKey: CONTENT_LINK_TARGETS_QUERY_KEY },
      (current) =>
        current && "documentId" in current && current.documentId === documentId
          ? { ...current, title: patch.title! }
          : current,
    );
  }
  queryClient.setQueriesData<{ entries: ContentRecentResult[] }>(
    { queryKey: ["action", "get-content-recent"] },
    (current) => {
      if (!current || (patch.title === undefined && patch.icon === undefined))
        return current;
      let changed = false;
      const entries = current.entries.map((entry) => {
        if (entry.target.documentId !== documentId) return entry;
        changed = true;
        return {
          ...entry,
          ...(patch.title !== undefined ? { title: patch.title } : {}),
          ...(patch.icon !== undefined
            ? {
                icon:
                  typeof patch.icon === "string"
                    ? patch.icon
                    : serializeIconValue(patch.icon),
              }
            : {}),
        };
      });
      return changed ? { ...current, entries } : current;
    },
  );
  queryClient.setQueriesData<{
    document?: Document;
    path?: Array<Partial<Document> & { id: string }>;
  }>({ queryKey: ["action", "get-content-navigation-context"] }, (current) => {
    if (!current) return current;
    const document =
      current.document?.id === documentId
        ? { ...current.document, ...patch }
        : current.document;
    let pathChanged = false;
    const path = current.path?.map((entry) => {
      if (entry.id !== documentId) return entry;
      pathChanged = true;
      return { ...entry, ...patch };
    });
    return document !== current.document || pathChanged
      ? { ...current, document, path }
      : current;
  });
}

type ContentSpaceNameCache = {
  spaces?: Array<{
    name: string;
    filesDocumentId: string;
    catalogDocumentId: string;
  }>;
};

export function patchContentSpaceNameCaches(
  queryClient: Pick<QueryClient, "setQueriesData"> &
    Parameters<typeof patchDocumentCaches>[0],
  filesDocumentId: string,
  name: string,
) {
  const catalogDocumentIds = new Set<string>();
  let matched = false;

  queryClient.setQueriesData<ContentSpaceNameCache>(
    { queryKey: ["action", "list-content-spaces"] },
    (current) => {
      if (!current?.spaces) return current;
      let cacheMatched = false;
      const spaces = current.spaces.map((space) => {
        if (space.filesDocumentId !== filesDocumentId) return space;
        matched = true;
        cacheMatched = true;
        catalogDocumentIds.add(space.catalogDocumentId);
        return { ...space, name };
      });
      return cacheMatched ? { ...current, spaces } : current;
    },
  );

  for (const catalogDocumentId of catalogDocumentIds) {
    patchDocumentCaches(queryClient, catalogDocumentId, { title: name });
  }

  return matched;
}

const NAVIGATION_CONTEXT_QUERY_KEY = [
  "action",
  "get-content-navigation-context",
] as const;

function cachedNavigationPath(
  queryClient: Pick<QueryClient, "getQueriesData">,
  documentId: string,
): ContentNavigationContext | null {
  for (const [
    ,
    context,
  ] of queryClient.getQueriesData<ContentNavigationContext>({
    queryKey: NAVIGATION_CONTEXT_QUERY_KEY,
  })) {
    if (!context) continue;
    const index = context.path.findIndex((entry) => entry.id === documentId);
    if (index >= 0) {
      return { ...context, path: context.path.slice(0, index + 1) };
    }
  }
  return null;
}

/**
 * Shows a page this tab is creating in the Files sidebar: its parent becomes
 * expandable, in its branch rows and in every cached path through it, and the
 * page stays at the end of its branch until the server lists it.
 * `removeCreatedDocumentNavigation` undoes them.
 */
export function showCreatedDocumentInFiles(
  queryClient: QueryClient,
  document: Document,
  filesDatabaseId: string | null,
  type: "page" | "database" = "page",
) {
  const parentId = document.parentId ?? null;
  if (parentId) {
    // A child page belongs to the Files tree its parent is drawn in.
    const parentBranch = queryClient.getQueriesData<unknown>(
      contentNavigationBranchFilter({ documentIds: [parentId] }),
    )[0]?.[0][2] as { databaseId?: unknown } | undefined;
    filesDatabaseId =
      (typeof parentBranch?.databaseId === "string"
        ? parentBranch.databaseId
        : null) ??
      cachedNavigationPath(queryClient, parentId)?.workspaceFilesDatabaseId ??
      filesDatabaseId;
    queryClient.setQueriesData<ContentNavigationContext>(
      { queryKey: NAVIGATION_CONTEXT_QUERY_KEY },
      (current) =>
        current?.path.some(
          (entry) => entry.id === parentId && entry.hasChildren !== true,
        )
          ? {
              ...current,
              path: current.path.map((entry) =>
                entry.id === parentId ? { ...entry, hasChildren: true } : entry,
              ),
            }
          : current,
    );
    queryClient.setQueriesData<ContentDatabaseNavigationPageResponse>(
      contentNavigationBranchFilter({ documentIds: [parentId] }),
      (current) =>
        current && {
          ...current,
          items: current.items.map((item) =>
            item.documentId === parentId
              ? { ...item, hasChildren: true }
              : item,
          ),
        },
    );
  }
  if (filesDatabaseId) {
    showCreatedFilesRow(queryClient, filesDatabaseId, document, type);
  }
}

/**
 * An optimistic page opens before the server has it, so its path read fails
 * and the sidebar would stop revealing the page's ancestors. Seed the path from
 * the parent's cached one and show the page in its Files branch; the create's
 * refresh replaces both, and `removeCreatedDocumentNavigation` undoes them.
 * The sidebar reveals a path only through its space's Files membership, so
 * the new entry claims that membership too.
 */
export function seedCreatedDocumentNavigation(
  queryClient: QueryClient,
  document: Document,
  workspaceFilesDatabaseId: string | null,
  type: "page" | "database" = "page",
) {
  const parentId = document.parentId ?? null;
  // First, so the parent's cached path below already shows it as expandable.
  showCreatedDocumentInFiles(
    queryClient,
    document,
    workspaceFilesDatabaseId,
    type,
  );
  let parentPath: ContentNavigationPathEntry[] = [];
  if (parentId) {
    const parentContext = cachedNavigationPath(queryClient, parentId);
    if (parentContext) {
      parentPath = parentContext.path;
      workspaceFilesDatabaseId ??= parentContext.workspaceFilesDatabaseId;
    }
  }
  queryClient.setQueryData<ContentNavigationContext>(
    [...NAVIGATION_CONTEXT_QUERY_KEY, { id: document.id }],
    {
      mode: "database",
      document,
      path: [
        ...parentPath,
        {
          id: document.id,
          parentId,
          title: document.title,
          icon: null,
          databaseId: workspaceFilesDatabaseId,
          databaseDocumentId:
            parentPath[parentPath.length - 1]?.databaseDocumentId ?? null,
          isFavorite: false,
          canEdit: true,
          canManage: true,
          createdAt: document.createdAt,
          updatedAt: document.updatedAt,
        },
      ],
      workspaceFilesDatabaseId,
    },
  );
}

export function removeCreatedDocumentNavigation(
  queryClient: QueryClient,
  document: Pick<Document, "id" | "parentId">,
) {
  removeCreatedFilesRows(queryClient, [document.id]);
  queryClient.removeQueries({
    queryKey: [...NAVIGATION_CONTEXT_QUERY_KEY, { id: document.id }],
    exact: true,
  });
  if (document.parentId) {
    invalidateContentQueries(queryClient, [
      contentNavigationBranchFilter({ documentIds: [document.parentId] }),
      contentNavigationContextFilter([document.parentId]),
    ]);
  }
}

// A save that sends no body still answers with the page's current body
// revision, hash and timestamp. If another writer moved the body since the
// cache read it, those name a body the cache does not hold: beside the cached
// body they make every later save's base invalid and stamp a draft with a body
// it was not written on. The page's own reads keep their body and the fields
// that go with it until a fresh read brings the new body.
export function documentUpdateMovedBody(
  data: Pick<DocumentUpdateResponse, "bodyRevision">,
  variables: Pick<DocumentUpdateRequestWithCas, "content">,
  cachedBodyRevisions: readonly (number | undefined)[],
): boolean {
  return (
    variables.content === undefined &&
    cachedBodyRevisions.some((revision) => revision !== data.bodyRevision)
  );
}

function cachedDocumentBodyRevisions(
  queryClient: Pick<QueryClient, "getQueriesData">,
  documentId: string,
): Array<number | undefined> {
  return queryClient
    .getQueriesData<Document>(documentQueryFilter(documentId))
    .flatMap(([, cached]) =>
      cached && typeof cached === "object" ? [cached.bodyRevision] : [],
    );
}

export function documentUpdateSuccessPatch(
  data: DocumentUpdateResponse,
  variables: DocumentUpdateRequestWithCas,
  bodyMovedElsewhere = false,
): PageOwnedDocumentCachePatch {
  return {
    ...(bodyMovedElsewhere
      ? {}
      : {
          updatedAt: data.updatedAt,
          revision: data.revision,
          bodyRevision: data.bodyRevision,
          contentHash: data.contentHash,
        }),
    ...(variables.title !== undefined ? { title: data.title } : {}),
    ...(variables.content !== undefined ? { content: data.content } : {}),
    ...(variables.description !== undefined
      ? { description: data.description }
      : {}),
    ...(variables.icon !== undefined ? { icon: data.icon } : {}),
    ...(variables.isFavorite !== undefined
      ? { isFavorite: data.isFavorite }
      : {}),
  };
}

export function restoreQuerySnapshots(
  queryClient: Pick<QueryClient, "setQueryData">,
  snapshots: Array<[readonly unknown[], unknown]>,
) {
  for (const [queryKey, data] of snapshots) {
    queryClient.setQueryData(queryKey, data);
  }
}

const DATABASE_ITEM_PREVIEW_PROPERTIES_READ_MS = 5_000;

export function seedDatabaseItemDocumentCaches(
  queryClient: Pick<QueryClient, "getQueryData" | "setQueryData">,
  item: ContentDatabaseItem,
) {
  if (
    queryClient.getQueryData(
      documentPropertiesQueryKey(item.document.id, item.databaseId),
    ) === undefined
  ) {
    queryClient.setQueryData<DocumentPropertiesResponse>(
      documentPropertiesQueryKey(item.document.id, item.databaseId),
      {
        documentId: item.document.id,
        databaseId: item.databaseId,
        canEditValues: false,
        canManageSchema: false,
        properties: item.properties,
      },
      { updatedAt: 0 },
    );
  }
}

// A row's panel starts its reads ahead of the switch, so a read that lands in
// time lets the switch go straight to the finished page. A rest on a row may
// never become a switch, so it leaves the review reads to the switch.
export function startDatabaseItemPreviewReads(
  queryClient: QueryClient,
  item: ContentDatabaseItem,
  databaseDocumentId: string,
  { reviewReads = true }: { reviewReads?: boolean } = {},
) {
  seedDatabaseItemDocumentCaches(queryClient, item);
  startPageOpenDocumentReads(
    queryClient,
    item.document.id,
    { databaseId: item.databaseId, databaseDocumentId },
    { reviewReads },
  );
  // Like the review reads, this read isn't tracked as the open's own, so one
  // sent as someone else couldn't be dropped: it starts once the session this
  // tab accepts is known.
  whenReadIdentityCurrent(
    queryClient,
    sessionReadIdentity(),
    () =>
      void queryClient.prefetchQuery({
        queryKey: documentPropertiesQueryKey(item.document.id, item.databaseId),
        // The row's panel joins this read rather than starting its own, so
        // this read has to retry the way the panel's would.
        queryFn: ({ signal }) =>
          callActionWithRetry<DocumentPropertiesResponse>(
            "list-document-properties",
            { documentId: item.document.id, databaseId: item.databaseId },
            { method: "GET", signal },
          ),
        staleTime: DATABASE_ITEM_PREVIEW_PROPERTIES_READ_MS,
        retry: false,
      }),
    { documentId: item.document.id },
  );
}

export function useDocuments(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: LIST_DOCUMENTS_QUERY_KEY,
    queryFn: async ({ signal }) => ({
      documents: await fetchCompleteDocumentList((offset, limit) =>
        callAction<DocumentListResponse>(
          "list-documents",
          { offset, limit },
          { method: "GET", signal },
        ),
      ),
    }),
    select: (data) => data.documents,
    retry: false,
    enabled: options?.enabled !== false,
  });
}

const DOCUMENT_TITLES_ACTION = "list-document-titles";

/**
 * The titles search ranks in the browser. One read fills it, however large the
 * library, so it stays across closing and reopening the command menu rather
 * than making the next search wait for it again.
 */
export function useDocumentTitles(options?: { enabled?: boolean }) {
  return useActionQuery<DocumentTitlesResponse>(
    DOCUMENT_TITLES_ACTION,
    {},
    {
      enabled: options?.enabled !== false,
      retry: false,
      staleTime: DOCUMENT_TITLES_STALE_MS,
      gcTime: Infinity,
    },
  );
}

/** Reads the titles ahead of the first search, once the page has settled. */
export function prefetchDocumentTitles(queryClient: QueryClient) {
  return queryClient.prefetchQuery({
    queryKey: ["action", DOCUMENT_TITLES_ACTION, {}],
    queryFn: () =>
      callAction<DocumentTitlesResponse>(
        DOCUMENT_TITLES_ACTION,
        {},
        { method: "GET" },
      ),
    staleTime: DOCUMENT_TITLES_STALE_MS,
    gcTime: Infinity,
  });
}

// The sidebar and the editor breadcrumbs read the same entry.
export function useContentNavigationContext(documentId: string | null) {
  return useActionQuery<ContentNavigationContext>(
    "get-content-navigation-context",
    documentId ? { id: documentId } : undefined,
    { enabled: Boolean(documentId) },
  );
}

export const DOCUMENT_QUERY_FRESHNESS_OPTIONS = {
  staleTime: 0,
  refetchOnMount: "always" as const,
  retry: false,
};

function documentReadParams(id: string, context: DocumentQueryContext) {
  return documentQueryKey(id, context)[2];
}

export function useDocument(
  id: string | null,
  context: DocumentQueryContext = {},
  options: {
    enabled?: boolean;
    refetchOnMount?: false;
    batchRefetches?: false;
  } = {},
) {
  trackDocumentReadFailures(useQueryClient());
  return useActionQuery<Document>(
    "get-document",
    id ? documentReadParams(id, context) : undefined,
    {
      enabled: !!id && options.enabled !== false,
      ...DOCUMENT_QUERY_FRESHNESS_OPTIONS,
      ...options,
    },
  );
}

// The page editor's read of its document. When a read started for this page
// open has already landed, it counts as fetched for this mount instead of
// being discarded and read again. Only the first mount can adopt; a later
// document switch reads fresh. A read whose session is still being read is
// adopted too, but counts as fetched only once that is known to be the
// session this tab accepts: until then it may be another account's page.
export function usePageOpenDocument(
  documentId: string,
  context: DocumentQueryContext,
) {
  const queryClient = useQueryClient();
  const queryKey = documentQueryKey(documentId, context);
  const queryHash = hashKey(queryKey);
  const claimRef = useRef<{
    queryHash: string;
    queryKey: typeof queryKey;
    adoption: PageOpenReadAdoption;
    read: PageOpenRead | null;
  } | null>(null);
  if (claimRef.current?.queryHash !== queryHash) {
    claimRef.current =
      claimRef.current === null
        ? { queryHash, queryKey, ...claimPageOpenRead(queryClient, queryKey) }
        : { queryHash, queryKey, adoption: "none", read: null };
  }
  const claim = claimRef.current;
  const { adoption } = claim;
  // Re-renders when the session changes; a read sent as someone else is
  // dropped (and read again) before this runs.
  const readIdentityStatus = () =>
    claim.read ? sessionReadIdentityStatus(claim.read.identity) : "none";
  useSyncExternalStore(
    subscribeSessionReadIdentity,
    readIdentityStatus,
    readIdentityStatus,
  );
  const awaitingSession = isAwaitingSession(claim.read);
  const cachedDocument = queryClient.getQueryData<Document>(queryKey);
  const query = useDocument(documentId, context, {
    enabled: !(
      cachedDocument && isDocumentCreationPending(queryClient, cachedDocument)
    ),
    // The editor holds its skeleton until this read lands, even over a cached
    // document, so the read never waits on other reads in a batch.
    batchRefetches: false,
    ...(adoption === "fresh" ? { refetchOnMount: false } : {}),
  });
  // Runs after the query's own subscription, so from here on sync reaches
  // this read as a mounted query.
  useEffect(() => {
    if (claim.read) {
      releasePageOpenRead(queryClient, claim.queryKey, claim.read);
    }
  }, [claim, queryClient]);
  // Leaving the page ends its open: work still waiting on the session for it,
  // such as its comment and suggestion reads, is not run.
  useEffect(
    () => () => endPageOpen(queryClient, documentId),
    [documentId, queryClient],
  );
  // A read dropped as not this session's counts once it has been read again.
  const readAgain = claim.read?.readAgain ?? "no";
  return {
    query,
    fetchedForThisOpen:
      !awaitingSession &&
      (query.isFetchedAfterMount ||
        (readAgain === "no" ? adoption === "fresh" : readAgain === "landed")),
    // The open's own reads, draft included, already started elsewhere.
    readsStartedEarly: adoption !== "none",
  };
}

export function startPageOpenDocumentReads(
  queryClient: QueryClient,
  documentId: string,
  context: DocumentQueryContext = {},
  {
    fromLoad = false,
    databaseViewId = null,
    reviewReads = true,
  }: {
    // A load's own open, whose read the document head may already have sent.
    fromLoad?: boolean;
    // The collection view the opened address names, if any.
    databaseViewId?: string | null;
    // Off for a read ahead of a row that may never open: its comment and
    // suggestion reads wait for the row's own open.
    reviewReads?: boolean;
  } = {},
) {
  trackDocumentReadFailures(queryClient);
  const queryKey = documentQueryKey(documentId, context);
  const cached = queryClient.getQueryData<Document>(queryKey);
  if (cached && isDocumentCreationPending(queryClient, cached)) return;
  const widgetBridgeActive = isEmbedMcpChatBridgeActive();
  const readsDraft =
    !widgetBridgeActive && previewDocumentDraftIsRead(queryClient, cached);
  // One request answers the page, its draft and, for a collection's page, the
  // reads its table sends first, so none of them holds the page back on its
  // own. Each read takes that answer once: a refetch through any of their keys
  // sends its own request rather than replaying this one.
  let pageRead: Promise<PageOpenReadAnswer> | null = null;
  // A chat widget's ticket may call only the reads its connector lists, and
  // get-page-open-read isn't one of them, so a widget reads the page alone.
  const widgetHost = widgetBridgeActive || isOpenAiMcpAppHost();
  if (reviewReads && !widgetHost) prefetchCollabState(documentId);
  // The page query's own signal, so a page read it drops is cancelled.
  const sendPageRead = (signal?: AbortSignal): Promise<PageOpenReadAnswer> =>
    widgetHost
      ? callAction<PageOpenReadAnswer["document"]>(
          "get-document",
          {
            ...documentReadParams(documentId, context),
            ...(readsDraft ? { includePreviewDraft: true } : {}),
          },
          { method: "GET", ...(signal ? { signal } : {}) },
        ).then((document) => ({ document }))
      : callAction<PageOpenReadAnswer>(
          "get-page-open-read",
          {
            ...documentReadParams(documentId, context),
            ...(databaseViewId ? { databaseViewId } : {}),
            ...(readsDraft ? { includePreviewDraft: true } : {}),
          },
          { method: "GET", ...(signal ? { signal } : {}) },
        );
  // The load's head script may already have sent this read; a failed or
  // stalled one is sent again here, so its error comes from the app's own
  // request. Its age counts from when the script sent it.
  const startupRead = fromLoad
    ? takeStartupPageRead(documentId, context)
    : null;
  const startedAt = startupRead?.startedAt;
  // Who these reads go out as. Each is shown only once that is known to be
  // the session this tab accepts, wherever it was started from.
  const identity = startupRead?.identity ?? sessionReadIdentity();
  const readPage = (signal?: AbortSignal) =>
    (pageRead ??= startupRead
      ? readFromStartupPageRead(startupRead, (ownSignal) =>
          sendPageRead(signal ? abortedByEither(signal, ownSignal) : ownSignal),
        )
      : sendPageRead(signal));
  let documentTaken = false;
  let owner: PageOpenReadOwner | undefined;
  // An answer older than a change sync made to its key since the server read
  // it lands, and is then read again by whatever watches the key. A fetch
  // cancelled or replaced meanwhile lands nothing, so it marks nothing.
  const landsChanged = (
    key: QueryKey,
    syncCursor: string | undefined,
    fetchSignal: AbortSignal,
  ): void => {
    if (!owner || fetchSignal.aborted) return;
    owner.answeredAt(syncCursor);
    if (owner.invalidatedWhileOut(key)) {
      invalidatePageOpenReadOnLanding(queryClient, key);
    }
  };
  const documentReadStarted = startPageOpenRead(
    queryClient,
    documentId,
    {
      queryKey,
      queryFn: ({ signal }) => {
        if (documentTaken) {
          return callAction<Document>(
            "get-document",
            documentReadParams(documentId, context),
            { method: "GET", signal },
          );
        }
        documentTaken = true;
        const readOwner = pageOpenReadOwner(
          queryClient,
          queryKey,
          signal,
          identity,
          startedAt,
        );
        owner = readOwner;
        return readPage(signal)
          .then(({ document, collection, syncCursor }) => {
            landsChanged(queryKey, syncCursor, signal);
            if (collection) {
              seedPageOpenCollection(queryClient, documentId, collection, {
                owner: readOwner,
                syncCursor,
              });
            }
            const { previewDraft: _previewDraft, ...page } = document;
            return page;
          })
          .finally(readOwner.finished);
      },
      retry: false,
    },
    { identity, ...(startedAt === undefined ? {} : { startedAt }) },
  );
  if (widgetBridgeActive) return;
  if (readsDraft) {
    const draftRead = previewDocumentDraftReadOptions(
      documentId,
      cached?.createdAt,
    );
    let draftTaken = !documentReadStarted;
    startPageOpenRead(
      queryClient,
      documentId,
      {
        ...draftRead,
        queryFn: (context) => {
          if (draftTaken) return draftRead.queryFn(context);
          draftTaken = true;
          // A server without the combined answer, or a page read that failed,
          // leaves the draft to its own request.
          return readPage().then(
            (read) => {
              if (read.document.previewDraft === undefined) {
                return draftRead.queryFn(context);
              }
              landsChanged(draftRead.queryKey, read.syncCursor, context.signal);
              return read.document.previewDraft;
            },
            () => draftRead.queryFn(context),
          );
        },
      },
      { identity, ...(startedAt === undefined ? {} : { startedAt }) },
    );
  }
  if (!reviewReads) return;
  // The review reads are not tracked as this open's reads, so one sent as
  // someone else could not be dropped: they start once the session this tab
  // accepts is the one the page read was sent as.
  const startReviewReads = () => {
    const known = queryClient.getQueryData<Document>(queryKey) ?? cached;
    if (known?.source?.mode !== "local-files") {
      startPageOpenReviewReads(queryClient, documentId);
    }
  };
  whenReadIdentityCurrent(queryClient, identity, startReviewReads, {
    documentId,
  });
}

// Open comments and suggestions hold the review margin open beside the page,
// so their reads start with the page read rather than after it lands. A page
// known to come from a local file has neither, so its open skips them.
export function startPageOpenReviewReads(
  queryClient: QueryClient,
  documentId: string,
) {
  const reads = [
    ["list-comments", { documentId }],
    [
      "list-resource-suggestions",
      { resourceType: "document", resourceId: documentId },
    ],
  ] as const;
  for (const [actionName, params] of reads) {
    void queryClient.prefetchQuery({
      queryKey: ["action", actionName, params],
      queryFn: ({ signal }) =>
        callAction(actionName, params, { method: "GET", signal }),
      retry: false,
    });
  }
}

export function startPageOpenCompanionReads(
  queryClient: QueryClient,
  documentId: string,
  knownDocument: Document | undefined,
  readsStartedEarly: boolean,
) {
  if (readsStartedEarly) return;
  if (isEmbedMcpChatBridgeActive()) return;
  startPreviewDocumentDraftRead(queryClient, documentId, knownDocument);
  if (knownDocument?.source?.mode !== "local-files") {
    whenReadIdentityCurrent(
      queryClient,
      sessionReadIdentity(),
      () => startPageOpenReviewReads(queryClient, documentId),
      { documentId },
    );
  }
}

export interface PreviewDocumentDraftRecord {
  documentId: string;
  title: string;
  content: string;
  baseDocumentUpdatedAt: string | null;
  baseContentHash?: string | null;
  loadedContentWasEmpty: number;
  deferredReason: string | null;
  editorSessionId: string | null;
  editGeneration: number | null;
  version: number;
  updatedAt: string;
}

// `editable: false` means the reader cannot edit the page, so it has no
// private draft to recover; it is not the same answer as `draft: null`.
export interface PreviewDocumentDraftResponse {
  draft: PreviewDocumentDraftRecord | null;
  editable: boolean;
}

function previewDocumentDraftReadOptions(
  documentId: string,
  createdAt?: string | null,
) {
  return {
    queryKey: ["action", "get-preview-document-draft", { documentId }] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      callAction<PreviewDocumentDraftResponse>(
        "get-preview-document-draft",
        { documentId },
        { method: "GET", signal },
      ),
    // A 403/404 for a row this young is one this connection cannot see yet
    // rather than a refusal, so ride it out. Once the row is past its settling
    // window a 403 is a real authorization answer and stays terminal.
    ...documentScopedReadRetryOptions(isWithinCreateSettlingWindow(createdAt)),
  };
}

export function usePreviewDocumentDraft(
  documentId: string,
  options: { enabled?: boolean; createdAt?: string | null } = {},
) {
  return useQuery({
    ...previewDocumentDraftReadOptions(documentId, options.createdAt),
    // The caller gates this off while it knows creation is pending.
    enabled: options.enabled !== false,
  });
}

// A page that is known not to need recovery skips the draft read, as does the
// ChatGPT widget, which never recovers drafts.
function previewDocumentDraftIsRead(
  queryClient: QueryClient,
  known?: Document,
) {
  if (isOpenAiMcpAppHost()) return false;
  return !(
    known &&
    (isDocumentCreationPending(queryClient, known) ||
      isDocumentCreationConfirmed(queryClient, known) ||
      known.canEdit === false ||
      known.source?.mode === "local-files")
  );
}

// Starts the draft read that page recovery verifies, alongside the document
// read instead of after it.
export function startPreviewDocumentDraftRead(
  queryClient: QueryClient,
  documentId: string,
  known?: Document,
) {
  if (!previewDocumentDraftIsRead(queryClient, known)) return;
  startPageOpenRead(
    queryClient,
    documentId,
    previewDocumentDraftReadOptions(documentId, known?.createdAt),
  );
}

// Resolves once the current user's draft has been read for this page open:
// the open's own read when it is still usable, otherwise one fresh read.
// Rejects when that read fails or says the page is no longer editable.
export async function ensurePreviewDocumentDraftRead(
  queryClient: QueryClient,
  documentId: string,
  createdAt?: string | null,
) {
  const options = previewDocumentDraftReadOptions(documentId, createdAt);
  const result =
    adoptPageOpenRead(queryClient, options.queryKey) === "fresh"
      ? queryClient.getQueryData<PreviewDocumentDraftResponse>(options.queryKey)
      : await queryClient.fetchQuery({ ...options, staleTime: 0 });
  if (result?.editable === false) {
    throw new Error("The page is no longer editable by this user.");
  }
}

export function useUpdatePreviewDocumentDraft() {
  const queryClient = useQueryClient();
  return useActionMutation<
    {
      status: "saved" | "deleted" | "conflict" | "superseded";
      draft: PreviewDocumentDraftRecord | null;
    },
    | {
        operation: "upsert";
        documentId: string;
        expectedVersion: number | null;
        draft: {
          title: string;
          content: string;
          baseDocumentUpdatedAt: string | null;
          baseContentHash: string | null;
          loadedContentWasEmpty: boolean;
          deferredReason: "hydration" | "conflict" | null;
          editorSessionId?: string;
          editGeneration?: number;
        };
      }
    | {
        operation: "delete";
        documentId: string;
        expectedVersion: number;
        expectedTitle: string;
        expectedContent: string;
        expectedEditorSessionId?: string;
        expectedEditGeneration?: number;
      }
  >("update-preview-document-draft", {
    skipActionQueryInvalidation: true,
    errorNotification: "caller",
    // This tab's own draft writes never come back through sync.
    onMutate: (variables) => {
      spoilPageOpenReads(queryClient, variables.documentId);
    },
    onSettled: (_data, _error, variables) => {
      spoilPageOpenReads(queryClient, variables.documentId);
    },
  });
}

export function useResolvePreviewDocumentDraft() {
  return useContentActionMutation<
    {
      status: "resolved" | "document_conflict";
      choice?: "keep_mine" | "use_saved" | "save_separately";
      document?: Document;
      createdDocumentId?: string;
      urlPath?: string;
    },
    {
      choice: "keep_mine" | "use_saved" | "save_separately" | "automatic";
      documentId: string;
      expectedDraftVersion: number;
      expectedDraftTitle: string;
      expectedDraftContent: string;
      expectedDocumentUpdatedAt?: string;
    }
  >("resolve-preview-document-draft", {
    invalidates: (result, { documentId }) => [
      documentScopedQueryFilter(documentId),
      ...(result.choice === "keep_mine"
        ? [
            contentNavigationBranchFilter({ documentIds: [documentId] }),
            contentNavigationContextFilter([documentId]),
            ["action", "get-content-recent"],
            ["action", "list-documents"],
          ]
        : []),
      ...(result.createdDocumentId
        ? [
            contentNavigationBranchFilter({ parentIds: [null] }),
            ["action", "list-documents"],
          ]
        : []),
    ],
  });
}

export function useCreateDocument() {
  const queryClient = useQueryClient();
  return useActionMutation<DocumentCreateResult, DocumentCreateRequest>(
    "create-document",
    {
      skipActionQueryInvalidation: true,
      onSuccess: (created, variables) => {
        // Before the reread below starts, so that reread can settle the row.
        confirmCreatedFilesRow(queryClient, created.id);
        if (variables.id && variables.id !== created.id) {
          removeCreatedFilesRows(queryClient, [variables.id]);
        }
        invalidateContentQueries(queryClient, [
          ...contentPlacementTargets(queryClient, {
            documentIds: [created.id],
            parentIds: [created.parentId ?? null],
            databaseId: created.parentId
              ? undefined
              : contentSpaceFilesDatabaseId(queryClient, created.spaceId),
          }),
          ...SEARCH_QUERY_KEYS,
        ]);
      },
    },
  );
}

const DOCUMENT_UPDATE_MUTATION_KEY = ["content", "update-document"];
const recentSaveRecoveries = new WeakMap<QueryClient, () => void>();

function recoverRecentAfterDocumentSaves(queryClient: QueryClient) {
  if (recentSaveRecoveries.has(queryClient)) return;
  let reading = false;
  const stopRecovery = () => {
    recentSaveRecoveries.get(queryClient)?.();
    recentSaveRecoveries.delete(queryClient);
  };
  const reconcile = () => {
    if (reading) return;
    if (
      queryClient.isMutating({
        mutationKey: DOCUMENT_UPDATE_MUTATION_KEY,
        predicate: (mutation) => {
          const pending = mutation.state.variables as
            | DocumentUpdateRequestWithCas
            | undefined;
          return pending?.title !== undefined || pending?.icon !== undefined;
        },
      }) > 0
    )
      return;
    reading = true;
    const refresh = queryClient.invalidateQueries(
      { queryKey: ["action", "get-content-recent"] },
      { throwOnError: true },
    );
    const reads = queryClient
      .getQueryCache()
      .findAll({ queryKey: ["action", "get-content-recent"], type: "active" })
      .map((query) => query.promise);
    void Promise.all([refresh, ...reads]).then(
      stopRecovery,
      (error: unknown) => {
        reading = false;
        if (isCancelledError(error)) reconcile();
        else stopRecovery();
      },
    );
  };
  recentSaveRecoveries.set(
    queryClient,
    // Mutation statuses change after onSettled, including simultaneous failures.
    queryClient.getMutationCache().subscribe(reconcile),
  );
  reconcile();
}

export function useUpdateDocument(options?: { saveOrigin?: "recovery" }) {
  const queryClient = useQueryClient();
  const t = useT();
  const restoreContentDatabase = useRestoreContentDatabase();
  const updateSidebarState = useActionMutation("update-content-sidebar-state", {
    skipActionQueryInvalidation: true,
  });
  return useActionMutation<DocumentUpdateResult, DocumentUpdateRequestWithCas>(
    "update-document",
    {
      mutationKey: DOCUMENT_UPDATE_MUTATION_KEY,
      headers: (payload) =>
        contentSaveTelemetryHeaders(payload, options?.saveOrigin),
      skipActionQueryInvalidation: true,
      onMutate: async (variables) => {
        // This tab's own saves never come back through sync.
        spoilPageOpenReads(queryClient, variables.id);
        const documentFilter = documentQueryFilter(variables.id);
        await queryClient.cancelQueries(documentFilter);
        const optimisticPatch: Partial<Document> = {
          ...(variables.title !== undefined ? { title: variables.title } : {}),
          ...(variables.icon !== undefined ? { icon: variables.icon } : {}),
          ...(variables.isFavorite !== undefined
            ? { isFavorite: variables.isFavorite }
            : {}),
        };
        if (Object.keys(optimisticPatch).length === 0) return undefined;

        const databaseFilter = {
          queryKey: ["action", "get-content-database"],
        } as const;
        const databasePageFilter = contentDatabaseItemsContainingDocumentFilter(
          variables.id,
        );
        const contentSpacesFilter = {
          queryKey: ["action", "list-content-spaces"],
        } as const;
        const personalViewFilter = {
          queryKey: ["action", "get-content-database-personal-view"],
        } as const;
        const recentFilter = {
          queryKey: ["action", "get-content-recent"],
        } as const;
        const documentSpaceId = currentDocumentSpaceId(
          queryClient,
          variables.id,
        );
        const sidebarStateEntry = currentContentSidebarState(
          queryClient,
          documentSpaceId,
        );
        const sidebarStateKey = sidebarStateEntry?.[0];
        await Promise.all([
          queryClient.cancelQueries({ queryKey: LIST_DOCUMENTS_QUERY_KEY }),
          queryClient.cancelQueries(databaseFilter),
          queryClient.cancelQueries(databasePageFilter),
          queryClient.cancelQueries(contentSpacesFilter),
          queryClient.cancelQueries(personalViewFilter),
          queryClient.cancelQueries(recentFilter),
        ]);

        const previous: Array<[readonly unknown[], unknown]> = [
          ...queryClient.getQueriesData(documentFilter),
          [
            LIST_DOCUMENTS_QUERY_KEY,
            queryClient.getQueryData(LIST_DOCUMENTS_QUERY_KEY),
          ],
          ...queryClient.getQueriesData<ContentDatabaseResponse>(
            databaseFilter,
          ),
          ...queryClient.getQueriesData<ContentDatabaseItemsPageResponse>(
            databasePageFilter,
          ),
          ...queryClient.getQueriesData(contentSpacesFilter),
          ...queryClient.getQueriesData(personalViewFilter),
          ...(sidebarStateKey
            ? [
                [
                  sidebarStateKey,
                  queryClient.getQueryData(sidebarStateKey),
                ] as [readonly unknown[], unknown],
              ]
            : []),
        ];

        const sidebarState = sidebarStateEntry?.[1];
        const sidebarSpaceId = sidebarStateKey?.[2].spaceId;
        const nextSidebarState =
          variables.isFavorite === true &&
          sidebarState?.state?.sections.pinned.visible &&
          !sidebarState.state.sections.pinned.expanded
            ? {
                version: 2 as const,
                ...(typeof sidebarSpaceId === "string"
                  ? { spaceId: sidebarSpaceId }
                  : {}),
                sections: {
                  ...sidebarState.state.sections,
                  pinned: {
                    ...sidebarState.state.sections.pinned,
                    expanded: true,
                  },
                },
              }
            : undefined;
        if (nextSidebarState && sidebarStateKey)
          queryClient.setQueryData(sidebarStateKey, {
            state: nextSidebarState,
          });

        // The first pin creates the Favorites collection, so there is none to
        // draw it into yet, and a pin made while the list still loads has none
        // either: Pinned draws these from `useFirstPins`.
        const createsFavorites =
          variables.isFavorite === true &&
          !favoritesCollectionExists(queryClient);
        let firstPin: Document | undefined;
        if (variables.isFavorite === true) {
          const document = cachedDocumentForPinned(queryClient, variables.id);
          if (document && favoritesListMissing(queryClient, documentSpaceId)) {
            // Pinned lists the pins of one space.
            firstPin = {
              ...document,
              spaceId: documentSpaceId ?? null,
              isFavorite: true,
            };
          }
          if (document) {
            for (const [
              databaseKey,
              database,
            ] of queryClient.getQueriesData<ContentDatabaseResponse>({
              queryKey: ["action", "get-content-database"],
            })) {
              if (!isFavoritesDatabaseCache(database)) continue;
              if (
                (databaseKey[2] as { contentSpaceId?: unknown } | undefined)
                  ?.contentSpaceId !== documentSpaceId
              )
                continue;
              if (
                database.items.some((item) => item.document.id === variables.id)
              )
                continue;
              const optimisticItemId = optimisticFavoriteItemId(variables.id);
              queryClient.setQueryData(databaseKey, {
                ...database,
                items: [
                  {
                    id: optimisticItemId,
                    databaseId: database.database.id,
                    position: -1,
                    properties: [],
                    document: { ...document, isFavorite: true },
                  },
                  ...database.items,
                ],
              });
              const personalKey = [
                "action",
                "get-content-database-personal-view",
                { databaseId: database.database.id },
              ] as const;
              queryClient.setQueryData<{
                databaseId: string;
                overrides:
                  | import("@shared/api").ContentDatabasePersonalViewOverrides
                  | null;
              }>(personalKey, (current) => {
                if (!current?.overrides) return current;
                const activeViewId =
                  current.overrides.activeViewId ??
                  database.database.viewConfig.activeViewId;
                return {
                  ...current,
                  overrides: applyContentPersonalNavigationPatch(
                    current.overrides,
                    {
                      sidebarOrder: {
                        operation: "prepend",
                        viewId: activeViewId,
                        itemId: optimisticItemId,
                      },
                    },
                  ),
                };
              });
            }
          }
        }

        patchDocumentCaches(queryClient, variables.id, optimisticPatch);
        const renamedContentSpace =
          variables.title !== undefined
            ? patchContentSpaceNameCaches(
                queryClient,
                variables.id,
                variables.title,
              )
            : false;

        return {
          previous,
          renamedContentSpace,
          nextSidebarState,
          sidebarStateKey,
          createsFavorites,
          firstPin,
        };
      },
      onError: (_error, variables, context) => {
        const rollback = context as
          | { previous?: Array<[readonly unknown[], unknown]> }
          | undefined;
        restoreQuerySnapshots(queryClient, rollback?.previous ?? []);
        if (variables.title !== undefined || variables.icon !== undefined)
          recoverRecentAfterDocumentSaves(queryClient);
      },
      onSettled: (_data, _error, variables) => {
        spoilPageOpenReads(queryClient, variables.id);
      },
      onSuccess: (data, variables, context) => {
        const renamedContentSpace = (
          context as { renamedContentSpace?: boolean } | undefined
        )?.renamedContentSpace;
        const nextSidebarState = (
          context as
            | {
                nextSidebarState?: {
                  version: 2;
                  sections: ContentSidebarSections;
                };
              }
            | undefined
        )?.nextSidebarState;
        const sidebarStateKey = (
          context as
            | {
                sidebarStateKey?: readonly [
                  "action",
                  "get-content-sidebar-state",
                  { spaceId: string },
                ];
              }
            | undefined
        )?.sidebarStateKey;
        const previousSidebarState = (
          context as
            | { previous?: Array<[readonly unknown[], unknown]> }
            | undefined
        )?.previous?.find(
          ([key]) => key[1] === "get-content-sidebar-state",
        )?.[1] as
          | { state?: { version: 2; sections: ContentSidebarSections } }
          | undefined;
        if (
          isDocumentUpdateConflict(data) ||
          isDocumentUpdateSuperseded(data) ||
          isDocumentUpdatePreservationRequired(data)
        ) {
          const serverDocument = data.document;
          queryClient.setQueriesData(
            documentQueryFilter(variables.id),
            (old: unknown) =>
              mergeDocumentIntoDocumentCache(old, serverDocument),
          );
          queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, (old: unknown) =>
            mergeDocumentIntoListDocumentsCache(old, serverDocument),
          );
          queryClient.setQueriesData<ContentDatabaseResponse>(
            { queryKey: ["action", "get-content-database"] },
            (current) =>
              patchDocumentWithFavoriteMembershipInDatabaseCache(
                current,
                variables.id,
                serverDocument,
              ),
          );
          queryClient.setQueriesData<ContentDatabaseItemsPageResponse>(
            contentDatabaseItemsContainingDocumentFilter(variables.id),
            (current) =>
              patchDocumentInDatabaseCache(
                current,
                variables.id,
                serverDocument,
              ),
          );
          patchDocumentCaches(queryClient, variables.id, serverDocument);
          if (renamedContentSpace) {
            patchContentSpaceNameCaches(
              queryClient,
              variables.id,
              serverDocument.title,
            );
            void queryClient.invalidateQueries({
              queryKey: ["action", "list-content-spaces"],
            });
            void queryClient.invalidateQueries({
              queryKey: ["action", "get-content-database"],
            });
          }
          void queryClient.invalidateQueries(documentQueryFilter(variables.id));
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-documents"],
          });
          void queryClient.invalidateQueries(
            contentDatabaseConstrainedQueryFilter(),
          );
          if (variables.title !== undefined) {
            invalidateContentDatabaseNavigationQueries(queryClient);
            void queryClient.invalidateQueries({
              queryKey: ["action", "get-content-recent"],
            });
            void queryClient.invalidateQueries({
              queryKey: ["action", "get-content-navigation-context"],
            });
          }
          return;
        }

        const bodyMovedElsewhere = documentUpdateMovedBody(
          data,
          variables,
          cachedDocumentBodyRevisions(queryClient, variables.id),
        );
        patchDocumentCaches(
          queryClient,
          variables.id,
          documentUpdateSuccessPatch(data, variables),
          documentUpdateSuccessPatch(data, variables, bodyMovedElsewhere),
        );
        const editedSource =
          variables.title !== undefined ||
          variables.content !== undefined ||
          variables.description !== undefined ||
          variables.icon !== undefined;
        const refreshNote =
          editedSource &&
          queryClient
            .getQueriesData<Document>(documentQueryFilter(variables.id))
            .some(([, page]) => page?.source?.githubWriteBack?.note);
        const pageReads = documentQueryFilter(variables.id);
        if (
          variables.content !== undefined &&
          queryClient.isFetching(pageReads) > 0
        ) {
          // A read still out may have left the server before this body did.
          // Landing later, it would put the older body back over the saved one.
          void queryClient
            .cancelQueries(pageReads)
            .then(() => queryClient.invalidateQueries(pageReads));
        } else if (
          bodyMovedElsewhere ||
          refreshNote ||
          isDocumentUpdateDisplacedPreserved(data)
        ) {
          void queryClient.invalidateQueries(pageReads);
        }
        if (editedSource) {
          void queryClient.invalidateQueries({
            predicate: ({ queryKey, state }) => {
              if (
                queryKey[0] !== "action" ||
                (queryKey[1] !== "get-content-database" &&
                  queryKey[1] !== "query-content-database-items")
              )
                return false;
              const rows = state.data as
                | Partial<ContentDatabaseResponse>
                | ContentDatabaseNavigationPageResponse
                | undefined;
              return (
                rows?.items?.some(
                  (item) =>
                    "document" in item &&
                    item.document.id === variables.id &&
                    !!item.document.source?.githubWriteBack?.note,
                ) === true
              );
            },
          });
        }
        if (variables.title !== undefined) {
          invalidateContentQueries(queryClient, [
            contentDatabaseConstrainedQueryFilter(),
            contentDatabaseExcerptContainingDocumentFilter(variables.id),
            ...contentRowTargets(queryClient, [variables.id]),
            ...SEARCH_QUERY_KEYS,
          ]);
        }
        if (renamedContentSpace) {
          patchContentSpaceNameCaches(queryClient, variables.id, data.title);
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-content-spaces"],
          });
          void queryClient.invalidateQueries({
            queryKey: ["action", "get-content-database"],
          });
        }
        const firstPin = (context as { firstPin?: Document } | undefined)
          ?.firstPin;
        if (variables.isFavorite === true && firstPin) {
          firstPinAnswers.set(firstPin, Date.now());
          // Pinned keeps the pin until a Favorites read from after this answer
          // lists it, so a first read still loading from before it starts
          // again.
          const favorites = favoritesDatabaseIds(queryClient);
          void queryClient
            .cancelQueries({
              queryKey: ["action", "get-content-database"],
              predicate: (query) =>
                query.state.data === undefined &&
                isFavoritesListKey(query.queryKey, favorites),
            })
            .then(() =>
              queryClient.invalidateQueries({
                queryKey: ["action", "get-content-database"],
              }),
            );
        }
        if (variables.isFavorite !== undefined) {
          invalidateContentQueries(queryClient, [
            contentNavigationBranchFilter({ documentIds: [variables.id] }),
            // The spaces list names the Favorites collection a first pin made.
            ...((context as { createsFavorites?: boolean } | undefined)
              ?.createsFavorites
              ? [["action", "list-content-spaces"]]
              : []),
          ]);
          void queryClient.invalidateQueries({
            queryKey: ["action", "get-content-database"],
          });
          void queryClient.invalidateQueries({
            queryKey: ["action", "get-content-database-personal-view"],
          });
          if (nextSidebarState && sidebarStateKey)
            void updateSidebarState
              .mutateAsync({
                version: 2,
                spaceId: sidebarStateKey[2].spaceId,
                sectionsPatch: { pinned: { expanded: true } },
              })
              .then(
                (saved) => queryClient.setQueryData(sidebarStateKey, saved),
                () =>
                  queryClient.invalidateQueries({
                    queryKey: ["action", "get-content-sidebar-state"],
                  }),
              );
          if (
            variables.isFavorite === true &&
            previousSidebarState?.state?.sections.pinned.visible === false
          ) {
            toast(t("sidebar.pinned"), {
              action: {
                label: t("editor.properties.show"),
                onClick: () => {
                  if (!sidebarStateKey) {
                    toast.error(t("sidebar.failedSaveSidebarState"));
                    return;
                  }
                  const current = queryClient.getQueryData<{
                    state?: {
                      version: 2;
                      sections: ContentSidebarSections;
                    };
                  }>(sidebarStateKey);
                  if (!current?.state) {
                    toast.error(t("sidebar.failedSaveSidebarState"));
                    void queryClient.invalidateQueries({
                      queryKey: ["action", "get-content-sidebar-state"],
                    });
                    return;
                  }
                  const next = {
                    version: 2 as const,
                    spaceId: sidebarStateKey[2].spaceId,
                    sections: {
                      ...current.state.sections,
                      pinned: {
                        ...current.state.sections.pinned,
                        visible: true,
                        expanded: true,
                      },
                    },
                  };
                  queryClient.setQueryData(sidebarStateKey, { state: next });
                  void updateSidebarState
                    .mutateAsync({
                      version: 2,
                      spaceId: sidebarStateKey[2].spaceId,
                      sectionsPatch: {
                        pinned: { visible: true, expanded: true },
                      },
                    })
                    .then(
                      (saved) =>
                        queryClient.setQueryData(sidebarStateKey, saved),
                      () => {
                        queryClient.setQueryData(sidebarStateKey, current);
                        toast.error(t("sidebar.failedSaveSidebarState"));
                      },
                    );
                },
              },
            });
          }
        }

        if (data.softDeletedDatabaseIds.length > 0) {
          void queryClient.invalidateQueries({
            queryKey: ["action", "get-content-database"],
          });
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-trashed-content-databases"],
          });
          const databaseIds = data.softDeletedDatabaseIds;
          toast("Collection deleted", {
            action: {
              label: "Undo",
              onClick: () => {
                void Promise.all(
                  databaseIds.map((databaseId) =>
                    restoreContentDatabase.mutateAsync({ databaseId }),
                  ),
                ).catch((err) => {
                  toast.error("Failed to restore collection", {
                    description:
                      err instanceof Error
                        ? err.message
                        : "Something went wrong",
                  });
                });
              },
            },
          });
        }
      },
    },
  );
}

const TRASH_LIST_QUERY_KEYS: readonly ContentQueryTarget[] = [
  ["action", "list-trashed-documents"],
  ["action", "list-trashed-content-databases"],
  ["action", "list-content-trash"],
];

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useContentActionMutation<
    {
      success: boolean;
      deleted: number;
      removed?: number;
      activeTargetDeleted?: boolean;
      navigationPath?: string | null;
    },
    { id: string; databaseDocumentId?: string; activeDocumentId?: string }
  >("delete-document", {
    mutationKey: DELETE_DOCUMENT_MUTATION_KEY,
    onSuccess: (data, variables) => {
      // Taking a page out of Favorites deletes nothing; the page stays.
      if (data.deleted > 0) {
        forgetCreatedFilesRows(queryClient, [variables.id]);
        removeTrashedFromCachedRecent(queryClient, {
          documentIds: [variables.id],
        });
      }
    },
    onSettled: (data, _error, variables) => {
      if (data && data.deleted > 0) {
        removeTrashedPagesFromCachedCollections(queryClient, [variables.id]);
      }
    },
    invalidates: (_data, variables) => [
      ...contentPlacementTargets(queryClient, { documentIds: [variables.id] }),
      contentDatabaseItemsContainingDocumentFilter(variables.id),
      documentQueryFilter(variables.id),
      ["action", "list-documents"],
      ["action", "get-content-database"],
      ["action", "list-content-spaces"],
      ["action", "get-content-recent"],
      ...SEARCH_QUERY_KEYS,
      ...TRASH_LIST_QUERY_KEYS,
    ],
  });
}

export function useRollbackCreatedSlashDocument() {
  const queryClient = useQueryClient();
  return useContentActionMutation<
    {
      success: boolean;
      id: string;
      disposition: "trashed" | "absent";
      deletedIds: string[];
    },
    { id: string; parentId: string }
  >("rollback-created-slash-document", {
    onSuccess: (_result, { id }) => removeCreatedFilesRows(queryClient, [id]),
    invalidates: (_result, { id, parentId }) => [
      ...contentPlacementTargets(queryClient, {
        documentIds: [id],
        parentIds: [parentId],
      }),
      documentQueryFilter(id),
      ["action", "list-documents"],
      ["action", "get-content-database"],
      ...TRASH_LIST_QUERY_KEYS,
    ],
  });
}

export function useImportContent() {
  const queryClient = useQueryClient();
  return useContentActionMutation<ImportContentResult, ImportContentArgs>(
    "import-content",
    {
      invalidates: (result, { parentId }) =>
        result.dryRun
          ? []
          : [
              ...contentPlacementTargets(queryClient, {
                documentIds: result.pages.flatMap((page) =>
                  page.id ? [page.id] : [],
                ),
                parentIds: [parentId ?? null],
              }),
              ["action", "list-documents"],
              ...SEARCH_QUERY_KEYS,
            ],
    },
  );
}

export function useUndoContentImport() {
  const queryClient = useQueryClient();
  return useContentActionMutation<
    UndoContentImportResult,
    { importId: string }
  >("undo-content-import", {
    invalidates: ({ trashedIds }) => [
      ...contentPlacementTargets(queryClient, { documentIds: trashedIds }),
      ...trashedIds.map((id) => documentQueryFilter(id)),
      ["action", "list-documents"],
      ...SEARCH_QUERY_KEYS,
      ...TRASH_LIST_QUERY_KEYS,
    ],
  });
}

export function useTrashedDocuments(options?: { enabled?: boolean }) {
  return useActionQuery<ListTrashedDocumentsResponse>(
    "list-trashed-documents",
    {},
    { enabled: options?.enabled !== false },
  );
}

/** A restored page returns to a parent the client does not know, so every mounted branch refreshes. */
export function restoredDocumentTargets(
  documentId: string,
): ContentQueryTarget[] {
  return [
    contentDatabaseNavigationQueryFilter(),
    contentNavigationContextFilter([documentId]),
    documentScopedQueryFilter(documentId),
    contentDatabaseConstrainedQueryFilter(),
    ["action", "list-documents"],
    ["action", "get-content-database"],
    ["action", "get-content-recent"],
    ...SEARCH_QUERY_KEYS,
    ...TRASH_LIST_QUERY_KEYS,
  ];
}

export function useRestoreDocument() {
  return useContentActionMutation<
    { success: boolean; restored: number; documentId: string },
    { id: string }
  >("restore-document", {
    invalidates: (_data, { id }) => restoredDocumentTargets(id),
  });
}

export function usePermanentlyDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation<
    { success: boolean; deleted: number },
    Error,
    { id: string }
  >({
    mutationFn: async ({ id }) => {
      const plan = await callAction<ContentTrashPurgePlanResponse>(
        "plan-content-trash-purge",
        { mode: "selection", documentIds: [id] },
      );
      return callAction<{ success: boolean; deleted: number }>(
        "permanently-delete-document",
        { id, planId: plan.planId, scopeToken: plan.scopeToken },
      );
    },
    onSuccess: (_data, { id }) => {
      invalidateContentQueries(queryClient, [
        documentScopedQueryFilter(id),
        ["action", "list-documents"],
        ...TRASH_LIST_QUERY_KEYS,
      ]);
    },
  });
}

/**
 * Puts a moved page under its new parent in the cached paths through it, so
 * the open page's path doesn't draw it back under the parent it left before
 * the move's reread of the path lands.
 */
function moveDocumentInCachedPaths(
  queryClient: QueryClient,
  documentId: string,
  parentId: string | null,
) {
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: ["action", "get-content-navigation-context"] })) {
    const data = query.state.data as
      | { path?: Array<{ id?: string; parentId?: string | null }> }
      | undefined;
    if (
      !data?.path?.some(
        (entry) => entry.id === documentId && entry.parentId !== parentId,
      )
    )
      continue;
    const stale = query.state.isInvalidated;
    queryClient.setQueryData(
      query.queryKey,
      {
        ...data,
        path: data.path.map((entry) =>
          entry.id === documentId ? { ...entry, parentId } : entry,
        ),
      },
      { updatedAt: query.state.dataUpdatedAt },
    );
    if (stale) query.invalidate();
  }
}

export function cachedPathParentId(
  queryClient: QueryClient,
  activeDocumentId: string,
  documentId: string,
): string | null | undefined {
  return queryClient
    .getQueryData<ContentNavigationContext>([
      "action",
      "get-content-navigation-context",
      { id: activeDocumentId },
    ])
    ?.path.find((entry) => entry.id === documentId)?.parentId;
}

export function useMoveDocument() {
  const queryClient = useQueryClient();
  return useContentActionMutation<
    Document,
    DocumentMoveRequest & { id: string }
  >("move-document", {
    mutationKey: MOVE_DOCUMENT_MUTATION_KEY,
    // The Files tree draws the page under its new parent while the move is
    // pending (`usePendingMoves`); a move without a new parent stays put.
    onMutate: (variables): MoveDocumentContext => {
      if (variables.parentId === undefined) return {};
      const databaseId = variables.spaceId
        ? contentSpaceFilesDatabaseId(queryClient, variables.spaceId)
        : undefined;
      if (variables.spaceId && !databaseId) return {};
      const move = filesRowMove(queryClient, {
        documentId: variables.id,
        parentId: variables.parentId ?? null,
        databaseId,
      });
      return move ? { move } : {};
    },
    // Before the reread starts, so a read the move didn't wait for can't take
    // the page out of its new branch.
    onSuccess: (_data, variables, context) => {
      const move = (context as MoveDocumentContext | undefined)?.move;
      if (move) keepMovedFilesRow(queryClient, move);
      else forgetCreatedFilesRows(queryClient, [variables.id]);
    },
    // After the reread starts, so it still finds the branches that listed the
    // page; the tree then keeps the page in place until the reread lands.
    onSettled: (_data, error, _variables, context) => {
      const move = (context as MoveDocumentContext | undefined)?.move;
      if (error || !move) return;
      moveCachedFilesRow(queryClient, move);
      moveDocumentInCachedPaths(queryClient, move.documentId, move.parentId);
    },
    invalidates: (_data, variables) => [
      ...contentPlacementTargets(queryClient, {
        documentIds: [variables.id],
        parentIds: variables.parentId === undefined ? [] : [variables.parentId],
        databaseId: variables.spaceId
          ? contentSpaceFilesDatabaseId(queryClient, variables.spaceId)
          : undefined,
      }),
      documentQueryFilter(variables.id),
      contentFilesCollectionFilter(),
      ["action", "list-documents"],
      ...SEARCH_QUERY_KEYS,
      ...(variables.spaceId
        ? [
            ["action", "get-content-database"],
            ["action", "get-content-recent"],
          ]
        : []),
    ],
  });
}

export function buildDocumentTree(
  documents: Document[] | undefined | null,
): DocumentTreeNode[] {
  if (!Array.isArray(documents)) return [];
  const map = new Map<string, DocumentTreeNode>();
  const orderedDocuments: Document[] = [];
  const roots: DocumentTreeNode[] = [];

  for (const doc of documents) {
    if (map.has(doc.id)) continue;
    map.set(doc.id, { ...doc, children: [] });
    orderedDocuments.push(doc);
  }

  const parentById = new Map(
    orderedDocuments.map((doc) => [doc.id, doc.parentId]),
  );

  function hasParentCycle(doc: Document) {
    const seen = new Set([doc.id]);
    let parentId = doc.parentId;
    while (parentId && map.has(parentId)) {
      if (seen.has(parentId)) return true;
      seen.add(parentId);
      parentId = parentById.get(parentId) ?? null;
    }
    return false;
  }

  for (const doc of orderedDocuments) {
    const node = map.get(doc.id)!;
    if (
      doc.parentId &&
      map.has(doc.parentId) &&
      doc.parentId !== doc.id &&
      !hasParentCycle(doc)
    ) {
      map.get(doc.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortChildren = (nodes: DocumentTreeNode[]) => {
    nodes.sort((a, b) => a.position - b.position);
    for (const node of nodes) sortChildren(node.children);
  };
  sortChildren(roots);

  return roots;
}

export function filterDocumentTreeDocuments(
  documents: Document[] | undefined | null,
): Document[] {
  if (!Array.isArray(documents)) return [];

  const byId = new Map(documents.map((doc) => [doc.id, doc]));
  const hiddenIds = new Set<string>();

  function isDatabaseContainedDocument(doc: Document) {
    if (doc.databaseMembership) {
      hiddenIds.add(doc.id);
      return true;
    }
    if (hiddenIds.has(doc.id)) return true;

    const seen = new Set([doc.id]);
    let parentId = doc.parentId;

    while (parentId && byId.has(parentId)) {
      if (seen.has(parentId)) return false;
      seen.add(parentId);

      const parent = byId.get(parentId)!;
      if (parent.databaseMembership || hiddenIds.has(parent.id)) {
        hiddenIds.add(doc.id);
        return true;
      }

      parentId = parent.parentId;
    }

    return false;
  }

  return documents.filter((doc) => !isDatabaseContainedDocument(doc));
}
function cachedOpenDocument(queryClient: QueryClient, documentId: string) {
  return queryClient
    .getQueriesData<Document>(documentQueryFilter(documentId))
    .find(([, data]) => data?.id === documentId)?.[1];
}

function cachedListedDocument(queryClient: QueryClient, documentId: string) {
  const list = queryClient.getQueryData<Document[] | DocumentListResponse>(
    LIST_DOCUMENTS_QUERY_KEY,
  );
  const documents = Array.isArray(list) ? list : list?.documents;
  return documents?.find((candidate) => candidate.id === documentId);
}

function currentDocumentSpaceId(queryClient: QueryClient, documentId: string) {
  const spaceId =
    cachedOpenDocument(queryClient, documentId)?.spaceId ??
    cachedListedDocument(queryClient, documentId)?.spaceId;
  if (spaceId) return spaceId;
  // A hosted sidebar lists pages only as Files rows: a row knows its space,
  // or the Files collection it is in does.
  const row = cachedFilesRow(queryClient, documentId);
  if (!row) return undefined;
  if (row.item.spaceId) return row.item.spaceId;
  for (const [, data] of queryClient.getQueriesData<ListContentSpacesResponse>({
    queryKey: ["action", "list-content-spaces"],
  })) {
    const space = data?.spaces.find(
      (candidate) => candidate.filesDatabaseId === row.databaseId,
    );
    if (space) return space.id;
  }
  return undefined;
}

/**
 * The page as this tab knows it, to draw it in Pinned before the server
 * answers: from the page list, the open page, or its Files row. A hosted
 * sidebar loads no page list, so a pin from the Files tree finds its row.
 */
function cachedDocumentForPinned(
  queryClient: QueryClient,
  documentId: string,
): Document | undefined {
  const listed = cachedListedDocument(queryClient, documentId);
  if (listed) return listed;
  const open = cachedOpenDocument(queryClient, documentId);
  // Pinned draws a title and icon; the body stays with the page.
  if (open) return { ...open, content: "" };
  const row = cachedFilesRow(queryClient, documentId);
  return row ? filesRowDocument(row.item) : undefined;
}

/**
 * True once a loaded spaces list shows this person's Favorites collection, or
 * shows local files, which have none. Before any list loads it is unknown, so
 * a pin then counts as a first pin and reads the spaces list again.
 */
function favoritesCollectionExists(queryClient: QueryClient) {
  const lists = queryClient
    .getQueriesData<ListContentSpacesResponse>({
      queryKey: ["action", "list-content-spaces"],
    })
    .flatMap(([, data]) => (data ? [data] : []));
  return (
    lists.length > 0 &&
    !lists.some(
      (data) => data.sourceMode === "database" && !data.favoritesDatabaseId,
    )
  );
}

/** Pinned's item for a pin its Favorites list doesn't list yet. */
export function optimisticFavoriteItemId(documentId: string) {
  return `optimistic-favorite:${documentId}`;
}

export function isOptimisticFavoriteItemId(itemId: string) {
  return itemId.startsWith("optimistic-favorite:");
}

/** The Favorites collections the hosted spaces lists name. */
function favoritesDatabaseIds(queryClient: QueryClient) {
  return new Set(
    queryClient
      .getQueriesData<ListContentSpacesResponse>({
        queryKey: ["action", "list-content-spaces"],
      })
      .flatMap(([, data]) =>
        data?.favoritesDatabaseId ? [data.favoritesDatabaseId] : [],
      ),
  );
}

function isFavoritesListKey(
  queryKey: QueryKey,
  favorites: ReadonlySet<string>,
  spaceId?: string | null,
) {
  const params = queryKey[2] as
    | { databaseId?: unknown; contentSpaceId?: unknown }
    | undefined;
  return (
    typeof params?.databaseId === "string" &&
    favorites.has(params.databaseId) &&
    (spaceId === undefined || (params.contentSpaceId ?? null) === spaceId)
  );
}

/**
 * True when Pinned has no Favorites list of `spaceId` to draw a pin into:
 * there is no collection yet, or its list hasn't loaded.
 */
function favoritesListMissing(
  queryClient: QueryClient,
  spaceId: string | null | undefined,
) {
  if (!favoritesCollectionExists(queryClient)) return true;
  const favorites = favoritesDatabaseIds(queryClient);
  return (
    favorites.size > 0 &&
    !queryClient
      .getQueriesData<ContentDatabaseResponse>({
        queryKey: ["action", "get-content-database"],
        predicate: (query) =>
          isFavoritesListKey(query.queryKey, favorites, spaceId ?? null),
      })
      .some(([, data]) => isFavoritesDatabaseCache(data))
  );
}

/** When the server answered each first pin, by the pin. */
const firstPinAnswers = new WeakMap<Document, number>();

/** A pin Pinned draws itself, before its Favorites list lists it. */
export type FirstPin = {
  document: Document;
  /** When the server answered the pin; null while it waits. */
  answeredAt: number | null;
};

/**
 * Pages pinned in `spaceId` while Pinned had no Favorites list to draw them
 * into, newest pin first, as Pinned lists a new pin. The first pin creates the
 * collection, so Pinned draws these until the collection's own read lists
 * them. A failed pin leaves, and so does a page unpinned since.
 */
export function useFirstPins(spaceId: string | null | undefined): FirstPin[] {
  const toggles = useMutationState({
    filters: {
      mutationKey: DOCUMENT_UPDATE_MUTATION_KEY,
      predicate: (mutation) =>
        mutation.state.status !== "error" &&
        (mutation.state.variables as DocumentUpdateRequestWithCas | undefined)
          ?.isFavorite !== undefined,
    },
    select: (mutation) => {
      const variables = mutation.state
        .variables as DocumentUpdateRequestWithCas;
      const document = (
        mutation.state.context as { firstPin?: Document } | undefined
      )?.firstPin;
      return {
        id: variables.id,
        firstPin: document
          ? {
              document,
              answeredAt:
                mutation.state.status === "success"
                  ? (firstPinAnswers.get(document) ?? 0)
                  : null,
            }
          : null,
      };
    },
  });
  return useMemo(() => {
    const latest = new Map<string, FirstPin | null>();
    for (const toggle of toggles) {
      latest.delete(toggle.id);
      latest.set(toggle.id, toggle.firstPin);
    }
    return [...latest.values()]
      .filter(
        (pin): pin is FirstPin =>
          pin !== null && Boolean(spaceId) && pin.document.spaceId === spaceId,
      )
      .reverse();
  }, [spaceId, toggles]);
}

/**
 * The first pins Pinned still draws itself: all of them until the Favorites
 * list loads, then those it doesn't list from a read made after their answer.
 * `readAt` is when the list's current read landed.
 */
export function firstPinsToDraw(
  pins: readonly FirstPin[],
  favorites: { items: readonly { document: { id: string } }[] } | undefined,
  readAt: number,
): Document[] {
  if (!favorites) return pins.map((pin) => pin.document);
  const listed = new Set(favorites.items.map((item) => item.document.id));
  return pins
    .filter(
      (pin) =>
        !listed.has(pin.document.id) &&
        (pin.answeredAt === null || readAt <= pin.answeredAt),
    )
    .map((pin) => pin.document);
}

function currentContentSidebarState(
  queryClient: QueryClient,
  spaceId: string | null | undefined,
) {
  if (!spaceId) return undefined;
  const key = ["action", "get-content-sidebar-state", { spaceId }] as const;
  const data = queryClient.getQueryData<{
    state?: { version: 2; sections: ContentSidebarSections };
  }>(key);
  return data?.state?.sections ? ([key, data] as const) : undefined;
}
