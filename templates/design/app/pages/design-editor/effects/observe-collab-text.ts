import type { Dispatch, RefObject, SetStateAction } from "react";
import * as Y from "yjs";

import type { ElementInfo } from "@/components/design/types";
import { refreshElementInfoFromContent } from "@/pages/design-editor/code-layer-state";
import { shouldApplyRemotePreviewContent } from "@/pages/design-editor/collab-sync";
import {
  LOCAL_EDIT_ORIGIN,
  TAB_ID,
  shouldCheckpointAgentContent,
} from "@/pages/design-editor/editor-session";
import type {
  PendingLocalFileContent,
  PreviewContentReplaceResult,
} from "@/pages/design-editor/editor-state";
import {
  previewContentReplaceNeedsRenderFallback,
  type FileContentSaveRequest,
} from "@/pages/design-editor/editor-state";
import type { ContentHistoryChange } from "@/pages/design-editor/history";

import {
  mergeLocalEditOverNewerFrame,
  type OutOfDateMerge,
} from "../out-of-date-merge";
import { prepareCanonicalSourceContent } from "../source-publication";

export interface ObserveCollabTextArgs {
  publishCanonicalContent: (
    fileId: string,
    sourceContent: string,
    fileType?: string,
  ) => string;
  fileType?: string;
  activeFileId: string | null;
  agentActive: boolean;
  documentFileContentRef: RefObject<string | null>;
  documentFileUpdatedAtRef: RefObject<string | null>;
  isSynced: boolean;
  lastAppliedFileContentRef: RefObject<string | null>;
  lastAppliedFileUpdatedAtRef: RefObject<string | null>;
  lastLocalContentRef: RefObject<string | null>;
  latestActiveContentRef: RefObject<string | null>;
  pendingLocalFileContentsRef: RefObject<Map<string, PendingLocalFileContent>>;
  recordExternalContentHistoryCheckpoint: (
    change: ContentHistoryChange,
  ) => void;
  replacePreviewContent: (
    nextContent: string,
    selector?: string | null,
    options?: { forceFullDocument?: boolean },
  ) => PreviewContentReplaceResult;
  setCollabContent: Dispatch<SetStateAction<string | null>>;
  setCollabContentFileId: Dispatch<SetStateAction<string | null>>;
  setFileOutOfDate: (fileId: string, outOfDate: boolean) => void;
  setContentRenderRevision: Dispatch<SetStateAction<number>>;
  setHoveredElement: Dispatch<SetStateAction<ElementInfo | null>>;
  setSelectedElement: Dispatch<SetStateAction<ElementInfo | null>>;
  undoManagerRef: RefObject<Y.UndoManager | null>;
  ydoc: Y.Doc | null;
}

export function runObserveCollabText({
  activeFileId,
  publishCanonicalContent,
  fileType,
  agentActive,
  documentFileContentRef,
  documentFileUpdatedAtRef,
  isSynced,
  lastAppliedFileContentRef,
  lastAppliedFileUpdatedAtRef,
  lastLocalContentRef,
  latestActiveContentRef,
  pendingLocalFileContentsRef,
  recordExternalContentHistoryCheckpoint,
  replacePreviewContent,
  setCollabContent,
  setCollabContentFileId,
  setFileOutOfDate,
  setContentRenderRevision,
  setHoveredElement,
  setSelectedElement,
  undoManagerRef,
  ydoc,
}: ObserveCollabTextArgs) {
  if (!ydoc || !isSynced || !activeFileId) return;
  const fileId = activeFileId;
  const ytext = ydoc.getText("content");
  const handler = (_event: unknown, transaction?: { origin?: unknown }) => {
    const rawNext = ytext.toJSON();
    const previousActiveContent = latestActiveContentRef.current;
    const isLocalEdit =
      transaction?.origin === TAB_ID ||
      transaction?.origin === LOCAL_EDIT_ORIGIN ||
      transaction?.origin === undoManagerRef.current;
    const pending = pendingLocalFileContentsRef.current.get(fileId);
    const pendingLocalContent = pending?.content;
    if (
      pendingLocalContent !== undefined &&
      pending?.identityMigrationSourceContent === undefined &&
      !pending?.deferCollabReconcile &&
      rawNext !== pendingLocalContent &&
      !isLocalEdit
    ) {
      setCollabContent(pendingLocalContent);
      setCollabContentFileId(fileId);
      // The agent write is newer than the frame on screen, which keeps the local edit.
      setFileOutOfDate(fileId, true);
      lastLocalContentRef.current = pendingLocalContent;
      latestActiveContentRef.current = pendingLocalContent;
      if (
        previewContentReplaceNeedsRenderFallback(
          replacePreviewContent(pendingLocalContent, null, {
            forceFullDocument: true,
          }),
        )
      ) {
        setContentRenderRevision((revision) => revision + 1);
      }
      return;
    }
    const next = isLocalEdit
      ? prepareCanonicalSourceContent(rawNext, { fileId, fileType }).content
      : publishCanonicalContent(fileId, rawNext, fileType);
    if (
      shouldCheckpointAgentContent({
        agentActive,
        isLocalEdit,
        previousContent: previousActiveContent,
        nextContent: next,
      })
    ) {
      recordExternalContentHistoryCheckpoint({
        fileId,
        before: previousActiveContent!,
        after: next,
      });
    }
    setCollabContent(next);
    setCollabContentFileId(fileId);
    if (!isLocalEdit) {
      setFileOutOfDate(fileId, false);
    }
    latestActiveContentRef.current = next;
    if (isLocalEdit) {
      lastLocalContentRef.current = next;
    } else if (
      shouldApplyRemotePreviewContent({
        isLocalEdit,
        previousContent: previousActiveContent,
        nextContent: next,
        paintedContent: lastLocalContentRef.current,
      })
    ) {
      if (
        previewContentReplaceNeedsRenderFallback(
          replacePreviewContent(next, null, { forceFullDocument: true }),
        )
      ) {
        setContentRenderRevision((revision) => revision + 1);
      }
      lastLocalContentRef.current = next;
    }
    const documentUpdatedAt = documentFileUpdatedAtRef.current;
    if (rawNext === documentFileContentRef.current && documentUpdatedAt) {
      lastAppliedFileUpdatedAtRef.current = documentUpdatedAt;
      lastAppliedFileContentRef.current = documentFileContentRef.current;
    }
    if (!isLocalEdit) {
      setSelectedElement((prev) => {
        if (!prev) return prev;
        return refreshElementInfoFromContent(next, prev, {
          kind: "design-file",
          fileId,
        });
      });
      setHoveredElement((prev) => {
        if (!prev) return prev;
        return refreshElementInfoFromContent(next, prev, {
          kind: "design-file",
          fileId,
        });
      });
    }
  };
  ytext.observe(handler);
  return () => {
    ytext.unobserve(handler);
  };
}

export interface ReloadOutOfDateFrameArgs {
  fileId: string;
  readLiveFileContent: (fileId: string) => Promise<string>;
  pendingLocalFileContentsRef: RefObject<Map<string, PendingLocalFileContent>>;
  cancelQueuedFileContentSave: (
    fileId: string,
  ) => FileContentSaveRequest | undefined;
  queueFileContentSave: (
    fileId: string,
    content: string,
    options: FileContentSaveRequest,
  ) => unknown;
  applyFileContentUpdate: (
    fileId: string,
    content: string,
    options: {
      historyBeforeContent: string;
      sourceBaseContent: string;
      forcePreviewFullDocument: boolean;
      immediateSave: boolean;
    },
  ) => { status: string };
  setFileOutOfDate: (fileId: string, outOfDate: boolean) => void;
  outOfDateMarksRef: { current: Map<string, number> };
}

// Returns null when the save path refused the frame; it reports why itself.
export async function reloadOutOfDateFrame({
  fileId,
  readLiveFileContent,
  pendingLocalFileContentsRef,
  cancelQueuedFileContentSave,
  queueFileContentSave,
  applyFileContentUpdate,
  setFileOutOfDate,
  outOfDateMarksRef,
}: ReloadOutOfDateFrameArgs): Promise<OutOfDateMerge | null> {
  const marksAtStart = outOfDateMarksRef.current.get(fileId);
  // A disconnected collab doc still reports synced, so only the server is current.
  const newer = await readLiveFileContent(fileId);
  const pending = pendingLocalFileContentsRef.current.get(fileId);
  // With no pending edit there is nothing local to merge or lose.
  let merged: ReturnType<typeof mergeLocalEditOverNewerFrame> = {
    content: newer,
    replaced: [],
  };
  if (pending) {
    if (pending.baseContent === undefined) return { blocked: "newer-change" };
    merged = mergeLocalEditOverNewerFrame({
      fileId,
      base: pending.baseContent,
      local: pending.content,
      newer,
    });
  }
  if (merged.blocked) return merged;
  // A queued save would lend the merged one its outdated expected version.
  const canceled = cancelQueuedFileContentSave(fileId);
  // A later merge must diff against this frame, not the one before it.
  if (pending) {
    pendingLocalFileContentsRef.current.set(fileId, {
      ...pending,
      baseContent: newer,
    });
  }
  const { status } = applyFileContentUpdate(fileId, merged.content, {
    historyBeforeContent: newer,
    sourceBaseContent: newer,
    forcePreviewFullDocument: true,
    immediateSave: true,
  });
  if (status !== "accepted") {
    if (canceled) queueFileContentSave(fileId, canceled.content, canceled);
    if (pending) pendingLocalFileContentsRef.current.set(fileId, pending);
    return null;
  }
  // Without a base of its own, the new entry would take an older server copy.
  const created = pendingLocalFileContentsRef.current.get(fileId);
  if (!pending && created) {
    pendingLocalFileContentsRef.current.set(fileId, {
      ...created,
      baseContent: newer,
    });
  }
  // A change flagged during the read is newer than the frame just merged.
  if (outOfDateMarksRef.current.get(fileId) === marksAtStart) {
    setFileOutOfDate(fileId, false);
  }
  return merged;
}
