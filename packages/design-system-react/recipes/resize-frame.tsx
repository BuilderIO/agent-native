import { Stack } from "@agent-native/design-system-react/layout";
import {
  LayoutDimensions,
  resizeLayout,
  type LayoutDimensionsValue,
} from "@agent-native/design-system-react/layout-properties";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Resize a frame with a locked aspect ratio */
export default function ResizeFrame() {
  const [frame, setFrame] = useState<LayoutDimensionsValue>({
    width: 160,
    height: 100,
    aspectRatio: 1.6,
  });
  const [draft, setDraft] = useState<LayoutDimensionsValue | null>(null);
  const size = draft ?? frame;
  const limits = { min: 16, max: 240 };
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <div
          style={{
            display: "grid",
            placeItems: "center",
            height: 240,
            background: "var(--surface-sunken)",
          }}
        >
          <div
            style={{
              background: "var(--accent-9)",
              width: size.width,
              height: size.height,
            }}
          />
        </div>
        <LayoutDimensions
          width={size.width}
          height={size.height}
          limits={limits}
          locked={frame.aspectRatio !== null}
          onLockChange={(locked) =>
            setFrame({
              ...frame,
              aspectRatio: locked ? frame.width / frame.height : null,
            })
          }
          onEdit={(edit) => {
            setDraft(
              edit.phase === "preview"
                ? resizeLayout(frame, edit.value, limits)
                : null,
            );
            if (edit.phase === "commit")
              setFrame(resizeLayout(frame, edit.value, limits));
          }}
        />
      </Stack>
    </ThemeProvider>
  );
}
