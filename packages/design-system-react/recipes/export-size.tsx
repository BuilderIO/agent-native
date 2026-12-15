import { Stack } from "@agent-native/design-system-react/layout";
import { PropertyNumber } from "@agent-native/design-system-react/layout-properties";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/design-system-react/segmented-control";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Calculate pixel dimensions for a scaled export */
export default function ExportSize() {
  const [scale, setScale] = useState("2");
  const [width, setWidth] = useState(640);
  const [draft, setDraft] = useState<number | null>(null);
  const pixels = (draft ?? width) * Number(scale);
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <PropertyNumber
          label="Source width"
          prefix="Width"
          min={1}
          max={8192}
          value={draft ?? width}
          onEdit={(edit) => {
            setDraft(edit.phase === "preview" ? edit.value : null);
            if (edit.phase === "commit") setWidth(edit.value);
          }}
        />
        <SegmentedControl
          aria-label="Export scale"
          value={scale}
          onValueChange={setScale}
        >
          {["1", "2", "3"].map((value) => (
            <SegmentedControlItem key={value} value={value}>
              {value}×
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <output>
          16:9 export · {Math.round(pixels)} × {Math.round((pixels * 9) / 16)}{" "}
          px
        </output>
      </Stack>
    </ThemeProvider>
  );
}
