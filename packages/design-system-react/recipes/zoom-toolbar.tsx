import { Stack } from "@agent-native/design-system-react/layout";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import {
  Toolbar,
  ToolbarButton,
} from "@agent-native/design-system-react/toolbar";
import { useState } from "react";

/** Zoom an artboard with a keyboard toolbar */
export default function ZoomToolbar() {
  const [zoom, setZoom] = useState(100);
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <Toolbar
          aria-label="Canvas zoom"
          style={{ justifyContent: "center", gap: "var(--space-2)" }}
        >
          <ToolbarButton
            disabled={zoom <= 25}
            onClick={() => setZoom(zoom - 25)}
          >
            Zoom out
          </ToolbarButton>
          <ToolbarButton onClick={() => setZoom(100)}>Reset</ToolbarButton>
          <output style={{ minWidth: "5ch", textAlign: "center" }}>
            {zoom}%
          </output>
          <ToolbarButton
            disabled={zoom >= 200}
            onClick={() => setZoom(zoom + 25)}
          >
            Zoom in
          </ToolbarButton>
        </Toolbar>

        <div
          style={{
            display: "grid",
            placeItems: "center",
            height: 180,
            background: "var(--surface-sunken)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: 104,
              height: 72,
              background: "var(--accent-9)",
              transform: "scale(" + zoom / 100 + ")",
            }}
          />
        </div>
      </Stack>
    </ThemeProvider>
  );
}
