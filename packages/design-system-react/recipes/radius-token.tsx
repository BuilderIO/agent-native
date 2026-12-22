import { Stack } from "@agent-native/design-system-react/layout";
import { PropertyNumber } from "@agent-native/design-system-react/layout-properties";
import {
  PropertyTokenField,
  useTokenBinding,
  type PropertyBinding,
} from "@agent-native/design-system-react/property-token";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Bind a corner radius to a token or detach it */
export default function RadiusToken() {
  const [radius, setRadius] = useState<PropertyBinding<number>>({
    value: 12,
    token: "card",
  });
  const [draft, setDraft] = useState<number | null>(null);
  const binding = useTokenBinding(
    radius,
    [
      { id: "tag", label: "Tag", value: 4 },
      { id: "card", label: "Card", value: 12 },
      { id: "pill", label: "Pill", value: 48 },
    ],
    setRadius,
  );
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <div
          style={{
            height: 96,
            background: "var(--accent-9)",
            borderRadius: draft ?? binding.resolved,
          }}
        />
        <PropertyTokenField
          label="Corner radius"
          binding={binding}
          format={(value) => value + "px"}
        >
          <PropertyNumber
            label="Corner radius"
            min={0}
            max={48}
            value={draft ?? binding.resolved}
            onEdit={(edit) => {
              setDraft(edit.phase === "preview" ? edit.value : null);
              if (edit.phase === "commit") binding.detach(edit.value);
            }}
          />
        </PropertyTokenField>
      </Stack>
    </ThemeProvider>
  );
}
