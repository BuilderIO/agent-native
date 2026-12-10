import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

import { Button } from "@agent-native/design-system-react/button";
import { searchDesignSystem } from "@agent-native/design-system-react/discovery";
import manifest from "@agent-native/design-system-react/manifest.json" with { type: "json" };
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

await access(new URL(import.meta.resolve(manifest.stylesheet)));
await access(
  new URL(import.meta.resolve(manifest.name + "/" + manifest.skill)),
);
assert.deepEqual(searchDesignSystem(""), []);
assert.deepEqual(searchDesignSystem("zzzqqqxy"), []);
assert.throws(() => searchDesignSystem("paint", 0), RangeError);
assert.equal(
  searchDesignSystem("PropertyNumber", 1)[0]?.path,
  manifest.name + "/layout-properties",
);
const index = await readFile(
  new URL(import.meta.resolve(manifest.name + "/llms.txt")),
  "utf8",
);
for (const link of index.matchAll(/\]\((\.\/[^)]+)\)/g))
  await access(new URL("../dist/" + link[1], import.meta.url));
assert.ok(manifest.recipes.length >= 15);
for (const recipe of manifest.recipes) {
  await access(new URL("../" + recipe.file, import.meta.url));
  for (const name of recipe.modules)
    assert(
      manifest.modules.some((entry) => entry.path === name),
      name,
    );
}
for (const entry of manifest.modules) {
  assert.equal(searchDesignSystem(entry.path, 1)[0]?.path, entry.path);
  const id = entry.path.slice(manifest.name.length + 1);
  const guide = await readFile(
    new URL(import.meta.resolve(manifest.name + "/components/" + id + ".md")),
    "utf8",
  );
  assert.ok(
    guide.includes(entry.path) &&
      guide.includes(entry.accessibility) &&
      guide.includes(manifest.version),
    id,
  );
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
