# Edit a value at the end of a layer row

Use the row's action slot for a short, editable label. Forward its tab index so keyboard users reach the editor in the same order as the other row actions.

```tsx
import { LayerTree } from "@agent-native/design-system-react/layer-tree";
import { LayerTreeValue } from "@agent-native/design-system-react/layer-tree-value";
import { useState } from "react";

export function Aliases() {
  const [alias, setAlias] = useState("Body");
  return (
    <LayerTree
      aria-label="Text styles"
      items={[{ id: "caption", name: "Caption", parentId: null }]}
      getActionLabel={(action, item) => action + " " + item.name}
      renderActions={(item, commands) => (
        <LayerTreeValue
          label={"Alias for " + item.name}
          tabIndex={commands.tabIndex}
          value={alias}
          onCommit={setAlias}
        />
      )}
    />
  );
}
```

Activate Body to edit the alias. Enter and blur commit a changed, nonempty value. Escape discards the draft. Keep application-specific validation in the commit handler.
