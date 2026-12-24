import { useMemo } from "react";

import { seededDraw, useStoreSeed } from "../../store-seed";
import {
  appGroups,
  appsInGroup,
  eligibleApp,
  featuredApps,
  groupForApp,
  homeCatalog,
  type App,
  type AppGroupId,
} from "./store-content";
import {
  everydayMods,
  modAppIds,
  modsInGroup,
  type Mod,
} from "./store-mods-data";
import { modName } from "./store-mods-text";
import { themedTiles, type TileTheme } from "./store-palettes";

function categoryLead(app: App) {
  return app.id === "zen" || app.id === "zed";
}

// Weighted sampling without replacement. Only Featured gets the boost.
// Category rows and mod rankings keep their order.
function featuredRank(seed: number, app: App) {
  const group = groupForApp(app);
  const weight = group === "creative" || group === "develop" ? 1.4 : 1;
  return seededDraw(seed, app.id) ** (1 / weight);
}

// Keep the category leads in place. All other illustrated homepage apps can
// rotate into Featured, with the remaining apps filling the same compact rows.
export function featuredPicks(seed: number) {
  return homeCatalog
    .filter((app) => !categoryLead(app))
    .sort((a, b) => featuredRank(seed, b) - featuredRank(seed, a))
    .slice(0, featuredApps.length);
}

export function useFeaturedShelf() {
  const seed = useStoreSeed();
  return useMemo(() => {
    const picks = featuredPicks(seed);
    return {
      picks,
      tiles: themedTiles(picks, [], picks.length),
      rows: homeCatalog.filter((app) => !picks.includes(app)),
    };
  }, [seed]);
}

function alike(a: App | Mod, b: App | Mod) {
  return (
    "app" in a &&
    "app" in b &&
    (a.app === b.app || modName(a.id) === modName(b.id))
  );
}

function shelfItems<T extends App | Mod>(
  seed: number,
  items: readonly T[],
  candidates: readonly T[],
  shuffleRows = false,
  preferred?: T,
) {
  function score(item: T) {
    if (item === preferred) return -1;
    const niche = "app" in item && !everydayMods.includes(item);
    return seededDraw(seed, item.id) + Number(niche);
  }
  function order(list: readonly T[]) {
    return [...list].sort((a, b) => score(a) - score(b));
  }
  const ranked = order(candidates.filter((item) => items.includes(item)));
  const lead = ranked.at(0);
  const partner =
    lead &&
    (ranked.slice(1).find((item) => !alike(lead, item)) ?? ranked.at(1));
  const picks = [lead, partner].filter((item) => item !== undefined);
  const rows = (shuffleRows ? order(items) : items).filter(
    (item) => !picks.includes(item),
  );
  return { picks, rows };
}

export function useModShelf(
  items: readonly Mod[],
  candidates: readonly Mod[],
  shuffleRows = false,
) {
  return shelfItems(useStoreSeed(), items, candidates, shuffleRows);
}

export function useModShelves(
  previous: readonly TileTheme[] = [],
  category?: AppGroupId,
) {
  const seed = useStoreSeed();
  let above = previous;
  const shelves = appGroups.map(({ id }) => {
    const group = modsInGroup(id);
    const { picks, rows } = shelfItems(
      seed,
      category
        ? [...group].sort(
            (a, b) => modAppIds.indexOf(a.app) - modAppIds.indexOf(b.app),
          )
        : group,
      everydayMods,
      !category,
    );
    const tiles = themedTiles(picks, above);
    if (tiles.length) above = tiles.map((tile) => tile.theme);
    return { id, tiles, rows };
  });
  return category ? shelves.filter(({ id }) => id === category) : shelves;
}

export function useAppShelves(discover: boolean) {
  const seed = useStoreSeed();
  const featured = useFeaturedShelf();
  // Featured shows one full-width card, so only that color sits above the shelves.
  let previous = featured.tiles.slice(0, 1).map((tile) => tile.theme);
  const shelves = appGroups.map(({ id }) => {
    const group = appsInGroup(id);
    const { picks, rows } = shelfItems(
      seed,
      group,
      group.filter((app) => eligibleApp(app) && !featured.picks.includes(app)),
      discover,
      group.find(categoryLead),
    );
    // One large card alone leaves half the row empty.
    if (picks.length < 2) return { id, tiles: [], rows: group };
    const tiles = themedTiles(picks, previous);
    previous = tiles.map((tile) => tile.theme);
    return { id, tiles, rows };
  });
  return { shelves, previous };
}
