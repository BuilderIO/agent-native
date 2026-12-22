# Arrange tool panels around a fixed canvas

Use a surface for the canvas and a tab group for tools. Give the workspace a definite height and keep layout state in the host.

```tsx
import {
  DockWorkspace,
  type DockLayout,
} from "@agent-native/design-system-react/dock-workspace";
import { useState } from "react";

const initial: DockLayout = {
  type: "split",
  id: "root",
  axis: "inline",
  side: "end",
  size: 280,
  first: { type: "surface", id: "stage", panel: "canvas" },
  second: {
    type: "group",
    id: "tools",
    tabs: ["layers", "assets"],
    active: "layers",
  },
};

export function Workspace() {
  const [layout, setLayout] = useState(initial);
  return (
    <DockWorkspace
      label="Drawing workspace"
      style={{ height: 480 }}
      panels={[
        { id: "canvas", label: "Canvas", content: <main>Artboard</main> },
        { id: "layers", label: "Layers", content: <p>Background</p> },
        { id: "assets", label: "Assets", content: <p>Logo</p> },
      ]}
      layout={layout}
      onLayoutChange={setLayout}
      onReset={() => setLayout(initial)}
    />
  );
}
```

Try the arrangement menu on Assets and split the group below Layers. Save the serializable layout separately from the React content. Validate saved state with [the layout model](./dock-layout.md) before restoring it.
