Canvas Selection draws an editor object's outline, handles, and label. Use `SelectionSurface` to set the object's tone and optionally tint its bounds. An outline, handle, or label with no explicit tone inherits from that surface. Set `tone="object"` on a nested surface to restore the ordinary object colors.

Use `component`, `instance`, or `variant` when an object plays that role in the editor. Compose the parts with the object's hovered, selected, focused, dragging, and locked states. Locking gives an outline a dashed stroke and makes the passive handle ignore pointer events. A solid label uses the tone's badge and contrast colors. A ghost label uses muted text until its state or `showTone` calls for the object tone.

```tsx
import {
  SelectionHandle,
  SelectionLabel,
  SelectionOutline,
  SelectionSurface,
} from "@agent-native/toolkit/ui/base-ui/canvas-selection";

export function CanvasSelectionExample() {
  const objectBounds = {
    width: 180,
    height: 96,
    position: "relative" as const,
  };
  const outlineBounds = { inset: 0 };
  const cornerPosition = { left: 0, top: 0 };
  const labelPosition = { left: 0, bottom: "100%" };
  return (
    <SelectionSurface tone="component" selected style={objectBounds}>
      <SelectionOutline selected style={outlineBounds} />
      <SelectionHandle kind="resize" aria-hidden style={cornerPosition} />
      <SelectionLabel selected style={labelPosition}>
        Profile card
      </SelectionLabel>
    </SelectionSurface>
  );
}
```

The editor supplies object bounds, hit targets, and gestures. Keep the chrome in the screen coordinate layer and map the zoomed artwork bounds into that layer. This keeps the outline and handles the same screen size as zoom changes. For a selectable object with simple button behavior, use `nativeButton`, an accessible name, and `aria-pressed` when selection toggles. Place independently interactive handles beside that button and give each its own accessible name and keyboard behavior.

[Paint Editor](?path=/docs/patterns-paint-editor--docs) shows editable gradient handles.
