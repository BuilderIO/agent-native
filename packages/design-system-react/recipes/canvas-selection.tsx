import { Button } from "@agent-native/design-system-react/button";
import {
  SelectionSurface,
  SelectionLabel,
} from "@agent-native/design-system-react/canvas-selection";
import { Stack, Inline } from "@agent-native/design-system-react/layout";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Select multiple canvas objects by keyboard or pointer */
export default function CanvasSelection() {
  const [selected, setSelected] = useState<string[]>(["Logo"]);
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <Inline
          gap={3}
          justify="center"
          style={{
            background: "var(--surface-sunken)",
            padding: "var(--space-5)",
          }}
          wrap
        >
          {["Logo", "Photo", "Caption"].map((name) => {
            const active = selected.includes(name);
            return (
              <SelectionSurface
                key={name}
                nativeButton
                style={{
                  display: "grid",
                  justifyItems: "center",
                  gap: "var(--space-2)",
                }}
                selected={active}
                aria-pressed={active}
                onClick={() =>
                  setSelected(
                    active
                      ? selected.filter((item) => item !== name)
                      : [...selected, name],
                  )
                }
              >
                <span
                  aria-hidden
                  style={{
                    width: 64,
                    height: 52,
                    borderRadius: name === "Logo" ? "50%" : "var(--radius-2)",
                    background:
                      name === "Photo"
                        ? "linear-gradient(140deg, var(--brand-4),var(--brand-10))"
                        : name === "Caption"
                          ? "repeating-linear-gradient(var(--gray-9) 0 4px, transparent 4px 12px)"
                          : "var(--brand-9)",
                  }}
                />
                <SelectionLabel variant={active ? "solid" : "ghost"}>
                  {name}
                </SelectionLabel>
              </SelectionSurface>
            );
          })}
        </Inline>
        <Inline align="center" justify="space-between">
          <output>{selected.length} selected</output>
          <Button
            variant="surface"
            color="gray"
            disabled={!selected.length}
            onClick={() => setSelected([])}
          >
            Clear selection
          </Button>
        </Inline>
      </Stack>
    </ThemeProvider>
  );
}
