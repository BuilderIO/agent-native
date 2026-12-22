Use `PaintEditor` when an object can have a stack of solid or gradient fills. Supply the ordered `value` and `onEdit`. The first paint is on top. Use `paintBackground` to render the stack with its current visibility and opacity. Pass `tokens` to let people bind a color to a named value.

```tsx
import {
  PaintEditor,
  type Paint,
} from "@agent-native/toolkit/ui/base-ui/paint-editor";
import { useState } from "react";

export function PaintEditorExample() {
  const [paints, setPaints] = useState<readonly Paint[]>([
    {
      id: "base",
      kind: "solid",
      visible: true,
      opacity: 100,
      color: { value: "rgb(48 125 225)" },
    },
  ]);
  const [draft, setDraft] = useState<readonly Paint[] | null>(null);
  return (
    <PaintEditor
      value={draft ?? paints}
      onEdit={(edit) => {
        if (edit.phase === "preview") setDraft(edit.value);
        else {
          setDraft(null);
          if (edit.phase === "commit") setPaints(edit.value);
        }
      }}
    />
  );
}
```

The callback receives `preview` and `commit` events with a stack in `value`. A `cancel` event has no value. Discard the preview without adding an undo entry. Use the preview stack while a gradient stop moves. On commit, record the previously committed stack once so Undo restores the entire gesture. Preserve paint and stop IDs across edits so focus and selection follow the same objects during reordering.

Escape cancels an unfinished numeric edit. An interrupted stop drag restores the starting stops. Unmounting a field with a pending preview also cancels the edit.

Existing hosts can supply `onValueChange` and `onCancelPreview` instead of `onEdit`. Without the cancellation callback, a mounted field sends its original value back as a preview. Supply the callback to clear pending state on unmount.

For multi-selection, use `equalPaintStacks` to compare authored fills. Token bindings, fallback colors and stop order all count. Prepare a change once with `createPaintStackEdit(original, next)`, then call the returned function on each layer’s original stack to retain its local fill and stop IDs.

The assembled editor includes named row actions and keyboard-operable gradient stops. Use `renderFields` to extend its fields, or compose `PaintList`, `PaintRow`, `PaintColorField` and `PaintGradientStops` for a different arrangement. The examples exercise token binding, paint order and a complete stop drag.

See [Slider](?path=/docs/components-slider--docs) for keyboard interaction with multiple thumbs.

Use `GradientTrack`, `GradientStop`, and `GradientEndpoint` for an editor drawn over the canvas. Pass local points to the track and handles, along with the reciprocal of the canvas zoom on the track to keep the handles the same size onscreen. Each canvas handle receives its current percentage or angle and reports the next value on Arrow, Page Up, Page Down, Home, or End. Shift plus an Arrow adjusts by ten. Give every handle an accessible name. The canvas owns pointer capture, coordinate transforms, and the edit commit. [Canvas handles](?path=/story/patterns-paint-editor--canvas-handles)

For a gradient ramp, render `GradientTrack` as `SliderTrack` and each `GradientStop` as a `SliderThumb`. Use `PaintGradientStops` to include preview, commit, and add/remove handling.

The color field shows a swatch and token name when bound. Select the name to replace the token, or detach using the picker option or Backspace on the focused picker. Detach captures the swatch’s current CSS color, including values inherited from the active theme. [Detach color](?path=/story/patterns-paint-editor--detach-color)
