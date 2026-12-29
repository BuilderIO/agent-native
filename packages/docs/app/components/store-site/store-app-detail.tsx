import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconArrowLeft,
  IconArrowUpRight,
  IconChevronRight,
} from "@tabler/icons-react";
import { Link } from "react-router";

import { buttonClassName } from "../website-redesign/ds/button";
import { LogoMark } from "../website-redesign/ds/logo-mark";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { appClip } from "./store-app-clips";
import { AppCredits } from "./store-app-credits";
import { appDescriptions, appHighlights } from "./store-app-descriptions";
import { StoreMods } from "./store-app-mods";
import { type AppPicture, appPictures } from "./store-app-pictures";
import { storePanel } from "./store-browse";
import { notPlainlyOpenSource } from "./store-comparison";
import {
  type App,
  firstPartyNames,
  relatedApps,
  appScreenshots,
  storeApps,
  isListed,
  isReleased,
} from "./store-content";
import { GuideLinks } from "./store-guide-links";
import { Highlights } from "./store-highlights";
import {
  officialStoreInstallItem,
  StoreInstallCount,
} from "./store-install-count";
import { InterfaceGallery } from "./store-interface-gallery";
import {
  listingCopy,
  listingText,
  screenshotAlt,
  useListingCopy,
} from "./store-listing-copy";
import { useModCopy } from "./store-mods-copy";
import { modsForApp } from "./store-mods-data";
import { sourceLink, StoreActions } from "./store-open";
import { listingGuides } from "./store-pages";
import { StoreDisclaimer } from "./store-parts";
import { reviewLinkLabel } from "./store-review-data";
import { InsideReview } from "./store-review-sample";
import { reviewSample } from "./store-review-samples";
import { StoreSectionNav } from "./store-section-nav";
import { useStorePath } from "./store-site-flag";
import { AppIcon, AppRows, Shelf, StoreScreenshot } from "./store-tiles";
import { StoreVideo } from "./store-video";
import { visioLink } from "./task-pages";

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
  const modCopy = useModCopy();
  const clip = appClip(app);
  const listed = appScreenshots(app);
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
    (editorial || customIntro) &&
    !listing?.leadWithSummary &&
    !notPlainlyOpenSource.has(app.id)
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
                  <h1 className="m-0 break-normal hyphens-none text-[length:min(2.875rem,calc((100cqw-80px)/7.5))] font-medium leading-tight tracking-[-0.035em]">
                    {app.name}
                  </h1>
                  <p className="m-0 mt-1 text-base leading-snug text-[var(--b-text-secondary)]">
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
                  {canOpenInDesktop && isReleased(app.id) && (
                    <StoreInstallCount
                      kind="app"
                      item={officialStoreInstallItem(app.id)}
                      className="mt-2"
                    />
                  )}
                </div>
              </div>
              {canOpenInDesktop && isListed(app.id) && (
                <div className="max-w-full sm:ms-auto">
                  <StoreActions
                    guide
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
              action={
                canOpenInDesktop &&
                isListed(app.id) && (
                  <StoreActions
                    guide
                    type="app"
                    id={app.id}
                    align="end"
                    hidePublisherLink
                  />
                )
              }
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
              side={slides.length > 1}
              slides={slides.map(
                ({ src, alt, clip, width, height, optionalMod }, index) => {
                  const label = optionalMod
                    ? `${t("store.optionalMod")} · ${modCopy.name(optionalMod)}`
                    : undefined;
                  const description =
                    (english && alt) ||
                    (screenshotAlt(src, t) ??
                      `${app.name} ${index + 1}/${slides.length}`);
                  return {
                    src,
                    clip,
                    width,
                    height,
                    modLabel: label,
                    alt: label ? `${label}. ${description}` : description,
                  };
                },
              )}
            />
          ) : shot ? (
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
                        {editorial &&
                          app.id === "drawio" &&
                          paragraph === editorial.at(-1) && (
                            <>
                              {" "}
                              <a
                                className="underline! underline-offset-4"
                                href="/apps/alternatives/visio/"
                              >
                                {visioLink}
                              </a>
                            </>
                          )}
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
            <a className={sourceLink} href={app.source}>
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
