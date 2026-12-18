import { useShellSettled } from "../../shell-ready";
import {
  appGroups,
  appsInGroup,
  eligibleApp,
  featuredApps,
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

function shelfItems<T extends App | Mod>(
  mounted: boolean,
  items: readonly T[],
  candidates: readonly T[],
  shuffleRows = false,
  preferred?: T,
) {
  function score(item: T) {
    if (item === preferred) return -1;
    return mounted ? (rank.get(item) ?? 0) : 0;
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
  let previous = featuredTiles.map((tile) => tile.theme);
  const shelves = appGroups.map(({ id }) => {
    const group = appsInGroup(id);
    const { picks, rows } = shelfItems(
      mounted,
      group,
      group.filter((app) => eligibleApp(app) && !featuredApps.includes(app)),
      discover,
      group.find((app) => app.id === "zen" || app.id === "zed"),
    );
    const tiles = themedTiles(picks, previous);
    if (tiles.length) previous = tiles.map((tile) => tile.theme);
    return { id, tiles, rows };
  });
  return { shelves, previous };
}
