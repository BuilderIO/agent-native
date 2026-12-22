# Check a drop before reordering layers

Keep the document in a flat array. Parent IDs express nesting, and array order determines sibling order. A drag preview and its eventual command can share the same move description.

```tsx
import {
  indexLayers,
  planLayerMove,
  resolveLayerMove,
  type LayerMove,
  type LayerRecord,
} from "@agent-native/design-system-react/layer-tree-model";

const layers: LayerRecord[] = [
  { id: "hero", name: "Hero", parentId: null, container: true },
  { id: "title", name: "Title", parentId: null },
];
const index = indexLayers(layers);
const move: LayerMove = {
  ids: ["title"],
  targetId: "hero",
  placement: "inside",
};

export const showDropGuide = planLayerMove(index, move) !== null;
export const next = resolveLayerMove(index, move);
```

Title becomes a child of Hero. A null result means the move is unavailable. Rebuild the index after document changes and check permissions again before committing. Record only accepted moves in history.
