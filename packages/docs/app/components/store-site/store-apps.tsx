import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconArrowLeft,
  IconArrowUpRight,
  IconChevronRight,
  IconSearch,
} from "@tabler/icons-react";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";

import { useShellSettled } from "../../shell-ready";
import { buttonClassName } from "../website-redesign/ds/button";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { GuideLinks } from "./store-alternatives";
import { alternativesForApp } from "./store-alternatives-data";
import { appDescriptions, appHighlights } from "./store-app-descriptions";
import {
  type App,
  appGroups,
  type AppGroupId,
  mixApps,
  groupForApp,
  relatedApps,
  appScreenshots,
  storeApps,
  appsInGroup,
} from "./store-content";
import { listingCopy, listingText, useListingCopy } from "./store-listing-copy";
import { DiscoverMods, ModRows, ModsBrowser, StoreMods } from "./store-mods";
import { mods, modAppIds, modsForApp } from "./store-mods-data";
import { ModExamples, ModsIntro, ModsIntroLinks } from "./store-mods-intro";
import { StoreActions } from "./store-open";
import { listingGuides } from "./store-pages";
import { tint } from "./store-palettes";
import { StoreDisclaimer } from "./store-parts";
import { Rail } from "./store-rail";
import { reviewCopy } from "./store-review-data";
import { matchesSearch, useModSearch } from "./store-search";
import { scrollerOf, StoreSectionNav } from "./store-section-nav";
import { useAppShelves } from "./store-shelf";
import { useStorePath } from "./store-site-flag";
import snapshot from "./store-stars.json";
import {
  AppIcon,
  AppRows,
  FeaturedApps,
  promoGrid,
  PromoTile,
  Shelf,
  StoreScreenshot,
} from "./store-tiles";

const title =
  "m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]";
const muted = "m-0 text-[15px] leading-[1.45] text-[var(--b-text-secondary)]";
const panel =
  "flex flex-col gap-6 px-[var(--b-hero-px)] py-[var(--spacing-12)]";
const tabs = ["discover", "apps", "mods"] as const;
const browseId = "browse";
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
function pageScroller(element: HTMLElement) {
  const scroller = scrollerOf(element);
  return scroller instanceof Window
    ? (document.scrollingElement ?? document.documentElement)
    : scroller;
}

const shelfLink =
  "inline-flex shrink-0 items-center gap-1 border-0 bg-transparent p-0 text-sm font-medium text-[var(--b-text-primary)] no-underline hover:opacity-75 cursor-pointer";
function AppShelves({
  shelves,
  previous,
  category,
  discover,
  action,
}: {
  category?: AppGroupId | undefined;
  discover: boolean;
  action: (id?: AppGroupId) => ReactNode;
} & ReturnType<typeof useAppShelves>) {
  const t = useT();
  return (
    <>
      {shelves.map(({ id, tiles, rows }, index) => (
        <Shelf
          key={id}
          title={t(`store.${id}`)}
          headingId={"category-" + id}
          action={action(id)}
        >
          {tiles.length > 0 && (
            <div className={promoGrid}>
              {tiles.map(({ item: app, theme }) => (
                <PromoTile
                  key={app.id}
                  app={app}
                  theme={theme}
                  eager={
                    !discover && (category ? id === category : index === 0)
                  }
                />
              ))}
            </div>
          )}
          <AppRows list={discover ? rows : mixApps(rows)} scroll={discover} />
        </Shelf>
      ))}
      {discover && (
        <Shelf title={t("store.popularMods")} action={action()}>
          <DiscoverMods previous={previous} />
        </Shelf>
      )}
    </>
  );
}

export function StoreApps() {
  const storePath = useStorePath();
  const t = useT();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { pathname, state, key } = useLocation();
  const tab = /\/apps\/mods\/?$/.test(pathname)
    ? "mods"
    : (tabs.find((id) => id === params.get("tab")) ?? "discover");
  const overview = useAppShelves(tab === "discover");
  function tabPath(next: Tab, group?: string) {
    if (next === "mods")
      return storePath("/apps/mods", group && "?category=" + group);
    if (next === "discover") return storePath("/apps");
    return storePath(
      "/apps",
      "?tab=apps" + (group ? "&category=" + group : ""),
    );
  }
  const order = params.get("sort");
  const sort = order === "stars" || order === "name" ? order : "category";
  function setSort(value: string) {
    const next = new URLSearchParams(params);
    if (value === "category") next.delete("sort");
    else next.set("sort", value);
    setParams(next, { replace: true, preventScrollReset: true, state });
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
    if (tab === "mods") next.delete("category");
    if (value) next.set("q", value);
    else next.delete("q");
    setParams(next, { replace: true, preventScrollReset: true, state });
  }
  const explain = tab === "mods" && !selected && !modApp && !query;
  const category =
    tab === "discover"
      ? undefined
      : appGroups.find((group) => group.id === params.get("category"));
  const term = query.trim().toLowerCase();
  const matchesMod = useModSearch(term);
  const settled = useShellSettled();
  const position = useRef<{
    key: string;
    id: AppGroupId;
    top: number;
    left: number;
  } | null>(null);
  function remember(id: AppGroupId, trigger: HTMLElement) {
    const rail = trigger.closest("section")?.querySelector("ul");
    position.current = {
      key,
      id,
      top: pageScroller(trigger).scrollTop,
      left: rail?.scrollLeft ?? 0,
    };
  }
  const overviewTab = tab === "mods" ? "mods" : "discover";
  function shelfAction(id?: AppGroupId) {
    if (tab === "discover" || (tab === "mods" && !category)) {
      return (
        <Link
          className={shelfLink}
          to={tabPath(id && tab === "discover" ? "apps" : "mods", id)}
          state={id ? { fromOverview: true } : undefined}
          onClick={(event) => {
            if (id) remember(id, event.currentTarget);
          }}
        >
          {t("store.seeAll")}
          <IconChevronRight size={16} className="rtl:rotate-180" aria-hidden />
        </Link>
      );
    }
    if (id !== category?.id) return null;
    const back = (
      <>
        <IconArrowLeft size={16} className="rtl:rotate-180" aria-hidden />
        {labels[overviewTab]}
      </>
    );
    return state?.fromOverview ? (
      <button
        type="button"
        className={shelfLink}
        onClick={() => void navigate(-1)}
      >
        {back}
      </button>
    ) : (
      <Link className={shelfLink} to={tabPath(overviewTab)}>
        {back}
      </Link>
    );
  }
  const target =
    !term && !modApp && sort === "category" ? category?.id : undefined;
  useLayoutEffect(() => {
    if (target) {
      // Hydration can change the height of earlier shelves when the promo picks settle.
      const heading = document.getElementById("category-" + target);
      heading?.scrollIntoView({ block: "start" });
      heading?.focus({ preventScroll: true });
      return;
    }
    const saved = position.current;
    if (!saved || saved.key !== key) return;
    const section = document
      .getElementById("category-" + saved.id)
      ?.closest("section");
    if (!section) return;
    pageScroller(section).scrollTop = saved.top;
    section
      .querySelector("ul")
      ?.scrollTo({ left: saved.left, behavior: "instant" });
    section
      .querySelector<HTMLAnchorElement>("h2 + a")
      ?.focus({ preventScroll: true });
  }, [key, target, settled]);
  const catalog = term && category ? appsInGroup(category.id) : storeApps;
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
          listingText(app.id, t).description,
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
          <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_20rem]">
            <div>
              {explain ? (
                <ModsIntro />
              ) : (
                <>
                  <h1 className="m-0 mb-3 text-[length:var(--b-hero-title-size)] tracking-[-0.04em] leading-tight font-medium">
                    {tab === "mods" ? t("guides.mods") : t("store.storeName")}
                  </h1>
                  <p className={muted}>
                    {tab === "mods"
                      ? t("store.modsDescription")
                      : t("store.intro")}
                  </p>
                </>
              )}
            </div>
            <div className="flex min-w-0 flex-col items-start gap-3">
              <label className="flex w-full items-center gap-3 rounded-lg border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-4 py-3 focus-within:ring-2">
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
                  className="min-w-0 w-full border-0 bg-transparent text-base outline-none"
                />
              </label>
              {explain && <ModsIntroLinks browseId={browseId} />}
              {selected && <StoreActions type="mod" id={selected.id} />}
            </div>
          </div>
          {explain && <ModExamples />}
          <div
            id={browseId}
            role="tablist"
            aria-label={t("store.storeName")}
            className="flex scroll-mt-24 gap-1 overflow-x-auto border-0 border-b border-solid border-[var(--b-border-default)] [scrollbar-width:none]"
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
                        <ModRows list={matchingMods} showApp />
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
                previous={overview.previous}
                term={term}
                selected={selected}
                appId={modApp ?? "all"}
                category={category?.id}
                action={shelfAction}
              />
            ) : (
              <>
                {tab === "discover" && (
                  <Shelf title={t("store.featured")}>
                    <FeaturedApps discover />
                  </Shelf>
                )}
                {tab === "apps" && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className={title}>{t("store.all")}</h2>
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
                  <AppShelves
                    {...overview}
                    category={category?.id}
                    discover={tab === "discover"}
                    action={shelfAction}
                  />
                )}
              </>
            )}
          </div>
        </GridInner>
      </PageSection>
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <h2 className={title}>{t("store.make")}</h2>
          <p className={muted}>{t("store.templates")}</p>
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

function customizationIntro(id: string, t: ReturnType<typeof useT>) {
  switch (id) {
    case "excalidraw":
      return t("store.excalidrawIntro", {
        defaultValue:
          "Sketch a flowchart on a shared whiteboard. Add Tidy diagram to line up connected shapes, or paste cells from a spreadsheet as an editable table.",
      });
    case "openpencil":
      return t("store.openpencilIntro", {
        defaultValue:
          "Open a .fig file and edit its layers locally. Customize OpenPencil in Agent-Native with mods that remap fonts or show the spacing between layers.",
      });
    case "figcraft":
      return t("store.figcraftIntro", {
        defaultValue:
          "Build a clickable prototype from your screens. Customize FigCraft in Agent-Native with mods that flag small tap targets or test how longer labels fit.",
      });
    case "photocraft":
      return t("store.photocraftIntro", {
        defaultValue:
          "Edit photos with layers and masks. Customize PhotoCraft in Agent-Native with a draggable divider that compares your edits with an earlier version.",
      });
  }
}

export function AppDetail({ app }: { app: App }) {
  const storePath = useStorePath();
  const t = useT();
  const shots = appScreenshots(app);
  const screenshots = shots.map((shot, index) => (
    <div
      key={shot.src}
      className={`flex h-full items-center justify-center rounded-2xl bg-linear-to-br p-4 sm:p-8 ${tint(storeApps.findIndex((entry) => entry.id === app.id) + index)}`}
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
  ));
  const listing = useListingCopy(app.id);
  const { tagline, comparison, summary } = listingText(app.id, t);
  const canOpenInDesktop = storeApps.some((entry) => entry.id === app.id);
  const template = app.url.startsWith("/") ? storePath(app.url) : undefined;
  const legacyUrl = !canOpenInDesktop && !template && app.url;
  const appMods = modsForApp(app.id);
  const { locale } = useLocale();
  const { review, comparisonGuide, readingPath, relatedGuides } = listingGuides(
    app.id,
    locale,
  );
  // A guide can also cover tools suited to only one part of the workflow.
  const peers = comparisonGuide?.apps.filter(
    (peer) =>
      peer.id !== app.id &&
      listingCopy(peer.id)?.alternative === comparisonGuide.name,
  );
  const customIntro = customizationIntro(app.id, t);
  const editorial = locale === "en-US" ? appDescriptions[app.id] : undefined;
  const highlights =
    (editorial && appHighlights[app.id]) ?? listing?.features.slice(0, 3);
  const alternative = (editorial || customIntro) && listing?.alternative;
  const intro = alternative || comparison ? summary : undefined;
  const description =
    editorial ?? (listing ? [customIntro ?? listing.overview] : []);

  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className={panel}>
          <div id="overview" className="flex scroll-mt-36 flex-col gap-6">
            <Link
              data-an-prefetch="viewport"
              className="inline-flex w-fit items-center gap-2 text-sm"
              to={storePath("/apps")}
            >
              <IconArrowLeft size={16} />
              {t("store.all")}
            </Link>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              <div className="@container flex min-w-0 flex-[1_1_26rem] items-center gap-4">
                <AppIcon app={app} size={64} />
                <div className="min-w-0">
                  <h1 className="m-0 break-normal hyphens-none text-[length:min(3rem,calc((100cqw-80px)/7.5))] font-medium leading-tight tracking-[-0.035em]">
                    {app.name}
                  </h1>
                  <p className="m-0 mt-1 text-lg leading-snug text-[var(--b-text-secondary)]">
                    {alternative
                      ? t("store.freeAlternative", {
                          defaultValue:
                            "Free, open-source alternative to {{product}}",
                          product: alternative,
                        })
                      : tagline}
                  </p>
                </div>
              </div>
              {canOpenInDesktop && (
                <div className="max-w-full sm:ms-auto">
                  <StoreActions type="app" id={app.id} align="end" />
                </div>
              )}
            </div>
            {intro && (
              <p className="m-0 max-w-[72ch] text-lg leading-relaxed">
                {intro}
              </p>
            )}
            {(legacyUrl || template) && (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium">
                {legacyUrl && (
                  <a className="hover:underline" href={legacyUrl}>
                    {t("store.open", { app: app.name })}
                  </a>
                )}
                {template && (
                  <Link className="hover:underline" to={template}>
                    {t("store.view")}
                  </Link>
                )}
              </div>
            )}
          </div>
          {appMods.length > 0 && (
            <StoreSectionNav
              label={t("store.storeName")}
              sections={[
                { id: "overview", label: t("store.overview") },
                { id: "mods", label: t("guides.mods") },
              ]}
            />
          )}
          {shots.length === 1 ? (
            <div className="max-w-[960px]">{screenshots}</div>
          ) : shots.length > 1 ? (
            <Rail key={app.id}>{screenshots}</Rail>
          ) : null}
          {description.length > 0 && (
            <Shelf title={t("store.modDetail.about", { app: app.name })}>
              <div className="flex max-w-[72ch] flex-col gap-4 text-base leading-relaxed">
                {description.map((paragraph) => (
                  <p key={paragraph} className="m-0">
                    {paragraph}
                  </p>
                ))}
                {!!highlights?.length && (
                  <ul className="m-0 list-disc space-y-1.5 ps-5 marker:text-[var(--b-text-secondary)]">
                    {highlights.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                )}
                {readingPath && (
                  <Link
                    to={storePath(readingPath)}
                    className={buttonClassName({
                      variant: "secondary",
                      className:
                        "self-start max-w-full whitespace-normal! text-start",
                    })}
                  >
                    {review ? reviewCopy.link : t("store.fullComparison")}
                    <IconChevronRight
                      size={16}
                      className="shrink-0 rtl:rotate-180"
                      aria-hidden
                    />
                  </Link>
                )}
              </div>
            </Shelf>
          )}
          <StoreMods appId={app.id} />
          {relatedGuides.length > 0 && (
            <Shelf title={t("alternatives.hub")}>
              <GuideLinks list={relatedGuides} />
            </Shelf>
          )}
          {comparisonGuide && peers?.length ? (
            <Shelf
              title={t("store.otherAlternatives", {
                product: comparisonGuide.name,
                defaultValue: "Other alternatives to {{product}}",
              })}
            >
              <AppRows list={peers} />
            </Shelf>
          ) : !comparisonGuide ? (
            <Shelf title={t("store.explore")}>
              <AppRows list={relatedApps(app)} />
            </Shelf>
          ) : null}
          {app.source && (
            <a
              className="inline-flex items-center gap-1 text-sm font-normal text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)] hover:underline"
              href={app.source}
            >
              {t("store.source")}
              <IconArrowUpRight size={14} aria-hidden="true" />
            </a>
          )}
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
