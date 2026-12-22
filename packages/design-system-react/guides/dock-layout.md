# Move a tab from a command

Use the layout model for keyboard commands, saved workspaces or a headless action. Panel IDs identify content. Group IDs identify containers.

```tsx
import {
  isDockLayout,
  moveDockTab,
  type DockLayout,
} from "@agent-native/design-system-react/dock-layout";

const initial: DockLayout = {
  type: "group",
  id: "tools",
  tabs: ["layers", "assets"],
  active: "layers",
};

export function splitAssets(saved: unknown) {
  if (!isDockLayout(saved, ["layers", "assets"])) {
    throw new Error("Workspace does not match the available panels");
  }
  return moveDockTab(saved, "assets", "layers", "below", 220);
}

export const split = splitAssets(initial);
```

The result places Assets below Layers. Save the returned layout. When restoring it, validate against the panel IDs that are available now. A removed plugin can leave a saved layout pointing at a missing panel.
