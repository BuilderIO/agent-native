import { useMemo } from "react";

import {
  appTier,
  featuredOrder,
} from "../../../../mods/desktop/store/storeTiers";
import { seededDraw, useStoreSeed } from "../../store-seed";
import {
  appGroups,
  appsInGroup,
  eligibleApp,
  featuredApps,
  homeCatalog,
  mixApps,
  type App,
} from "./store-content";

function categoryLead(app: App) {
  return app.id === "zen" || app.id === "zed";
}

export function featuredPicks(seed: number) {
  return featuredOrder(
    [...homeCatalog].sort(
      (a, b) => seededDraw(seed, a.id) - seededDraw(seed, b.id),
    ),
  ).slice(0, featuredApps.length);
}

export function useFeaturedShelf(home = false) {
  const seed = useStoreSeed();
  return useMemo(() => {
    const picks = home
      ? [
          "hyperframes",
          "filmcraft",
          "t3",
          "excalidraw",
          "figcraft",
          "brave",
          "code-server",
          "photocraft",
        ].flatMap((id) => homeCatalog.filter((app) => app.id === id))
      : featuredPicks(seed);
    const rows = homeCatalog.filter((app) => !picks.includes(app));
    return {
      picks,
      rows: home ? mixApps(rows) : rows,
    };
  }, [home, seed]);
}

function shelfItems(
  seed: number,
  items: readonly App[],
  candidates: readonly App[],
  shuffleRows: boolean,
  preferred?: App,
) {
  function score(item: App) {
    if (item === preferred) return -1;
    return Number(appTier(item.id) === 3) + seededDraw(seed, item.id);
  }
  function order(list: readonly App[]) {
    return [...list].sort((a, b) => score(a) - score(b));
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

export function useAppShelves(discover: boolean, categoryOnly = false) {
  const seed = useStoreSeed();
  const featured = useFeaturedShelf();
  return appGroups.map(({ id }) => {
    const group = appsInGroup(id);
    const eligible = group.filter(eligibleApp);
    // Keep the same pair on See all. Standalone categories can fall back to
    // the featured apps if the rest of the category cannot fill a pair.
    const remaining = eligible.filter((app) => !featured.picks.includes(app));
    const { picks, rows } = shelfItems(
      seed,
      group,
      discover || (categoryOnly && remaining.length >= 2)
        ? remaining
        : eligible,
      discover,
      group.find(categoryLead),
    );
    // One large card alone leaves half the row empty.
    if (picks.length < 2) return { id, picks: [], rows: group };
    return { id, picks, rows };
  });
}
