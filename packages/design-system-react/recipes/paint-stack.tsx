import { Stack } from "@agent-native/design-system-react/layout";
import {
  PaintEditor,
  paintBackground,
  type Paint,
} from "@agent-native/design-system-react/paint-editor";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

const colors = [
  { id: "tint", label: "Brand", value: "var(--brand-9)" },
  { id: "paper", label: "Paper", value: "var(--gray-4)" },
];

/** Layer a tint over a base fill */
export default function PaintStack() {
  const [fills, setFills] = useState<readonly Paint[]>([
    {
      id: "tint",
      kind: "solid",
      visible: true,
      opacity: 35,
      color: { token: "tint", value: "var(--brand-9)" },
    },
    {
      id: "paper",
      kind: "solid",
      visible: true,
      opacity: 100,
      color: { token: "paper", value: "var(--gray-4)" },
    },
  ]);
  const [draft, setDraft] = useState<readonly Paint[] | null>(null);
  const view = draft ?? fills;
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <div
          role="img"
          aria-label="Composite fill preview"
          style={{ height: 112, background: paintBackground(view, colors) }}
        />
        <PaintEditor
          tokens={colors}
          value={view}
          onEdit={(edit) => {
            setDraft(edit.phase === "preview" ? edit.value : null);
            if (edit.phase === "commit") setFills(edit.value);
          }}
        />
      </Stack>
    </ThemeProvider>
  );
}
