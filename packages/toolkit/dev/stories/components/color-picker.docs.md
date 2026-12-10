ColorPicker is the body of a solid color editor: a saturation and brightness field, hue and opacity sliders, the new and previous color, a format select with its channel fields, and a field for the complete color. It places parts and owns no chrome; put it in a Popover under the tabs, paint types and close button your editor needs.

`value` and `defaultValue` read hex, `rgb()`, `hsl()`, `hsb()`, `oklch()` and `color(display-p3 ...)` strings. `onValueChange` reports the CSS in the notation of the selected format: hex (`rgba()` when translucent) for Hex, RGB, HSL and HSB, `color(display-p3 ...)` for Display P3 and `oklch()` for OKLCH. A color already in that notation keeps its authored digits, and a color outside sRGB is never clamped; the new color's tooltip says where it falls back on narrower screens. The details carry the `phase` (`preview` while dragging, `commit` otherwise), the sRGB `color`, the unclamped `linear` color and the `notation`. Hue is kept while saturation or brightness is zero, so dragging through a gray does not reset it.

The select picks the format of the channel fields: Hex, RGB, HSL, HSB, Display P3 or OKLCH. The complete color field is independent of it. It shows the color in `outputFormat` (OKLCH by default), accepts a pasted color in any supported syntax and commits on Enter or blur. Use `formats` to limit the choices, and `format`, `outputFormat` and their `on...Change` callbacks to control them.

The eyedropper is disabled where the browser has no EyeDropper API; `eyeDropper={false}` hides it. `opaque` is for a color that goes where only opaque sRGB is read: it drops opacity, Display P3, OKLCH and the complete-value field. `newUnresolved` and `previousUnresolved` draw a swatch as hatching for a token that cannot be shown. `beforeArea` and `areaOverlay` (a node, or a function of the field it covers) take a contrast readout and map; `onRestorePrevious` makes the previous color a button. `labels` replaces every English name and format label.

```tsx
import { ColorPicker } from "@agent-native/toolkit/ui/base-ui/color-picker";
import { useState } from "react";

export function ColorPickerExample({
  original,
  save,
}: {
  original: string;
  save: (css: string) => void;
}) {
  const [color, setColor] = useState(original);
  return (
    <ColorPicker
      value={color}
      onValueChange={(next, { phase }) => {
        setColor(next);
        if (phase === "commit") save(next);
      }}
      previousValue={original}
      onCancel={() => setColor(original)}
    />
  );
}
```

For editing color stops on a gradient ramp or canvas, see [Paint Editor](?path=/docs/patterns-paint-editor--docs).
