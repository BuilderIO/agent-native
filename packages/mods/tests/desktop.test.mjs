import assert from "node:assert/strict";
import { test } from "node:test";

import { createSourceModReader } from "../desktop/SourceModPackage.ts";
import { createStoreCatalog } from "../desktop/store/catalog.ts";
import { createRuntimeMods } from "../desktop/store/runtimeMods.ts";
import { createStoreModListings } from "../desktop/store/storeModListings.ts";

test("the host's path policy applies to every file in a source mod", () => {
  const reader = createSourceModReader({
    isSupportedAppId: (id) => id === "t3",
    isAllowedSourceModPath: (_app, file) => file === "app.ts",
  });
  const patch = (file) =>
    [
      `diff --git a/${file} b/${file}`,
      `--- a/${file}`,
      `+++ b/${file}`,
      "@@ -1 +1 @@",
      "-before",
      "+after",
      "",
    ].join("\n");
  assert.deepEqual(reader.extractPatchFiles("t3", patch("app.ts")), ["app.ts"]);
  assert.equal(
    reader.extractPatchFiles("t3", patch("app.ts") + patch("other.ts")),
    undefined,
  );
});

test("Store search ranks a supplied app once and never adds an unavailable result from the index", () => {
  const app = {
    id: "photocraft",
    name: "PhotoCraft",
    category: "Design",
    tagline: "Images",
  };
  const { storeSearchCatalog, searchStoreApps } = createStoreCatalog({
    liveArtcraftApps: [app],
    liveWorkspaceApps: [app],
    t3Id: "t3",
    t3Name: "T3 Code",
    modsFor: (id) =>
      id === app.id
        ? [{ title: "Find and replace layer names", summary: "Rename layers" }]
        : [],
  });
  assert.equal(storeSearchCatalog.filter((row) => row.id === app.id).length, 1);
  assert.equal(searchStoreApps("photo craft", "Design")[0]?.id, app.id);
  assert.deepEqual(searchStoreApps("PhotoCraft", "Communication"), []);
  assert.ok(!storeSearchCatalog.some((row) => row.id === "pdfcraft"));
});

test("host translations and installed app support stay independent", () => {
  const listings = createStoreModListings((text) => "translated " + text);
  assert.ok(
    listings.localWebModListings.some(
      (row) => row.name === "translated Copy join",
    ),
  );
  const { runtimeMods, editorTheme, withEditorTheme } = createRuntimeMods(
    (id) => id === "figcraft",
  );
  assert.equal(runtimeMods.theme.supports("figcraft"), true);
  assert.equal(runtimeMods.theme.supports("unavailable"), false);
  assert.equal(editorTheme(withEditorTheme(["original-tabs"], "own")), "own");
});
