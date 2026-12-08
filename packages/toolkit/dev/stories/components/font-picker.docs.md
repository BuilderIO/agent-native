Font Picker sets a text layer’s font family. Pass local or document fonts in `options` for offline use. Remote loading is off by default. Set `googleFonts` to opt in to fetching the Google Fonts catalog and preview faces. The sources menu filters available families. Supply `tokens` to show a second tab for font-family bindings.

Focus starts in the search field. The arrow keys move through the list, Enter chooses, and Escape closes. Search ranks names that start with the query first; a name with no match is offered as a custom font.

Choosing a token writes `var(--token)` through `onValueChange`, and a `var()` value opens on the Tokens tab with its token checked. Pass `tokens` as loading, error or ready so each reads as its own state; without `tokens` the popover has no Tokens tab. Pass `onUpload` to add an "Add font" button that hands off to your upload flow.

The `labels` prop translates the popup, and `icons` swaps its glyphs for an app's icon set.

```tsx
import { FontPicker } from "@agent-native/toolkit/ui/base-ui/font-picker";
import { useState, type ComponentProps } from "react";

export function FontPickerExample({
  fontTokens,
}: {
  fontTokens: Extract<
    NonNullable<ComponentProps<typeof FontPicker>["tokens"]>,
    { status: "ready" }
  >["tokens"];
}) {
  const [fontFamily, setFontFamily] = useState("Georgia");
  return (
    <FontPicker
      aria-label="Font"
      value={fontFamily}
      onValueChange={setFontFamily}
      tokens={{ status: "ready", tokens: fontTokens }}
    />
  );
}
```

[Base UI · Popover](https://base-ui.com/react/components/popover)
