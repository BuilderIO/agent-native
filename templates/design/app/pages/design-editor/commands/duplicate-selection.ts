import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { CodeLayerNode } from "@shared/code-layer";
import { buildCodeLayerProjection } from "@shared/code-layer";
import { remapClonedNativeEffectBindings } from "@shared/native-effect-cloning";
import type { Dispatch, RefObject, SetStateAction } from "react";
import * as Y from "yjs";

import { trace } from "@/components/design/design-trace";
import type {
  ElementInfo,
  RuntimeStructureInsertRequest,
} from "@/components/design/types";
import type { ClipboardContentMutationPublication } from "@/lib/clipboard-content-lineage";
import {
  extractLayerPosition,
  getElementOuterHtml,
  insertClonedHtmlLayer,
  insertClonedHtmlLayers,
  planLinkedComponentStructureClone,
  prepareClonedHtmlLayersForLiveInsert,
  type ComponentCloneBatchContext,
  type LinkedComponentStructureClonePlan,
} from "@/pages/design-editor/clone-and-pen-edit";
import {
  codeLayerSelectorAliases,
  elementInfoFromCodeLayerNode,
  indexNodesById,
} from "@/pages/design-editor/code-layer-state";
import type { SelectedCanvasLayerSnapshot } from "@/pages/design-editor/command-types";
import type { ApplyFileContentUpdateResult } from "@/pages/design-editor/commands/apply-file-content-update";
import type { ApplyLocalContentUpdateResult } from "@/pages/design-editor/commands/apply-local-content-update";
import { runRepeatItemEdit } from "@/pages/design-editor/commands/repeat-item-edit";
import {
  mapAcceptedSelectionNode,
  projectAcceptedSource,
} from "@/pages/design-editor/commands/selection-publication";
import { isStandaloneHttpUrl } from "@/pages/design-editor/editor-state";
import {
  captureContentUndoStackTop,
  captureYjsUndoStackTop,
  stampContentHistorySelectionAfter,
  stampLocalContentHistorySelectionAfter,
  stampLocalContentHistorySelectionBefore,
  stampYjsUndoSelection,
  stampYjsUndoSelectionAfter,
  type ContentHistoryEntry,
  type ContentHistorySelectionAfterMap,
  type ContentHistoryChange,
  type GeometryHistorySelection,
  type YjsUndoSelectionSnapshot,
} from "@/pages/design-editor/history";
import type { DesignFile } from "@/pages/design-editor/types";

import type { ApplyLinkedComponentEdit } from "./linked-component-structure";

let duplicateSelectionBatchSequence = 0;

function planLinkedDuplicateSelection(args: {
  content: string;
  group: SelectedCanvasLayerSnapshot[];
  source: {
    kind: "design-file";
    designId?: string;
    fileId: string;
    filename?: string;
  };
  componentLinks: ComponentCloneBatchContext;
  repeatTransform: { dx: number; dy: number } | null;
  onUnsupportedStructure: () => void;
}): LinkedComponentStructureClonePlan | null {
  let content = args.content;
  let targetNodeId: string | null = null;
  const selectionNodeIds: string[] = [];
  const nodeIdMap = new Map<string, string>();
  for (const snapshot of args.group) {
    const projection = buildCodeLayerProjection(content, {
      source: args.source,
    });
    const anchorNode =
      projection.nodes.find(
        (node) =>
          node.id === snapshot.node.id ||
          node.dataAttributes["data-agent-native-node-id"] ===
            snapshot.rootNodeId,
      ) ?? snapshot.node;
    const sourcePosition = extractLayerPosition(snapshot.html);
    const plan = planLinkedComponentStructureClone(content, [snapshot.html], {
      onUnsupportedStructure: args.onUnsupportedStructure,
      targetSelectors: codeLayerSelectorAliases(anchorNode),
      placement: "after",
      stripRootPosition: !sourcePosition,
      positions: sourcePosition
        ? [
            {
              x: sourcePosition.x + (args.repeatTransform?.dx ?? 0),
              y: sourcePosition.y + (args.repeatTransform?.dy ?? 0),
              space: "layout",
            },
          ]
        : undefined,
      componentLinks: args.componentLinks,
    });
    if (!plan) return null;
    targetNodeId ??= plan.targetNodeId;
    if (targetNodeId !== plan.targetNodeId) return null;
    content = plan.mainAfter;
    selectionNodeIds.push(...plan.selectionNodeIds);
    plan.nodeIdMap.forEach((value, key) => nodeIdMap.set(key, value));
  }
  return targetNodeId
    ? {
        mainBefore: args.content,
        mainAfter: content,
        targetNodeId,
        selectionNodeIds,
        rootNodeIds: selectionNodeIds,
        nodeIdMap,
      }
    : null;
}

export interface DuplicateSelectionArgs {
  activeFile: DesignFile | undefined;
  applyLinkedComponentEdit?: ApplyLinkedComponentEdit;
  clearExplicitOverviewScreenSelection?: () => void;
  designId: string | undefined;
  applyFileContentUpdate: (
    fileId: string,
    nextContent: string,
    options?: {
      refreshPreview?: boolean;
      skipPreview?: boolean;
      forcePreviewFullDocument?: boolean;
      persist?: boolean;
      recordHistory?: boolean;
      updatedAt?: string;
      clipboardMutation?: ClipboardContentMutationPublication;
      selectionBefore?: YjsUndoSelectionSnapshot;
    },
  ) => ApplyFileContentUpdateResult;
  applyLocalContentUpdate: (
    nextContent: string,
    options?: {
      refreshPreview?: boolean;
      skipPreview?: boolean;
      forcePreviewFullDocument?: boolean;
      immediateSave?: boolean;
      persist?: boolean;
      recordHistory?: boolean;
      historyBeforeContent?: string;
      updatedAt?: string;
      clipboardMutation?: ClipboardContentMutationPublication;
    },
  ) => ApplyLocalContentUpdateResult;
  canEditDesign: boolean;
  canEditLiveScreen?: boolean;
  files: DesignFile[];
  getFreshActiveContent: () => string;
  getScreenContent: (screenId: string) => string;
  getSelectedLayerSnapshots: () => SelectedCanvasLayerSnapshot[];
  handleDuplicateScreen: (
    screenId: string,
    request?: {
      canvasPosition?: { x: number; y: number };
      historyBatchId?: string;
      duplicateStackSourceIds?: string[];
    },
  ) => void;
  lastDuplicateTransformRef: RefObject<DuplicateTransform | null>;
  contentHistorySelectionAfterRef?: RefObject<ContentHistorySelectionAfterMap>;
  contentUndoStackRef?: RefObject<ContentHistoryEntry[]>;
  localContentUndoStackRef?: RefObject<ContentHistoryChange[]>;
  recordContentHistoryEntry?: (entry: ContentHistoryEntry) => void;
  overviewSelectedScreenIds: string[];
  runtimeStructureInsertRevisionRef?: RefObject<number>;
  selectionBefore?: GeometryHistorySelection;
  selectedCanvasSelector: string;
  selectedElement: ElementInfo | null;
  selectedLayerIdsState: string[];
  setRuntimeStructureInsertRequest?: Dispatch<
    SetStateAction<
      (RuntimeStructureInsertRequest & { screenId: string }) | null
    >
  >;
  setOverviewSelectedScreenIds: Dispatch<SetStateAction<string[]>>;
  setSelectedElement: Dispatch<SetStateAction<ElementInfo | null>>;
  setSelectedLayerIdsState: Dispatch<SetStateAction<string[]>>;
  /** Loads selected screens whose source is not loaded, then duplicates again. */
  loadUnloadedScreens?: (screenIds: string[]) => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  undoManagerRef: RefObject<Y.UndoManager | null>;
  viewModeRef: RefObject<"single" | "overview">;
}

interface DuplicateTransform {
  rootNodeIds: string[];
  dx: number;
  dy: number;
  /** One duplicate and where its source sat, so a later move of it, however
   * many commits it took, is the offset the next duplicate repeats. */
  anchor?: { rootNodeId: string; sourceX: number; sourceY: number };
}

function resolveRepeatOffset(
  transform: DuplicateTransform,
  snapshots: readonly SelectedCanvasLayerSnapshot[],
): { dx: number; dy: number } {
  const anchor = transform.anchor;
  const anchorSnapshot = anchor
    ? snapshots.find(
        (snapshot) =>
          (snapshot.rootNodeId ?? snapshot.node.id) === anchor.rootNodeId,
      )
    : undefined;
  const current = anchorSnapshot
    ? extractLayerPosition(anchorSnapshot.html)
    : null;
  return anchor && current
    ? { dx: current.x - anchor.sourceX, dy: current.y - anchor.sourceY }
    : { dx: transform.dx, dy: transform.dy };
}

export function runDuplicateSelection({
  activeFile,
  applyLinkedComponentEdit,
  clearExplicitOverviewScreenSelection,
  designId,
  applyFileContentUpdate,
  applyLocalContentUpdate,
  canEditDesign,
  canEditLiveScreen = false,
  files,
  getFreshActiveContent,
  getScreenContent,
  getSelectedLayerSnapshots,
  handleDuplicateScreen,
  lastDuplicateTransformRef,
  contentHistorySelectionAfterRef,
  contentUndoStackRef,
  localContentUndoStackRef,
  recordContentHistoryEntry,
  overviewSelectedScreenIds,
  runtimeStructureInsertRevisionRef,
  selectionBefore,
  selectedCanvasSelector,
  selectedElement,
  selectedLayerIdsState,
  setRuntimeStructureInsertRequest,
  setOverviewSelectedScreenIds,
  setSelectedElement,
  setSelectedLayerIdsState,
  t,
  undoManagerRef,
  viewModeRef,
  loadUnloadedScreens,
}: DuplicateSelectionArgs) {
  trace("structure", "duplicate-selection", {
    canEdit: canEditDesign || canEditLiveScreen,
    selectedLayers: selectedLayerIdsState.length,
    activeFileId: activeFile?.id ?? null,
    viewMode: viewModeRef.current,
  });
  if (!activeFile) return;
  const structure: { unsupported: boolean } = { unsupported: false };
  const onUnsupportedStructure = () => {
    structure.unsupported = true;
    toast.add({
      type: "error",
      title: t("designEditor.componentInstances.linkedStructureUnsupported"),
    });
  };
  const reportDuplicateFailed = () =>
    toast.add({
      type: "error",
      title: t("designEditor.toasts.duplicateElementFailed"),
    });
  const snapshots = getSelectedLayerSnapshots();
  const liveScreenSelection =
    canEditLiveScreen &&
    Boolean(
      activeFile &&
      isStandaloneHttpUrl(activeFile.content ?? "") &&
      snapshots.length > 0 &&
      snapshots.every((snapshot) => snapshot.sourceFileId === activeFile.id),
    );
  if (!canEditDesign && !liveScreenSelection) return;
  undoManagerRef.current?.stopCapturing();
  if (canEditDesign && activeFile && selectedElement?.repeat) {
    const edit = runRepeatItemEdit({
      content: getFreshActiveContent(),
      target: selectedElement.repeat,
      operation: { kind: "duplicate" },
    });
    if (edit.status === "written") {
      clearExplicitOverviewScreenSelection?.();
      applyLocalContentUpdate(edit.content, {
        forcePreviewFullDocument: true,
      });
      return;
    }
    if (edit.status === "refused") {
      trace("structure", "repeat-item-refused", {
        operation: "duplicate",
        reason: edit.reason,
      });
      toast.add({
        type: "error",
        title: t(
          edit.refusal === "no-item"
            ? "designEditor.toasts.repeatRowPickOnCanvas"
            : "designEditor.toasts.repeatListNotEditable",
        ),
      });
      return;
    }
  }
  if (snapshots.length > 0) {
    const currentSourceIds = snapshots
      .map((snapshot) => snapshot.rootNodeId ?? snapshot.node.id)
      .sort();
    const repeatTransform =
      lastDuplicateTransformRef.current &&
      lastDuplicateTransformRef.current.rootNodeIds.length ===
        currentSourceIds.length &&
      lastDuplicateTransformRef.current.rootNodeIds.every(
        (id, index) => id === currentSourceIds[index],
      )
        ? resolveRepeatOffset(lastDuplicateTransformRef.current, snapshots)
        : null;
    const nextDuplicateRootNodeIds: string[] = [];
    let nextDuplicateAnchor: DuplicateTransform["anchor"];

    if (liveScreenSelection) {
      const sourcePositions = snapshots.map((snapshot) =>
        extractLayerPosition(snapshot.html),
      );
      const prepared = prepareClonedHtmlLayersForLiveInsert(
        activeFile!.content ?? "",
        snapshots.map((snapshot) => snapshot.html),
        {
          stripRootPosition: true,
          positions: sourcePositions.map((position) =>
            position
              ? {
                  x: position.x + (repeatTransform?.dx ?? 0),
                  y: position.y + (repeatTransform?.dy ?? 0),
                  space: "layout" as const,
                }
              : undefined,
          ),
        },
      );
      if (
        prepared &&
        runtimeStructureInsertRevisionRef &&
        setRuntimeStructureInsertRequest
      ) {
        clearExplicitOverviewScreenSelection?.();
        const anchorSelector =
          selectedElement?.runtimeSelector ??
          selectedCanvasSelector ??
          selectedElement?.selector;
        const anchorSourceId =
          selectedElement?.runtimeSourceId ??
          selectedElement?.sourceId ??
          (snapshots.length === 1
            ? (snapshots[0]!.rootNodeId ?? snapshots[0]!.node.id)
            : undefined);
        const hasAnchor = Boolean(anchorSelector);
        runtimeStructureInsertRevisionRef.current += 1;
        setRuntimeStructureInsertRequest({
          requestId: runtimeStructureInsertRevisionRef.current,
          screenId: activeFile!.id,
          html: prepared.htmlFragments[0]!,
          additionalHtml: prepared.htmlFragments.slice(1),
          anchor: hasAnchor
            ? { selector: anchorSelector!, sourceId: anchorSourceId }
            : { selector: "body" },
          placement: hasAnchor ? "after" : "inside",
        });
        lastDuplicateTransformRef.current = {
          rootNodeIds: [...prepared.rootNodeIds].sort(),
          dx: repeatTransform?.dx ?? 0,
          dy: repeatTransform?.dy ?? 0,
        };
        return;
      }
    }

    const componentDocuments = files.map((file) => ({
      source: {
        kind: "design-file" as const,
        designId,
        fileId: file.id,
        filename: file.filename,
      },
      content: getScreenContent(file.id),
    }));
    const selectedIds: string[] = [];
    const selectedScreenIds: string[] = [];
    let lastActiveNode: CodeLayerNode | null = null;
    let activeSelectedIds: string[] = [];
    let activeSelectionBefore: YjsUndoSelectionSnapshot | undefined;
    let activeUndoStackTopBefore: ReturnType<typeof captureYjsUndoStackTop>;
    let activeLocalUndoStackTopBefore: ContentHistoryChange | undefined;
    let activeContentHistoryTopBefore: ContentHistoryEntry | undefined;
    let activeContentAfter: string | undefined;
    let activeYjsHistoryRecorded = false;

    if (!canEditDesign) return;

    const sortedSnapshotsByFile = new Map(
      files.map((file) => [
        file.id,
        snapshots
          .filter((snapshot) => snapshot.sourceFileId === file.id)
          .sort((a, b) => b.sourceIndex - a.sourceIndex),
      ]),
    );
    const linkedGroups = [...sortedSnapshotsByFile.values()].filter(
      (group) => group.length > 0,
    );
    if (applyLinkedComponentEdit && linkedGroups.length === 1) {
      const group = linkedGroups[0]!;
      const file = files.find(
        (candidate) => candidate.id === group[0]!.sourceFileId,
      );
      if (file) {
        const source = {
          kind: "design-file" as const,
          designId,
          fileId: file.id,
          filename: file.filename,
        };
        const componentLinks: ComponentCloneBatchContext = {
          sourceFileIds: group.map((snapshot) => snapshot.sourceFileId),
          targetSource: source,
          documents: componentDocuments,
        };
        const plan = planLinkedDuplicateSelection({
          content: getScreenContent(file.id),
          group,
          source,
          componentLinks,
          repeatTransform,
          onUnsupportedStructure,
        });
        if (plan) {
          clearExplicitOverviewScreenSelection?.();
          applyLinkedComponentEdit(
            file.id,
            plan.targetNodeId,
            {
              kind: "structure",
              before: plan.mainBefore,
              after: plan.mainAfter,
              selectionNodeIds: plan.selectionNodeIds,
            },
            selectionBefore,
          );
          return;
        }
      }
    }

    const preparedFiles: Array<{
      file: DesignFile;
      source: {
        kind: "design-file";
        designId?: string;
        fileId: string;
        filename: string;
      };
      before: string;
      content: string;
      insertedRootNodeIds: string[];
      sourcePositionByInsertedRootId: Map<string, { x: number; y: number }>;
    }> = [];
    for (const file of files) {
      const group = sortedSnapshotsByFile.get(file.id) ?? [];
      if (group.length === 0) continue;
      const before = getScreenContent(file.id);
      const source = {
        kind: "design-file" as const,
        ...(designId ? { designId } : {}),
        fileId: file.id,
        filename: file.filename,
      };
      const insertedRootNodeIds: string[] = [];
      const sourcePositionByInsertedRootId = new Map<
        string,
        { x: number; y: number }
      >();
      const nodesById = indexNodesById(
        buildCodeLayerProjection(before, { source }).nodes,
      );
      const sourcePositions = group.map((snapshot) =>
        extractLayerPosition(snapshot.html),
      );
      const result = insertClonedHtmlLayers(
        before,
        group.map((snapshot) => snapshot.html),
        {
          onUnsupportedStructure,
          anchorSelectorsByLayer: group.map((snapshot) =>
            codeLayerSelectorAliases(
              nodesById.get(snapshot.node.id) ??
                nodesById.get(snapshot.rootNodeId ?? "") ??
                snapshot.node,
            ),
          ),
          placement: "after",
          stripRootPosition: true,
          positions: sourcePositions.map((position) =>
            position
              ? {
                  x: position.x + (repeatTransform?.dx ?? 0),
                  y: position.y + (repeatTransform?.dy ?? 0),
                  space: "layout" as const,
                }
              : undefined,
          ),
          componentLinks: {
            sourceFileIds: group.map((snapshot) => snapshot.sourceFileId),
            targetSource: source,
            documents: componentDocuments,
          },
        },
      );
      if (structure.unsupported) return;
      if (!result) {
        reportDuplicateFailed();
        return;
      }
      result.rootNodeIds.forEach((rootNodeId, index) => {
        insertedRootNodeIds.unshift(rootNodeId);
        const sourcePosition = sourcePositions[index];
        if (sourcePosition) {
          sourcePositionByInsertedRootId.set(rootNodeId, sourcePosition);
        }
      });
      preparedFiles.push({
        file,
        source,
        before,
        content: remapClonedNativeEffectBindings(
          result.content,
          result.nodeIdMap,
        ),
        insertedRootNodeIds,
        sourcePositionByInsertedRootId,
      });
    }

    const recordAsOneStep =
      recordContentHistoryEntry &&
      preparedFiles.length > 1 &&
      viewModeRef.current === "overview";
    const publishedChanges: ContentHistoryChange[] = [];
    for (const {
      file,
      source,
      before,
      content,
      insertedRootNodeIds,
      sourcePositionByInsertedRootId,
    } of preparedFiles) {
      const submittedNodesById = indexNodesById(
        buildCodeLayerProjection(content, { source }).nodes,
      );
      const tracksActiveSelectionHistory = file.id === activeFile?.id;
      if (tracksActiveSelectionHistory) {
        activeSelectionBefore = {
          selectedElement:
            snapshots.length === 1 && snapshots[0]?.sourceFileId === file.id
              ? elementInfoFromCodeLayerNode(snapshots[0].node)
              : selectedElement,
          selectedLayerIds:
            selectionBefore?.selectedLayerIds ?? selectedLayerIdsState,
          ...(selectionBefore?.sourceContentByFileId
            ? { sourceContentByFileId: selectionBefore.sourceContentByFileId }
            : {}),
          ...(selectionBefore?.sourceFileIdByFileId
            ? { sourceFileIdByFileId: selectionBefore.sourceFileIdByFileId }
            : {}),
        };
        if (viewModeRef.current === "single") {
          activeUndoStackTopBefore = captureYjsUndoStackTop(
            undoManagerRef.current,
          );
          activeLocalUndoStackTopBefore =
            localContentUndoStackRef?.current[
              localContentUndoStackRef.current.length - 1
            ];
        } else if (contentUndoStackRef) {
          activeContentHistoryTopBefore = captureContentUndoStackTop(
            contentUndoStackRef.current,
          );
        }
      }
      const publication = applyFileContentUpdate(file.id, content, {
        forcePreviewFullDocument: true,
        refreshPreview: false,
        ...(recordAsOneStep ? { recordHistory: false } : {}),
        ...(activeSelectionBefore && tracksActiveSelectionHistory
          ? { selectionBefore: activeSelectionBefore }
          : {}),
      });
      if (publication.status !== "accepted") {
        for (const change of publishedChanges) {
          applyFileContentUpdate(change.fileId, change.before, {
            forcePreviewFullDocument: true,
            refreshPreview: false,
            ...(recordAsOneStep ? { recordHistory: false } : {}),
          });
        }
        reportDuplicateFailed();
        return;
      }
      publishedChanges.push({
        fileId: file.id,
        before,
        after: publication.content,
      });
      selectedScreenIds.push(file.id);
      if (tracksActiveSelectionHistory) {
        activeContentAfter = publication.content;
        activeYjsHistoryRecorded = publication.yjsHistoryRecorded === true;
      }
      const finalProjection = projectAcceptedSource(publication, source);
      insertedRootNodeIds.forEach((rootNodeId) => {
        const submittedNode = submittedNodesById.get(rootNodeId);
        const insertedNode = mapAcceptedSelectionNode(
          publication,
          finalProjection,
          submittedNode,
        );
        if (!insertedNode) return;
        selectedIds.push(insertedNode.id);
        if (file.id === activeFile?.id) activeSelectedIds.push(insertedNode.id);
        const duplicateRootNodeId =
          insertedNode.dataAttributes["data-agent-native-node-id"] ??
          insertedNode.id;
        nextDuplicateRootNodeIds.push(duplicateRootNodeId);
        const sourcePosition = sourcePositionByInsertedRootId.get(rootNodeId);
        if (!nextDuplicateAnchor && sourcePosition) {
          nextDuplicateAnchor = {
            rootNodeId: duplicateRootNodeId,
            sourceX: sourcePosition.x,
            sourceY: sourcePosition.y,
          };
        }
        if (file.id === activeFile?.id) lastActiveNode = insertedNode;
      });
    }

    if (recordAsOneStep) {
      recordContentHistoryEntry({ changes: publishedChanges });
    }
    if (selectedIds.length > 0) {
      clearExplicitOverviewScreenSelection?.();
      setSelectedLayerIdsState(selectedIds);
      const selectedElementAfter = lastActiveNode
        ? elementInfoFromCodeLayerNode(lastActiveNode)
        : null;
      setSelectedElement(selectedElementAfter);
      if (activeSelectedIds.length > 0 && activeFile && activeSelectionBefore) {
        const selectionAfterDuplicate: YjsUndoSelectionSnapshot = {
          selectedElement: selectedElementAfter,
          selectedLayerIds: activeSelectedIds,
          sourceContentByFileId: {
            [activeFile.id]:
              activeContentAfter ?? getScreenContent(activeFile.id),
          },
          sourceFileIdByFileId: { [activeFile.id]: activeFile.id },
        };
        if (viewModeRef.current === "single") {
          stampYjsUndoSelection(
            undoManagerRef.current,
            activeUndoStackTopBefore,
            activeSelectionBefore,
          );
          stampYjsUndoSelectionAfter(
            undoManagerRef.current,
            activeYjsHistoryRecorded,
            selectionAfterDuplicate,
          );
          if (localContentUndoStackRef) {
            stampLocalContentHistorySelectionBefore(
              localContentUndoStackRef.current,
              activeLocalUndoStackTopBefore,
              activeSelectionBefore,
            );
            stampLocalContentHistorySelectionAfter(
              localContentUndoStackRef.current,
              activeLocalUndoStackTopBefore,
              selectionAfterDuplicate,
            );
          }
        } else if (contentUndoStackRef && contentHistorySelectionAfterRef) {
          stampContentHistorySelectionAfter(
            contentUndoStackRef.current,
            contentHistorySelectionAfterRef.current,
            activeContentHistoryTopBefore,
            {
              overviewSelectedScreenIds: selectedScreenIds,
              selectedLayerIds: selectedIds,
              activeFileId: activeFile.id,
            },
          );
        }
      }
      if (viewModeRef.current === "overview") {
        setOverviewSelectedScreenIds(selectedScreenIds);
      }
      lastDuplicateTransformRef.current = {
        rootNodeIds: [...nextDuplicateRootNodeIds].sort(),
        dx: repeatTransform?.dx ?? 0,
        dy: repeatTransform?.dy ?? 0,
        ...(nextDuplicateAnchor ? { anchor: nextDuplicateAnchor } : {}),
      };
    }
    if (preparedFiles.length > 0) return;
  }

  if (selectedElement?.selector) {
    const baseContent = getFreshActiveContent();
    const html = getElementOuterHtml(baseContent, selectedElement.selector);
    if (!html) {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.duplicateElementFailed"),
      });
      return;
    }
    const selector = selectedCanvasSelector ?? selectedElement.selector;
    const strippedHtml = (() => {
      try {
        const parser = new DOMParser();
        const tmp = parser.parseFromString(
          `<template>${html}</template>`,
          "text/html",
        );
        const root =
          tmp.querySelector("template")?.content.firstElementChild ??
          tmp.body.firstElementChild;
        if (root && root instanceof HTMLElement) {
          root.style.position = "";
          root.style.left = "";
          root.style.top = "";
          root.style.right = "";
          root.style.bottom = "";
        }
        return root?.outerHTML ?? html;
      } catch {
        return html;
      }
    })();
    const nextContent = insertClonedHtmlLayer(baseContent, strippedHtml, {
      onUnsupportedStructure,
      targetSelectors: [selector],
      placement: "after",
      componentLinks: activeFile
        ? {
            sourceFileIds: [activeFile.id],
            targetSource: {
              kind: "design-file",
              designId,
              fileId: activeFile.id,
              filename: activeFile.filename,
            },
            documents: files.map((file) => ({
              source: {
                kind: "design-file" as const,
                designId,
                fileId: file.id,
                filename: file.filename,
              },
              content: getScreenContent(file.id),
            })),
          }
        : undefined,
    });
    if (structure.unsupported) return;
    if (nextContent) {
      clearExplicitOverviewScreenSelection?.();
      applyLocalContentUpdate(nextContent, {
        forcePreviewFullDocument: true,
      });
    } else {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.duplicateElementFailed"),
      });
    }
    return;
  }
  const screenIdsToDuplicate =
    viewModeRef.current === "overview" && overviewSelectedScreenIds.length > 0
      ? overviewSelectedScreenIds
      : activeFile
        ? [activeFile.id]
        : [];
  const unloadedScreenIds = screenIdsToDuplicate.filter(
    (screenId) => !files.some((file) => file.id === screenId),
  );
  if (unloadedScreenIds.length > 0) {
    if (loadUnloadedScreens) loadUnloadedScreens(unloadedScreenIds);
    else
      toast.add({ type: "error", title: t("designEditor.sourceLoadFailed") });
    return;
  }
  const historyBatchId = `duplicate-selection-${++duplicateSelectionBatchSequence}`;
  screenIdsToDuplicate.forEach((screenId) =>
    handleDuplicateScreen(screenId, {
      historyBatchId,
      duplicateStackSourceIds: screenIdsToDuplicate,
    }),
  );
}
