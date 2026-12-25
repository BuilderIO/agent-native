import assert from "node:assert/strict";
import { test } from "node:test";

import { svgeditMods } from "../desktop/localWeb/svgeditMods.ts";
import { createSourceModReader } from "../desktop/SourceModPackage.ts";
import { createStoreCatalog } from "../desktop/store/catalog.ts";
import { createRuntimeMods } from "../desktop/store/runtimeMods.ts";
import {
  localWebModListings,
  hasLocalWebListings,
} from "../desktop/store/storeModListings.ts";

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

test("Store messages keep their source text regardless of the installed apps", () => {
  const patch = localWebModListings.find(
    (row) => row.appId === "jsoncrack" && row.id === "create-patch",
  );
  assert.equal(patch?.name, "Create patch");
  assert.equal(
    patch?.summary,
    "Compare two versions of your JSON and copy or download the changes as a patch.",
  );
  assert.equal(hasLocalWebListings("jsoncrack"), true);
  assert.equal(hasLocalWebListings("unknown"), false);
});

test("runtime theme support follows the installed apps", () => {
  const { runtimeMods, editorTheme, withEditorTheme } = createRuntimeMods(
    (id) => id === "figcraft",
  );
  assert.equal(runtimeMods.theme.supports("figcraft"), true);
  assert.equal(runtimeMods.theme.supports("unavailable"), false);
  assert.equal(editorTheme(withEditorTheme(["original-tabs"], "own")), "own");
});

test("SVG-Edit mods mount main-menu entries with elix-menu-item instead of se-menu-item", () => {
  for (const mod of svgeditMods) {
    assert.ok(mod.script, `${mod.id} should define a script`);
    assert.match(mod.script, /createElement\("elix-menu-item"\)/);
    assert.match(mod.script, /display:flex;align-items:center;/);
    assert.match(mod.script, /querySelector\("#checkmark"\)/);
    assert.match(
      mod.script,
      /querySelector\("elix-menu-button"\)\?\.close\(\)/,
    );
    assert.doesNotMatch(mod.script, /createElement\("se-menu-item"\)/);
  }
  const selectPaint = svgeditMods.find(
    (mod) => mod.id === "select-matching-paint",
  );
  assert.ok(selectPaint?.script?.includes("an_tool_select_matching_paint"));
  assert.ok(selectPaint?.script?.includes("an-select-matching-paint"));
});
