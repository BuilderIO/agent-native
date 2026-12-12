import {
  LayerTree,
  type LayerRecord,
} from "@agent-native/design-system-react/layer-tree";
import { Stack } from "@agent-native/design-system-react/layout";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Rename, reorder and hide layers in a poster */
export default function EditLayers() {
  const [items, setItems] = useState<LayerRecord[]>([
    { id: "poster", name: "Poster", parentId: null, container: true },
    { id: "title", name: "Title", parentId: "poster" },
    { id: "photo", name: "Photo", parentId: "poster" },
    { id: "caption", name: "Caption", parentId: "poster" },
  ]);
  const [selection, setSelection] = useState<readonly string[]>(["title"]);
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <LayerTree
          getActionLabel={(action, item) => action + " " + item.name}
          aria-label="Poster layers"
          items={items}
          onItemsChange={setItems}
          selection={selection}
          onSelectionChange={setSelection}
          defaultExpanded={["poster"]}
          viewportHeight={128}
          typeahead
        />
        <output>
          Selected:{" "}
          {items
            .filter((item) => selection.includes(item.id))
            .map((item) => item.name)
            .join(", ") || "None"}
        </output>
      </Stack>
    </ThemeProvider>
  );
}
