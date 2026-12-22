import { FontPicker } from "@agent-native/design-system-react/font-picker";
import { Input } from "@agent-native/design-system-react/input";
import { Stack } from "@agent-native/design-system-react/layout";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Preview a headline in local document fonts */
export default function FontPreview() {
  const [family, setFamily] = useState("Georgia");
  const [headline, setHeadline] = useState("Fresh perspectives");
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <div
          style={{
            fontFamily: family,
            fontSize: 32,
            lineHeight: 1.2,
            overflowWrap: "anywhere",
          }}
        >
          {headline}
        </div>
        <Input
          aria-label="Headline"
          value={headline}
          onChange={(event) => setHeadline(event.target.value)}
        />
        <FontPicker
          aria-label="Font family"
          documentFonts={["Arial", "Georgia", "Courier New", "Verdana"]}
          value={family}
          onValueChange={setFamily}
        />
      </Stack>
    </ThemeProvider>
  );
}
