import { describe, expect, it } from "vitest";

import { appsInGroup, eligibleApp, featuredApps } from "./store-content";
import { featuredTiles, themedTiles } from "./store-palettes";

describe("Store highlight palettes", () => {
  const featured = featuredTiles.map(({ theme }) => theme);

  it("keeps all pages of Featured distinct from every Creative pair", () => {
    const candidates = appsInGroup("creative").filter(
      (app) => eligibleApp(app) && !featuredApps.includes(app),
    );
    expect(candidates.map((app) => app.id)).toEqual(
      expect.arrayContaining(["lightcraft", "svgedit"]),
    );
    for (const first of candidates) {
      for (const second of candidates) {
        if (first === second) continue;
        const tiles = themedTiles([first, second], featured);
        const themes = [...featured, ...tiles.map(({ theme }) => theme)];
        expect(new Set(themes.map((theme) => theme.family)).size).toBe(
          themes.length,
        );
      }
    }
  });

  it("reserves the later card's authored theme when the first card needs a fallback", () => {
    const items = [{ id: "demo" }, { id: "photocraft" }];
    const tiles = themedTiles(items);
    expect(tiles.map(({ item }) => item)).toEqual(items);
    expect(tiles[1]?.theme).toEqual(
      featuredTiles.find(({ item }) => item.id === "photocraft")?.theme,
    );
    expect(tiles[0]?.theme.family).not.toBe(tiles[1]?.theme.family);
  });

  it("distinguishes neighboring hues without changing the catalog order", () => {
    const items = [
      "hyperframes",
      "calendar",
      "mail",
      "plannotator",
      "t3",
      "dbeaver",
    ].map((id) => ({ id }));
    const tiles = themedTiles(items);
    expect(tiles.map(({ item }) => item)).toEqual(items);
    for (let i = 1; i < tiles.length; i++)
      expect(tiles[i]?.theme.tone).not.toBe(tiles[i - 1]?.theme.tone);
    expect(
      new Set(featured.map((theme) => theme.finish)).size,
    ).toBeGreaterThanOrEqual(3);
  });

  it("separates neighboring rows of mods for the same app and keeps a partial row stable", () => {
    const items = Array.from({ length: 5 }, (_, i) => ({
      id: "mail-" + i,
      app: "mail",
    }));
    const tiles = themedTiles(items);
    expect(tiles.map(({ item }) => item)).toEqual(items);
    expect(themedTiles(items.map((item) => ({ ...item })))).toEqual(tiles);
    expect(themedTiles([])).toEqual([]);
    const families = tiles.map(({ theme }) => theme.family);
    expect(families[0]).toBe("blue");
    expect(new Set(families.slice(0, 4)).size).toBe(4);
    expect(new Set(families.slice(2)).size).toBe(3);
  });
});
