ShaderCatalog is a search field over sections of shader presets. Each ShaderCatalogSection has a heading and a grid; each ShaderCatalogItem is a fixed-ratio preview over its name, built from a ghost Image Card whose target is the whole card. The selected item is marked with `aria-pressed` and a ring around its preview.

Filtering is the caller's: read `query` and render the matching items. `columns` sets how many previews sit in a row. Put a create action in the first section as an item whose `preview` is an icon.

```tsx
import {
  ShaderCatalog,
  ShaderCatalogItem,
  ShaderCatalogSection,
} from "@agent-native/toolkit/ui/base-ui/shader-catalog";
import { useState } from "react";

export function ShaderCatalogExample({ pick }: { pick: () => void }) {
  const [query, setQuery] = useState("");
  const gradient = "linear-gradient(45deg,var(--accent-9),var(--accent-4))";
  return (
    <ShaderCatalog query={query} onQueryChange={setQuery}>
      <ShaderCatalogSection heading="Presets">
        <ShaderCatalogItem
          name="Nebula"
          previewBackground={gradient}
          selected
          onClick={pick}
        />
      </ShaderCatalogSection>
    </ShaderCatalog>
  );
}
```
