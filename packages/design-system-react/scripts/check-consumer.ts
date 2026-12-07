import assert from "node:assert/strict";
import { access } from "node:fs/promises";

import { Button } from "@agent-native/design-system-react/button";
import manifest from "@agent-native/design-system-react/manifest.json" with { type: "json" };
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

await access(new URL(import.meta.resolve(manifest.stylesheet)));
for (const recipe of manifest.recipes) {
  await access(new URL("../" + recipe.file, import.meta.url));
  for (const name of recipe.modules)
    assert(
      manifest.modules.some((entry) => entry.path === name),
      name,
    );
}
for (const entry of manifest.modules) {
  const loaded = await import(entry.path);
  assert.deepEqual(Object.keys(loaded).sort(), entry.exports, entry.path);
}
const html = renderToStaticMarkup(
  createElement(
    ThemeProvider,
    { appearance: "dark", density: "compact" },
    createElement(Button, { variant: "soft", type: "submit" }, "Apply"),
  ),
);
assert.match(html, /data-design-system=""/);
assert.match(html, /data-density="compact"/);
assert.match(html, /<button[^>]*type="submit"[^>]*>/);
assert.match(html, /data-variant="soft"/);
assert.match(html, />Apply</);
console.log(
  `Verified ${manifest.modules.length} ESM imports, scoped CSS and server rendering.`,
);
