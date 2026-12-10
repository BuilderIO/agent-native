Alignment Picker sets the distribution and cross-axis alignment of children in a flex container. A spatial choice works well when people can see the layout they are adjusting.

Pass the actual flex direction so that a cell maps to the correct axes. Use `value` and `onValueChange` when another control can change the layout. Arrow keys follow the visual grid in either reading direction. In a right-to-left theme, the rightmost column is inline start. Custom labels receive logical `start`, `center`, and `end` positions.

```tsx
import { AlignmentPicker } from "@agent-native/toolkit/ui/base-ui/alignment-picker";

export function Example() {
  return (
    <AlignmentPicker
      aria-label="Item alignment"
      direction="row"
      defaultValue={{ justify: "center", align: "start" }}
    />
  );
}
```

Set `mixed` when the selection differs across what the picker stands for: no cell is selected, and `value` still shapes the grid. Choosing a cell reports its alignment as usual.

Set `fill` to stretch the matrix to its container's width. The cells grow and keep the control height, so the picker fits a column of an inspector. Grid Size Picker takes the same prop.

[Radix Themes · Flex](https://www.radix-ui.com/themes/docs/components/flex)
