import type { AppSelection } from "@agent-native/core/client/host";

import type { ElementInfo } from "@/components/design/types";
import { shouldMirrorSelectedElementToAgentChat } from "@/pages/design-editor/selection-state";
import type { DesignFile } from "@/pages/design-editor/types";

const MAX_ELEMENT_TITLE_LENGTH = 60;

/**
 * What the person has explicitly picked: a layer, else the screens selected in
 * the overview. The open screen alone is not a selection, so clearing both
 * reads as nothing selected.
 */
export function designAppSelection({
  designId,
  files,
  selectedElement,
  selectedLayerName,
  overviewSelectedScreenIds,
  viewMode,
  activeFileId,
}: {
  designId: string | undefined;
  files: readonly Pick<DesignFile, "id" | "filename">[];
  selectedElement: ElementInfo | null;
  selectedLayerName?: string | null | undefined;
  overviewSelectedScreenIds: readonly string[];
  viewMode: "single" | "overview";
  activeFileId: string | null | undefined;
}): AppSelection | null {
  if (!designId) return null;
  const elementId = [
    selectedElement?.sourceId,
    selectedElement?.selector,
    selectedElement?.id,
  ].find((value) => value?.trim());
  if (
    shouldMirrorSelectedElementToAgentChat(selectedElement) &&
    elementId &&
    activeFileId
  ) {
    const label =
      selectedElement.textContent?.replace(/\s+/g, " ").trim() ||
      selectedLayerName?.trim() ||
      selectedElement.id?.trim() ||
      selectedElement.tagName.toLowerCase();
    const screen = files.find((file) => file.id === activeFileId);
    return {
      id: elementId,
      documentId: designId,
      title:
        label.length > MAX_ELEMENT_TITLE_LENGTH
          ? `${label.slice(0, MAX_ELEMENT_TITLE_LENGTH - 3)}...`
          : label,
      kind: "element",
      metadata: {
        screenId: activeFileId,
        ...(screen ? { screenName: screen.filename } : {}),
        tagName: selectedElement.tagName.toLowerCase(),
      },
    };
  }
  if (viewMode !== "overview") return null;
  const [firstId] = overviewSelectedScreenIds;
  const first = files.find((file) => file.id === firstId);
  if (!first) return null;
  return {
    id: first.id,
    documentId: designId,
    title: first.filename.trim() || first.id,
    kind: "screen",
    ...(overviewSelectedScreenIds.length > 1
      ? { metadata: { selectedScreenCount: overviewSelectedScreenIds.length } }
      : {}),
  };
}
