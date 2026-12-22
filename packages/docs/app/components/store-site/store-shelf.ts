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
  type AppGroupId,
} from "./store-content";
import {
  everydayMods,
  modAppIds,
  mods,
  modsInGroup,
  type Mod,
} from "./store-mods-data";
import { modName } from "./store-mods-text";
import { featuredTiles, themedTiles, type TileTheme } from "./store-palettes";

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

function alike(a: App | Mod, b: App | Mod) {
  return (
    "app" in a &&
    "app" in b &&
    (a.app === b.app || modName(a.id) === modName(b.id))
  );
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
    const niche = "app" in item && !everydayMods.includes(item);
    return (mounted ? visitRank(item) : 0) + Number(niche);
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
  return shelfItems(useShellSettled(), items, candidates, shuffleRows);
}

export function useModShelves(
  previous: readonly TileTheme[] = [],
  category?: AppGroupId,
) {
  const mounted = useShellSettled();
  let above = previous;
  const shelves = appGroups.map(({ id }) => {
    const group = modsInGroup(id);
    const { picks, rows } = shelfItems(
      mounted,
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
  const mounted = useShellSettled();
  const featured = useFeaturedShelf();
  // Featured shows one full-width card, so only that color sits above the shelves.
  let previous = featured.tiles.slice(0, 1).map((tile) => tile.theme);
  const shelves = appGroups.map(({ id }) => {
    const group = appsInGroup(id);
    const { picks, rows } = shelfItems(
      mounted,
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
