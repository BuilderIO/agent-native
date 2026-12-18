import { existsSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  apps,
  appsInGroup,
  appGroups,
  appScreenshots,
  featuredApps,
  storeApps,
  highlights,
  homeRows,
  groupForApp,
  mixApps,
  relatedApps,
} from "./store-content";
import { featuredMods, mods, modIcon, modImage } from "./store-mods-data";

describe("Store categories", () => {
  it("lists developer tools in the Desktop Store order", () => {
    expect(featuredApps.map((app) => app.id)).toEqual([
      "excalidraw",
      "photocraft",
      "hyperframes",
      "figcraft",
      "mail",
      "calendar",
      "clips",
      "design",
      "memos",
      "comfyui",
      "zen",
      "openpencil",
      "univer",
      "code-server",
      "openslide",
      "openclaw",
      "ghostty",
      "brave",
      "syncthing",
      "open-webui",
      "zed",
      "musescore",
      "helio",
      "audacity",
    ]);
    expect(
      appsInGroup("develop")
        .slice(0, 2)
        .map((app) => app.id),
    ).toEqual(["code-server", "chrome-devtools"]);
  });
  it("keeps audio tools in order when separating the Craft editors", () => {
    expect(mixApps(appsInGroup("media")).map((app) => app.id)).toEqual([
      "opendaw",
      "musescore",
      "helio",
      "filmcraft",
      "audacity",
      "soundcraft",
      "hyperframes",
      "effectcraft",
    ]);
  });
  it("features every store section on the home page with distinct apps and artwork", () => {
    const shown = [...featuredApps, ...homeRows];
    expect(new Set(shown.map(groupForApp))).toEqual(
      new Set(appGroups.map((group) => group.id)),
    );
    expect(new Set(shown.map((app) => app.id)).size).toBe(shown.length);
    for (const app of shown)
      expect(appScreenshots(app).length).toBeGreaterThan(0);
  });
  it("recommends a sibling and two other categories without repeating the current app", () => {
    for (const app of apps) {
      const picks = relatedApps(app);
      expect(picks.map((pick) => pick.id)).not.toContain(app.id);
      expect(new Set(picks.map(groupForApp)).size).toBe(3);
      expect(picks.slice(0, 1).map(groupForApp)).toEqual([groupForApp(app)]);
    }
  });

  it("limits Craft promos and uses real art for every category", () => {
    for (const group of appGroups) {
      const cards = highlights(appsInGroup(group.id));
      expect(
        cards.some((app) => featuredApps.includes(app) && group.id !== "media"),
      ).toBe(false);
      expect(
        cards.filter((app) => app.id.endsWith("craft")).length,
      ).toBeLessThanOrEqual(2);
    }
  });
  // oracle-change: Desktop hides retired apps from discovery while their public detail links remain valid.
  it("lists every group once and preserves retired detail links outside browsing", () => {
    const expected = appGroups.flatMap((group) => [...group.ids]);
    for (const id of [
      "marimo",
      "readest",
      "opencut",
      "mailspring",
      "pixelorama",
      "markmap",
      "worldmonitor",
    ]) {
      expect(apps.some((app) => app.id === id)).toBe(true);
      expect(storeApps.some((app) => app.id === id)).toBe(false);
    }
    expect(new Set(expected).size).toEqual(expected.length);
    expect(storeApps.map((app) => app.id)).toEqual(expected);
  });
});

it("ships every advertised screenshot and unique mod destination", () => {
  const images = storeApps.flatMap((app) =>
    appScreenshots(app)
      .map((shot) => shot.src)
      .concat("/store-preview/icons/" + app.icon),
  );
  // oracle-change: Desktop still promotes mods for existing Mailspring installations.
  const targets = new Set([...storeApps.map((app) => app.id), "mailspring"]);
  for (const mod of mods) expect(targets).toContain(mod.app);
  for (const mod of featuredMods) expect(modImage(mod)).toBeTruthy();
  expect(new Set(mods.map((m) => m.id)).size).toBe(mods.length);
  for (const path of [
    ...images,
    ...mods.map(modIcon),
    ...mods.map(modImage).filter(Boolean),
  ]) {
    expect(existsSync(new URL("../../../public" + path, import.meta.url))).toBe(
      true,
    );
  }
});
