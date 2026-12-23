import assert from "node:assert/strict";
import { hash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { createSourceModReader } from "../desktop/SourceModPackage.ts";
import { packageForPatch } from "../desktop/sourcePackages.ts";
import { createStoreCatalog } from "../desktop/store/catalog.ts";
import { createRuntimeMods } from "../desktop/store/runtimeMods.ts";
import {
  localWebModListings,
  hasLocalWebListings,
} from "../desktop/store/storeModListings.ts";

test("Desktop resolves existing Darkroom installs and retains the prior patch", () => {
  const root = "../../mods/photocraft";
  const current =
    "0f623def90cec591777470524e8c3c1876a0da2f9cb6178bac42efe303e54729";
  const prior =
    "ba3550b99850438fc8c00ebf0ae41ba035b07a67be2d74eff78221f603653e7b";
  const pkg = packageForPatch("photocraft", current);
  assert.equal(pkg.id, "photocraft-darkroom");
  assert.ok(pkg.previousPatchIds.includes(prior));
  for (const [digest, path] of [
    [current, "changes.patch"],
    [prior, `previous/${prior}.patch`],
  ]) {
    const patch = readFileSync(`${root}/${pkg.id}/${path}`);
    assert.equal(hash("sha256", patch), digest);
    assert.deepEqual(patch, readFileSync(`${root}/reviewed/${digest}.patch`));
  }
});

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
    "Open Tools to generate and export an RFC 6902 JSON Patch edit list against pasted JSON.",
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
