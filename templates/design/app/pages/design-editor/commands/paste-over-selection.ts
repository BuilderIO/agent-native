import { toast } from "@agent-native/toolkit/ui/base-ui/toast";

import type { ElementInfo } from "@/components/design/types";
import type { ClipboardContentMutationPublication } from "@/lib/clipboard-content-lineage";
import type { DesignClipboardRefreshStatus } from "@/lib/design-clipboard";
import {
  extractLayerPosition,
  insertClonedHtmlLayers,
  portableStyleSnapshotForPasteTarget,
} from "@/pages/design-editor/clone-and-pen-edit";
import type { CanvasLayerClipboardEntry } from "@/pages/design-editor/command-types";
import {
  authoredContainingBlockPositionForNode,
  authoredDocumentPositionForNode,
} from "@/pages/design-editor/html-layer-positioning";
import type { DesignFile } from "@/pages/design-editor/types";

export interface PasteOverSelectionArgs {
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
    },
  ) => void;
  getCanvasClipboardEntries: () => CanvasLayerClipboardEntry[];
  getFreshActiveContent: () => string;
  handlePasteSelection: () => Promise<void>;
  refreshClipboardFromSystemClipboard: () => Promise<DesignClipboardRefreshStatus>;
  selectedElement: ElementInfo | null;
  selectInsertedLayers: (
    screenId: string,
    content: string,
    rootNodeIds: string[],
  ) => void;
  t: (key: string, options?: Record<string, unknown>) => string;
}

function offsetPasteOverPositions(
  origin: { x: number; y: number },
  count: number,
): Array<{ x: number; y: number }> {
  return Array.from({ length: count }, (_, index) => ({
    x: origin.x + (index + 1) * 16,
    y: origin.y + (index + 1) * 16,
  }));
}

export function resolvePasteOverPositions(
  entries: CanvasLayerClipboardEntry[],
  selectedElement: ElementInfo | null,
  documentHtml?: string,
): Array<{ x: number; y: number }> | null {
  const nodeId = selectedElement?.sourceId?.trim();
  if (nodeId && documentHtml) {
    const documentPosition = authoredDocumentPositionForNode(
      documentHtml,
      nodeId,
    );
    if (documentPosition) {
      return offsetPasteOverPositions(documentPosition, entries.length);
    }
  }
  const selectedLeft = parseFloat(selectedElement?.computedStyles?.left ?? "");
  const selectedTop = parseFloat(selectedElement?.computedStyles?.top ?? "");
  const hasComputed =
    Number.isFinite(selectedLeft) && Number.isFinite(selectedTop);
  const isFixedSelection =
    String(selectedElement?.computedStyles?.position ?? "").toLowerCase() ===
    "fixed";
  if (nodeId && documentHtml && hasComputed && !isFixedSelection) {
    const containingBlock = authoredContainingBlockPositionForNode(
      documentHtml,
      nodeId,
    );
    if (containingBlock) {
      return offsetPasteOverPositions(
        {
          x: containingBlock.x + selectedLeft,
          y: containingBlock.y + selectedTop,
        },
        entries.length,
      );
    }
  }
  if (hasComputed) {
    return offsetPasteOverPositions(
      { x: selectedLeft, y: selectedTop },
      entries.length,
    );
  }
  const sourcePositions = entries.map((entry) =>
    extractLayerPosition(entry.html),
  );
  if (sourcePositions.some((position) => !position)) return null;
  return sourcePositions.map((position, index) => ({
    x: position!.x + 16,
    y: position!.y + 16,
  }));
}

export async function runPasteOverSelection({
  activeFile,
  applyLocalContentUpdate,
  getCanvasClipboardEntries,
  getFreshActiveContent,
  handlePasteSelection,
  refreshClipboardFromSystemClipboard,
  selectedElement,
  selectInsertedLayers,
  t,
}: PasteOverSelectionArgs) {
  const refreshStatus = await refreshClipboardFromSystemClipboard();
  const entries = getCanvasClipboardEntries();
  if (entries.length === 0) {
    if (refreshStatus === "unreadable" || refreshStatus === "untrusted") {
      toast.add({
        type: "error",
        title: t(
          refreshStatus === "unreadable"
            ? "designEditor.toasts.pasteClipboardUnreadable"
            : "designEditor.toasts.pasteClipboardUntrusted",
        ),
        timeout: 4000,
      });
    }
    return;
  }
  if (!activeFile) return;
  const styleSnapshots = entries.map((entry) =>
    portableStyleSnapshotForPasteTarget(entry, activeFile.id),
  );
  if (styleSnapshots.some((snapshot) => snapshot === null)) {
    toast.add({
      type: "error",
      title: t("designEditor.toasts.layerMoveFailed"),
      timeout: 4000,
    });
    return;
  }
  const positions = resolvePasteOverPositions(
    entries,
    selectedElement,
    getFreshActiveContent(),
  );
  if (!positions) {
    void handlePasteSelection();
    return;
  }
  const result = insertClonedHtmlLayers(
    getFreshActiveContent(),
    entries.map((entry) => entry.html),
    {
      positions: positions.map((position) => ({
        ...position,
        space: "layout" as const,
      })),
      styleSnapshots,
      managedStyleSnapshots: entries.map((entry) => entry.managedStyleSnapshot),
    },
  );
  if (!result) {
    toast.add({
      type: "error",
      title: t("designEditor.toasts.primitiveInsertFailed"),
      timeout: 4000,
    });
    return;
  }
  applyLocalContentUpdate(result.content, {
    forcePreviewFullDocument: true,
  });
  selectInsertedLayers(activeFile.id, result.content, result.rootNodeIds);
}
