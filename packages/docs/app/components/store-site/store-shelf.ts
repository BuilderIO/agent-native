import { useShellSettled } from "../../shell-ready";
import {
  appGroups,
  appsInGroup,
  eligibleApp,
  featuredApps,
  groupForApp,
  homeCatalog,
  homeRows,
  storeApps,
  type App,
} from "./store-content";
import { mods, type Mod } from "./store-mods-data";
import { featuredTiles, themedTiles } from "./store-palettes";

// Keep the same ranking across filters, tabs and Back within a document.
// SSR and the first hydration render both use the curated order.
const rank = new Map<App | Mod, number>(
  typeof window === "undefined"
    ? []
    : [...storeApps, ...mods].map((item) => [item, Math.random()]),
);

function categoryLead(app: App) {
  return app.id === "zen" || app.id === "zed";
}

function visitRank(item: App | Mod) {
  return rank.get(item) ?? 0;
}

// Weighted sampling without replacement, using the existing per-visit draw.
// Only Featured gets the boost. Category rows and mod rankings keep their order.
function featuredRank(app: App) {
  const group = groupForApp(app);
  const weight = group === "creative" || group === "develop" ? 1.4 : 1;
  return visitRank(app) ** (1 / weight);
}

// Keep the category leads in place. All other illustrated homepage apps can
// rotate into Featured, with the remaining apps filling the same compact rows.
const picks = homeCatalog
  .filter((app) => !categoryLead(app))
  .sort((a, b) => featuredRank(b) - featuredRank(a))
  .slice(0, featuredApps.length);
const visit = {
  picks,
  tiles: themedTiles(picks, [], picks.length),
  rows: homeCatalog.filter((app) => !picks.includes(app)),
};
const curated = { picks: featuredApps, tiles: featuredTiles, rows: homeRows };

export function useFeaturedShelf() {
  return useShellSettled() ? visit : curated;
}

function shelfItems<T extends App | Mod>(
  mounted: boolean,
  items: readonly T[],
  candidates: readonly T[],
  shuffleRows = false,
  preferred?: T,
) {
  function score(item: T) {
    if (item === preferred) return -1;
    return mounted ? visitRank(item) : 0;
  }
  function order(list: readonly T[]) {
    return mounted || preferred
      ? [...list].sort((a, b) => score(a) - score(b))
      : list;
  }
  const picks = order(candidates.filter((item) => items.includes(item))).slice(
    0,
    2,
  );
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
  return shelfItems(useShellSettled(), items, candidates, shuffleRows);
}

export function useAppShelves(discover: boolean) {
  const mounted = useShellSettled();
  const featured = useFeaturedShelf();
  let previous = featured.tiles.map((tile) => tile.theme);
  const shelves = appGroups.map(({ id }) => {
    const group = appsInGroup(id);
    const { picks, rows } = shelfItems(
      mounted,
      group,
      group.filter((app) => eligibleApp(app) && !featured.picks.includes(app)),
      discover,
      group.find(categoryLead),
    );
    const tiles = themedTiles(picks, previous);
    if (tiles.length) previous = tiles.map((tile) => tile.theme);
    return { id, tiles, rows };
  });
  return { shelves, previous };
}
