import { useActionMutation } from "@agent-native/core/client/hooks";
import { recorder } from "@agent-native/core/client/recorder";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import {
  releaseRetiredCodeLayerDocument,
  type CodeLayerNode,
} from "@shared/code-layer";
import { sourceContentHash } from "@shared/source-workspace";
import type { QueryClient } from "@tanstack/react-query";
import type { Dispatch, RefObject, SetStateAction } from "react";
import * as Y from "yjs";

import { trace } from "@/components/design/design-trace";
import { isShaderWriteInFlight } from "@/components/design/shader-source-coordination";
import type { ElementInfo } from "@/components/design/types";
import type {
  ClipboardContentMutationOrigin,
  ClipboardContentMutationPublication,
} from "@/lib/clipboard-content-lineage";
import {
  refreshElementInfoFromContent,
  refreshSelectedLayerIdsFromContent,
} from "@/pages/design-editor/code-layer-state";
import { writeCollabText } from "@/pages/design-editor/collab-sync";
import type { LiveScreenSnapshot } from "@/pages/design-editor/command-types";
import type { ApplyFileContentUpdateResult } from "@/pages/design-editor/commands/apply-file-content-update";
import type { ApplyLocalContentUpdateResult } from "@/pages/design-editor/commands/apply-local-content-update";
import {
  prepareContentHistoryReplay,
  STALE_CONTENT_HISTORY_REPLAY,
} from "@/pages/design-editor/commands/prepare-content-history-replay";
import { flushCommitsAfterPaint } from "@/pages/design-editor/commit-after-paint";
import type { DesignDataOperation } from "@/pages/design-editor/data-operations";
import {
  getCanvasFrameGeometry,
  getDesignDataRecord,
  staleGeometryFrameIds,
  viewportChangedFrameIds,
} from "@/pages/design-editor/design-data-geometry-utils";
import { TAB_ID } from "@/pages/design-editor/editor-session";
import type {
  PreviewContentReplaceResult,
  UndoRedoOrderKind,
} from "@/pages/design-editor/editor-state";
import {
  lastArrayValue,
  previewContentReplaceNeedsRenderFallback,
  undoRedoOrderKind,
} from "@/pages/design-editor/editor-state";
import type {
  ContentHistoryChange,
  ContentHistoryEntry,
  ContentHistorySelectionAfterMap,
  FileCreationHistoryEntry,
  FileDeletionHistoryEntry,
  FileDeletionRestoreClaim,
  FileDeletionHistorySnapshot,
  GeometryHistoryEntry,
  GeometryHistorySelection,
} from "@/pages/design-editor/history";
import {
  applyDuplicateStackHistoryChanges,
  MAX_DESIGN_UNDO_STACK,
  filterFileDeletionHistoryEntry,
  applyGeometryHistoryDiff,
  findLastContentHistoryChangeIndex,
  partitionContentHistoryEntry,
  contentHistoryEntryFromChanges,
  readYjsUndoSelection,
  remapFileDeletionHistoryEntryIds,
  remapFileCreationHistoryEntryIds,
  restoreFileContentHistoryOrderToken,
} from "@/pages/design-editor/history";
import {
  prepareDeletedFileRestore,
  remapHistoryChange,
  remapContentHistory,
  remapGeometryHistory,
  resolveHistorySelection,
  resolveLocalHistorySelection,
} from "@/pages/design-editor/history-identity";
import type {
  PendingLiveNonStyleEdit,
  PendingLiveNonStyleUndoEntry,
  PendingVisualStyleEdit,
  PendingVisualStyleUndoEntry,
} from "@/pages/design-editor/pending-edits";
import {
  mergePendingLiveNonStyleEdits,
  pendingLiveNonStyleEditsFromUndoStack,
  pendingLiveStructureEditsFromUndoEntry,
  mergePendingVisualStyleEdits,
  pendingVisualStyleEditsFromUndoStack,
  pendingVisualStyleUndoTargets,
} from "@/pages/design-editor/pending-edits";
import { pendingEditTargetsSelectedElement } from "@/pages/design-editor/selection-state";
import { prepareCanonicalSourceContent } from "@/pages/design-editor/source-publication";
import type { DesignFile } from "@/pages/design-editor/types";

import { designMetadataQueryKey } from "../design-query-key";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function variantScreenId(screen: unknown): string | null {
  if (typeof screen === "string") return screen;
  if (isRecord(screen) && typeof screen.id === "string") return screen.id;
  return null;
}

function sameStringList(left: readonly string[], right: readonly string[]) {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function fileDeletionMetadataRestoreChanges(
  entry: FileDeletionHistoryEntry,
  recreatedEntry: FileDeletionHistoryEntry,
  currentDesignData: Record<string, unknown>,
  missingFileIds: ReadonlySet<string> = new Set(),
): { changes: ContentHistoryChange[]; skippedVariantMemberships: boolean } {
  const changes: ContentHistoryChange[] = [];
  const retainedIds = new Set(
    entry.files
      .filter((file, index) => file.id === recreatedEntry.files[index]?.id)
      .map((file) => file.id),
  );
  const deletedIds = new Set([
    ...entry.files
      .filter((file) => !retainedIds.has(file.id))
      .map((file) => file.id),
    ...missingFileIds,
  ]);
  const currentScreenMetadata = getDesignDataRecord(
    currentDesignData,
    "screenMetadata",
  );
  const currentLocalhostScreens = getDesignDataRecord(
    currentDesignData,
    "localhostScreens",
  );
  const variantGroups = new Map<
    string,
    {
      originalScreenIds: string[];
      set: Record<string, unknown>;
      memberships: Array<{ oldId: string; screen: unknown; index: number }>;
      conflict: boolean;
    }
  >();
  let skippedVariantMemberships = false;

  entry.files.forEach((file, index) => {
    const recreatedFile = recreatedEntry.files[index];
    if (!recreatedFile) return;
    const operations: DesignDataOperation[] = [];
    if (
      !retainedIds.has(file.id) &&
      Object.prototype.hasOwnProperty.call(currentScreenMetadata, file.id)
    ) {
      operations.push({ op: "delete", path: ["screenMetadata", file.id] });
    }
    if (
      !retainedIds.has(file.id) &&
      Object.prototype.hasOwnProperty.call(currentLocalhostScreens, file.id)
    ) {
      operations.push({ op: "delete", path: ["localhostScreens", file.id] });
    }
    if (file.screenMetadata) {
      operations.push({
        op: "set",
        path: ["screenMetadata", recreatedFile.id],
        value:
          retainedIds.has(file.id) &&
          Object.prototype.hasOwnProperty.call(currentScreenMetadata, file.id)
            ? currentScreenMetadata[file.id]
            : file.screenMetadata,
      });
    }
    if (file.localhostScreen) {
      operations.push({
        op: "set",
        path: ["localhostScreens", recreatedFile.id],
        value:
          retainedIds.has(file.id) &&
          Object.prototype.hasOwnProperty.call(currentLocalhostScreens, file.id)
            ? currentLocalhostScreens[file.id]
            : file.localhostScreen,
      });
    }
    if (operations.length > 0) {
      changes.push({
        fileId: recreatedFile.id,
        before: file.content,
        after: file.content,
        designDataChange: { undo: operations, redo: [] },
      });
    }

    file.variantMemberships?.forEach((membership, membershipIndex) => {
      const recreatedMembership =
        recreatedFile.variantMemberships?.[membershipIndex];
      if (!recreatedMembership) {
        skippedVariantMemberships = true;
        return;
      }
      const group = variantGroups.get(membership.setId);
      if (!group) {
        variantGroups.set(membership.setId, {
          originalScreenIds: membership.originalScreenIds,
          set: membership.set,
          memberships: [
            {
              oldId: file.id,
              screen: recreatedMembership.screen,
              index: membership.index,
            },
          ],
          conflict: false,
        });
      } else {
        if (
          !sameStringList(group.originalScreenIds, membership.originalScreenIds)
        ) {
          group.conflict = true;
        }
        group.memberships.push({
          oldId: file.id,
          screen: recreatedMembership.screen,
          index: membership.index,
        });
      }
    });
  });

  const variantSets = getDesignDataRecord(
    currentDesignData,
    "designVariantSets",
  );
  const variantOperations: DesignDataOperation[] = [];
  for (const [setId, group] of variantGroups) {
    const currentSet = variantSets[setId];
    if (group.conflict) {
      skippedVariantMemberships = true;
      continue;
    }
    const expectedCurrentIds = group.originalScreenIds.filter(
      (screenId) => !deletedIds.has(screenId),
    );
    if (currentSet === undefined) {
      if (
        expectedCurrentIds.filter((screenId) => !retainedIds.has(screenId))
          .length <= 1 &&
        Array.isArray(group.set.screens)
      ) {
        const recreatedScreensByOldId = new Map(
          group.memberships.map((membership) => [
            membership.oldId,
            membership.screen,
          ]),
        );
        const screens = group.set.screens
          .filter(
            (screen) => !missingFileIds.has(variantScreenId(screen) ?? ""),
          )
          .map((screen) => {
            const oldId = variantScreenId(screen);
            return oldId
              ? (recreatedScreensByOldId.get(oldId) ?? screen)
              : screen;
          });
        if (screens.length > 1) {
          variantOperations.push({
            op: "set",
            path: ["designVariantSets", setId],
            value: { ...group.set, screens },
          });
        }
      } else {
        skippedVariantMemberships = true;
      }
      continue;
    }
    if (!isRecord(currentSet) || !Array.isArray(currentSet.screens)) {
      skippedVariantMemberships = true;
      continue;
    }
    const currentScreenIds = currentSet.screens.map(variantScreenId);
    if (currentScreenIds.some((screenId) => screenId === null)) {
      skippedVariantMemberships = true;
      continue;
    }

    const currentIds = currentScreenIds as string[];
    const recreatedScreensByOldId = new Map(
      group.memberships.map((membership) => [
        membership.oldId,
        membership.screen,
      ]),
    );
    let nextScreens: unknown[];
    if (sameStringList(currentIds, expectedCurrentIds)) {
      nextScreens = [...currentSet.screens];
      for (const membership of group.memberships.sort(
        (left, right) => left.index - right.index,
      )) {
        if (currentIds.includes(variantScreenId(membership.screen) ?? ""))
          continue;
        if (variantScreenId(membership.screen) === null) {
          skippedVariantMemberships = true;
          continue;
        }
        const index = Math.max(
          0,
          Math.min(
            group.originalScreenIds
              .slice(0, membership.index)
              .filter((screenId) => !missingFileIds.has(screenId)).length,
            nextScreens.length,
          ),
        );
        nextScreens.splice(index, 0, membership.screen);
      }
    } else if (sameStringList(currentIds, group.originalScreenIds)) {
      nextScreens = currentSet.screens
        .filter((screen) => !missingFileIds.has(variantScreenId(screen) ?? ""))
        .map((screen) => {
          const oldId = variantScreenId(screen);
          return oldId
            ? (recreatedScreensByOldId.get(oldId) ?? screen)
            : screen;
        });
    } else {
      skippedVariantMemberships = true;
      continue;
    }

    if (expectedCurrentIds.length <= 1) {
      variantOperations.push({
        op: "set",
        path: ["designVariantSets", setId],
        value: { ...currentSet, screens: nextScreens },
      });
    } else {
      variantOperations.push({
        op: "set",
        path: ["designVariantSets", setId, "screens"],
        value: nextScreens,
      });
    }
  }

  if (variantOperations.length > 0) {
    const firstFile = recreatedEntry.files[0];
    if (firstFile) {
      changes.push({
        fileId: firstFile.id,
        before: firstFile.content,
        after: firstFile.content,
        designDataChange: { undo: variantOperations, redo: [] },
      });
    }
  }

  return { changes, skippedVariantMemberships };
}

function fileDeletionRestoreClaims(
  original: FileDeletionHistoryEntry,
  restored: FileDeletionHistoryEntry,
): FileDeletionRestoreClaim[] {
  return original.files.flatMap((file, index) => {
    const targetFile = restored.files[index];
    if (!targetFile || !file.restoreClaimId || !file.restoreSourceFileId) {
      return [];
    }
    return [
      {
        claimId: file.restoreClaimId,
        sourceFileId: file.restoreSourceFileId,
        targetFileId: targetFile.id,
      },
    ];
  });
}

export interface UndoArgs {
  activeEditorDragRef: RefObject<boolean>;
  activeFile: DesignFile | undefined;
  cancelPendingPastedMediaForHistoryReplay?: (
    screenId: string,
    previousContent: string,
    replayedContent: string,
  ) => void;
  applyFileContentUpdate: (
    fileId: string,
    nextContent: string,
    options?: {
      refreshPreview?: boolean;
      skipPreview?: boolean;
      forcePreviewFullDocument?: boolean;
      persist?: boolean;
      recordHistory?: boolean;
      historyBeforeContent?: string;
      updatedAt?: string;
      clipboardMutation?: ClipboardContentMutationPublication;
    },
  ) => ApplyFileContentUpdateResult;
  applyGeometryHistoryContentChanges?: (
    changes: readonly ContentHistoryChange[],
    direction: "undo" | "redo",
  ) => void;
  applyLocalContentUpdate: (
    nextContent: string,
    options?: {
      refreshPreview?: boolean;
      skipPreview?: boolean;
      forcePreviewFullDocument?: boolean;
      allowPreviewNodeSwap?: boolean;
      immediateSave?: boolean;
      persist?: boolean;
      recordHistory?: boolean;
      historyBeforeContent?: string;
      updatedAt?: string;
      clipboardMutation?: ClipboardContentMutationPublication;
    },
  ) => ApplyLocalContentUpdateResult;
  applyDesignDataHistoryChanges?: (
    changes: readonly ContentHistoryChange[],
    direction: "undo" | "redo",
    restoreClaims?: readonly FileDeletionRestoreClaim[],
  ) => boolean;
  canEditDesign: boolean;
  allowPendingLiveEdits?: boolean;
  captureCurrentSelection: () => GeometryHistorySelection;
  clipboardPasteRedoStackRef: RefObject<ContentHistoryChange[]>;
  clipboardPasteUndoStackRef: RefObject<ContentHistoryChange[]>;
  codeLayerOwnerByNodeIdRef: RefObject<
    ReadonlyMap<string, { node: CodeLayerNode }>
  >;
  contentHistorySelectionAfterRef: RefObject<ContentHistorySelectionAfterMap>;
  contentRedoSelectionStackRef: RefObject<
    (GeometryHistorySelection | undefined)[]
  >;
  contentRedoStackRef: RefObject<ContentHistoryEntry[]>;
  contentUndoSelectionStackRef: RefObject<
    (GeometryHistorySelection | undefined)[]
  >;
  contentUndoStackRef: RefObject<ContentHistoryEntry[]>;
  createFileMutation: ReturnType<
    typeof useActionMutation<undefined, undefined, "create-file">
  >;
  optimisticallyInsertCreatedFile?: (args: {
    fileId: string;
    filename: string;
    fileType: DesignFile["fileType"];
    content: string;
    createdAt?: string | null;
    fileOrderIndex?: number;
    result?: Record<string, unknown> | null;
  }) => void;
  deleteFileMutation: ReturnType<
    typeof useActionMutation<undefined, undefined, "delete-file">
  >;
  designDataJsonRef: RefObject<Record<string, unknown>>;
  fileCreationRedoStackRef: RefObject<FileCreationHistoryEntry[]>;
  fileCreationUndoStackRef: RefObject<FileCreationHistoryEntry[]>;
  onFileHistoryMutationSettled?: () => void;
  fileDeletionRedoStackRef: RefObject<FileDeletionHistoryEntry[]>;
  fileDeletionUndoStackRef: RefObject<FileDeletionHistoryEntry[]>;
  fileHistoryMutationPendingRef: RefObject<boolean>;
  clearPendingHistory?: () => void;
  files: DesignFile[];
  filesRef?: RefObject<DesignFile[]>;
  geometryRedoStackRef: RefObject<GeometryHistoryEntry[]>;
  geometryUndoStackRef: RefObject<GeometryHistoryEntry[]>;
  getFreshActiveContent: () => string;
  getScreenContent: (screenId: string) => string;
  historyOrderRef: RefObject<UndoRedoOrderKind[]>;
  id: string | undefined;
  isSynced: boolean;
  lastLocalContentRef: RefObject<string | null>;
  resetGeometryCommitCoalescing?: () => void;
  liveFrameGeometryRef: RefObject<CanvasFrameGeometryById>;
  liveScreenSnapshotsById: Record<string, LiveScreenSnapshot>;
  localContentRedoStackRef: RefObject<ContentHistoryChange[]>;
  localContentUndoStackRef: RefObject<ContentHistoryChange[]>;
  markPendingLocalFileContent: (
    fileId: string,
    content: string,
    baseUpdatedAt?: string | null,
  ) => void;
  pendingLiveNonStyleEditsRef: RefObject<PendingLiveNonStyleEdit[]>;
  pendingLiveNonStyleRedoStackRef: RefObject<PendingLiveNonStyleUndoEntry[]>;
  pendingLiveNonStyleUndoStackRef: RefObject<PendingLiveNonStyleUndoEntry[]>;
  pendingLocalFileContentsRef: RefObject<
    Map<
      string,
      {
        content: string;
        startedAt: number;
        baseUpdatedAt?: string | null;
        deferCollabReconcile?: boolean;
      }
    >
  >;
  pendingVisualStyleEditsRef: RefObject<PendingVisualStyleEdit[]>;
  pendingVisualStyleRedoStackRef: RefObject<PendingVisualStyleUndoEntry[]>;
  pendingVisualStyleUndoStackRef: RefObject<PendingVisualStyleUndoEntry[]>;
  performDeleteFiles: (
    filesToDelete: DesignFile[],
    options?: {
      skipFileCreationRedoPrune?: boolean;
      recordDeletionHistory?: boolean;
      preserveHistory?: boolean;
      onMutationSettled?: (
        deletedFiles: DesignFile[],
        failedFiles: DesignFile[],
        deletedFileSnapshots: FileDeletionHistorySnapshot[],
      ) => void;
    },
  ) => void;
  publishAuthoritativeClipboardMutation: (args: {
    fileId: string;
    baseContent: string;
    nextContent: string;
    origin: ClipboardContentMutationOrigin;
    baseSource?: "lineage" | "document";
  }) => ClipboardContentMutationPublication | null;
  queryClient: QueryClient;
  queueFileContentSave: (
    fileId: string,
    content: string,
    options: {
      expectedVersionHash: string;
      syncCollab?: boolean;
      immediate?: boolean;
    },
  ) => void;
  redoOrderRef: RefObject<UndoRedoOrderKind[]>;
  replacePreviewContent: (
    nextContent: string,
    selector?: string | null,
    options?: { forceFullDocument?: boolean; allowSourceNodeSwap?: boolean },
  ) => PreviewContentReplaceResult;
  requestPendingLiveNonStyleRevert: (
    edits: readonly PendingLiveNonStyleEdit[],
  ) => void;
  requestPendingVisualStyleRevert: (
    edits: readonly PendingVisualStyleEdit[],
  ) => void;
  restoreSelectionSnapshot: (
    selection: GeometryHistorySelection | undefined,
  ) => void;
  setActiveFileId: Dispatch<SetStateAction<string | null>>;
  setContentRenderRevision: Dispatch<SetStateAction<number>>;
  setHoveredElement: Dispatch<SetStateAction<ElementInfo | null>>;
  setOverviewSelectedScreenIds: Dispatch<SetStateAction<string[]>>;
  setPendingLiveNonStyleEdits: Dispatch<
    SetStateAction<PendingLiveNonStyleEdit[]>
  >;
  setPendingVisualStyleEdits: Dispatch<
    SetStateAction<PendingVisualStyleEdit[]>
  >;
  setSelectedElement: Dispatch<SetStateAction<ElementInfo | null>>;
  setSelectedLayerIdsState: Dispatch<SetStateAction<string[]>>;
  suppressContentHistoryRef: RefObject<boolean>;
  syncLiveScreenSnapshotPreview: (screenId: string, html: string) => void;
  syncUndoRedoState: () => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  undoManagerRef: RefObject<Y.UndoManager | null>;
  updateLiveScreenSnapshotContent: (
    screenId: string,
    html: string,
    options?: { recordHistory?: boolean },
  ) => boolean;
  viewModeRef: RefObject<"single" | "overview">;
  writeFrameGeometrySnapshot: (
    geometryById: CanvasFrameGeometryById,
    options?: {
      replacePendingGeometrySave?: boolean;
      syncViewportFrameIds?: string[];
      pinHeightFrameIds?: string[];
    },
  ) => void;
  ydoc: Y.Doc | null;
}

export function runUndo({
  activeEditorDragRef,
  activeFile,
  cancelPendingPastedMediaForHistoryReplay,
  applyFileContentUpdate: publishFileContentUpdate,
  applyGeometryHistoryContentChanges,
  applyLocalContentUpdate: publishLocalContentUpdate,
  applyDesignDataHistoryChanges,
  canEditDesign,
  allowPendingLiveEdits,
  captureCurrentSelection,
  clipboardPasteRedoStackRef,
  clipboardPasteUndoStackRef,
  codeLayerOwnerByNodeIdRef,
  contentHistorySelectionAfterRef,
  contentRedoSelectionStackRef,
  contentRedoStackRef,
  contentUndoSelectionStackRef,
  contentUndoStackRef,
  createFileMutation,
  optimisticallyInsertCreatedFile,
  deleteFileMutation,
  designDataJsonRef,
  fileCreationRedoStackRef,
  fileCreationUndoStackRef,
  fileDeletionRedoStackRef,
  fileDeletionUndoStackRef,
  fileHistoryMutationPendingRef,
  clearPendingHistory,
  files,
  filesRef,
  geometryRedoStackRef,
  geometryUndoStackRef,
  getFreshActiveContent,
  getScreenContent,
  historyOrderRef,
  id,
  isSynced,
  lastLocalContentRef,
  resetGeometryCommitCoalescing,
  liveFrameGeometryRef,
  liveScreenSnapshotsById,
  localContentRedoStackRef,
  localContentUndoStackRef,
  markPendingLocalFileContent,
  onFileHistoryMutationSettled,
  pendingLiveNonStyleEditsRef,
  pendingLiveNonStyleRedoStackRef,
  pendingLiveNonStyleUndoStackRef,
  pendingLocalFileContentsRef,
  pendingVisualStyleEditsRef,
  pendingVisualStyleRedoStackRef,
  pendingVisualStyleUndoStackRef,
  performDeleteFiles,
  publishAuthoritativeClipboardMutation,
  queryClient,
  queueFileContentSave,
  redoOrderRef,
  replacePreviewContent,
  requestPendingLiveNonStyleRevert,
  requestPendingVisualStyleRevert,
  restoreSelectionSnapshot,
  setActiveFileId,
  setContentRenderRevision,
  setHoveredElement,
  setOverviewSelectedScreenIds,
  setPendingLiveNonStyleEdits,
  setPendingVisualStyleEdits,
  setSelectedElement,
  setSelectedLayerIdsState,
  suppressContentHistoryRef,
  syncLiveScreenSnapshotPreview,
  syncUndoRedoState,
  t,
  undoManagerRef,
  updateLiveScreenSnapshotContent: publishLiveScreenSnapshotContent,
  viewModeRef,
  writeFrameGeometrySnapshot,
  ydoc,
}: UndoArgs) {
  const applyLocalContentUpdate: UndoArgs["applyLocalContentUpdate"] = (
    nextContent,
    options,
  ) => {
    const previousContent =
      options?.historyBeforeContent ?? getFreshActiveContent();
    const result = publishLocalContentUpdate(nextContent, options);
    if (isRecord(result) && result.status === "accepted" && activeFile?.id) {
      cancelPendingPastedMediaForHistoryReplay?.(
        activeFile.id,
        previousContent,
        nextContent,
      );
    }
    return result;
  };
  const applyFileContentUpdate: UndoArgs["applyFileContentUpdate"] = (
    fileId,
    nextContent,
    options,
  ) => {
    const previousContent =
      options?.historyBeforeContent ?? getScreenContent(fileId);
    const result = publishFileContentUpdate(fileId, nextContent, options);
    if (isRecord(result) && result.status === "accepted")
      cancelPendingPastedMediaForHistoryReplay?.(
        fileId,
        previousContent,
        nextContent,
      );
    return result;
  };
  const updateLiveScreenSnapshotContent: UndoArgs["updateLiveScreenSnapshotContent"] =
    (screenId, html, options) => {
      const previousContent = getScreenContent(screenId);
      const accepted = publishLiveScreenSnapshotContent(
        screenId,
        html,
        options,
      );
      if (accepted === true)
        cancelPendingPastedMediaForHistoryReplay?.(
          screenId,
          previousContent,
          html,
        );
      return accepted;
    };
  flushCommitsAfterPaint();
  const restoreHistorySelection = (
    selection: GeometryHistorySelection | undefined,
    replaySources: Record<string, string> = {},
  ) => {
    const currentFiles = filesRef?.current ?? files;
    const actualSources = Object.fromEntries(
      currentFiles.map((file) => [
        file.id,
        replaySources[file.id] ?? getScreenContent(file.id),
      ]),
    );
    const resolved = resolveHistorySelection(
      selection,
      actualSources,
      replaySources,
    );
    restoreSelectionSnapshot(resolved.selection);
    if (selection) setSelectedElement(resolved.element);
  };
  trace("history", "undo", {});
  if (!canEditDesign && !allowPendingLiveEdits) return;
  if (activeEditorDragRef.current) return;
  if (fileHistoryMutationPendingRef.current) return;
  resetGeometryCommitCoalescing?.();
  const pendingStyleUndoStack = pendingVisualStyleUndoStackRef.current;
  const pendingStyleUndo =
    pendingStyleUndoStack[pendingStyleUndoStack.length - 1];
  const pendingNonStyleUndoStack = pendingLiveNonStyleUndoStackRef.current;
  const pendingNonStyleUndo =
    pendingNonStyleUndoStack[pendingNonStyleUndoStack.length - 1];
  const pendingHistoryKind =
    historyOrderRef.current[historyOrderRef.current.length - 1];
  const pendingUndoKind = undoRedoOrderKind(pendingHistoryKind);
  if (!canEditDesign && !pendingStyleUndo && !pendingNonStyleUndo) return;
  if (
    (pendingUndoKind === "pending-style" && !pendingStyleUndo) ||
    (pendingUndoKind === "pending-live" && !pendingNonStyleUndo)
  ) {
    return;
  }
  const consumePendingUndoOrder = (kind: "pending-style" | "pending-live") => {
    const historyEntry: UndoRedoOrderKind | undefined = lastArrayValue(
      historyOrderRef.current,
    );
    if (!historyEntry) return;
    if (undoRedoOrderKind(historyEntry) !== kind) {
      return;
    }
    historyOrderRef.current = historyOrderRef.current.slice(0, -1);
    redoOrderRef.current = [
      ...redoOrderRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
      historyEntry,
    ];
  };
  if (
    pendingNonStyleUndo &&
    (pendingUndoKind === "pending-live" ||
      (pendingHistoryKind === undefined &&
        (!pendingStyleUndo ||
          pendingNonStyleUndo.edit.updatedAt >
            pendingStyleUndo.edit.updatedAt)))
  ) {
    const nextUndoStack = pendingNonStyleUndoStack.slice(0, -1);
    pendingLiveNonStyleUndoStackRef.current = nextUndoStack;
    const nextPending = mergePendingLiveNonStyleEdits(
      pendingLiveNonStyleEditsFromUndoStack(nextUndoStack),
    );
    pendingLiveNonStyleEditsRef.current = nextPending;
    pendingLiveNonStyleRedoStackRef.current = [
      ...pendingLiveNonStyleRedoStackRef.current,
      pendingNonStyleUndo,
    ];
    requestPendingLiveNonStyleRevert(
      pendingNonStyleUndo.kind === "text"
        ? [
            {
              ...pendingNonStyleUndo.edit,
              originalValue: pendingNonStyleUndo.revertValue,
              originalHtml: pendingNonStyleUndo.revertHtml,
            },
          ]
        : pendingNonStyleUndo.kind === "layer-state"
          ? [
              {
                ...pendingNonStyleUndo.edit,
                originalEnabled: pendingNonStyleUndo.revertEnabled,
              },
            ]
          : pendingNonStyleUndo.kind === "layer-name"
            ? [
                {
                  ...pendingNonStyleUndo.edit,
                  originalName: pendingNonStyleUndo.revertName,
                },
              ]
            : pendingLiveStructureEditsFromUndoEntry(pendingNonStyleUndo),
    );
    setPendingLiveNonStyleEdits(nextPending);
    if (
      pendingNonStyleUndo.kind === "text" &&
      pendingNonStyleUndo.edit.screenId === activeFile?.id
    ) {
      const { sourceId: revertedSourceId, selector: revertedSelector } =
        pendingNonStyleUndo.edit;
      const { revertValue, revertHtml } = pendingNonStyleUndo;
      setSelectedElement((prev) => {
        if (!prev) return prev;
        if (
          !pendingEditTargetsSelectedElement({
            editSourceId: revertedSourceId,
            editSelector: revertedSelector,
            selectedSourceId: prev.sourceId,
            selectedSelector: prev.selector,
          })
        ) {
          return prev;
        }
        return {
          ...prev,
          textContent: revertValue,
          htmlContent: revertHtml ?? prev.htmlContent,
        };
      });
    }
    consumePendingUndoOrder("pending-live");
    syncUndoRedoState();
    return;
  }
  if (
    pendingStyleUndo &&
    (pendingUndoKind === "pending-style" || pendingHistoryKind === undefined)
  ) {
    const nextUndoStack = pendingStyleUndoStack.slice(0, -1);
    pendingVisualStyleUndoStackRef.current = nextUndoStack;
    const nextPending = mergePendingVisualStyleEdits(
      pendingVisualStyleEditsFromUndoStack(nextUndoStack),
    );
    pendingVisualStyleEditsRef.current = nextPending;
    pendingVisualStyleRedoStackRef.current = [
      ...pendingVisualStyleRedoStackRef.current,
      pendingStyleUndo,
    ];
    const revertedTargets = pendingVisualStyleUndoTargets(pendingStyleUndo);
    requestPendingVisualStyleRevert(
      revertedTargets.map(({ edit, revertStyles }) => ({
        ...edit,
        originalStyles: revertStyles,
      })),
    );
    setPendingVisualStyleEdits(nextPending);
    setSelectedElement((prev) => {
      if (!prev) return prev;
      const revertedTarget = revertedTargets.find(
        ({ edit }) =>
          edit.screenId === activeFile?.id &&
          pendingEditTargetsSelectedElement({
            editSourceId: edit.sourceId,
            editSelector: edit.selector,
            selectedSourceId: prev.sourceId,
            selectedSelector: prev.selector,
          }),
      );
      if (!revertedTarget) return prev;
      const { edit, revertStyles } = revertedTarget;
      const revertedStyles = edit.interactionState
        ? Object.fromEntries(
            Object.entries(revertStyles).map(([property, value]) => [
              property,
              value || edit.baseStyles?.[property] || "",
            ]),
          )
        : revertStyles;
      return {
        ...prev,
        computedStyles: {
          ...prev.computedStyles,
          ...revertedStyles,
        },
      };
    });
    consumePendingUndoOrder("pending-style");
    syncUndoRedoState();
    return;
  }
  const undoClipboardPaste = () => {
    if (
      historyOrderRef.current[historyOrderRef.current.length - 1] !==
      "clipboard-paste"
    ) {
      return false;
    }
    const clipboardPasteUndo =
      clipboardPasteUndoStackRef.current[
        clipboardPasteUndoStackRef.current.length - 1
      ];
    if (!clipboardPasteUndo) return false;
    const pendingPasteContent = pendingLocalFileContentsRef.current.get(
      clipboardPasteUndo.fileId,
    );
    const currentContent =
      (pendingPasteContent?.deferCollabReconcile
        ? undefined
        : pendingPasteContent?.content) ??
      (clipboardPasteUndo.fileId === activeFile?.id
        ? getFreshActiveContent()
        : (getScreenContent(clipboardPasteUndo.fileId) ?? ""));
    const preparedReplay = prepareContentHistoryReplay({
      activeFile,
      changes: [clipboardPasteUndo],
      direction: "undo",
      files,
      getFreshActiveContent: () => currentContent,
      getScreenContent: () => currentContent,
      liveScreenSnapshotsById: {},
      t,
    });
    if (preparedReplay === STALE_CONTENT_HISTORY_REPLAY) {
      clipboardPasteUndoStackRef.current =
        clipboardPasteUndoStackRef.current.slice(0, -1);
      historyOrderRef.current = historyOrderRef.current.slice(0, -1);
      prunedUndoHistory += 1;
      toast.add({
        color: "info",
        title: t("designEditor.toasts.undoSkippedConcurrentEdit"),
      });
      return false;
    }
    if (!preparedReplay) return false;
    const nextContent =
      preparedReplay.get(clipboardPasteUndo.fileId)?.nextContent ??
      clipboardPasteUndo.before;
    if (isShaderWriteInFlight(clipboardPasteUndo.fileId)) return false;
    const clipboardMutation = publishAuthoritativeClipboardMutation({
      fileId: clipboardPasteUndo.fileId,
      baseContent: currentContent,
      nextContent,
      origin: "clipboard-undo",
      baseSource: "document",
    });
    if (!clipboardMutation) return false;
    const writeResult =
      clipboardPasteUndo.fileId === activeFile?.id
        ? applyLocalContentUpdate(nextContent, {
            recordHistory: false,
            forcePreviewFullDocument: true,
            allowPreviewNodeSwap: true,
            immediateSave: true,
            clipboardMutation,
          })
        : applyFileContentUpdate(clipboardPasteUndo.fileId, nextContent, {
            recordHistory: false,
            forcePreviewFullDocument: true,
            clipboardMutation,
          });
    if (writeResult.status !== "accepted") return false;
    clipboardPasteUndoStackRef.current =
      clipboardPasteUndoStackRef.current.slice(0, -1);
    clipboardPasteRedoStackRef.current = [
      ...clipboardPasteRedoStackRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
      clipboardPasteUndo,
    ];
    historyOrderRef.current = historyOrderRef.current.slice(0, -1);
    redoOrderRef.current = [
      ...redoOrderRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
      "clipboard-paste",
    ];
    if (clipboardPasteUndo.fileId === activeFile?.id) {
      const selection = clipboardPasteUndo.selectionBefore
        ? resolveLocalHistorySelection(
            clipboardPasteUndo.selectionBefore,
            clipboardPasteUndo.fileId,
            nextContent,
          )
        : undefined;
      const source = {
        kind: "design-file" as const,
        fileId: clipboardPasteUndo.fileId,
      };
      setSelectedElement((previous) =>
        selection
          ? selection.selectedElement
          : previous
            ? refreshElementInfoFromContent(nextContent, previous, source)
            : previous,
      );
      setSelectedLayerIdsState((previous) =>
        selection
          ? selection.selectedLayerIds
          : refreshSelectedLayerIdsFromContent(nextContent, previous, source),
      );
    }
    return true;
  };
  const um = undoManagerRef.current;
  const canUseOverviewHistory = viewModeRef.current === "overview";
  let prunedUndoHistory = 0;
  let contentReplayRefused = false;
  const undoContent = (scope: "any" | "local" | "global" = "any") => {
    if (scope !== "global" && activeFile && ydoc && um?.canUndo()) {
      const beforeUndoContent = ydoc.getText("content").toJSON();
      const poppedItem = um.undo();
      const restoredSelection = readYjsUndoSelection(poppedItem);
      const ytext = ydoc.getText("content");
      const rawNext = ytext.toJSON();
      let next = rawNext;
      try {
        next = prepareCanonicalSourceContent(rawNext, {
          fileId: activeFile.id,
          fileType: activeFile.fileType,
        }).content;
      } catch {
        toast.add({
          type: "error",
          title: t("common.genericError"),
          id: `design-source-identity:${activeFile.id}`,
        });
        return false;
      }
      if (next !== rawNext) writeCollabText(ydoc, ytext, next, TAB_ID);
      markPendingLocalFileContent(activeFile.id, next, activeFile.updatedAt);
      lastLocalContentRef.current = next;
      queueFileContentSave(activeFile.id, next, {
        expectedVersionHash: sourceContentHash(beforeUndoContent),
        syncCollab: !isSynced,
      });
      if (poppedItem)
        cancelPendingPastedMediaForHistoryReplay?.(
          activeFile.id,
          beforeUndoContent,
          next,
        );
      if (
        previewContentReplaceNeedsRenderFallback(
          replacePreviewContent(next, null, {
            forceFullDocument: true,
            allowSourceNodeSwap: true,
          }),
        )
      ) {
        setContentRenderRevision((revision) => revision + 1);
      }
      setSelectedElement((prev) => {
        if (restoredSelection)
          return resolveLocalHistorySelection(
            restoredSelection,
            activeFile.id,
            next,
          ).selectedElement;
        if (!prev) return prev;
        return refreshElementInfoFromContent(next, prev, {
          kind: "design-file",
          fileId: activeFile.id,
        });
      });
      setHoveredElement((prev) => {
        if (!prev) return prev;
        return refreshElementInfoFromContent(next, prev, {
          kind: "design-file",
          fileId: activeFile.id,
        });
      });
      setSelectedLayerIdsState((prev) =>
        restoredSelection
          ? resolveLocalHistorySelection(restoredSelection, activeFile.id, next)
              .selectedLayerIds
          : refreshSelectedLayerIdsFromContent(next, prev, {
              kind: "design-file",
              fileId: activeFile.id,
            }),
      );
      const mirroredIndex = findLastContentHistoryChangeIndex(
        localContentUndoStackRef.current,
        activeFile.id,
      );
      if (mirroredIndex !== -1) {
        localContentUndoStackRef.current =
          localContentUndoStackRef.current.filter(
            (_, index) => index !== mirroredIndex,
          );
      }
      redoOrderRef.current = [
        ...redoOrderRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
        "content",
      ];
      return true;
    }

    if (!canUseOverviewHistory && scope !== "global" && activeFile?.id) {
      const localIndex = findLastContentHistoryChangeIndex(
        localContentUndoStackRef.current,
        activeFile.id,
      );
      if (localIndex !== -1) {
        const [entry] = localContentUndoStackRef.current.splice(localIndex, 1);
        if (entry) {
          localContentRedoStackRef.current = [
            ...localContentRedoStackRef.current.slice(
              -(MAX_DESIGN_UNDO_STACK - 1),
            ),
            entry,
          ];
          redoOrderRef.current = [
            ...redoOrderRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
            "content",
          ];
          if (liveScreenSnapshotsById[entry.fileId]) {
            updateLiveScreenSnapshotContent(entry.fileId, entry.before, {
              recordHistory: false,
            });
            syncLiveScreenSnapshotPreview(entry.fileId, entry.before);
          } else {
            applyLocalContentUpdate(entry.before, {
              refreshPreview: false,
              forcePreviewFullDocument: true,
              allowPreviewNodeSwap: true,
              immediateSave: true,
              recordHistory: false,
            });
          }
          setSelectedElement((prev) => {
            if (entry.selectionBefore)
              return resolveLocalHistorySelection(
                entry.selectionBefore,
                entry.fileId,
                entry.before,
              ).selectedElement;
            if (!prev) return prev;
            return refreshElementInfoFromContent(entry.before, prev, {
              kind: "design-file",
              fileId: entry.fileId,
            });
          });
          setHoveredElement((prev) => {
            if (!prev) return prev;
            return refreshElementInfoFromContent(entry.before, prev, {
              kind: "design-file",
              fileId: entry.fileId,
            });
          });
          setSelectedLayerIdsState((prev) =>
            entry.selectionBefore
              ? resolveLocalHistorySelection(
                  entry.selectionBefore,
                  entry.fileId,
                  entry.before,
                ).selectedLayerIds
              : refreshSelectedLayerIdsFromContent(entry.before, prev, {
                  kind: "design-file",
                  fileId: entry.fileId,
                }),
          );
          return true;
        }
      }
    }

    if (scope === "local") return false;
    const entry =
      contentUndoStackRef.current[contentUndoStackRef.current.length - 1];
    if (!entry) return false;
    const linkedComponent =
      "linkedComponent" in entry && entry.linkedComponent === true;
    if (!canUseOverviewHistory && !linkedComponent) return false;
    const entrySelection =
      contentUndoSelectionStackRef.current[
        contentUndoSelectionStackRef.current.length - 1
      ];
    const { available: changes, remainder } = partitionContentHistoryEntry(
      entry,
      files.map((file) => file.id),
      activeFile?.id,
    );
    if (changes.length === 0) {
      contentUndoStackRef.current.pop();
      contentUndoSelectionStackRef.current.pop();
      prunedUndoHistory += 1;
      return false;
    }
    const preparedReplay = prepareContentHistoryReplay({
      activeFile,
      changes,
      direction: "undo",
      files,
      getFreshActiveContent,
      getScreenContent,
      liveScreenSnapshotsById,
      t,
    });
    if (preparedReplay === STALE_CONTENT_HISTORY_REPLAY) {
      contentUndoStackRef.current.pop();
      contentUndoSelectionStackRef.current.pop();
      prunedUndoHistory += 1;
      toast.add({
        color: "info",
        title: t("designEditor.toasts.undoSkippedConcurrentEdit"),
      });
      return false;
    }
    if (!preparedReplay) {
      contentReplayRefused = true;
      return false;
    }
    // Captured before the replay, so its sources are the content redo restores.
    const selectionAfter =
      contentHistorySelectionAfterRef.current.get(entry) ??
      captureCurrentSelection();
    const acceptedContents = new Map<string, string>();
    let replayAccepted = true;
    suppressContentHistoryRef.current = true;
    try {
      for (const change of changes) {
        if (change.before === change.after) continue;
        if (liveScreenSnapshotsById[change.fileId]) {
          acceptedContents.set(change.fileId, change.before);
          updateLiveScreenSnapshotContent(change.fileId, change.before, {
            recordHistory: false,
          });
          syncLiveScreenSnapshotPreview(change.fileId, change.before);
        } else {
          const prepared = preparedReplay.get(change.fileId);
          if (!prepared) {
            replayAccepted = false;
            break;
          }
          const result =
            change.fileId === activeFile?.id
              ? applyLocalContentUpdate(prepared.nextContent, {
                  historyBeforeContent: prepared.historyBeforeContent,
                  refreshPreview: false,
                  forcePreviewFullDocument: true,
                  allowPreviewNodeSwap: true,
                  immediateSave: true,
                  recordHistory: false,
                })
              : applyFileContentUpdate(change.fileId, prepared.nextContent, {
                  historyBeforeContent: prepared.historyBeforeContent,
                  recordHistory: false,
                  refreshPreview: false,
                });
          if (result.status !== "accepted") {
            replayAccepted = false;
            break;
          }
          acceptedContents.set(change.fileId, result.content);
        }
      }
    } finally {
      suppressContentHistoryRef.current = false;
    }
    if (!replayAccepted) {
      contentReplayRefused = true;
      return false;
    }
    const replayedChanges = changes.map((change) => {
      const prepared = preparedReplay.get(change.fileId);
      const acceptedContent = acceptedContents.get(change.fileId);
      return prepared && acceptedContent !== undefined
        ? {
            ...change,
            before: acceptedContent,
            after: prepared.historyBeforeContent,
          }
        : change;
    });

    contentUndoStackRef.current.pop();
    contentUndoSelectionStackRef.current.pop();
    const remainderEntry = contentHistoryEntryFromChanges(
      remainder,
      linkedComponent,
    );
    if (remainderEntry) {
      contentUndoStackRef.current.push(remainderEntry);
      contentUndoSelectionStackRef.current.push(entrySelection);
      restoreFileContentHistoryOrderToken(historyOrderRef.current, true);
    }
    const appliedEntry = contentHistoryEntryFromChanges(
      replayedChanges,
      linkedComponent,
    )!;
    contentHistorySelectionAfterRef.current.set(appliedEntry, selectionAfter);
    contentRedoStackRef.current = [
      ...contentRedoStackRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
      appliedEntry,
    ];
    contentRedoSelectionStackRef.current = [
      ...contentRedoSelectionStackRef.current.slice(
        -(MAX_DESIGN_UNDO_STACK - 1),
      ),
      entrySelection,
    ];
    redoOrderRef.current = [
      ...redoOrderRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
      "file-content",
    ];
    applyDesignDataHistoryChanges?.(changes, "undo");
    const activeChange = replayedChanges.find(
      (change) =>
        change.fileId === activeFile?.id && change.before !== change.after,
    );
    if (activeChange) {
      setSelectedElement((prev) => {
        if (!prev) return prev;
        return refreshElementInfoFromContent(activeChange.before, prev, {
          kind: "design-file",
          fileId: activeChange.fileId,
        });
      });
      setHoveredElement((prev) => {
        if (!prev) return prev;
        return refreshElementInfoFromContent(activeChange.before, prev, {
          kind: "design-file",
          fileId: activeChange.fileId,
        });
      });
      setSelectedLayerIdsState((prev) =>
        refreshSelectedLayerIdsFromContent(activeChange.before, prev, {
          kind: "design-file",
          fileId: activeChange.fileId,
        }),
      );
    }
    restoreHistorySelection(
      entrySelection,
      Object.fromEntries(
        replayedChanges.map((change) => [change.fileId, change.before]),
      ),
    );
    return true;
  };
  const undoGeometry = (hasOrderEntry = false): boolean => {
    if (!canUseOverviewHistory) return false;
    const hasRemainingOrder = historyOrderRef.current.length > 0;
    if (hasRemainingOrder && !hasOrderEntry) return false;
    const entry = geometryUndoStackRef.current.pop();
    if (!entry) return false;
    const stale = staleGeometryFrameIds(
      entry,
      liveFrameGeometryRef.current,
      entry.after,
    );
    if (stale.length > 0) {
      prunedUndoHistory += 1;
      console.debug(
        "[design] skipping stale geometry undo; frames changed since capture:",
        stale,
      );
      toast.add({
        color: "info",
        title: t("designEditor.toasts.undoSkippedConcurrentEdit"),
      });
      return !hasRemainingOrder && undoGeometry();
    }
    geometryRedoStackRef.current = [
      ...geometryRedoStackRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
      entry,
    ];
    redoOrderRef.current = [
      ...redoOrderRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
      "geometry",
    ];
    writeFrameGeometrySnapshot(
      applyGeometryHistoryDiff(
        getCanvasFrameGeometry(designDataJsonRef.current),
        entry,
        "undo",
      ),
      {
        replacePendingGeometrySave: true,
        syncViewportFrameIds: viewportChangedFrameIds(
          entry.after,
          entry.before,
        ),
      },
    );
    if (entry.linkedContentChanges?.length) {
      applyGeometryHistoryContentChanges?.(entry.linkedContentChanges, "undo");
    }
    restoreHistorySelection(
      entry.selectionBefore,
      Object.fromEntries(
        (entry.linkedContentChanges ?? []).map((change) => [
          change.fileId,
          change.before,
        ]),
      ),
    );
    return true;
  };
  const undoFileCreation = () => {
    if (!canUseOverviewHistory) return false;
    const stack = fileCreationUndoStackRef.current;
    const entry = stack[stack.length - 1];
    if (!entry) return false;
    let batchStart = stack.length - 1;
    while (
      batchStart > 0 &&
      entry.historyBatchId &&
      stack[batchStart - 1]?.historyBatchId === entry.historyBatchId
    ) {
      batchStart -= 1;
    }
    const historyOrderIndex = historyOrderRef.current.length;
    const entries: FileCreationHistoryEntry[] = [];
    const createdFiles: DesignFile[] = [];
    for (const item of stack.slice(batchStart)) {
      const created = files.find((file) =>
        item.createdFileId
          ? file.id === item.createdFileId
          : file.filename === item.filename,
      );
      if (!created) return false;
      createdFiles.push(created);
      entries.push(
        item.filename === created.filename
          ? item
          : { ...item, filename: created.filename },
      );
    }
    fileHistoryMutationPendingRef.current = true;
    syncUndoRedoState();
    stack.splice(batchStart, entries.length);
    fileCreationRedoStackRef.current = [
      ...fileCreationRedoStackRef.current.slice(
        -(MAX_DESIGN_UNDO_STACK - entries.length),
      ),
      ...entries,
    ];
    const nextRedoOrder = [
      ...redoOrderRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
      "file-created" as const,
    ];
    redoOrderRef.current = nextRedoOrder;
    const reconcileDuplicateStackUndo = (
      settledEntries: FileCreationHistoryEntry[],
      deletedFiles: DesignFile[],
      persistWhenNoStackChange = false,
    ) => {
      const settledEntrySet = new Set(settledEntries);
      fileCreationRedoStackRef.current = fileCreationRedoStackRef.current.map(
        (item) =>
          settledEntrySet.has(item)
            ? { ...item, duplicateStackUndoSettled: true }
            : item,
      );
      const settledDuplicateEntries = fileCreationRedoStackRef.current.filter(
        (item) => item.duplicateStack && item.duplicateStackUndoSettled,
      );
      const unappliedDuplicateEntries = settledDuplicateEntries.filter(
        (item) => !item.duplicateStackUndoApplied,
      );
      const duplicateStackChanges = unappliedDuplicateEntries.flatMap((item) =>
        item.duplicateStack ? [item.duplicateStack] : [],
      );
      if (duplicateStackChanges.length === 0 && !persistWhenNoStackChange)
        return;

      const deletedDuplicateIds = new Set([
        ...deletedFiles.map((file) => file.id),
        ...settledDuplicateEntries.flatMap((item) =>
          item.createdFileId ? [item.createdFileId] : [],
        ),
      ]);
      const survivingDuplicateStackChanges = duplicateStackChanges.map(
        (change) => ({
          before: Object.fromEntries(
            Object.entries(change.before).filter(
              ([frameId]) => !deletedDuplicateIds.has(frameId),
            ),
          ),
          after: Object.fromEntries(
            Object.entries(change.after).filter(
              ([frameId]) => !deletedDuplicateIds.has(frameId),
            ),
          ),
        }),
      );
      const persistedGeometry = getCanvasFrameGeometry(
        designDataJsonRef.current,
      );
      const currentGeometry = { ...persistedGeometry };
      for (const [frameId, liveFrame] of Object.entries(
        liveFrameGeometryRef.current,
      )) {
        const persistedFrame = persistedGeometry[frameId];
        currentGeometry[frameId] = { ...persistedFrame, ...liveFrame };
        if (typeof persistedFrame?.z === "number") {
          currentGeometry[frameId] = {
            ...currentGeometry[frameId],
            z: persistedFrame.z,
          };
        }
      }
      for (const deletedFile of deletedFiles) {
        delete currentGeometry[deletedFile.id];
      }
      for (const item of settledDuplicateEntries) {
        if (item.createdFileId) delete currentGeometry[item.createdFileId];
      }
      const restored = applyDuplicateStackHistoryChanges(
        currentGeometry,
        survivingDuplicateStackChanges.reverse(),
        "undo",
      );
      if (restored.staleFrameIds.length > 0) {
        console.debug(
          "[design] skipping stale duplicate stack undo; frames changed since capture:",
          restored.staleFrameIds,
        );
        toast.add({
          color: "info",
          title: t("designEditor.toasts.undoSkippedConcurrentEdit"),
        });
        writeFrameGeometrySnapshot(currentGeometry);
        return;
      }
      writeFrameGeometrySnapshot(restored.geometryById);
      const appliedFilenames = new Set(
        unappliedDuplicateEntries.map((item) => item.filename),
      );
      fileCreationRedoStackRef.current = fileCreationRedoStackRef.current.map(
        (item) =>
          appliedFilenames.has(item.filename)
            ? { ...item, duplicateStackUndoApplied: true }
            : item,
      );
    };
    performDeleteFiles(createdFiles, {
      skipFileCreationRedoPrune: true,
      preserveHistory: true,
      onMutationSettled: (deletedFiles, failedFiles, snapshots = []) => {
        const deletedFilenames = new Set(
          deletedFiles.map((file) => file.filename),
        );
        const retiredSources = new Set(
          [...deletedFiles, ...snapshots, ...entries]
            .filter(
              (file) =>
                deletedFilenames.has(file.filename) && file.fileType === "html",
            )
            .map((file) => file.content),
        );
        for (const content of retiredSources)
          releaseRetiredCodeLayerDocument(content);
        if (
          failedFiles.length > 0 ||
          deletedFiles.length !== createdFiles.length
        ) {
          const redoStackBeforeFailure = fileCreationRedoStackRef.current;
          const failedBatchStart = redoStackBeforeFailure.findIndex((item) =>
            entries.includes(item),
          );
          const precedingBatchKeys = new Set<
            string | FileCreationHistoryEntry
          >();
          if (failedBatchStart >= 0) {
            for (const item of redoStackBeforeFailure.slice(
              0,
              failedBatchStart,
            )) {
              precedingBatchKeys.add(item.historyBatchId ?? item);
            }
          }
          const failedEntries = entries.filter(
            (item) => !deletedFilenames.has(item.filename),
          );
          const failedEntrySet = new Set(failedEntries);
          fileCreationRedoStackRef.current =
            fileCreationRedoStackRef.current.filter(
              (item) => !failedEntrySet.has(item),
            );
          const currentUndoStack = fileCreationUndoStackRef.current;
          const insertionIndex = Math.min(batchStart, currentUndoStack.length);
          const retryEntries =
            deletedFiles.length > 0
              ? failedEntries.map((item) => {
                  const { historyBatchId: _batchId, ...separateEntry } = item;
                  return separateEntry;
                })
              : failedEntries;
          const restoredUndoStack = [
            ...currentUndoStack.slice(0, insertionIndex),
            ...retryEntries,
            ...currentUndoStack.slice(insertionIndex),
          ].slice(-MAX_DESIGN_UNDO_STACK);
          fileCreationUndoStackRef.current = restoredUndoStack;
          if (retryEntries.some((item) => restoredUndoStack.includes(item))) {
            historyOrderRef.current.splice(
              Math.min(historyOrderIndex, historyOrderRef.current.length),
              0,
              "file-created",
            );
          }
          if (deletedFiles.length === 0 && failedBatchStart >= 0) {
            let fileCreationGroupIndex = 0;
            const markerIndex = redoOrderRef.current.findIndex((kind) => {
              if (kind !== "file-created") return false;
              return fileCreationGroupIndex++ === precedingBatchKeys.size;
            });
            if (markerIndex >= 0) redoOrderRef.current.splice(markerIndex, 1);
          }
          if (deletedFiles.length > 0)
            reconcileDuplicateStackUndo(
              entries.filter((item) => deletedFilenames.has(item.filename)),
              deletedFiles,
              true,
            );
          fileHistoryMutationPendingRef.current = false;
          onFileHistoryMutationSettled?.();
          syncUndoRedoState();
          return;
        }
        reconcileDuplicateStackUndo(entries, deletedFiles);
        fileHistoryMutationPendingRef.current = false;
        onFileHistoryMutationSettled?.();
        syncUndoRedoState();
      },
    });
    return true;
  };
  const undoFileDeletion = () => {
    if (!canUseOverviewHistory || !id) return false;
    const entry = fileDeletionUndoStackRef.current.pop();
    if (!entry) return false;
    if (
      Array.isArray(files) &&
      entry.files.length > 0 &&
      !entry.restoredFiles?.length &&
      entry.files.every((file) =>
        files.some(
          (live) =>
            live.id === file.id &&
            typeof live.updatedAt === "string" &&
            live.updatedAt > file.updatedAt,
        ),
      )
    ) {
      prunedUndoHistory += 1;
      return false;
    }

    const remapRestoredHistory = (
      fileIds: ReadonlyMap<string, string>,
      restoredFilesById: ReadonlyMap<string, FileDeletionHistorySnapshot>,
    ) => {
      const undoHistory = remapContentHistory(
        contentUndoStackRef.current,
        contentUndoSelectionStackRef.current,
        contentHistorySelectionAfterRef.current,
        fileIds,
      );
      contentUndoStackRef.current = undoHistory.stack;
      contentUndoSelectionStackRef.current = undoHistory.selections;
      const redoHistory = remapContentHistory(
        contentRedoStackRef.current,
        contentRedoSelectionStackRef.current,
        contentHistorySelectionAfterRef.current,
        fileIds,
      );
      contentRedoStackRef.current = redoHistory.stack;
      contentRedoSelectionStackRef.current = redoHistory.selections;
      geometryUndoStackRef.current = geometryUndoStackRef.current.map((item) =>
        remapGeometryHistory(item, fileIds),
      );
      geometryRedoStackRef.current = geometryRedoStackRef.current.map((item) =>
        remapGeometryHistory(item, fileIds),
      );
      localContentUndoStackRef.current = localContentUndoStackRef.current.map(
        (item) => remapHistoryChange(item, fileIds),
      );
      localContentRedoStackRef.current = localContentRedoStackRef.current.map(
        (item) => remapHistoryChange(item, fileIds),
      );
      clipboardPasteUndoStackRef.current =
        clipboardPasteUndoStackRef.current.map((item) =>
          remapHistoryChange(item, fileIds),
        );
      clipboardPasteRedoStackRef.current =
        clipboardPasteRedoStackRef.current.map((item) =>
          remapHistoryChange(item, fileIds),
        );
      fileCreationUndoStackRef.current = fileCreationUndoStackRef.current.map(
        (item) => remapFileCreationHistoryEntryIds(item, fileIds),
      );
      fileCreationRedoStackRef.current = fileCreationRedoStackRef.current.map(
        (item) => remapFileCreationHistoryEntryIds(item, fileIds),
      );
      const remapDeletionEntry = (other: FileDeletionHistoryEntry) => {
        const remapped = remapFileDeletionHistoryEntryIds(
          other,
          other.files.map((file) => fileIds.get(file.id) ?? file.id),
          fileIds,
        );
        if (remapped.restoredFiles) {
          remapped.restoredFiles = remapped.restoredFiles.map((file) => {
            const restored = restoredFilesById.get(file.id);
            return restored
              ? {
                  ...file,
                  content: restored.content,
                  screenMetadata: restored.screenMetadata,
                  localhostScreen: restored.localhostScreen,
                  geometry: restored.geometry,
                }
              : file;
          });
        }
        return remapped;
      };
      fileDeletionUndoStackRef.current =
        fileDeletionUndoStackRef.current.map(remapDeletionEntry);
      fileDeletionRedoStackRef.current =
        fileDeletionRedoStackRef.current.map(remapDeletionEntry);
    };
    const restoreMetadataAndGeometry = (
      original: FileDeletionHistoryEntry,
      restored: FileDeletionHistoryEntry,
      missingFileIds?: ReadonlySet<string>,
    ) => {
      const metadataRestore = fileDeletionMetadataRestoreChanges(
        original,
        restored,
        designDataJsonRef.current,
        missingFileIds,
      );
      const restoreClaims = fileDeletionRestoreClaims(original, restored);
      if (
        metadataRestore.changes.length > 0 &&
        (!applyDesignDataHistoryChanges ||
          applyDesignDataHistoryChanges(
            metadataRestore.changes,
            "undo",
            restoreClaims,
          ) === false)
      ) {
        throw new Error(t("common.genericError"));
      }
      const nextGeometry = {
        ...getCanvasFrameGeometry(designDataJsonRef.current),
      };
      restored.files.forEach((file, index) => {
        if (
          file.geometry &&
          (original.files[index]?.id !== file.id || !nextGeometry[file.id])
        ) {
          nextGeometry[file.id] = file.geometry;
        }
      });
      writeFrameGeometrySnapshot(nextGeometry);
      return metadataRestore;
    };
    fileHistoryMutationPendingRef.current = true;
    syncUndoRedoState();
    void (async () => {
      const recreatedIds: string[] = [];
      const recreatedCreatedAt: Array<string | null> = [];
      let preparedFiles: ReturnType<typeof prepareDeletedFileRestore>[] = [];
      try {
        // A delete-triggered read can finish late and replace restored geometry.
        await queryClient.cancelQueries({
          queryKey: designMetadataQueryKey(id),
          exact: true,
        });
        preparedFiles = entry.files.map((file) => {
          try {
            return prepareDeletedFileRestore(file);
          } catch (error) {
            console.error("Unable to prove restored Screen identity", error);
            throw new Error(t("common.genericError"));
          }
        });
        for (const [index, file] of entry.files.entries()) {
          const result = (await createFileMutation.mutateAsync({
            designId: id,
            filename: file.filename,
            content: preparedFiles[index]!.content,
            fileType: file.fileType,
            ...(file.restoreClaimId
              ? { restoreClaimId: file.restoreClaimId }
              : {}),
          } as any)) as { id?: string; createdAt?: string | null };
          if (!result.id) {
            throw new Error(`Failed to restore "${file.filename}"`);
          }
          recreatedIds.push(result.id);
          recreatedCreatedAt.push(
            result.createdAt === undefined ? file.createdAt : result.createdAt,
          );
          recorder.log("screen.restored", { from: file.id, to: result.id });
        }

        const restoreEntry = {
          files: [...entry.files, ...(entry.restoredFiles ?? [])],
        };
        const recreatedEntry = remapFileDeletionHistoryEntryIds(restoreEntry, [
          ...recreatedIds,
          ...(entry.restoredFiles ?? []).map((file) => file.id),
        ]);
        recreatedEntry.files = recreatedEntry.files.map((file, index) => ({
          ...file,
          content: preparedFiles[index]?.content ?? file.content,
        }));
        entry.files.forEach((file, index) => {
          const recreatedFile = recreatedEntry.files[index];
          const prepared = preparedFiles[index];
          if (!recreatedFile || !prepared) return;
          optimisticallyInsertCreatedFile?.({
            fileId: recreatedFile.id,
            filename: file.filename,
            fileType: file.fileType,
            content: prepared.content,
            createdAt:
              recreatedCreatedAt[index] === undefined
                ? file.createdAt
                : recreatedCreatedAt[index],
            fileOrderIndex: file.fileOrderIndex,
          });
        });
        const metadataRestore = restoreMetadataAndGeometry(
          restoreEntry,
          recreatedEntry,
        );

        for (const file of recreatedEntry.files) {
          if (!entry.restoredFiles?.some((retained) => retained.id === file.id))
            continue;
          const screenMetadata = getDesignDataRecord(
            designDataJsonRef.current,
            "screenMetadata",
          )[file.id];
          if (isRecord(screenMetadata)) file.screenMetadata = screenMetadata;
          else delete file.screenMetadata;
          const localhostScreen = getDesignDataRecord(
            designDataJsonRef.current,
            "localhostScreens",
          )[file.id];
          if (isRecord(localhostScreen)) file.localhostScreen = localhostScreen;
          else delete file.localhostScreen;
          const geometry = getCanvasFrameGeometry(designDataJsonRef.current)[
            file.id
          ];
          if (geometry) file.geometry = geometry;
          else delete file.geometry;
        }

        const fileIds = new Map(
          entry.files.map((file, index) => [file.id, recreatedIds[index]!]),
        );
        preparedFiles.forEach((prepared, index) =>
          prepared.mapNodeIds(recreatedIds[index]!),
        );
        remapRestoredHistory(
          fileIds,
          new Map(
            recreatedEntry.files
              .slice(0, entry.files.length)
              .map((file) => [file.id, file]),
          ),
        );
        fileDeletionRedoStackRef.current = [
          ...fileDeletionRedoStackRef.current.slice(
            -(MAX_DESIGN_UNDO_STACK - 1),
          ),
          recreatedEntry,
        ];
        redoOrderRef.current = [
          ...redoOrderRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
          "file-deleted",
        ];
        if (metadataRestore.skippedVariantMemberships) {
          toast.add({
            color: "info",
            title: t("designEditor.toasts.undoSkippedConcurrentEdit"),
          });
        }
        // A refetch here can overwrite restored geometry before its queued save finishes.
        const firstRestoredId = recreatedEntry.files[0]?.id;
        if (firstRestoredId) {
          setActiveFileId(firstRestoredId);
          setOverviewSelectedScreenIds(
            recreatedEntry.files.map((file) => file.id),
          );
          setSelectedLayerIdsState(recreatedEntry.files.map((file) => file.id));
        }
      } catch (error) {
        clearPendingHistory?.();
        const cleanupResults = await Promise.allSettled(
          recreatedIds.map((fileId) =>
            deleteFileMutation.mutateAsync({
              id: fileId,
              allowLockedLayers: true,
            } as any),
          ),
        );
        const cleanupFailedFileIds = new Set<string>();
        cleanupResults.forEach((result, index) => {
          const file = entry.files[index];
          if (result.status === "rejected" && file) {
            cleanupFailedFileIds.add(file.id);
          }
        });
        const survivorIds = new Map(
          entry.files.flatMap((file, index) =>
            cleanupFailedFileIds.has(file.id)
              ? [[file.id, recreatedIds[index]!]]
              : [],
          ),
        );
        const survivorEntry = {
          files: [
            ...entry.files.filter((file) => cleanupFailedFileIds.has(file.id)),
            ...(entry.restoredFiles ?? []),
          ],
        };
        const restoredSurvivors = remapFileDeletionHistoryEntryIds(
          survivorEntry,
          survivorEntry.files.map(
            (file) => survivorIds.get(file.id) ?? file.id,
          ),
          survivorIds,
        );
        const restoredContentById = new Map(
          entry.files.flatMap((file, index) => {
            const restoredId = survivorIds.get(file.id);
            return restoredId
              ? [[restoredId, preparedFiles[index]!.content]]
              : [];
          }),
        );
        restoredSurvivors.files = restoredSurvivors.files.map((file) => ({
          ...file,
          content: restoredContentById.get(file.id) ?? file.content,
        }));
        if (survivorIds.size > 0) {
          remapRestoredHistory(
            survivorIds,
            new Map(
              restoredSurvivors.files
                .filter((file) => restoredContentById.has(file.id))
                .map((file) => [file.id, file]),
            ),
          );
        }
        const retryableEntry = filterFileDeletionHistoryEntry(
          remapFileDeletionHistoryEntryIds(
            entry,
            entry.files.map((file) => survivorIds.get(file.id) ?? file.id),
            survivorIds,
          ),
          new Set(
            entry.files
              .filter((file) => !cleanupFailedFileIds.has(file.id))
              .map((file) => file.id),
          ),
        );
        if (restoredSurvivors.files.length > 0) {
          retryableEntry.restoredFiles = restoredSurvivors.files;
        }
        if (
          retryableEntry.files.length > 0 ||
          retryableEntry.restoredFiles?.length
        ) {
          fileDeletionUndoStackRef.current = [
            ...fileDeletionUndoStackRef.current.slice(
              -(MAX_DESIGN_UNDO_STACK - 1),
            ),
            retryableEntry,
          ];
          historyOrderRef.current = [
            ...historyOrderRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
            "file-deleted",
          ];
        }
        if (restoredSurvivors.files.length > 0) {
          try {
            restoreMetadataAndGeometry(
              survivorEntry,
              restoredSurvivors,
              new Set(retryableEntry.files.map((file) => file.id)),
            );
          } catch {
            // The retained entry retries metadata without creating survivors again.
          }
        }
        void queryClient.invalidateQueries({
          queryKey: ["action", "get-design"],
        });
        toast.add({
          type: "error",
          title:
            cleanupFailedFileIds.size > 0 || !(error instanceof Error)
              ? t("common.genericError")
              : error.message,
        });
      } finally {
        fileHistoryMutationPendingRef.current = false;
        onFileHistoryMutationSettled?.();
        syncUndoRedoState();
      }
    })();
    return true;
  };

  const tryUndoActions = (...actions: Array<() => boolean>) => {
    for (const action of actions) {
      if (action()) return true;
      if (contentReplayRefused) return false;
    }
    return false;
  };
  const undoByOrder = (preferred?: UndoRedoOrderKind) => {
    if (preferred === "clipboard-paste") return undoClipboardPaste();
    if (preferred === "file-deleted") {
      const prunedBefore = prunedUndoHistory;
      if (undoFileDeletion()) return true;
      if (prunedUndoHistory > prunedBefore) return false;
      return tryUndoActions(undoFileCreation, undoContent, undoGeometry);
    }
    if (preferred === "file-created")
      return tryUndoActions(
        undoFileCreation,
        undoFileDeletion,
        undoContent,
        undoGeometry,
      );
    if (preferred === "geometry") return undoGeometry(true);
    if (preferred === "file-content") {
      const prunedBefore = prunedUndoHistory;
      if (undoContent("global")) return true;
      if (contentReplayRefused || prunedUndoHistory > prunedBefore)
        return false;
      return undoGeometry();
    }
    if (preferred === "content") {
      const prunedBefore = prunedUndoHistory;
      if (undoContent("local")) return true;
      if (contentReplayRefused) return false;
      if (undoContent("global")) return true;
      if (contentReplayRefused || prunedUndoHistory > prunedBefore)
        return false;
      return undoGeometry();
    }
    return tryUndoActions(undoFileDeletion, undoContent, undoGeometry);
  };
  let didUndo = false;
  if (canUseOverviewHistory) {
    while (!didUndo) {
      const preferred =
        historyOrderRef.current[historyOrderRef.current.length - 1];
      if (preferred === "clipboard-paste") {
        const prunedBefore = prunedUndoHistory;
        didUndo = undoClipboardPaste();
        if (
          didUndo ||
          prunedUndoHistory === prunedBefore ||
          contentReplayRefused
        )
          break;
        continue;
      }
      historyOrderRef.current.pop();
      didUndo = undoByOrder(preferred);
      if (contentReplayRefused) {
        if (preferred !== undefined) historyOrderRef.current.push(preferred);
        break;
      }
      if (didUndo || preferred === undefined) break;
    }
  } else {
    const preferred =
      historyOrderRef.current[historyOrderRef.current.length - 1];
    const linkedEntry =
      contentUndoStackRef.current[contentUndoStackRef.current.length - 1];
    const canUndoLinkedEntry =
      !!linkedEntry &&
      "linkedComponent" in linkedEntry &&
      linkedEntry.linkedComponent === true;
    if (preferred === "clipboard-paste") {
      didUndo = undoClipboardPaste();
      while (!didUndo && prunedUndoHistory > 0 && !contentReplayRefused) {
        const nextPreferred =
          historyOrderRef.current[historyOrderRef.current.length - 1];
        if (
          nextPreferred === undefined ||
          nextPreferred === "clipboard-paste"
        ) {
          break;
        }
        historyOrderRef.current = historyOrderRef.current.slice(0, -1);
        const prunedBeforeReplay = prunedUndoHistory;
        didUndo = undoByOrder(nextPreferred);
        if (contentReplayRefused) {
          historyOrderRef.current.push(nextPreferred);
          break;
        }
        if (!didUndo && prunedUndoHistory === prunedBeforeReplay) {
          historyOrderRef.current.push(nextPreferred);
          break;
        }
      }
    } else if (preferred === "file-content" && canUndoLinkedEntry) {
      historyOrderRef.current.pop();
      didUndo = undoContent("global");
      if (!didUndo && prunedUndoHistory === 0)
        historyOrderRef.current.push(preferred);
    } else if (preferred === "content") {
      historyOrderRef.current.pop();
      didUndo = undoContent("local");
      if (!didUndo) historyOrderRef.current.push(preferred);
    } else if (preferred === undefined) {
      didUndo = undoContent("local");
    }
  }
  if (didUndo || prunedUndoHistory > 0) {
    syncUndoRedoState();
  }
}
