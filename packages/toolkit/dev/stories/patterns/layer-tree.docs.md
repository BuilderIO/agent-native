Use `LayerTree` to browse, select and reorder layers in a document. Supply a flat array of `LayerRecord` values. Each root has `parentId: null`, and each child points to its parent by ID. Siblings follow array order. Mark a folder with `container: true` so it can accept drops while empty.

```tsx
import {
  LayerTree,
  type LayerRecord,
} from "@agent-native/toolkit/ui/base-ui/layer-tree";
import { useState } from "react";

export function LayerTreeExample() {
  const [layers, setLayers] = useState<LayerRecord[]>([
    { id: "art", name: "Poster", parentId: null, container: true },
    { id: "title", name: "Title", parentId: "art" },
    { id: "copy", name: "Caption", parentId: "art" },
  ]);
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  return (
    <LayerTree
      aria-label="Layers"
      items={layers}
      onItemsChange={setLayers}
      selection={selectedIds}
      onSelectionChange={setSelectedIds}
      getActionLabel={(action, item) => action + " " + item.name}
      viewportHeight={240}
    />
  );
}
```

## Selection and expansion

Supply a flat list of layers with stable IDs and parent IDs. Apply edits in `onItemsChange`. Use `getActionLabel` to name each row action, for example “Hide Logo”. When layers share a name, use `getItemLabel` to include their group in the accessible name. Typeahead and renaming use the visible layer name. [Repeated names](?path=/story/patterns-layer-tree--repeated-names)

To share selection or expansion with another view, pass `selection` or `expanded` and its change callback. Customize rows with `renderIcon`, `renderLabel` and `renderActions`. For large documents, pass the measured panel height as `viewportHeight` to virtualize rows. Set `--layer-tree-row-height` to change their height. The tree measures it again when density changes. A `ref` points to the tree element. In a windowed panel, read or restore its `scrollTop` to preserve the user’s place. [10,000-layer document](?path=/story/patterns-layer-tree--large-document) · [Deeply nested groups](?path=/story/patterns-layer-tree--deep-hierarchy)

## Keyboard

| Key                   | Action                                                                                       |
| --------------------- | -------------------------------------------------------------------------------------------- |
| ↑ / ↓                 | Focus the previous or next visible layer. Hold Shift to extend selection.                    |
| Home / End            | Focus the first or last visible layer.                                                       |
| Page Up / Page Down   | In a windowed tree, move focus by one viewport. Hold Shift to extend the selection.          |
| → / ←                 | Expand a group or enter its first child. Collapse a group or focus its parent.               |
| Type a name prefix    | Focus a matching visible layer. Repeat one letter to cycle through matches.                  |
| Enter / Space         | Select the focused layer. Hold Shift for a range, or Control or Command to toggle one layer. |
| Control / Command + A | Select every row in the expanded tree, including offscreen rows.                             |
| F2                    | Rename the layer. Enter saves and Escape cancels.                                            |
| Tab                   | Reach the focused row’s actions.                                                             |
| Alt + ↑ / ↓           | Move the selection among siblings.                                                           |
| Alt + → / ←           | Nest under the preceding group or move out one level.                                        |

Horizontal shortcuts follow the tree’s direction. Each default layer label and rename field follows the direction of its text, so a layer can have an Arabic name in an English document or an English name in an Arabic document. If the selection anchor disappears, the next range starts at the focused row.

Double-click a layer to rename it. Drag to a row edge to reorder, or to the center of a group to nest. Use `--layer-tree-drop-line` to customize the placement indicator. In forced colors, a dashed outline marks nesting and a solid line marks insertion.

## Host-managed trees

By default the tree applies selection, renames, visibility, locks and moves itself and reports the next list through `onItemsChange`. An application that owns those rules can take each one over without losing the keyboard model, windowing or drag affordances. [Host managed](?path=/story/patterns-layer-tree--host-managed)

- `onItemSelect` receives every click and Enter or Space press with its `range`, `additive` and `source`. The host updates `selection`. Enter on an already selected row and Control or Command + A stay with the host.
- `onItemChange` receives rename, visibility and lock edits. `onMove` receives the same move intent from drops, Alt + arrow keys and row actions. Alt-drag requests a duplicate. Keyboard and menu moves set `duplicate` to false. Apply the intent in the host and return the updated items. Use `canMove` to reject an invalid destination.
- For a non-drag alternative, expose `commands.move` and `commands.canMove` in `renderActions`. [Arrange menu](?path=/story/patterns-layer-tree--arrange-menu)
- `getDropPlacement` chooses the edge or nesting zone. `onDropTargetChange` reports the row under the pointer, for example to open a collapsed group after a delay. `onItemDragStart` lets the host set a drag image.
- `onItemHover`, `onItemLeave` and `onItemContextMenu` report pointer gestures on a row. `getRowProps` adds class names and data attributes to a row.
- `renaming` and `onRenamingChange` let the host start a rename. `renameSibling` moves the rename on Tab. `handle` focuses or scrolls to any layer, including one outside the mounted window.
- On a layer, `selectable: false` makes a heading row that expands but cannot be selected, dragged or dropped on. `childrenPending` shows a disclosure before the children exist, and `showEmptyDisclosure={false}` hides it on empty containers. `renamable`, `lockable` and `hideable` override each row's tools, and `cascadeLocks={false}` keeps a lock on the row that has it.
- Alt-click a disclosure to open or close the whole subtree. Dragging across the visibility or lock toggles applies the first value to every row crossed. `actionTooltips` names the toggles in tooltips and `persistSelectedActions` keeps them visible on selected rows.

See [Design File Panel](?path=/docs/patterns-design-file-panel--docs) for a tree with page navigation and search.
