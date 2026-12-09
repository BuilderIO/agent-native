ColorArea is the square field of a color picker: saturation runs left to right and brightness bottom to top over the pure color of a hue. It is a single slider for assistive technology, whose value text reads both axes.

Arrow keys move one step, Shift moves ten, Page Up and Page Down move brightness by ten, and Home and End set saturation to its ends. A drag captures the pointer, previews at most once per frame and commits where it lifts. `onValueChange` reports `preview` or `commit` in its details so a host can update live and record history once.

```tsx
import { ColorArea } from "@agent-native/toolkit/ui/base-ui/color-area";
import { useState } from "react";

export function ColorAreaExample({
  save,
}: {
  save: (color: { saturation: number; brightness: number }) => void;
}) {
  const [color, setColor] = useState({ saturation: 95, brightness: 84 });
  return (
    <ColorArea
      hue={211}
      value={color}
      onValueChange={(value, { phase }) => {
        setColor(value);
        if (phase === "commit") save(value);
      }}
    />
  );
}
```

`labels` replaces the English names used in the accessible name and value text.
