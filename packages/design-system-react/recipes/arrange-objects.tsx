import {
  AlignmentPicker,
  type AlignmentValue,
} from "@agent-native/design-system-react/alignment-picker";
import { Button } from "@agent-native/design-system-react/button";
import { Stack, Inline } from "@agent-native/design-system-react/layout";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Align and distribute objects within a frame */
export default function ArrangeObjects() {
  const [position, setPosition] = useState<AlignmentValue>({
    justify: "center",
    align: "center",
  });
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <div
          style={{
            display: "flex",
            alignItems: position.align,
            justifyContent: position.justify,
            gap: 8,
            height: 140,
            background: "var(--accent-3)",
          }}
        >
          {[28, 56, 40].map((height) => (
            <div
              key={height}
              style={{ height, width: 28, background: "var(--accent-9)" }}
            />
          ))}
        </div>
        <Inline align="center" gap={3}>
          <AlignmentPicker
            aria-label="Object alignment"
            value={position}
            onValueChange={setPosition}
          />
          <Button
            onClick={() =>
              setPosition({ ...position, justify: "space-between" })
            }
          >
            Distribute horizontally
          </Button>
        </Inline>
      </Stack>
    </ThemeProvider>
  );
}
