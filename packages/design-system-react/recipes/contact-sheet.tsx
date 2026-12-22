import {
  GridSizePicker,
  type GridSize,
} from "@agent-native/design-system-react/grid-size-picker";
import { Stack } from "@agent-native/design-system-react/layout";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Choose how many photographs fit on a contact sheet */
export default function ContactSheet() {
  const [grid, setGrid] = useState<GridSize>({ columns: 4, rows: 3 });
  const total = 24;
  const rows =
    grid.rows === "auto" ? Math.ceil(total / grid.columns) : grid.rows;
  const visible = Math.min(total, grid.columns * rows);
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <GridSizePicker
          aria-label="Contact sheet dimensions"
          value={grid}
          onValueChange={setGrid}
        />
        <div
          style={{
            display: "grid",
            overflowX: "auto",
            gridTemplateColumns:
              "repeat(" + Math.min(total, grid.columns) + ", 1fr)",
            gap: 4,
          }}
        >
          {Array.from({ length: visible }, (_, i) => (
            <div
              key={i}
              style={{
                background:
                  "linear-gradient(" +
                  (110 + i * 23) +
                  "deg, var(--brand-3), var(--brand-7))",
                aspectRatio: "4 / 3",
                display: "grid",
                placeItems: "center",
                textAlign: "center",
              }}
            >
              {i + 1}
            </div>
          ))}
        </div>
        <output>
          {visible} of {total} photos on page one
        </output>
      </Stack>
    </ThemeProvider>
  );
}
