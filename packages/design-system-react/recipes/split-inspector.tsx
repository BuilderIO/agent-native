import { Input } from "@agent-native/design-system-react/input";
import { Stack } from "@agent-native/design-system-react/layout";
import { SplitPane } from "@agent-native/design-system-react/split-pane";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Resize a text inspector beside a live canvas */
export default function SplitInspector() {
  const [title, setTitle] = useState("Alpine");
  const [width, setWidth] = useState(200);
  return (
    <ThemeProvider density="compact" style={{ width: "min(36rem, 84vw)" }}>
      <Stack gap={3}>
        <SplitPane
          label="Inspector width"
          side="end"
          defaultSize={width}
          minSize={112}
          minContentSize={100}
          step={8}
          style={{ height: 160 }}
          onSizeChange={(next, { phase }) => {
            if (phase === "commit") setWidth(next);
          }}
          pane={
            <Stack gap={2} style={{ padding: "var(--space-3)" }}>
              <label>
                Title
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <output>Width: {width}px</output>
            </Stack>
          }
        >
          <div
            style={{
              height: "100%",
              display: "grid",
              placeItems: "center",
              overflowWrap: "anywhere",
              background: "var(--accent-3)",
              fontSize: 24,
            }}
          >
            {title}
          </div>
        </SplitPane>
      </Stack>
    </ThemeProvider>
  );
}
