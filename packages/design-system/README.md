# @agent-native/design-system

Build a property inspector, layer panel or canvas overlay inside an existing
application. This MIT-licensed package provides plain CSS, typed design props,
palettes and token exchange. It works without a React or Tailwind runtime.
The optional React controls use Base UI. Your application keeps its document,
selection, renderer, network policy and undo history.

## Start with one control

For the standalone React preview, install matching releases of
`@agent-native/design-system` and `@agent-native/design-system-react` in a
React 19 application. While testing an unreleased checkout, use the two
local package tarballs. Import the stylesheet once at the application entry.

```tsx
import { useState } from "react";
import "@agent-native/design-system/editor.css";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { PropertyNumber } from "@agent-native/design-system-react/layout-properties";

export function Width() {
  const [width, save] = useState(120);
  const [preview, show] = useState<number | null>(null);
  return (
    <ThemeProvider appearance="light">
      <PropertyNumber
        label="Width"
        prefix="W"
        value={preview ?? width}
        min={1}
        expressions={{ unit: "px" }}
        onEdit={(edit) => {
          if (edit.phase === "preview") return show(edit.value);
          show(null);
          if (edit.phase === "commit" && edit.value !== width) save(edit.value);
        }}
      />
      <output>{preview ?? width} px</output>
    </ThemeProvider>
  );
}
```

Drag the prefix to preview a change. Press Escape to discard it. In a real
editor, store one history entry on a changed commit. Key the field by selection
identity, capture each object's original value once, and apply every relative
preview to that original. Preserve locked objects. If the target disappears,
discard the preview without saving. For a mixed numeric selection pass
`value={null}`, a localized placeholder and `onRelativeEdit`. Use
`NumberField` for a conventional form field with Base UI events.

To find other React controls, call `searchDesignSystem("layer tree")` from
`@agent-native/design-system-react/discovery` or browse
`@agent-native/design-system-react/manifest.json` for exact imports and usage
guidance. Coding agents can load
`@agent-native/design-system-react/skills/agent-native-design-system/SKILL.md`
from the same installed release.

## Embed safely

`editor.css` includes the baseline palette, semantic roles, focus and shape
tokens, and all part styles. It uses native CSS `@scope`. It applies inside
the outermost ThemeProvider or an element with `data-design-system`. It
does not load fonts or require a CSS reset. The browser must support
`@scope`, CSS nesting and container queries. Outside React, the same CSS
can style semantic HTML with the classes and data attributes in the catalog.

```html
<section data-design-system class="dark" data-density="compact">
  <button
    type="button"
    class="button"
    data-size="md"
    data-color="accent"
    data-variant="solid"
  >
    Apply
  </button>
  <article data-design-content dir="ltr">Document HTML</article>
</section>
```

- Mark the document subtree with `data-design-content` to stop editor selectors.
  Inherited properties still cascade. Set the document's own font, color and
  direction there. Use a separate iframe when document styles require full isolation.
- Nested providers inherit omitted axes. Put a popup's explicit container inside
  the themed region, outside clipped panels. Use a deterministic light or dark
  appearance for server rendering. System preference resolves after mounting.
- Style through roles and the CSS inputs documented by `getPart(name)`.
  Unlayered host CSS takes precedence over the components layer. Scope blanket
  host resets or place them in a lower-priority layer. Avoid mixing the global
  sheets below with the isolated entry.
- For a subset, replace `editor.css` with `editor/base.css` and one or more
  `editor/components/<name>.css` imports for the focused entries listed below.
  Load additional styles for content you supply to a slot.
- Use `dir`, localized field labels and a numeric locale independently.
  The theme density axis changes spacing. It does not enlarge touch targets.
  Supply accessible names and keyboard or menu equivalents for canvas gestures.

## Tokens for authoring tools

Use the separate `/tokens` entry in a build tool or plugin. It needs no
running application, credentials or network connection.

```ts
import {
  exportForFigma,
  getTokenFiles,
  importFromFigma,
  readTokenFiles,
  textStylesForFigma,
} from "@agent-native/design-system/tokens";

const original = getTokenFiles();
const collections = structuredClone(exportForFigma(original));
const styles = textStylesForFigma(readTokenFiles(original).textStyles);
// Replace the collection values with the files returned by the design tool.
const { files, changed } = importFromFigma(collections, original);
```

The map uses `Collection/Mode.tokens.json` paths. Validate the full input before
writing any output. A `TokenImportError` lists problems by file and token.
`files` contains validated replacements. `changed` lists changed values, so
metadata-only changes may still need writing. Treat theme and component
definitions as trusted build inputs.

| Data                                       | Exchange contract                                                                                                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Foundations, palette, theme light and dark | Import complete modes of each supplied collection. Preserve stable names and types. Theme colors must be opaque sRGB. Convert P3 explicitly before import.                           |
| Typography                                 | Export style-to-variable bindings separately. A variable import cannot create text styles.                                                                                           |
| Component tokens                           | Switch defaults round-trip, including fractional alpha where supported. CSS-only component inputs are documented separately.                                                         |
| Derived values                             | Regenerate scale steps, roles and contrast choices from the inputs. New names, aliases in place of literal values, and missing or duplicate modes fail validation.                   |
| Document bindings                          | Keep a stable ID and fallback. `inspectPropertyToken` in the React property-token module reports literal, bound or missing. Keep a missing ID until the user repairs or detaches it. |

## Existing Agent-Native applications

Import the tokens, the Tailwind layer and the part styles after Tailwind, then
the app's theme. These entries apply globally.

```css
@import "tailwindcss";
@import "@agent-native/toolkit/styles.css";
@import "@agent-native/design-system/tokens.css";
@import "@agent-native/design-system/main.css";
@import "@agent-native/design-system/styles.css";
@import "@agent-native/design-system/themes/mail.css";
```

Choose a look with attributes on `<html>` or any subtree:

```html
<html
  data-app-theme="mail"
  data-density="compact"
  data-radius="large"
  data-corners="squircle"
></html>
```

| Attribute          | Values                                                             |
| ------------------ | ------------------------------------------------------------------ |
| `data-app-theme`   | an app's name (`mail`, `clips`, …) or `agent-native` (the default) |
| `data-density`     | `compact`, `default`, `comfortable`                                |
| `data-radius`      | `none`, `small`, `medium`, `large`, `full`                         |
| `data-corners`     | `round`, `squircle`                                                |
| `.dark` / `.light` | appearance                                                         |

A theme carries an app's palette, type, shape and part sizes, and owns its
values: nothing reads a variable the app defines. It also writes shadcn's
variables (`--primary`) one way, for components not yet migrated.

## Color scales

```ts
import { createPalette, paletteCss } from "@agent-native/design-system";

const palette = createPalette({ brand: "#5b5bd6", gray: "#8b8d98" });
const css = paletteCss(palette, { id: "acme" }); // applies under [data-palette="acme"]
```

`createPalette` ports Radix's custom palette generator: from one brand color it
builds 12-step solid and alpha scales for brand, gray and four status roles,
with contrast, surface, indicator and track colors, in sRGB and Display-P3.
It throws on a color it cannot parse.

## Tokens

- **Primitives**: `--gray-1..12`, `--gray-a1..12`, `--brand-*`, `--danger-*`,
  `--warning-*`, `--success-*`, `--info-*`, `--size-*`, `--radius-*`,
  `--font-size-*`, `--duration-*`, `--layer-*`.
- **Roles**: `--surface-*`, `--fg-*`, `--line-*`, `--fill-*`, `--status-*`,
  `--shape-*`, `--shadow-1..6`, `--gradient-*`.
- **Part inputs** are documented alongside props in the parts catalog. Switch
  resolves its inputs at the control so an unset input follows the current
  theme, appearance and props. For example, to change the unchecked soft
  track throughout one section:

  ```css
  [data-app-theme="design"] {
    --switch-soft-track-color: var(--gray-a6);
  }
  ```

  The Components token collection exports the Switch defaults for Figma.

With Tailwind, roles and steps are utilities: `bg-surface-canvas`,
`text-fg-muted`, `border-line`, `bg-fill-hover`, `bg-brand-9`,
`rounded-control`, `h-control-md`, `text-2`.

## Stylesheets

| Export              | Contents                                                                         |
| ------------------- | -------------------------------------------------------------------------------- |
| `tokens.css`        | primitives, default color scales, density, radius and corner presets (generated) |
| `main.css`          | Tailwind v4 mapping of roles and scales to utilities and variants                |
| `styles.css`        | component CSS, one file per part                                                 |
| `themes/<name>.css` | one theme's roles and values (generated)                                         |

For a smaller bundle, import the component stylesheets used by your screen in place of `styles.css`. Focused entries are available for `announcement`, `autocomplete`, `button`, `combobox`, `design-file-panel`, `dialog`, `dock-workspace`, `font-picker`, `icon-button`, `image-card`, `layer-tree`, `meter`, `progress`, `property-token`, `tabs`, and `toast`. Each includes its built-in parts, such as the dialog close button and the combobox chips. The dock workspace entry includes the tab strip, split handles, and Arrange menu. The design file panel entry includes its tabs, page list, and editable layer tree. The font picker entry includes its popover, tabs, search field, icon buttons, sources menu and trigger. Import styles for controls you place inside a panel separately. Load tokens and the app theme once.

```css
@import "@agent-native/design-system/tokens.css";
@import "@agent-native/design-system/components/dialog.css";
@import "@agent-native/design-system/components/combobox.css";
@import "@agent-native/design-system/themes/design.css";
```

## Developing

```sh
pnpm --filter @agent-native/design-system css        # regenerate css/ from src/
pnpm --filter @agent-native/design-system css:check  # fail on drift
pnpm --filter @agent-native/design-system tokens:export <dir>  # token files for Figma
pnpm --filter @agent-native/design-system tokens:import <dir>  # a Figma export back into src/tokens/files
pnpm --filter @agent-native/design-system test
```
