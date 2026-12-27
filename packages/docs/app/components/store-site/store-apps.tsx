import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconArrowLeft,
  IconArrowUpRight,
  IconChevronRight,
} from "@tabler/icons-react";
import { Fragment, useLayoutEffect } from "react";
import { Link, useSearchParams } from "react-router";

import { buttonClassName } from "../website-redesign/ds/button";
import { LogoMark } from "../website-redesign/ds/logo-mark";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { GuideLinks } from "./store-alternatives";
import { alternativeNames } from "./store-alternatives-data";
import { appClip } from "./store-app-clips";
import { AppCredits } from "./store-app-credits";
import { appDescriptions, appHighlights } from "./store-app-descriptions";
import { type AppPicture, appPictures } from "./store-app-pictures";
import {
  showShelf,
  shelfLink,
  StoreFilters,
  storeMuted,
  storePanel,
  useSeeAll,
} from "./store-browse";
import { notPlainlyOpenSource } from "./store-comparison";
import {
  type App,
  appGroups,
  firstPartyNames,
  mixApps,
  groupForApp,
  relatedApps,
  appScreenshots,
  storeApps,
  appsInGroup,
  isListed,
} from "./store-content";
import { Highlights } from "./store-highlights";
import { InterfaceGallery } from "./store-interface-gallery";
import {
  listingCopy,
  listingText,
  screenshotAlt,
  useListingCopy,
} from "./store-listing-copy";
import { unlistedHosts } from "./store-mod-hosts";
import { DiscoverMods, ModRows, StoreMods } from "./store-mods";
import { mods, modsForApp } from "./store-mods-data";
import { StoreActions } from "./store-open";
import { listingGuides } from "./store-pages";
import { StoreDisclaimer } from "./store-parts";
import { reviewLinkLabel } from "./store-review-data";
import { InsideReview } from "./store-review-sample";
import { reviewSample } from "./store-review-samples";
import { matchesSearch, useModSearch } from "./store-search";
import { StoreSearchBox } from "./store-search-box";
import { StoreSectionNav } from "./store-section-nav";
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
  storeTitle,
} from "./store-tiles";
import { StoreVideo } from "./store-video";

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
export function StoreApps() {
  const storePath = useStorePath();
  const t = useT();
  const [params, setParams] = useSearchParams();
  const seeAll = useSeeAll();
  const category = appGroups.find(
    (group) => group.id === params.get("category"),
  );
  // Older links open the full list with ?tab=apps.
  const all = !category && params.get("tab") === "apps";
  const overview = useAppShelves(!all && !category);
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
  const matchesMod = useModSearch(term);
  const catalog = category ? appsInGroup(category.id) : storeApps;
  const hosts = [
    ...catalog,
    ...unlistedHosts.filter((host) => !category || host.group === category.id),
  ];
  const named = term
    ? hosts.filter((app) => {
        const name = app.name.toLowerCase();
        return name === term || name.startsWith(term + " ");
      })
    : [];
  const candidates = named.length ? named : hosts;
  const matchingMods = term
    ? mods.filter(
        (mod) =>
          candidates.some((app) => app.id === mod.app) && matchesMod(mod),
      )
    : [];
  const results = catalog
    .filter((app) => candidates.includes(app))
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
          ...alternativeNames(app.id),
        ]) ||
        matchingMods.some((mod) => mod.app === app.id),
    )
    .sort(
      (a, b) =>
        Number(b.name.toLowerCase() === term) -
          Number(a.name.toLowerCase() === term) || a.name.localeCompare(b.name),
    );
  const shelves = category
    ? overview.filter(({ id }) => id === category.id)
    : overview;
  const shelf = term ? undefined : category?.id;
  useLayoutEffect(() => {
    if (shelf) showShelf(shelf);
  }, [shelf]);
  const large = shelves.filter(({ picks }) => picks.length > 0);
  const small = shelves.filter(({ picks }) => !picks.length);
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
                current: !all && !category,
              },
              ...appGroups.map(({ id }) => ({
                id,
                label: t(`store.${id}`),
                to: appsPath(id),
                current: id === category?.id,
              })),
            ]}
          />
          <div className="mt-4 flex flex-col gap-10">
            {term ? (
              <section className="flex flex-col gap-4">
                <h2 aria-live="polite" className={storeTitle}>
                  {t("store.results") +
                    " · " +
                    (results.length + matchingMods.length)}
                </h2>
                {results.length || matchingMods.length ? (
                  <>
                    {results.length > 0 && <AppRows list={results} />}
                    {matchingMods.length > 0 && (
                      <Shelf title={t("guides.mods")}>
                        <ModRows list={matchingMods} showApp />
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
                      className="rounded-full border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-3 py-2 text-sm text-[var(--b-text-primary)]"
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
                  <AppRows
                    list={results.sort((a, b) =>
                      sort === "stars"
                        ? count(b) - count(a)
                        : a.name.localeCompare(b.name),
                    )}
                  />
                ) : (
                  large.map(({ id, picks, rows }, index) => (
                    <Fragment key={id}>
                      <Shelf
                        title={t(`store.${id}`)}
                        headingId={"category-" + id}
                        action={!all && !category && seeAll(appsPath(id), id)}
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
                        >
                          <DiscoverMods />
                        </Shelf>
                      )}
                    </Fragment>
                  ))
                )}
                {(!all || sort === "category") && small.length > 0 && (
                  <div
                    className={`grid gap-10 md:gap-x-4 ${small.length > 1 ? "md:grid-cols-2" : ""}`}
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
      <PageSection gridLines="edges">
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
  const { locale } = useLocale();
  const clip = appClip(app);
  const listed = appScreenshots(app);
  // An app can have a clip before it has a listing picture.
  const shots =
    listed.length > 0 || !clip
      ? listed
      : [{ src: clip.poster, width: clip.width, height: clip.height }];
  const english = locale === "en-US";
  const more = appPictures(app);
  const slides: (Omit<AppPicture, "alt"> & { alt?: string })[] = [
    ...(clip ? [{ src: clip.poster, alt: clip.alt, clip }] : []),
    ...more.filter((picture) => picture.clip),
    ...more.filter((picture) => picture.lead),
    ...shots
      .slice(clip ? 1 : 0)
      .filter(({ src }) => !more.some((picture) => picture.src === src)),
    ...more.filter((picture) => !picture.clip && !picture.lead),
  ];
  const shot = shots.at(0);
  const listing = useListingCopy(app.id);
  const { tagline, comparison, summary } = listingText(app.id, t);
  const canOpenInDesktop = storeApps.some((entry) => entry.id === app.id);
  const template = app.url.startsWith("/") ? storePath(app.url) : undefined;
  const legacyUrl = !canOpenInDesktop && !template && app.url;
  const appMods = modsForApp(app.id);
  const { review, comparisonGuide, readingPath, relatedGuides } = listingGuides(
    app.id,
    locale,
  );
  const sample = review && reviewSample(review);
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
  const alternative =
    (editorial || customIntro) && !notPlainlyOpenSource.has(app.id)
      ? listing?.alternative
      : undefined;
  const intro = alternative || comparison ? summary : undefined;
  const description =
    editorial ??
    (listing ? (customIntro ?? listing.overview).split("\n\n") : []);

  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner
          className={
            storePanel +
            (sample ? " [&>section]:mt-6 md:[&>section]:mt-10" : "")
          }
        >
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
                  {Object.hasOwn(firstPartyNames, app.id) && (
                    <Link
                      data-an-prefetch="viewport"
                      to={storePath("/framework")}
                      className="mt-2 inline-flex items-center gap-2 text-sm font-medium hover:underline"
                    >
                      <LogoMark className="h-3 w-auto shrink-0" />
                      {t("store.builtWith")}
                    </Link>
                  )}
                </div>
              </div>
              {canOpenInDesktop && isListed(app.id) && (
                <div className="max-w-full sm:ms-auto">
                  <StoreActions
                    type="app"
                    id={app.id}
                    align="end"
                    hidePublisherLink
                  />
                </div>
              )}
            </div>
            {intro && (
              <p className="m-0 max-w-[68ch] text-lg leading-relaxed text-[var(--b-text-secondary)]">
                <Highlights text={intro} />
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
          {slides.length > 1 || more.length > 0 ? (
            <InterfaceGallery
              key={app.id}
              hero
              side
              slides={slides.map(
                ({ src, alt, clip, width, height }, index) => ({
                  src,
                  clip,
                  width,
                  height,
                  alt:
                    (english && alt) ||
                    (screenshotAlt(src, t) ??
                      `${app.name} ${index + 1}/${slides.length}`),
                }),
              )}
            />
          ) : shot ? (
            // The thin line lies over the picture's edge, so a white picture still
            // ends somewhere on a light page and a clip and its still have the same size.
            <div className="relative w-full rounded-xl after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-inset after:ring-[var(--b-border-default)]">
              {clip ? (
                <StoreVideo
                  hero
                  zoom={false}
                  clip={clip}
                  poster={clip.poster}
                  alt={english ? clip.alt : app.name}
                />
              ) : (
                <StoreScreenshot
                  hero
                  src={shot.src}
                  width={shot.width}
                  height={shot.height}
                  style={{ aspectRatio: `${shot.width} / ${shot.height}` }}
                  alt={screenshotAlt(shot.src, t) ?? app.name}
                  className="block h-auto w-full rounded-[inherit]"
                />
              )}
            </div>
          ) : null}
          {(description.length > 0 || readingPath) && (
            <Shelf title={t("store.modDetail.about", { app: app.name })}>
              <div
                className={
                  description.length > 0 && highlights?.length
                    ? "grid gap-6 text-base leading-relaxed text-[var(--b-text-secondary)] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-x-12"
                    : "flex max-w-[68ch] flex-col gap-4 text-base leading-relaxed text-[var(--b-text-secondary)]"
                }
              >
                {description.length > 0 && (
                  <div className="flex max-w-[68ch] flex-col gap-4">
                    {description.map((paragraph) => (
                      <p key={paragraph} className="m-0">
                        <Highlights text={paragraph} />
                      </p>
                    ))}
                  </div>
                )}
                {!!highlights?.length && (
                  <ul
                    className={
                      "m-0 list-disc space-y-2 ps-5 marker:text-[var(--b-text-secondary)]" +
                      (description.length > 0
                        ? " lg:border-s lg:border-[var(--b-border-subtle)] lg:ps-10"
                        : "")
                    }
                  >
                    {highlights.map((feature) => (
                      <li key={feature}>
                        <Highlights text={feature} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {readingPath && !sample && (
                <Link
                  to={storePath(readingPath)}
                  className={buttonClassName({
                    variant: "secondary",
                    className:
                      "self-start max-w-full whitespace-normal! text-start",
                  })}
                >
                  {review
                    ? reviewLinkLabel(app.name)
                    : t("store.fullComparison")}
                  <IconChevronRight
                    size={16}
                    className="shrink-0 rtl:rotate-180"
                    aria-hidden
                  />
                </Link>
              )}
            </Shelf>
          )}
          {readingPath && sample && (
            <InsideReview sample={sample} to={storePath(readingPath)} />
          )}
          <StoreMods appId={app.id} />
          {relatedGuides.length > 0 && (
            <Shelf
              title={
                notPlainlyOpenSource.has(app.id)
                  ? t("alternatives.compare")
                  : t("alternatives.hub")
              }
            >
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
          <AppCredits
            pictures={more.length > 0 ? slides : slides.slice(0, clip ? 1 : 0)}
          />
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
