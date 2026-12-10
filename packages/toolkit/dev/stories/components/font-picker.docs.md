Font Picker sets a text layer’s font family. Pass local or document fonts in `options` for offline use. Remote loading is off by default. Set `googleFonts` to opt in to fetching the Google Fonts catalog and preview faces. Supply `tokens` to list font-family bindings under a Tokens heading above the fonts.

The field is a combobox. Clicking it opens the list and typing in it filters the list. The arrow keys move through the list, Enter chooses, and Escape closes. Names that start with the query rank first; a name with no match is offered as a custom font.

Choosing a token writes `var(--token)` through `onValueChange`, and a `var()` value shows its token checked. Pass `onDetach` to list Detach first under Tokens while a token is bound. Pass `tokens` as loading, error or ready so each reads as its own state; without `tokens` the list has no Tokens heading. Pass `onUpload` to add an "Add font" row that hands off to your upload flow.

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
