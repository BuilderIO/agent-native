import { useState } from "react";

import {
  LayerTree,
  type LayerRecord,
} from "../../../src/ui/base-ui/layer-tree.js";

export function LargeDocumentPanel({
  windowed = true,
  nested = false,
}: {
  windowed?: boolean;
  nested?: boolean;
}) {
  const [items, setItems] = useState<LayerRecord[]>(() => {
    if (nested)
      return Array.from({ length: 10_000 }, (_, i) => ({
        id: String(i),
        name: "Group " + (i + 1),
        parentId: i === 0 ? null : String(i - 1),
        container: true,
      }));
    return Array.from({ length: 100 }, (_, g) => {
      const group = "Section " + (g + 1);
      return [
        { id: group, name: group, parentId: null, container: true },
        ...Array.from({ length: 99 }, (_, i) => ({
          id: group + "/" + i,
          name: "Layer " + (i + 1),
          parentId: group,
        })),
      ];
    }).flat();
  });
  return (
    <div className="w-80 max-w-full rounded-card border border-line py-1">
      <div className="flex items-center justify-between gap-3 border-b border-line px-3 py-2">
        <h2 className="type-label">Document layers</h2>
        <span className="text-xs text-fg-muted">
          {nested ? "10,000 levels" : "100 sections"}
        </span>
      </div>
      <LayerTree
        aria-label="Document layers"
        viewportHeight={windowed ? 384 : undefined}
        style={{ height: 384, overflowY: "auto" }}
        items={items}
        defaultExpanded={items
          .filter((item) => item.container)
          .map((item) => item.id)}
        onItemsChange={setItems}
        getActionLabel={(action, item) =>
          action[0].toUpperCase() + action.slice(1) + " " + item.name
        }
      />
    </div>
  );
}
