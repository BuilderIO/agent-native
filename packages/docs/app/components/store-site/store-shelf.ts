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
} from "./store-content";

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

// All illustrated homepage apps (Tier 1 + Tier 2) can rotate into Featured,
// with the remaining apps filling the compact rows and category leads staying in place when not featured.
export function featuredPicks(seed: number) {
  return [...homeCatalog]
    .sort((a, b) => featuredRank(seed, b) - featuredRank(seed, a))
    .slice(0, featuredApps.length);
}

export function useFeaturedShelf() {
  const seed = useStoreSeed();
  return useMemo(() => {
    const picks = featuredPicks(seed);
    return {
      picks,
      rows: homeCatalog.filter((app) => !picks.includes(app)),
    };
  }, [seed]);
}

function shelfItems(
  seed: number,
  items: readonly App[],
  candidates: readonly App[],
  shuffleRows: boolean,
  preferred?: App,
) {
  function score(item: App) {
    return item === preferred ? -1 : seededDraw(seed, item.id);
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

export function useAppShelves(discover: boolean) {
  const seed = useStoreSeed();
  const featured = useFeaturedShelf();
  return appGroups.map(({ id }) => {
    const group = appsInGroup(id);
    const { picks, rows } = shelfItems(
      seed,
      group,
      group.filter(
        (app) =>
          eligibleApp(app) && (!discover || !featured.picks.includes(app)),
      ),
      discover,
      group.find(categoryLead),
    );
    // One large card alone leaves half the row empty.
    if (picks.length < 2) return { id, picks: [], rows: group };
    return { id, picks, rows };
  });
}
