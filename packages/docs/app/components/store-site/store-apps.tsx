import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowLeft,
  IconArrowUpRight,
  IconSearch,
} from "@tabler/icons-react";
import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  alternativesForApp,
  alternativesPath,
} from "./store-alternatives-data";
import {
  type App,
  appGroups,
  highlights,
  mixApps,
  appsTabPicks,
  featuredApps,
  firstPartyNames,
  groupForApp,
  relatedApps,
  appScreenshots,
  storeApps,
  appsInGroup,
} from "./store-content";
import { useListingCopy } from "./store-listing-copy";
import { ModRail, ModRows, ModsBrowser, StoreMods } from "./store-mods";
import { featuredMods, mods, modAppIds, modsForApp } from "./store-mods-data";
import { StoreActions } from "./store-open";
import { StoreDisclaimer } from "./store-parts";
import { Rail } from "./store-rail";
import { matchesSearch, useModSearch } from "./store-search";
import { StoreSectionNav } from "./store-section-nav";
import { useStorePath } from "./store-site-flag";
import snapshot from "./store-stars.json";
import {
  AppIcon,
  AppRow,
  PromoTile,
  Shelf,
  StoreScreenshot,
  tint,
} from "./store-tiles";

const title =
  "m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]";
const muted = "m-0 text-[15px] leading-[1.45] text-[var(--b-text-secondary)]";
const panel =
  "flex flex-col gap-6 px-[var(--b-hero-px)] py-[var(--spacing-12)]";
const tabs = ["discover", "apps", "mods"] as const;
type Tab = (typeof tabs)[number];

const stars: Record<string, number> = snapshot.stars;
function count(app: App) {
  return (
    stars[
      app.id === "t3"
        ? "t3"
        : app.source
            .replace("https://github.com/", "")
            .replace(/\/tree\/.*$/, "")
    ] ?? 0
  );
}
function PromoRow({ list, hero }: { list: App[]; hero?: boolean }) {
  return (
    <Rail>
      {list.map((app, index) => (
        <PromoTile key={app.id} app={app} eager={!!hero && index < 2} />
      ))}
    </Rail>
  );
}
function AppRows({ list }: { list: App[] }) {
  return (
    <div data-app-rows="" className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
      {list.map((app) => (
        <AppRow key={app.id} app={app} />
      ))}
    </div>
  );
}

export function StoreApps() {
  const storePath = useStorePath();
  const t = useT();
  const [sort, setSort] = useState("category");
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const tab = /\/apps\/mods\/?$/.test(pathname)
    ? "mods"
    : (tabs.find((id) => id === params.get("tab")) ?? "discover");
  function tabPath(next: Tab, group?: string) {
    if (next === "mods") return storePath("/apps/mods");
    if (next === "discover") return storePath("/apps");
    return storePath(
      "/apps",
      "?tab=apps" + (group ? "&category=" + group : ""),
    );
  }
  function setTab(next: Tab, group?: string) {
    setSort("category");
    void navigate(tabPath(next, group));
  }
  const selected =
    tab === "mods"
      ? mods.find((mod) => mod.id === params.get("mod"))
      : undefined;
  const modApp =
    selected?.app ?? modAppIds.find((id) => id === params.get("app"));
  const query = selected ? "" : (params.get("q") ?? "");
  function setQuery(value: string) {
    const next = new URLSearchParams(params);
    next.delete("mod");
    if (value) next.set("q", value);
    else next.delete("q");
    setParams(next, { replace: true, preventScrollReset: true });
  }
  const category =
    tab === "apps"
      ? appGroups.find((group) => group.id === params.get("category"))
      : undefined;
  const term = query.trim().toLowerCase();
  const matchesMod = useModSearch(term);
  const catalog = category ? appsInGroup(category.id) : storeApps;
  const named = term
    ? catalog.filter((app) => {
        const name = app.name.toLowerCase();
        return name === term || name.startsWith(term + " ");
      })
    : [];
  const candidates = named.length ? named : catalog;
  const matchingMods =
    term && tab !== "mods"
      ? mods.filter(
          (mod) =>
            candidates.some((app) => app.id === mod.app) && matchesMod(mod),
        )
      : [];
  const results = candidates
    .filter(
      (app) =>
        !term ||
        matchesSearch(term, [
          app.name,
          app.id,
          ...(app.aliases ?? []),
          t(`store.summaries.${app.id}`),
          app.category,
          t(`store.${groupForApp(app)}`),
          ...alternativesForApp(app.id).map(({ name }) => name),
        ]) ||
        matchingMods.some((mod) => mod.app === app.id),
    )
    .sort(
      (a, b) =>
        Number(b.name.toLowerCase() === term) -
          Number(a.name.toLowerCase() === term) || a.name.localeCompare(b.name),
    );
  const labels: Record<Tab, string> = {
    discover: t("store.discover"),
    apps: t("store.apps"),
    mods: t("guides.mods"),
  };
  function onKeyDown(
    event: React.KeyboardEvent<HTMLAnchorElement>,
    index: number,
  ) {
    if (event.key === " ") {
      event.preventDefault();
      event.currentTarget.click();
      return;
    }
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = tabs.at((index + step + tabs.length) % tabs.length);
    if (!next) return;
    event.preventDefault();
    const target = document.getElementById("store-tab-" + next);
    target?.focus();
    target?.click();
  }
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1 className="m-0 mb-3 text-[length:var(--b-hero-title-size)] tracking-[-0.04em] leading-tight font-medium">
                {tab === "mods" ? t("guides.mods") : t("store.storeName")}
              </h1>
              <p className={muted}>
                {tab === "mods" ? t("store.modsDescription") : t("store.intro")}
              </p>
              {tab !== "mods" && (
                <Link
                  className="inline-block mt-2 text-sm underline underline-offset-4"
                  to={storePath(alternativesPath)}
                >
                  {t("alternatives.hub")}
                </Link>
              )}
            </div>
            <div className="flex max-w-full flex-wrap items-center gap-3">
              <label className="flex w-full items-center gap-3 rounded-lg border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-4 py-3 focus-within:ring-2 sm:w-[320px]">
                <IconSearch size={20} aria-hidden />
                <input
                  aria-label={t(
                    tab === "mods" ? "store.searchMods" : "store.search",
                  )}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(
                    tab === "mods" ? "store.searchMods" : "store.search",
                  )}
                  className="w-full border-0 bg-transparent text-base outline-none"
                />
              </label>
              {selected ? (
                <StoreActions type="mod" id={selected.id} />
              ) : tab === "mods" ? (
                <StoreActions type="mods" app={modApp} query={query} />
              ) : tab === "discover" && !term ? (
                <StoreActions type="discover" />
              ) : (
                <StoreActions
                  type="apps"
                  category={category?.id}
                  query={query}
                />
              )}
            </div>
          </div>
          <div
            role="tablist"
            aria-label={t("store.storeName")}
            className="flex gap-1 overflow-x-auto border-0 border-b border-solid border-[var(--b-border-default)] [scrollbar-width:none]"
          >
            {tabs.map((id, index) => (
              <Link
                key={id}
                id={"store-tab-" + id}
                role="tab"
                to={tabPath(id)}
                aria-selected={tab === id}
                aria-controls="store-tabpanel"
                tabIndex={tab === id ? 0 : -1}
                onClick={() => setSort("category")}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={
                  "-mb-px cursor-pointer whitespace-nowrap border-0 border-b-2 border-solid bg-transparent px-4 py-3 text-[15px] font-medium no-underline hover:no-underline " +
                  (tab === id
                    ? "border-[var(--b-text-primary)] text-[var(--b-text-primary)]"
                    : "border-transparent text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]")
                }
              >
                {labels[id]}
              </Link>
            ))}
          </div>
          <div
            id="store-tabpanel"
            role="tabpanel"
            aria-labelledby={"store-tab-" + tab}
            className="flex flex-col gap-10"
          >
            {term && tab !== "mods" ? (
              <section className="flex flex-col gap-4">
                <h2 aria-live="polite" className={title}>
                  {t("store.results") + " · " + results.length}
                </h2>
                {results.length ? (
                  <>
                    <AppRows list={results} />
                    {matchingMods.length > 0 && (
                      <Shelf title={t("guides.mods")}>
                        <ModRows list={matchingMods} />
                      </Shelf>
                    )}
                  </>
                ) : (
                  <button
                    className="cursor-pointer self-start bg-transparent underline"
                    onClick={() => setQuery("")}
                  >
                    {t("store.clear")}
                  </button>
                )}
              </section>
            ) : tab === "mods" ? (
              <ModsBrowser
                term={term}
                selected={selected}
                appId={modApp ?? "all"}
              />
            ) : (
              <>
                {!category && (
                  <PromoRow
                    key={tab}
                    hero
                    list={tab === "apps" ? appsTabPicks : featuredApps}
                  />
                )}
                {tab === "apps" && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {category ? (
                      <button
                        className="inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent text-sm"
                        onClick={() => setTab("apps")}
                      >
                        <IconArrowLeft size={16} aria-hidden />
                        {t("store.all")}
                      </button>
                    ) : (
                      <h2 className={title}>{t("store.all")}</h2>
                    )}
                    <select
                      aria-label={t("store.sort")}
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                      className="rounded-full border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-3 py-2 text-sm text-[var(--b-text-primary)]"
                    >
                      <option value="category">{t("store.category")}</option>
                      <option value="stars">{t("store.stars")}</option>
                      <option value="name">{t("store.name")}</option>
                    </select>
                  </div>
                )}
                {tab === "apps" && sort !== "category" ? (
                  <AppRows
                    list={results.sort((a, b) =>
                      sort === "stars"
                        ? count(b) - count(a)
                        : a.name.localeCompare(b.name),
                    )}
                  />
                ) : (
                  (category ? [category] : appGroups).map(({ id }) => {
                    const group = appsInGroup(id);
                    const list =
                      tab === "discover"
                        ? group
                            .filter(
                              (app) =>
                                !featuredApps.includes(app) ||
                                app.url.startsWith("https:"),
                            )
                            .slice(0, 8)
                        : group;
                    const promos = highlights(list, group);
                    const rows =
                      tab === "discover" && promos.length >= 2
                        ? list.filter((app) => !promos.includes(app))
                        : list;
                    return (
                      <Shelf
                        key={id}
                        title={t(`store.${id}`)}
                        onSeeAll={
                          tab === "discover"
                            ? () => setTab("apps", id)
                            : undefined
                        }
                      >
                        {!category && promos.length >= 2 && (
                          <PromoRow list={promos} />
                        )}
                        <AppRows
                          list={mixApps(
                            tab === "discover" ? rows.slice(0, 6) : rows,
                          )}
                        />
                      </Shelf>
                    );
                  })
                )}
                {tab === "discover" && (
                  <Shelf
                    title={t("store.popularMods")}
                    onSeeAll={() => setTab("mods")}
                  >
                    <ModRail />
                    <ModRows list={featuredMods.slice(0, 6)} />
                  </Shelf>
                )}
              </>
            )}
          </div>
        </GridInner>
      </PageSection>
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <h2 className={title}>{t("store.make")}</h2>
          <p className={muted}>
            {t("store.templates")} ·{" "}
            <Link to={storePath("/apps/clips")}>{firstPartyNames.clips}</Link>,{" "}
            <Link to={storePath("/apps/design")}>{firstPartyNames.design}</Link>
            .
          </p>
          <Link
            data-an-prefetch="viewport"
            to={storePath("/framework")}
            className="self-start underline"
          >
            {t("store.begin")}
          </Link>
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}

export function AppDetail({ app }: { app: App }) {
  const storePath = useStorePath();
  const t = useT();
  const shots = appScreenshots(app);
  const listing = useListingCopy(app.id);
  const canOpenInDesktop = storeApps.some((entry) => entry.id === app.id);
  const template = app.url.startsWith("/") ? storePath(app.url) : undefined;
  const legacyUrl = !canOpenInDesktop && !template && app.url;
  const hasMods = modsForApp(app.id).length > 0;

  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className={panel}>
          <div id="overview" className="flex scroll-mt-36 flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                data-an-prefetch="viewport"
                className="inline-flex items-center gap-2 text-sm"
                to={storePath("/apps")}
              >
                <IconArrowLeft size={16} />
                {t("store.all")}
              </Link>
              {app.source && (
                <a
                  className="ms-auto inline-flex items-center gap-1.5 text-sm text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]"
                  href={app.source}
                >
                  {t("store.source")}{" "}
                  <IconArrowUpRight size={16} aria-hidden="true" />
                </a>
              )}
            </div>
            <div className="@container flex items-center gap-4">
              <AppIcon app={app} size={56} />
              <h1 className="min-w-0 break-normal hyphens-none m-0 text-[length:min(var(--b-hero-title-size),calc((100cqw-72px)/7.5))] font-medium leading-tight tracking-[-0.035em]">
                {app.name}
              </h1>
            </div>
            <p className="m-0 text-xl">{t(`store.summaries.${app.id}`)}</p>
            {listing && (
              <p className={`${muted} max-w-[68ch] text-base`}>
                {listing.overview}
              </p>
            )}
            {(canOpenInDesktop || template || legacyUrl) && (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                {canOpenInDesktop && <StoreActions type="app" id={app.id} />}
                {legacyUrl && (
                  <a className="text-sm hover:underline" href={legacyUrl}>
                    {t("store.open", { app: app.name })}
                  </a>
                )}
                {template && (
                  <Link className="text-sm hover:underline" to={template}>
                    {t("store.view")}
                  </Link>
                )}
              </div>
            )}
          </div>
          {hasMods && (
            <StoreSectionNav
              label={t("store.storeName")}
              sections={[
                { id: "overview", label: t("store.overview") },
                { id: "mods", label: t("guides.mods") },
              ]}
            />
          )}
          {shots.length > 0 && (
            <div
              className={
                "grid gap-5 " +
                (shots.length > 1 ? "md:grid-cols-2" : "max-w-[960px]")
              }
            >
              {shots.map((shot, index) => (
                <div
                  key={shot.src}
                  className={`flex items-center justify-center rounded-2xl bg-linear-to-br p-4 sm:p-8 ${tint(storeApps.findIndex((entry) => entry.id === app.id) + index)}`}
                >
                  <StoreScreenshot
                    hero={index === 0}
                    src={shot.src}
                    width={shot.width}
                    height={shot.height}
                    style={{ aspectRatio: `${shot.width} / ${shot.height}` }}
                    alt={
                      shots.length > 1
                        ? `${app.name} ${index + 1}/${shots.length}`
                        : app.name
                    }
                    className="block h-auto max-h-[560px] w-auto max-w-full rounded-lg object-contain shadow-xl"
                  />
                </div>
              ))}
            </div>
          )}
          {listing && listing.features.length > 0 && (
            <ul className="m-0 grid list-none gap-x-8 gap-y-3 p-0 text-[15px] leading-snug sm:grid-cols-2">
              {listing.features.map((feature) => (
                <li key={feature} className="list-disc ms-4">
                  {feature}
                </li>
              ))}
            </ul>
          )}
          {alternativesForApp(app.id).map((guide) => (
            <Link
              className="text-sm font-medium underline underline-offset-4"
              key={guide.slug}
              to={storePath(guide.path)}
            >
              {t("alternatives.title", { product: guide.name })}
            </Link>
          ))}
          <StoreMods appId={app.id} />
          <h2 className={title}>{t("store.explore")}</h2>
          <PromoRow list={relatedApps(app)} />
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
