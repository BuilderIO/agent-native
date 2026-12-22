import { useT } from "@agent-native/core/client/i18n";
import { useLayoutEffect } from "react";
import { useSearchParams } from "react-router";

import { useShellSettled } from "../../shell-ready";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  focusShelf,
  StoreFilters,
  storeMuted,
  storePanel,
  useSeeAll,
} from "./store-browse";
import { appGroups } from "./store-content";
import { ModsBrowser } from "./store-mods";
import { modAppIds, mods, modsInGroup } from "./store-mods-data";
import { ModsIntro } from "./store-mods-intro";
import { StoreActions } from "./store-open";
import { StoreDisclaimer } from "./store-parts";
import { StoreSearchBox } from "./store-search-box";
import { useStorePath } from "./store-site-flag";

const browseId = "browse";
const groups = appGroups.filter(({ id }) => modsInGroup(id).length > 0);

export function StoreModsPage() {
  const t = useT();
  const path = useStorePath();
  const [params, setParams] = useSearchParams();
  const seeAll = useSeeAll();
  const settled = useShellSettled();
  const selected = mods.find((mod) => mod.id === params.get("mod"));
  const appId =
    selected?.app ?? modAppIds.find((id) => id === params.get("app"));
  const query = selected ? "" : (params.get("q") ?? "");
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
    return path("/apps/mods", group && "?category=" + group);
  }
  const target = selected || term ? undefined : (category?.id ?? appId);
  useLayoutEffect(() => {
    if (!target) return;
    document.getElementById(browseId)?.scrollIntoView({ block: "start" });
    focusShelf(target);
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
          {selected ? (
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <h1 className="m-0 mb-3 text-[length:var(--b-hero-title-size)] tracking-[-0.04em] leading-tight font-medium">
                  {t("guides.mods")}
                </h1>
                <p className={storeMuted}>{t("store.modsDescription")}</p>
              </div>
              <StoreActions type="mod" id={selected.id} />
            </div>
          ) : (
            <ModsIntro search={search} searching={!!term} />
          )}
          <div id={browseId} className="scroll-mt-20">
            <ModsBrowser
              term={term}
              selected={selected}
              appId={appId ?? "all"}
              category={category?.id}
              action={(id) => (category ? null : seeAll(modsPath(id), id))}
              filters={
                !selected && (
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
                )
              }
            />
          </div>
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
