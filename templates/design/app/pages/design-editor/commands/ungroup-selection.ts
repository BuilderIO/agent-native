import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { CodeLayerNode, CodeLayerTreeNode } from "@shared/code-layer";
import { applyVisualEdit, buildCodeLayerProjection } from "@shared/code-layer";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type * as Y from "yjs";

import { trace } from "@/components/design/design-trace";
import type { ElementInfo } from "@/components/design/types";
import type { ClipboardContentMutationPublication } from "@/lib/clipboard-content-lineage";
import {
  codeLayerPatchMessage,
  elementInfoFromCodeLayerNode,
} from "@/pages/design-editor/code-layer-state";
import {
  captureContentUndoStackTop,
  captureYjsUndoStackTop,
  stampContentHistorySelectionAfter,
  stampLocalContentHistorySelectionAfter,
  stampYjsUndoSelection,
  stampYjsUndoSelectionAfter,
  type ContentHistoryChange,
  type ContentHistoryEntry,
  type ContentHistorySelectionAfterMap,
  type YjsUndoSelectionSnapshot,
} from "@/pages/design-editor/history";
import { buildActiveFileNodeIdSet } from "@/pages/design-editor/selection-state";
import type { DesignFile } from "@/pages/design-editor/types";

import type { ApplyLocalContentUpdateResult } from "./apply-local-content-update";
import {
  dispatchLinkedComponentStructure,
  type ApplyLinkedComponentEdit,
} from "./linked-component-structure";
import {
  mapAcceptedSelectionNode,
  projectAcceptedSource,
} from "./selection-publication";

export interface UngroupSelectionArgs {
  applyLinkedComponentEdit?: ApplyLinkedComponentEdit;
  activeFile: DesignFile | undefined;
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
      selectionBefore?: YjsUndoSelectionSnapshot;
    },
  ) => ApplyLocalContentUpdateResult;
  canEditDesign: boolean;
  codeLayerOwnerByNodeIdRef: RefObject<
    ReadonlyMap<
      string,
      {
        fileId: string;
        node: CodeLayerNode;
        tree: CodeLayerTreeNode[];
        runtimeOnly: boolean;
      }
    >
  >;
  contentHistorySelectionAfterRef: RefObject<ContentHistorySelectionAfterMap>;
  contentUndoStackRef: RefObject<ContentHistoryEntry[]>;
  localContentUndoStackRef: RefObject<ContentHistoryChange[]>;
  files: DesignFile[];
  getFreshActiveContent: () => string;
  overviewSelectedScreenIds: string[];
  selectedElement: ElementInfo | null;
  selectedLayerIdsState: string[];
  sendRuntimeLayerSemanticHandoff: (
    operation: "group" | "ungroup" | "auto-layout",
    layerIds: readonly string[],
    options?: {
      desiredChange?: string;
      description?: string;
      commandContext?: string;
    },
  ) => boolean;
  setSelectedElement: Dispatch<SetStateAction<ElementInfo | null>>;
  setSelectedLayerIdsState: Dispatch<SetStateAction<string[]>>;
  t: (key: string, options?: Record<string, unknown>) => string;
  undoManagerRef: RefObject<Y.UndoManager | null>;
}

export function runUngroupSelection({
  applyLinkedComponentEdit,
  activeFile,
  applyLocalContentUpdate,
  canEditDesign,
  codeLayerOwnerByNodeIdRef,
  contentHistorySelectionAfterRef,
  contentUndoStackRef,
  localContentUndoStackRef,
  files,
  getFreshActiveContent,
  overviewSelectedScreenIds,
  selectedElement,
  selectedLayerIdsState,
  sendRuntimeLayerSemanticHandoff,
  setSelectedElement,
  setSelectedLayerIdsState,
  t,
  undoManagerRef,
}: UngroupSelectionArgs) {
  trace("structure", "ungroup", { layers: selectedLayerIdsState.length });
  if (!canEditDesign || !activeFile) return;
  const fileIds = new Set(files.map((file) => file.id));
  const targetIds = selectedLayerIdsState.filter(
    (id) => !id.startsWith("__") && !fileIds.has(id),
  );
  if (targetIds.length === 0) return;
  const owners = targetIds.map((id) =>
    codeLayerOwnerByNodeIdRef.current.get(id),
  );
  if (owners.some((owner) => owner && owner.fileId !== activeFile.id)) return;
  if (owners.some((owner) => owner?.runtimeOnly)) {
    if (owners.every((owner) => owner?.runtimeOnly)) {
      sendRuntimeLayerSemanticHandoff("ungroup", targetIds);
    }
    return;
  }
  const initialContent = getFreshActiveContent();
  const source = { kind: "design-file" as const, fileId: activeFile.id };
  const activeNodeIdSet = buildActiveFileNodeIdSet(
    buildCodeLayerProjection(initialContent, { source }),
  );
  if (!targetIds.every((id) => activeNodeIdSet.has(id))) return;
  if (
    dispatchLinkedComponentStructure({
      content: initialContent,
      source,
      intents: targetIds.map((targetId) => ({ kind: "unwrap", targetId })),
      applyLinkedComponentEdit,
    })
  )
    return;

  let content = initialContent;
  const releasedChildAttrIds = new Set<string>();
  for (const targetId of targetIds) {
    const runningProjection = buildCodeLayerProjection(content, { source });
    const containerNode = runningProjection.nodes.find(
      (n) =>
        n.dataAttributes["data-agent-native-node-id"] === targetId ||
        n.id === targetId,
    );
    const childNodeIds = containerNode?.children ?? [];
    const childAttrIds = childNodeIds
      .map(
        (childId) =>
          runningProjection.nodes.find((n) => n.id === childId)?.dataAttributes[
            "data-agent-native-node-id"
          ],
      )
      .filter((attrId): attrId is string => Boolean(attrId));

    const patch = applyVisualEdit(
      content,
      {
        kind: "unwrap",
        targetId,
      },
      { source },
    );
    if (patch.result.status !== "applied") {
      toast.add({
        type: "error",
        title: codeLayerPatchMessage(
          patch.result.message,
          t("designEditor.toasts.layerMoveFailed"),
          t,
        ),
        timeout: 4000,
      });
      return;
    }
    content = patch.content;
    childAttrIds.forEach((attrId) => releasedChildAttrIds.add(attrId));
  }

  const submittedProjection = buildCodeLayerProjection(content, { source });
  const releasedNodeCandidates = submittedProjection.nodes.filter((n) => {
    const attrId = n.dataAttributes["data-agent-native-node-id"];
    return attrId ? releasedChildAttrIds.has(attrId) : false;
  });
  const selectionBefore = {
    selectedElement,
    selectedLayerIds: selectedLayerIdsState,
  };
  const undoStackTop = captureYjsUndoStackTop(undoManagerRef.current);
  const contentUndoStackTop = captureContentUndoStackTop(
    contentUndoStackRef.current,
  );
  const localUndoStack = localContentUndoStackRef.current;
  const localUndoStackTop = localUndoStack[localUndoStack.length - 1];
  const publication = applyLocalContentUpdate(content, {
    forcePreviewFullDocument: true,
    selectionBefore,
  });
  if (publication.status !== "accepted") return;
  const acceptedProjection = projectAcceptedSource(publication, source);
  const releasedNodes = releasedNodeCandidates
    .map((node) =>
      mapAcceptedSelectionNode(publication, acceptedProjection, node),
    )
    .filter((node): node is NonNullable<typeof node> => node !== null);
  const lastReleasedNode = releasedNodes.slice(-1).pop();
  const selectionAfter = {
    selectedElement: lastReleasedNode
      ? elementInfoFromCodeLayerNode(lastReleasedNode)
      : null,
    selectedLayerIds: releasedNodes.map((node) => node.id),
  };
  setSelectedLayerIdsState(selectionAfter.selectedLayerIds);
  setSelectedElement(selectionAfter.selectedElement);
  stampYjsUndoSelection(undoManagerRef.current, undoStackTop, selectionBefore);
  stampYjsUndoSelectionAfter(
    undoManagerRef.current,
    publication.yjsHistoryRecorded === true,
    selectionAfter,
  );
  stampContentHistorySelectionAfter(
    contentUndoStackRef.current,
    contentHistorySelectionAfterRef.current,
    contentUndoStackTop,
    {
      activeFileId: activeFile.id,
      overviewSelectedScreenIds,
      selectedLayerIds: selectionAfter.selectedLayerIds,
    },
  );
  stampLocalContentHistorySelectionAfter(
    localContentUndoStackRef.current,
    localUndoStackTop,
    selectionAfter,
  );
}
