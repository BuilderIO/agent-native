Font Picker sets a text's font family from a field in an inspector. Its popover has two tabs: Fonts searches the Google Fonts catalog and the fonts you pass in `options`, drawing every name in its own face, and Tokens lists the design's font-family tokens. The sources menu narrows Fonts to all fonts, the Google Fonts catalog, or the fonts already in the design.

Focus starts in the search field. The arrow keys move through the list, Enter chooses, and Escape closes. Search ranks names that start with the query first; a name with no match is offered as a custom font.

Choosing a token writes `var(--token)` through `onValueChange`, and a `var()` value opens on the Tokens tab with its token checked. Pass `tokens` as loading, error or ready so each reads as its own state; without `tokens` the popover has no Tokens tab. Pass `onUpload` to add an "Add font" button that hands off to your upload flow.

The `labels` prop translates the popup, and `icons` swaps its glyphs for an app's icon set.

```tsx
import { FontPicker } from "@agent-native/toolkit/ui/base-ui/font-picker";

<FontPicker
  aria-label="Font"
  value={fontFamily}
  onValueChange={setFontFamily}
  tokens={{ status: "ready", tokens: fontTokens }}
/>;
```

[Base UI · Popover](https://base-ui.com/react/components/popover)
