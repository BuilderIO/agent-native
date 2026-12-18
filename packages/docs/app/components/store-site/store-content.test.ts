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
  relatedApps,
} from "./store-content";
import { featuredMods, mods, modIcon, modImage } from "./store-mods-data";

describe("Store categories", () => {
  it("lists only Clips, Design, Mail, and Calendar in the public Store", () => {
    expect(storeApps.map((app) => app.id).sort()).toEqual(
      ["calendar", "clips", "design", "mail"].sort(),
    );
    expect(featuredApps.map((app) => app.id)).toEqual(["clips", "design"]);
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
  it("recommends other listed apps without repeating categories", () => {
    for (const app of storeApps) {
      const picks = relatedApps(app);
      expect(picks.map((pick) => pick.id)).not.toContain(app.id);
      expect(new Set(picks.map(groupForApp)).size).toBe(picks.length);
      expect(picks.every((pick) => storeApps.includes(pick))).toBe(true);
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
  it("lists each app in exactly one public Store category", () => {
    const expected = appGroups.flatMap((group) => [...group.ids]);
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
  const targets = new Set(apps.map((app) => app.id));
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
