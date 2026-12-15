# Edit a gradient inside a custom picker

Keep the active stop ID separate from the gradient. Stop positions use percentages from 0 to 100. Hold the latest preview in a ref so a commit in the same event sees the new value.

```tsx
import {
  GradientPane,
  type GradientPaneValue,
} from "@agent-native/design-system-react/gradient-pane";
import { useRef, useState } from "react";

const initial: GradientPaneValue = {
  kind: "linear",
  angle: 90,
  stops: [
    { id: "sky", color: "rgb(85 127 238)", position: 0 },
    { id: "rose", color: "rgb(224 96 138)", position: 100 },
  ],
};

export function FillGradient({
  save,
}: {
  save: (value: GradientPaneValue) => void;
}) {
  const [value, setValue] = useState(initial);
  const [selected, select] = useState("sky");
  const latest = useRef(initial);
  return (
    <GradientPane
      value={value}
      selectedStopId={selected}
      onSelectedStopChange={select}
      onChange={(next) => {
        latest.current = next;
        setValue(next);
      }}
      onCommit={() => save(latest.current)}
    />
  );
}
```

Add a stop and drag it along the ramp. Update the artwork on each preview and put only committed changes in undo history. If your document stores offsets from 0 to 1, convert at the boundary.
