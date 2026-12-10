import { Stack } from "@agent-native/design-system-react/layout";
import {
  AutoLayoutControls,
  type AutoLayoutValue,
} from "@agent-native/design-system-react/layout-properties";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Preview a layout as a row, column or grid */
export default function AutoLayout() {
  const [layout, setLayout] = useState<AutoLayoutValue>({
    mode: "row",
    alignment: { justify: "center", align: "center" },
    gap: 8,
    paddingX: 12,
    paddingY: 12,
    grid: { columns: 2, rows: "auto" },
    clip: false,
    wrap: true,
  });
  const [draft, setDraft] = useState<AutoLayoutValue | null>(null);
  const view = draft ?? layout;
  const grid = view.mode === "grid";
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <div style={{ overflow: "auto" }}>
          <div
            style={{
              display: grid ? "grid" : "flex",
              flexDirection: view.mode === "column" ? "column" : "row",
              flexWrap: view.wrap ? "wrap" : "nowrap",
              gridTemplateColumns:
                "repeat(" + view.grid.columns + ", minmax(24px, 1fr))",
              gridTemplateRows:
                view.grid.rows === "auto"
                  ? "auto"
                  : "repeat(" + view.grid.rows + ", 1fr)",
              height: 144,
              overflow: view.clip ? "hidden" : "visible",
              gap: view.gap,
              paddingInline: view.paddingX,
              paddingBlock: view.paddingY,
              alignItems: view.alignment.align,
              justifyContent: view.alignment.justify,
              background: "var(--accent-3)",
            }}
          >
            {[1, 2, 3, 4].map((id) => (
              <div
                key={id}
                style={{
                  background: "var(--accent-9)",
                  minHeight: 24,
                  minWidth: 32,
                }}
              />
            ))}
          </div>
        </div>
        <AutoLayoutControls
          value={view}
          onEdit={(edit) => {
            setDraft(
              edit.phase === "preview" ? { ...layout, ...edit.value } : null,
            );
            if (edit.phase === "commit")
              setLayout({ ...layout, ...edit.value });
          }}
        />
      </Stack>
    </ThemeProvider>
  );
}
