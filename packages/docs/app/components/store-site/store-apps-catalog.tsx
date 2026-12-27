import { useT } from "@agent-native/core/client/i18n";
import { IconChevronRight } from "@tabler/icons-react";
import { Fragment, useLayoutEffect } from "react";
import { Link, useSearchParams } from "react-router";

import { buttonClassName } from "../website-redesign/ds/button";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { alternativeNames } from "./store-alternatives-data";
import {
  showShelf,
  shelfLink,
  StoreFilters,
  storeMuted,
  storePanel,
  useSeeAll,
} from "./store-browse";
import {
  CommunityAppCards,
  CommunityAppRows,
} from "./store-community-app-detail";
import {
  type CommunityAppListing,
  useCommunityApps,
} from "./store-community-apps";
import {
  type CommunityMod,
  isRepoHostMod,
  listableCommunityMods,
  useCommunityMods,
} from "./store-community-mods";
import {
  type App,
  type AppGroupId,
  appGroups,
  apps,
  mixApps,
  groupForApp,
  storeApps,
  appsInGroup,
} from "./store-content";
import { listingText } from "./store-listing-copy";
import { hostApp, publicHost, unlistedHosts } from "./store-mod-hosts";
import {
  communityModListing,
  DiscoverMods,
  ModListingRows,
  ModRows,
} from "./store-mod-rows";
import { type Mod, mods } from "./store-mods-data";
import { StoreDisclaimer } from "./store-parts";
import { matchesSearch, useModSearch } from "./store-search";
import { StoreSearchBox } from "./store-search-box";
import { useAppShelves } from "./store-shelf";
import { useStorePath } from "./store-site-flag";
import snapshot from "./store-stars.json";
import {
  AppRows,
  FeaturedApps,
  promoGrid,
  PromoTile,
  Shelf,
  storeTitle,
} from "./store-tiles";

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

function communityModGroup(appId: string): AppGroupId | undefined {
  const unlisted = unlistedHosts.find((host) => host.id === appId);
  if (unlisted) return unlisted.group;
  const app = apps.find((entry) => entry.id === appId);
  return app ? groupForApp(app) : undefined;
}

function matchesCommunityApp(term: string, app: CommunityAppListing): boolean {
  return matchesSearch(term, [
    app.name,
    app.id,
    app.slug,
    app.repo,
    app.owner,
    "@" + app.owner,
    app.description,
  ]);
}

function matchesCommunityMod(term: string, mod: CommunityMod): boolean {
  const host = hostApp(mod.app);
  return matchesSearch(term, [
    mod.id,
    mod.slug,
    mod.name,
    mod.summary,
    mod.creator,
    "@" + mod.creator,
    mod.repo,
    host?.name ?? "",
    ...(host?.aliases ?? []),
    ...(isRepoHostMod(mod) ? [mod.app, ...mod.app.split("/")] : []),
  ]);
}

export function StoreApps() {
  const storePath = useStorePath();
  const t = useT();
  const [params, setParams] = useSearchParams();
  const seeAll = useSeeAll();
  const categoryParam = params.get("category");
  const category = appGroups.find((group) => group.id === categoryParam);
  const isCommunityCategory = !category && categoryParam === "community";
  const all = !category && !isCommunityCategory && params.get("tab") === "apps";
  const overview = useAppShelves(
    !all && !category && !isCommunityCategory,
    !!category,
  );
  function appsPath(group?: string) {
    return storePath(
      "/apps",
      "?tab=apps" + (group ? "&category=" + group : ""),
    );
  }
  const order = params.get("sort");
  const sort = order === "stars" || order === "name" ? order : "category";
  function setParam(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true, preventScrollReset: true });
  }
  const query = params.get("q") ?? "";
  const term = query.trim().toLowerCase();
  const communityAppsFeed = useCommunityApps();
  const communityApps = communityAppsFeed.apps;
  const featuredCommunityApps = communityApps.filter((app) => app.featured);
  const communityFeed = useCommunityMods();
  const allCommunityMods = listableCommunityMods(
    communityFeed.mods,
    (id) => publicHost(id) !== undefined,
  );
  const discoverCommunity = allCommunityMods.filter((mod) => mod.featured);
  const matchesMod = useModSearch(term);
  const catalog = category ? appsInGroup(category.id) : storeApps;
  let matchingMods: Mod[] = [];
  let matchingCommunityApps: CommunityAppListing[] = [];
  let matchingCommunityMods: CommunityMod[] = [];
  let results: App[] = [];
  if (term) {
    if (!isCommunityCategory) {
      const hosts = [
        ...catalog,
        ...unlistedHosts.filter(
          (host) => !category || host.group === category.id,
        ),
      ];
      const named = hosts.filter((app) => {
        const name = app.name.toLowerCase();
        return name === term || name.startsWith(term + " ");
      });
      const candidates = named.length ? named : hosts;
      matchingMods = mods.filter(
        (mod) =>
          candidates.some((app) => app.id === mod.app) && matchesMod(mod),
      );
      results = catalog
        .filter((app) => candidates.includes(app))
        .filter(
          (app) =>
            matchesSearch(term, [
              app.name,
              app.id,
              ...(app.aliases ?? []),
              listingText(app.id, t).description,
              app.category,
              t(`store.${groupForApp(app)}`),
              ...alternativeNames(app.id),
            ]) || matchingMods.some((mod) => mod.app === app.id),
        )
        .sort(
          (a, b) =>
            Number(b.name.toLowerCase() === term) -
              Number(a.name.toLowerCase() === term) ||
            a.name.localeCompare(b.name),
        );
    }
    if (!category) {
      matchingCommunityApps = communityApps
        .filter((app) => matchesCommunityApp(term, app))
        .sort(
          (a, b) =>
            Number(b.name.toLowerCase() === term) -
              Number(a.name.toLowerCase() === term) ||
            a.name.localeCompare(b.name),
        );
    }
    matchingCommunityMods = allCommunityMods.filter(
      (mod) =>
        (!category || communityModGroup(mod.app) === category.id) &&
        matchesCommunityMod(term, mod),
    );
  } else if (all && sort !== "category") {
    results = [...catalog].sort((a, b) =>
      sort === "stars" ? count(b) - count(a) : a.name.localeCompare(b.name),
    );
  }
  const sortedCommunityApps =
    all && sort !== "category"
      ? [...communityApps].sort((a, b) =>
          sort === "stars"
            ? b.stars - a.stars || a.name.localeCompare(b.name)
            : a.name.localeCompare(b.name),
        )
      : communityApps;
  const totalResults =
    results.length +
    matchingCommunityApps.length +
    matchingMods.length +
    matchingCommunityMods.length;
  const shelves = category
    ? overview.filter(({ id }) => id === category.id)
    : overview;
  const shelf = term
    ? undefined
    : (category?.id ?? (isCommunityCategory ? "community" : undefined));
  useLayoutEffect(() => {
    if (shelf) showShelf(shelf);
  }, [shelf]);
  const large = shelves.filter(({ picks }) => picks.length > 0);
  const small = shelves.filter(({ picks }) => !picks.length);
  const deferBelowFold = !term && !category && !isCommunityCategory;
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={storePanel}>
          <div className="grid items-end gap-6 md:grid-cols-[minmax(0,1fr)_20rem]">
            <div>
              <h1 className="m-0 mb-3 text-[length:var(--b-hero-title-size)] tracking-[-0.04em] leading-tight font-medium">
                {t("store.apps")}
              </h1>
              <p className={storeMuted}>{t("store.intro")}</p>
            </div>
            <StoreSearchBox
              label={t("store.search")}
              value={query}
              onChange={(value) => setParam("q", value)}
            />
          </div>
          <StoreFilters
            label={t("store.category")}
            items={[
              {
                id: "featured",
                label: t("store.discover"),
                to: storePath("/apps"),
                current: !all && !category && !isCommunityCategory,
              },
              ...appGroups.map(({ id }) => ({
                id,
                label: t(`store.${id}`),
                to: appsPath(id),
                current: id === category?.id,
              })),
              ...(communityApps.length > 0 || isCommunityCategory
                ? [
                    {
                      id: "community",
                      label: t("store.community.community", {
                        defaultValue: "Community",
                      }),
                      to: appsPath("community"),
                      current: isCommunityCategory,
                    },
                  ]
                : []),
            ]}
          />
          <div className="mt-4 flex flex-col gap-10">
            {term ? (
              <section className="flex flex-col gap-4">
                <h2 aria-live="polite" className={storeTitle}>
                  {t("store.results") + " · " + totalResults}
                </h2>
                {totalResults ? (
                  <>
                    {results.length > 0 && <AppRows list={results} />}
                    {matchingCommunityApps.length > 0 && (
                      <Shelf
                        title={t("store.community.appsShelf", {
                          defaultValue: "Community apps",
                        })}
                      >
                        <CommunityAppRows list={matchingCommunityApps} />
                      </Shelf>
                    )}
                    {matchingMods.length > 0 && (
                      <Shelf title={t("guides.mods")}>
                        <ModRows list={matchingMods} showApp />
                      </Shelf>
                    )}
                    {matchingCommunityMods.length > 0 && (
                      <Shelf
                        title={t("store.community.shelf", {
                          defaultValue: "Community mods",
                        })}
                      >
                        <ModListingRows
                          listings={matchingCommunityMods.map((mod) =>
                            communityModListing(mod, t, storePath),
                          )}
                          showApp
                        />
                      </Shelf>
                    )}
                  </>
                ) : (
                  <button
                    className="cursor-pointer self-start bg-transparent underline"
                    onClick={() => setParam("q", "")}
                  >
                    {t("store.clear")}
                  </button>
                )}
              </section>
            ) : isCommunityCategory ? (
              <>
                <Shelf
                  title={t("store.community.appsShelf", {
                    defaultValue: "Community apps",
                  })}
                  headingId="category-community"
                >
                  {communityAppsFeed.status === "loading" ? (
                    <div aria-busy="true" className="flex flex-col gap-3">
                      <p
                        role="status"
                        className="m-0 text-[var(--b-text-secondary)]"
                      >
                        {t("store.community.appsLoading", {
                          defaultValue: "Loading community apps…",
                        })}
                      </p>
                      <div className="grid gap-1" aria-hidden="true">
                        {[0, 1].map((row) => (
                          <div
                            key={row}
                            className="flex items-center gap-3 p-2.5"
                          >
                            <div className="size-[52px] shrink-0 animate-pulse rounded-[22%] bg-[var(--b-bg-raised)]" />
                            <div className="flex min-w-0 flex-1 flex-col gap-2">
                              <div className="h-4 w-40 max-w-[50vw] animate-pulse rounded bg-[var(--b-bg-raised)]" />
                              <div className="h-4 w-72 max-w-[80vw] animate-pulse rounded bg-[var(--b-bg-raised)]" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : communityAppsFeed.status === "error" ? (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <p
                        role="status"
                        className="m-0 text-[var(--b-text-secondary)]"
                      >
                        {t("store.community.appsLoadError", {
                          defaultValue:
                            "Community apps aren’t loading right now. Official apps still work.",
                        })}
                      </p>
                      <button
                        type="button"
                        onClick={communityAppsFeed.retry}
                        className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-solid border-[var(--b-border-default)] px-3.5 py-1.5 text-sm font-medium hover:bg-[var(--b-bg-raised)] sm:min-h-0"
                      >
                        {t("store.community.retry", {
                          defaultValue: "Try again",
                        })}
                      </button>
                    </div>
                  ) : communityApps.length > 0 ? (
                    <CommunityAppRows list={communityApps} />
                  ) : (
                    <p className="m-0 text-[var(--b-text-secondary)]">
                      {t("store.community.appsEmpty", {
                        defaultValue: "No community apps are listed right now.",
                      })}
                    </p>
                  )}
                </Shelf>
                <Link
                  to={appsPath()}
                  className={buttonClassName({
                    variant: "secondary",
                    className: "self-start",
                  })}
                >
                  {t("store.browseAll")}
                  <IconChevronRight
                    size={16}
                    className="rtl:rotate-180"
                    aria-hidden
                  />
                </Link>
              </>
            ) : (
              <>
                {all && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className={storeTitle}>{t("store.all")}</h2>
                    <select
                      aria-label={t("store.sort")}
                      value={sort}
                      onChange={(e) =>
                        setParam(
                          "sort",
                          e.target.value === "category" ? "" : e.target.value,
                        )
                      }
                      className="rounded-[var(--b-radius)] border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-3 py-2 text-sm text-[var(--b-text-primary)]"
                    >
                      <option value="category">{t("store.category")}</option>
                      <option value="stars">{t("store.stars")}</option>
                      <option value="name">{t("store.name")}</option>
                    </select>
                  </div>
                )}
                {!all && !category && (
                  <FeaturedApps
                    action={
                      <Link className={shelfLink} to={appsPath()}>
                        {t("store.all")}
                        <IconChevronRight
                          size={16}
                          className="rtl:rotate-180"
                          aria-hidden
                        />
                      </Link>
                    }
                  />
                )}
                {all && sort !== "category" ? (
                  <AppRows list={results} />
                ) : (
                  large.map(({ id, picks, rows }, index) => (
                    <Fragment key={id}>
                      <Shelf
                        title={t(`store.${id}`)}
                        headingId={"category-" + id}
                        action={!all && !category && seeAll(appsPath(id), id)}
                        className={
                          deferBelowFold && index > 0
                            ? "store-defer-shelf"
                            : undefined
                        }
                      >
                        {picks.length > 0 && (
                          <div className={promoGrid}>
                            {picks.map((app) => (
                              <PromoTile
                                key={app.id}
                                app={app}
                                eager={(all || !!category) && index === 0}
                              />
                            ))}
                          </div>
                        )}
                        {all || category ? (
                          <AppRows list={mixApps(rows)} />
                        ) : (
                          <AppRows list={rows} scroll />
                        )}
                      </Shelf>
                      {!all && !category && index === 1 && (
                        <Shelf
                          title={t("store.popularMods")}
                          action={seeAll(storePath("/apps/mods"))}
                          className="store-defer-shelf"
                        >
                          <DiscoverMods community={discoverCommunity} />
                        </Shelf>
                      )}
                    </Fragment>
                  ))
                )}
                {(!all || sort === "category") && small.length > 0 && (
                  <div
                    className={`grid gap-10 md:gap-x-4 ${small.length > 1 ? "md:grid-cols-2" : ""} ${deferBelowFold ? "store-defer-small" : ""}`}
                  >
                    {small.map(({ id, rows }) => (
                      <Shelf
                        key={id}
                        title={t(`store.${id}`)}
                        headingId={"category-" + id}
                      >
                        <AppRows list={rows} stack={small.length > 1} />
                      </Shelf>
                    ))}
                  </div>
                )}
                {!all && !category && featuredCommunityApps.length > 0 && (
                  <Shelf
                    title={t("store.community.appsShelf", {
                      defaultValue: "Community apps",
                    })}
                    action={seeAll(appsPath("community"))}
                    className="store-defer-shelf"
                  >
                    {featuredCommunityApps.some(
                      (app) => app.tiles.length > 0,
                    ) ? (
                      <CommunityAppCards list={featuredCommunityApps} />
                    ) : (
                      <CommunityAppRows list={featuredCommunityApps} />
                    )}
                  </Shelf>
                )}
                {all && sortedCommunityApps.length > 0 && (
                  <Shelf
                    title={t("store.community.appsShelf", {
                      defaultValue: "Community apps",
                    })}
                    headingId="category-community"
                  >
                    <CommunityAppRows list={sortedCommunityApps} />
                  </Shelf>
                )}
                {all && allCommunityMods.length > 0 && (
                  <Shelf
                    title={t("store.community.shelf", {
                      defaultValue: "Community mods",
                    })}
                    action={seeAll(
                      storePath("/apps/mods", "?origin=community"),
                    )}
                  >
                    <ModListingRows
                      listings={allCommunityMods.map((mod) =>
                        communityModListing(mod, t, storePath),
                      )}
                      showApp
                    />
                  </Shelf>
                )}
                {!all && (
                  <Link
                    to={appsPath()}
                    className={buttonClassName({
                      variant: "secondary",
                      className: "self-start",
                    })}
                  >
                    {t("store.browseAll")}
                    <IconChevronRight
                      size={16}
                      className="rtl:rotate-180"
                      aria-hidden
                    />
                  </Link>
                )}
              </>
            )}
          </div>
        </GridInner>
      </PageSection>
      <PageSection gridLines="edges" className="store-defer-small">
        <GridInner className={storePanel}>
          <h2 className={storeTitle}>{t("store.make")}</h2>
          <p className={storeMuted}>{t("store.templates")}</p>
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
