import assert from "node:assert/strict";
import * as NodeFSP from "node:fs/promises";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import { test } from "node:test";
import * as NodeURL from "node:url";

import { svgeditMods } from "../desktop/localWeb/svgeditMods.ts";
import {
  NATIVE_BROWSER_MANIFESTS,
  ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE,
  resolveBrowserToolsSourceDir,
  syncBrowserToolsExtension,
} from "../desktop/NativeBrowserSupport.ts";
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

test("resolveBrowserToolsSourceDir finds packaged editor-mods/browser-tools and stages Brave extension", async () => {
  const tmp = await NodeFSP.mkdtemp(
    NodePath.join(NodeOS.tmpdir(), "an-browser-tools-packaged-"),
  );
  try {
    const repoBrowserTools = NodePath.resolve(
      NodePath.dirname(NodeURL.fileURLToPath(import.meta.url)),
      "../../../mods/browser-tools",
    );
    const fakeResources = NodePath.join(tmp, "Resources");
    const packagedDir = NodePath.join(
      fakeResources,
      "editor-mods",
      "browser-tools",
    );
    const emptyModuleDir = NodePath.join(tmp, "app", "dist");
    const profileDir = NodePath.join(tmp, "profile");
    await NodeFSP.mkdir(emptyModuleDir, { recursive: true });
    await NodeFSP.cp(repoBrowserTools, packagedDir, { recursive: true });

    assert.equal(
      resolveBrowserToolsSourceDir({
        moduleDir: emptyModuleDir,
        resourcesPath: fakeResources,
      }),
      packagedDir,
    );

    await syncBrowserToolsExtension(
      profileDir,
      "chromium",
      new Set(["ask-my-tabs"]),
      { moduleDir: emptyModuleDir, resourcesPath: fakeResources },
    );
    const stagedDir = NodePath.join(profileDir, "extensions", "browser-tools");
    const manifest = JSON.parse(
      await NodeFSP.readFile(NodePath.join(stagedDir, "manifest.json"), "utf8"),
    );
    assert.equal(manifest.manifest_version, 3);
    assert.equal(manifest.name, "Agent-Native for Brave");
    assert.ok(await NodeFSP.stat(NodePath.join(stagedDir, "ask.js")));
    assert.ok(
      await NodeFSP.stat(NodePath.join(stagedDir, "icons", "icon-128.png")),
    );

    const launch = NATIVE_BROWSER_MANIFESTS.brave.buildLaunch(
      profileDir,
      {},
      undefined,
      new Set(["ask-my-tabs"]),
    );
    assert.ok(launch.args.includes(`--load-extension=${stagedDir}`));
  } finally {
    await NodeFSP.rm(tmp, { recursive: true, force: true });
  }
});

test("syncBrowserToolsExtension fails clearly when source folder or listed file is missing, while disabling still works", async () => {
  const tmp = await NodeFSP.mkdtemp(
    NodePath.join(NodeOS.tmpdir(), "an-browser-tools-missing-"),
  );
  try {
    const repoBrowserTools = NodePath.resolve(
      NodePath.dirname(NodeURL.fileURLToPath(import.meta.url)),
      "../../../mods/browser-tools",
    );
    const emptyModuleDir = NodePath.join(tmp, "app", "dist");
    const emptyResources = NodePath.join(tmp, "EmptyResources");
    const profileDir = NodePath.join(tmp, "profile");
    await NodeFSP.mkdir(emptyModuleDir, { recursive: true });
    await NodeFSP.mkdir(emptyResources, { recursive: true });

    assert.equal(
      resolveBrowserToolsSourceDir({
        moduleDir: emptyModuleDir,
        resourcesPath: emptyResources,
      }),
      null,
    );
    await assert.rejects(
      syncBrowserToolsExtension(
        profileDir,
        "chromium",
        new Set(["ask-my-tabs"]),
        { moduleDir: emptyModuleDir, resourcesPath: emptyResources },
      ),
      /Could not find the bundled browser extension files/,
    );

    const brokenResources = NodePath.join(tmp, "BrokenResources");
    const brokenDir = NodePath.join(
      brokenResources,
      "editor-mods",
      "browser-tools",
    );
    await NodeFSP.cp(repoBrowserTools, brokenDir, { recursive: true });
    await NodeFSP.rm(NodePath.join(brokenDir, "ask.js"));
    await assert.rejects(
      syncBrowserToolsExtension(
        profileDir,
        "chromium",
        new Set(["ask-my-tabs"]),
        { moduleDir: emptyModuleDir, resourcesPath: brokenResources },
      ),
      /missing required file: ask\.js/,
    );
    const stagedDir = NodePath.join(profileDir, "extensions", "browser-tools");
    await assert.rejects(NodeFSP.stat(stagedDir));

    await NodeFSP.mkdir(stagedDir, { recursive: true });
    await NodeFSP.writeFile(
      NodePath.join(stagedDir, "manifest.json"),
      "{}",
      "utf8",
    );
    await syncBrowserToolsExtension(profileDir, "chromium", new Set(), {
      moduleDir: emptyModuleDir,
      resourcesPath: emptyResources,
    });
    await assert.rejects(NodeFSP.stat(stagedDir));
  } finally {
    await NodeFSP.rm(tmp, { recursive: true, force: true });
  }
});

test("Zen refuses add-on mods, keeps preference-only mods working, and cleans up previously enabled add-on state", async () => {
  const tmp = await NodeFSP.mkdtemp(
    NodePath.join(NodeOS.tmpdir(), "an-zen-mods-"),
  );
  try {
    const profileDir = NodePath.join(tmp, "zen", "profile");
    const zen = NATIVE_BROWSER_MANIFESTS.zen;
    const unavailableIds = [
      "agent-split-view",
      "ask-my-tabs",
      "website-redesign",
      "tab-cleanup",
      "smart-history",
      "snooze-tabs",
      "link-scrolling",
    ];
    for (const modId of unavailableIds) {
      const spec = zen.mods.find((mod) => mod.id === modId);
      assert.equal(spec?.unavailable, ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE);
      await assert.rejects(
        zen.syncProfile(profileDir, new Set([modId]), { enabledMods: [] }),
        new RegExp(ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE.replace(".", "\\.")),
      );
    }

    const prefsOnly = zen.mods.find((mod) => mod.id === "compact-sidebar");
    assert.equal(prefsOnly?.unavailable, undefined);
    const synced = await zen.syncProfile(
      profileDir,
      new Set(["compact-sidebar"]),
      { enabledMods: ["compact-sidebar"] },
    );
    const userJs = await NodeFSP.readFile(
      NodePath.join(profileDir, "zen-profile", "user.js"),
      "utf8",
    );
    assert.ok(userJs.includes('"zen.view.compact.enable-at-startup", true'));

    const stagedDir = NodePath.join(profileDir, "extensions", "browser-tools");
    await NodeFSP.mkdir(stagedDir, { recursive: true });
    await NodeFSP.writeFile(
      NodePath.join(stagedDir, "manifest.json"),
      "{}",
      "utf8",
    );
    const cleaned = await zen.cleanupProfile?.(profileDir, synced);
    assert.deepEqual(cleaned?.errors, []);
    assert.deepEqual(cleaned?.state.enabledMods, []);
    await assert.rejects(NodeFSP.stat(stagedDir));
  } finally {
    await NodeFSP.rm(tmp, { recursive: true, force: true });
  }
});
