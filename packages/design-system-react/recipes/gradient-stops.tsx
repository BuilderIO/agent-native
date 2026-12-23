import { Stack } from "@agent-native/design-system-react/layout";
import {
  PaintGradientStops,
  paintBackground,
  type PaintStop,
} from "@agent-native/design-system-react/paint-editor";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Move and add stops in a linear gradient */
export default function GradientStops() {
  const [stops, setStops] = useState<readonly PaintStop[]>([
    { id: "light", offset: 0, color: { value: "var(--accent-3)" } },
    { id: "mid", offset: 40, color: { value: "var(--accent-8)" } },
    { id: "dark", offset: 100, color: { value: "var(--accent-12)" } },
  ]);
  const [draft, setDraft] = useState<readonly PaintStop[] | null>(null);
  const view = draft ?? stops;
  const background = paintBackground(
    [
      {
        kind: "linear",
        id: "sky",
        angle: 90,
        visible: true,
        opacity: 100,
        stops: view,
      },
    ],
    [],
  );
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <div
          role="img"
          aria-label="Gradient preview"
          style={{ background, height: 112 }}
        />
        <PaintGradientStops
          stops={view}
          onChange={(next, phase) => {
            setDraft(phase === "preview" ? next : null);
            if (phase === "commit") setStops(next);
          }}
          onCancelPreview={() => setDraft(null)}
        />
      </Stack>
    </ThemeProvider>
  );
}
