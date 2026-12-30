import {
  publishAppSelection,
  type AppSelection,
} from "@agent-native/core/client/host";
import { useCallback, useEffect, useRef } from "react";

const MAX_TITLE_LENGTH = 60;

interface SceneElement {
  id: string;
  type: string;
  isDeleted?: boolean;
  text?: string;
  containerId?: string | null;
}

function labelFor(
  primary: SceneElement,
  elements: readonly SceneElement[],
  count: number,
): string {
  const text =
    primary.type === "text"
      ? primary.text
      : elements.find(
          (el) =>
            !el.isDeleted &&
            el.type === "text" &&
            el.containerId === primary.id,
        )?.text;
  const label = text?.replace(/\s+/g, " ").trim() || primary.type;
  const suffix = count > 1 ? ` +${count - 1}` : "";
  const limit = MAX_TITLE_LENGTH - suffix.length;
  return (
    (label.length > limit ? `${label.slice(0, limit - 3)}...` : label) + suffix
  );
}

/**
 * The shapes the person has picked on one slide's Excalidraw canvas. Reports
 * the first picked shape plus a count; never the scene, and never a deleted
 * shape that Excalidraw still carries in its element list.
 */
export function excalidrawAppSelection({
  deckId,
  slideId,
  elements,
  selectedElementIds,
}: {
  deckId: string | undefined;
  slideId: string | undefined;
  elements: readonly SceneElement[];
  selectedElementIds: Readonly<Record<string, unknown>> | undefined;
}): AppSelection | null {
  if (!deckId || !slideId || !selectedElementIds) return null;
  const picked = elements.filter(
    (el) => !el.isDeleted && selectedElementIds[el.id] === true && el.id.trim(),
  );
  const primary = picked.at(0);
  if (!primary) return null;
  const ids: string[] = [];
  for (const el of picked.slice(0, 5)) {
    if (el.id.includes(",") || [...ids, el.id].join(",").length > 256) break;
    ids.push(el.id);
  }
  return {
    id: primary.id,
    documentId: deckId,
    title: labelFor(primary, elements, picked.length),
    kind: "element",
    metadata: {
      slideId,
      elementType: primary.type,
      selectedCount: picked.length,
      ...(ids.length > 1 ? { elementIds: ids.join(",") } : {}),
    },
  };
}

/**
 * Publishes the editable canvas's selection to the host. Only an editable
 * canvas publishes, and it clears only what it published itself, so a
 * read-only viewer or a sibling surface never loses its own selection.
 */
export function useExcalidrawAppSelection({
  deckId,
  slideId,
  active,
}: {
  deckId: string | undefined;
  slideId: string | undefined;
  active: boolean;
}) {
  const publishedKey = useRef<string | null>(null);

  const clear = useCallback(() => {
    if (publishedKey.current === null) return;
    publishedKey.current = null;
    publishAppSelection(null);
  }, []);

  const report = useCallback(
    (
      elements: readonly SceneElement[],
      selectedElementIds: Readonly<Record<string, unknown>> | undefined,
    ) => {
      if (!active) return;
      const next = excalidrawAppSelection({
        deckId,
        slideId,
        elements,
        selectedElementIds,
      });
      if (!next) return clear();
      const key = JSON.stringify(next);
      if (key === publishedKey.current) return;
      publishedKey.current = key;
      publishAppSelection(next);
    },
    [active, clear, deckId, slideId],
  );

  useEffect(() => clear, [clear, active, deckId, slideId]);

  return report;
}
