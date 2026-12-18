import { useT } from "@agent-native/core/client/i18n";
import { IconArrowRight } from "@tabler/icons-react";
import { Link } from "react-router";

import { featuredApps, homeRows } from "./store-content";
import { ModRail } from "./store-mods";
import { featuredMods } from "./store-mods-data";
import { Rail } from "./store-rail";
import { useStorePath } from "./store-site-flag";
import { AppRow, PromoTile, rowGrid } from "./store-tiles";

export function FreeApps() {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Rail>
        {featuredApps.map((app) => (
          <PromoTile key={app.id} app={app} />
        ))}
      </Rail>
      <div className={rowGrid}>
        {homeRows.map((app) => (
          <AppRow key={app.id} app={app} />
        ))}
      </div>
    </div>
  );
}

// Start with different apps so a single publisher never fills the shelf.
export function ModsShelf() {
  const t = useT();
  const storePath = useStorePath();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-[length:var(--b-t-heading-3)] font-medium tracking-tight">
          {t("store.mods")}
        </h2>
        <Link
          data-an-prefetch="viewport"
          to={storePath("/apps/mods")}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--b-text-primary)] px-5 py-2.5 font-medium text-[var(--b-bg-page)]! no-underline hover:no-underline hover:opacity-85"
        >
          {t("store.seeAllMods")} <IconArrowRight size={18} aria-hidden />
        </Link>
      </div>
      <ModRail
        list={featuredMods
          .filter(
            (mod, index) =>
              featuredMods.findIndex((entry) => entry.app === mod.app) ===
              index,
          )
          .slice(0, 6)}
      />
    </>
  );
}
