import { useT } from "@agent-native/core/client/i18n";
import { useLayoutEffect } from "react";
import { useLocation, useSearchParams } from "react-router";

import { rememberedScroll } from "../../scroll-memory";
import { useShellSettled } from "../../shell-ready";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { showShelf, StoreFilters, storePanel } from "./store-browse";
import { appGroups } from "./store-content";
import { ModsBrowser } from "./store-mods";
import { modAppIds, modsInGroup } from "./store-mods-data";
import { ModsIntro } from "./store-mods-intro";
import { StoreDisclaimer } from "./store-parts";
import { StoreSearchBox } from "./store-search-box";
import { useStorePath } from "./store-site-flag";

const browseId = "browse";
const groups = appGroups.filter(({ id }) => modsInGroup(id).length > 0);

export function StoreModsPage() {
  const t = useT();
  const path = useStorePath();
  const [params, setParams] = useSearchParams();
  const settled = useShellSettled();
  const location = useLocation();
  const appId = modAppIds.find((id) => id === params.get("app"));
  const query = params.get("q") ?? "";
  const term = query.trim().toLowerCase();
  const category = groups.find((group) => group.id === params.get("category"));
  function setQuery(value: string) {
    const next = new URLSearchParams(params);
    next.delete("mod");
    next.delete("category");
    if (value) next.set("q", value);
    else next.delete("q");
    setParams(next, { replace: true, preventScrollReset: true });
  }
  function modsPath(group?: string) {
    const next = new URLSearchParams();
    const origin = params.get("origin");
    if (origin === "community" || origin === "official")
      next.set("origin", origin);
    if (group) next.set("category", group);
    return path("/apps/mods", next.size ? "?" + next.toString() : "");
  }
  const target = term ? undefined : (category?.id ?? appId);
  useLayoutEffect(() => {
    if (!target || rememberedScroll(location) !== undefined) return;
    document.getElementById(browseId)?.scrollIntoView({ block: "start" });
    showShelf(target);
  }, [target, settled]);
  const search = (
    <StoreSearchBox
      label={t("store.searchMods")}
      value={query}
      onChange={setQuery}
    />
  );
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={storePanel + " gap-10!"}>
          <ModsIntro
            search={search}
            searching={!!term || params.has("origin") || !!category || !!appId}
          />
          <div id={browseId} className="scroll-mt-20">
            <ModsBrowser
              term={term}
              appId={appId ?? "all"}
              category={category?.id}
              filters={
                <StoreFilters
                  label={t("store.category")}
                  items={[
                    {
                      id: "all",
                      label: t("store.modsWhat.all"),
                      to: modsPath(),
                      current: !category && !appId && !term,
                    },
                    ...groups.map(({ id }) => ({
                      id,
                      label: t(`store.${id}`),
                      to: modsPath(id),
                      current: id === category?.id && !term && !appId,
                    })),
                  ]}
                />
              }
            />
          </div>
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
