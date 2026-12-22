import { Button } from "@agent-native/design-system-react/button";
import {
  ConstraintControls,
  type LayerConstraints,
} from "@agent-native/design-system-react/constraint-controls";
import { Stack } from "@agent-native/design-system-react/layout";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Test object constraints when a frame grows */
export default function PinConstraints() {
  const [pins, setPins] = useState<LayerConstraints>({
    horizontal: "right",
    vertical: "bottom",
  });
  const [large, setLarge] = useState(false);
  const width = large ? 240 : 160;
  const height = large ? 150 : 100;
  function dimension(rule: string, original: number, size: number) {
    const delta = size - original;
    if (rule === "scale") return [size * 0.1, size * 0.25] as const;
    const start = original * 0.1;
    if (rule === "center") return [start + delta / 2, original * 0.25] as const;
    if (rule === "right" || rule === "bottom")
      return [start + delta, original * 0.25] as const;
    return [
      start,
      original * 0.25 +
        (rule === "left-right" || rule === "top-bottom" ? delta : 0),
    ] as const;
  }
  const [left, w] = dimension(pins.horizontal, 160, width);
  const [top, h] = dimension(pins.vertical, 100, height);
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <div
          style={{
            height: 180,
            background: "var(--surface-sunken)",
            display: "grid",
            placeItems: "center",
          }}
        >
          <div
            style={{
              position: "relative",
              width,
              height,
              background: "var(--accent-3)",
            }}
          >
            <div
              style={{
                position: "absolute",
                left,
                top,
                width: w,
                height: h,
                background: "var(--accent-9)",
              }}
            />
          </div>
        </div>
        <ConstraintControls
          value={pins}
          onChange={(patch) => setPins({ ...pins, ...patch })}
        />
        <Button color="gray" variant="surface" onClick={() => setLarge(!large)}>
          {large ? "Restore frame" : "Enlarge frame"}
        </Button>
      </Stack>
    </ThemeProvider>
  );
}
