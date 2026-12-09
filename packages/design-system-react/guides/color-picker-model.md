# Export a wide-gamut color

Keep the author's CSS for displays that can render it. Use the model to calculate a fallback without mounting React.

```tsx
import {
  formatSrgbCss,
  gamutFallbacks,
  readPickerColor,
} from "@agent-native/design-system-react/color-picker-model";

export function exportColor(css: string) {
  const color = readPickerColor(css);
  if (!color) throw new Error("Unsupported color expression");
  return {
    original: css,
    fallback: gamutFallbacks(color.linear) ? formatSrgbCss(color.srgb) : null,
  };
}

export const red = exportColor("color(display-p3 1 0 0 / 0.8)");
```

Try an ordinary sRGB gray. Its fallback is null because it already fits. Keep the linear channels unclamped during editing so a round trip preserves the wider color. Formatting the mapped sRGB value also preserves opacity.
