PaintPickerPopup is the popup of a paint picker: an optional `Custom | Tokens` header with a close button, a row of paint types (solid, gradient, image, shader) with blend and contrast at its right end, and the pane on show. Compose it in a Popover, with the field that opens it as the trigger or an `anchor`.

`pane` picks the picker's fixed height (`PAINT_PICKER_HEIGHT`: solid 504, contrast 528, gradient 232, image 304, shader 456, tokens 504), header included; a picker without tabs gives the header's 40px back. A pane that outgrows its height scrolls inside it, so switching panes moves nothing but the bottom edge. The popup keeps the edge it opened on near the bottom of the screen and shifts up rather than flipping.

The panes are ColorPicker, GradientPane, ImagePanel inside PaintPickerImagePane, and ShaderCatalog. GradientPane is controlled: it takes the kind, angle and stops and reports edits; turning them into CSS is the host's. `renderColorPicker` opens the host's picker beside the pane for a stop's swatch.

```tsx
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { PaintPickerPopup } from "@agent-native/toolkit/ui/base-ui/paint-picker";
import {
  Popover,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { useState, type ReactNode } from "react";
export function PaintPickerExample({ editor }: { editor: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button>Fill</Button>} />
      <PaintPickerPopup pane="gradient" onClose={() => setOpen(false)}>
        {editor}
      </PaintPickerPopup>
    </Popover>
  );
}
```

For a gradient track and handles drawn on the canvas, see [Paint Editor](?path=/docs/patterns-paint-editor--docs).
