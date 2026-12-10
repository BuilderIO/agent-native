import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { CodeLayerNode, CodeLayerTreeNode } from "@shared/code-layer";
import { applyVisualEdit, buildCodeLayerProjection } from "@shared/code-layer";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type * as Y from "yjs";

import { trace } from "@/components/design/design-trace";
import { getBreakpointIframeId } from "@/components/design/multi-screen/iframe-targeting";
import type { ElementInfo } from "@/components/design/types";
import type { ClipboardContentMutationPublication } from "@/lib/clipboard-content-lineage";
import {
  codeLayerPatchMessage,
  elementInfoFromCodeLayerNode,
} from "@/pages/design-editor/code-layer-state";
import type { ApplyLocalContentUpdateResult } from "@/pages/design-editor/commands/apply-local-content-update";
import {
  mapAcceptedSelectionNode,
  projectAcceptedSource,
} from "@/pages/design-editor/commands/selection-publication";
import {
  captureContentUndoStackTop,
  captureYjsUndoStackTop,
  type ContentHistoryEntry,
  type ContentHistoryChange,
  type ContentHistorySelectionAfterMap,
  stampContentHistorySelectionAfter,
  stampLocalContentHistorySelectionAfter,
  stampYjsUndoSelection,
  stampYjsUndoSelectionAfter,
  type YjsUndoSelectionSnapshot,
} from "@/pages/design-editor/history";
import { buildActiveFileNodeIdSet } from "@/pages/design-editor/selection-state";
import type { DesignFile } from "@/pages/design-editor/types";

import { collectLiveSizeHints } from "./frame-selection";
import {
  dispatchLinkedComponentStructure,
  type ApplyLinkedComponentEdit,
} from "./linked-component-structure";

export interface GroupSelectionArgs {
  applyLinkedComponentEdit?: ApplyLinkedComponentEdit;
  activeBreakpointWidthState: number | undefined;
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
  boardFileId: string | undefined;
  files: DesignFile[];
  getFreshActiveContent: () => string;
  overviewSelectedScreenIds: string[];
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

export function runGroupSelection({
  applyLinkedComponentEdit,
  activeBreakpointWidthState,
  activeFile,
  applyLocalContentUpdate,
  canEditDesign,
  codeLayerOwnerByNodeIdRef,
  contentHistorySelectionAfterRef,
  contentUndoStackRef,
  localContentUndoStackRef,
  boardFileId,
  files,
  getFreshActiveContent,
  overviewSelectedScreenIds,
  selectedLayerIdsState,
  sendRuntimeLayerSemanticHandoff,
  setSelectedElement,
  setSelectedLayerIdsState,
  t,
  undoManagerRef,
}: GroupSelectionArgs) {
  trace("structure", "group", { layers: selectedLayerIdsState.length });
  if (!canEditDesign || !activeFile) return;
  const fileIds = new Set(files.map((file) => file.id));
  const nodeIds = selectedLayerIdsState.filter(
    (id) => !id.startsWith("__") && !fileIds.has(id),
  );
  if (nodeIds.length === 0) return;
  const owners = nodeIds.map((id) => codeLayerOwnerByNodeIdRef.current.get(id));
  if (owners.some((owner) => owner && owner.fileId !== activeFile.id)) return;
  if (owners.some((owner) => owner?.runtimeOnly)) {
    if (owners.every((owner) => owner?.runtimeOnly)) {
      sendRuntimeLayerSemanticHandoff("group", nodeIds);
    }
    return;
  }
  const baseContent = getFreshActiveContent();
  const source = { kind: "design-file" as const, fileId: activeFile.id };
  const baseProjection = buildCodeLayerProjection(baseContent, { source });
  const activeNodeIdSet = buildActiveFileNodeIdSet(baseProjection);
  if (!nodeIds.every((id) => activeNodeIdSet.has(id))) return;
  const activeIframeId =
    activeBreakpointWidthState !== undefined
      ? getBreakpointIframeId(activeFile.id, activeBreakpointWidthState)
      : activeFile.id;
  const { hints: sizeHints, unmeasured } = collectLiveSizeHints(
    nodeIds,
    baseProjection,
    activeIframeId,
    boardFileId,
  );
  if (unmeasured.length > 0) {
    trace("structure", "group-unmeasured", { unmeasured });
  }
  const wrapIntent = {
    kind: "wrapNodes" as const,
    targetIds: nodeIds,
    autoLayout: false,
    sizeHints,
  };
  if (
    dispatchLinkedComponentStructure({
      content: baseContent,
      source,
      intents: [wrapIntent],
      applyLinkedComponentEdit,
    })
  )
    return;
  const patch = applyVisualEdit(baseContent, wrapIntent, { source });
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
  const nextContent = patch.content;
  const selectionBeforeGroup = {
    selectedElement:
      nodeIds.length === 1
        ? (() => {
            const soleNode = baseProjection.nodes.find(
              (node) => node.id === nodeIds[0],
            );
            return soleNode ? elementInfoFromCodeLayerNode(soleNode) : null;
          })()
        : null,
    selectedLayerIds: nodeIds,
  };
  const undoStackTopBeforeGroup = captureYjsUndoStackTop(
    undoManagerRef.current,
  );
  const contentUndoStackTopBeforeGroup = captureContentUndoStackTop(
    contentUndoStackRef.current,
  );
  const localContentUndoStackTopBeforeGroup =
    localContentUndoStackRef.current[
      localContentUndoStackRef.current.length - 1
    ];
  const submittedProjection = buildCodeLayerProjection(nextContent, { source });
  const submittedWrapper = patch.result.wrapperNodeId
    ? submittedProjection.nodes.find(
        (candidate) =>
          candidate.dataAttributes["data-agent-native-node-id"] ===
          patch.result.wrapperNodeId,
      )
    : undefined;
  const publication = applyLocalContentUpdate(nextContent, {
    forcePreviewFullDocument: true,
    selectionBefore: selectionBeforeGroup,
  });
  if (publication.status !== "accepted") return;
  const acceptedProjection = projectAcceptedSource(publication, source);
  const wrapperNode = mapAcceptedSelectionNode(
    publication,
    acceptedProjection,
    submittedWrapper,
  );
  stampYjsUndoSelection(
    undoManagerRef.current,
    undoStackTopBeforeGroup,
    selectionBeforeGroup,
  );
  if (wrapperNode) {
    setSelectedLayerIdsState([wrapperNode.id]);
    setSelectedElement(elementInfoFromCodeLayerNode(wrapperNode));
    stampYjsUndoSelectionAfter(
      undoManagerRef.current,
      publication.yjsHistoryRecorded === true,
      {
        selectedElement: elementInfoFromCodeLayerNode(wrapperNode),
        selectedLayerIds: [wrapperNode.id],
      },
    );
    stampContentHistorySelectionAfter(
      contentUndoStackRef.current,
      contentHistorySelectionAfterRef.current,
      contentUndoStackTopBeforeGroup,
      {
        overviewSelectedScreenIds,
        selectedLayerIds: [wrapperNode.id],
        activeFileId: activeFile.id,
      },
    );
    stampLocalContentHistorySelectionAfter(
      localContentUndoStackRef.current,
      localContentUndoStackTopBeforeGroup,
      {
        selectedElement: elementInfoFromCodeLayerNode(wrapperNode),
        selectedLayerIds: [wrapperNode.id],
      },
    );
  }
}
