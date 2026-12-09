import { useActionQuery } from "@agent-native/core/client/hooks";
import type { Document } from "@shared/api";
import type {
  DocumentHistoryChanges,
  DocumentHistoryCheckpointDetail,
  DocumentHistoryCheckpointPage,
  DocumentHistoryPage,
  DocumentVersionComparison,
  NamedDocumentVersionResult,
} from "@shared/document-history";
import { useQueryClient } from "@tanstack/react-query";

import {
  contentNavigationBranchFilter,
  contentNavigationContextFilter,
  SEARCH_QUERY_KEYS,
  useContentActionMutation,
  type ContentQueryTarget,
} from "./use-content-action-mutation";
import { contentDatabaseConstrainedQueryFilter } from "./use-content-database";
import {
  documentQueryFilter,
  patchDocumentCaches,
  patchContentSpaceNameCaches,
} from "./use-documents";

const HISTORY_PAGE_SIZE = 30;

export function useDocumentHistoryPage(
  documentId: string | null,
  cursor: string | null,
) {
  return useActionQuery<DocumentHistoryPage>(
    "list-document-history",
    documentId
      ? {
          documentId,
          limit: HISTORY_PAGE_SIZE,
          ...(cursor ? { cursor } : {}),
        }
      : undefined,
    {
      enabled: !!documentId,
      placeholderData: (previous) => previous,
      staleTime: 0,
      refetchOnMount: "always",
    },
  );
}

export function useDocumentHistoryCheckpoints(
  documentId: string | null,
  groupId: string | null,
  cursor: string | null,
) {
  return useActionQuery<DocumentHistoryCheckpointPage>(
    "list-document-history-checkpoints",
    documentId && groupId
      ? {
          documentId,
          groupId,
          limit: 50,
          ...(cursor ? { cursor } : {}),
        }
      : undefined,
    {
      enabled: !!documentId && !!groupId,
      placeholderData: (previous) => previous,
      staleTime: 0,
      refetchOnMount: "always",
    },
  );
}

export function useDocumentHistoryCheckpoint(
  documentId: string | null,
  versionId: string | null,
) {
  return useActionQuery<{ checkpoint: DocumentHistoryCheckpointDetail }>(
    "get-document-history-checkpoint",
    documentId && versionId ? { documentId, versionId } : undefined,
    { enabled: !!documentId && !!versionId },
  );
}

export interface NamedDocumentVersion {
  id: string;
  title: string;
  createdAt: string;
  name: string;
  namedBy: string | null;
  namedAt: string | null;
}

export function useNamedDocumentVersions(documentId: string | null) {
  return useActionQuery<{ versions: NamedDocumentVersion[] }>(
    "list-document-versions",
    documentId
      ? { documentId, includeContent: false, namedOnly: true, limit: 100 }
      : undefined,
    {
      enabled: !!documentId,
      placeholderData: (previous) => previous,
      staleTime: 0,
      refetchOnMount: "always",
    },
  );
}

export function useDocumentVersionComparison(
  documentId: string | null,
  versionId: string | null,
) {
  return useActionQuery<DocumentVersionComparison>(
    "compare-document-versions",
    documentId && versionId
      ? { documentId, fromVersionId: versionId }
      : undefined,
    { enabled: !!documentId && !!versionId, staleTime: 0 },
  );
}

const HISTORY_QUERY_KEYS = [
  ["action", "list-document-versions"],
  ["action", "list-document-history"],
  ["action", "list-document-history-checkpoints"],
  ["action", "get-document-history-checkpoint"],
  ["action", "compare-document-versions"],
] as const;

export function useNameDocumentVersion() {
  return useContentActionMutation<
    NamedDocumentVersionResult,
    { documentId: string; versionId?: string; name: string }
  >("name-document-version", { invalidates: [...HISTORY_QUERY_KEYS] });
}

export function useDocumentHistoryChanges(
  documentId: string | null,
  groupId: string | null,
) {
  return useActionQuery<DocumentHistoryChanges>(
    "get-document-history-change",
    documentId && groupId ? { documentId, groupId } : undefined,
    { enabled: !!documentId && !!groupId },
  );
}

export type DocumentUndoOutcome =
  | "undone"
  | "partly-undone"
  | "nothing-undone"
  | "already-undone"
  | "replayed";

export type DocumentUndoResult = Document & {
  outcome: DocumentUndoOutcome;
  undoGroupId?: string;
  keptBack?: Array<{ changedTo: string; changedFrom: string }>;
};

function historyWriteInvalidates(
  documentId: string,
): readonly ContentQueryTarget[] {
  return [
    documentQueryFilter(documentId),
    ["action", "list-document-history"],
    ["action", "list-document-history-checkpoints"],
    ["action", "get-document-history-checkpoint"],
    ["action", "get-document-history-change"],
    ["action", "get-content-database"],
    contentDatabaseConstrainedQueryFilter(),
    contentNavigationBranchFilter({
      documentIds: [documentId],
      parentIds: [documentId],
    }),
    contentNavigationContextFilter([documentId]),
    ["action", "list-document-properties"],
    ["action", "list-content-databases"],
    ["action", "list-trashed-content-databases"],
    ["action", "list-documents"],
    ...SEARCH_QUERY_KEYS,
  ];
}

function patchHistoryWrite(
  queryClient: ReturnType<typeof useQueryClient>,
  documentId: string,
  page: Document,
) {
  const patch = {
    title: page.title,
    content: page.content,
    updatedAt: page.updatedAt,
    ...(page.revision !== undefined ? { revision: page.revision } : {}),
    ...(page.bodyRevision !== undefined
      ? { bodyRevision: page.bodyRevision }
      : {}),
    ...(page.contentHash !== undefined
      ? { contentHash: page.contentHash }
      : {}),
  };
  // On a live-copy page the restored body is already in the live document,
  // and its update can reach the editor after this body does. Without the
  // marker the editor applies the body itself, and the server's update then
  // inserts the restored text a second time.
  if (page.collabContentRevision !== undefined) {
    patchDocumentCaches(queryClient, documentId, patch, {
      ...patch,
      collabContentRevision: page.collabContentRevision,
    });
  } else {
    patchDocumentCaches(queryClient, documentId, patch);
  }
  const renamedContentSpace = patchContentSpaceNameCaches(
    queryClient,
    documentId,
    page.title,
  );
  if (renamedContentSpace) {
    void queryClient.invalidateQueries({
      queryKey: ["action", "list-content-spaces"],
    });
  }
}

export function useUndoDocumentChange(documentId: string) {
  const queryClient = useQueryClient();
  return useContentActionMutation<
    DocumentUndoResult,
    { documentId: string; groupId: string; idempotencyKey: string }
  >("undo-document-change", {
    onSuccess: (result) => {
      if (result.undoGroupId)
        patchHistoryWrite(queryClient, documentId, result);
    },
    invalidates: historyWriteInvalidates(documentId),
  });
}

export function useRestoreDocumentVersion(documentId: string) {
  const queryClient = useQueryClient();
  return useContentActionMutation<
    Document,
    { documentId: string; versionId: string; expectedUpdatedAt: string }
  >("restore-document-version", {
    onSuccess: (restored) => {
      patchHistoryWrite(queryClient, documentId, restored);
    },
    invalidates: historyWriteInvalidates(documentId),
  });
}
