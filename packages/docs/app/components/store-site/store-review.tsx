import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { Link } from "react-router";

import type { reviewReport } from "../../lib/store-review.server";
import { Button } from "../website-redesign/ds/button";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { outsideApp, reviewOriginal, reviewSections } from "./guides";
import { needsCredit, pictureCredit } from "./guides/picture-credits";
import {
  ClipFigure,
  GuideStudies,
  InlineText,
  paragraphs,
} from "./guides/studies";
import { reviewMedia } from "./guides/study-pictures";
import { switchingFor } from "./guides/switching";
import { GoodAndBad } from "./store-app-review";
import { hasFeedbackQuotes, UserFeedback } from "./store-community";
import { feedbackFor } from "./store-community-data";
import { ComparisonQuestions } from "./store-comparison-questions";
import { englishTextExplainsPause, storeApps } from "./store-content";
import { Customization } from "./store-customization";
import { development } from "./store-development";
import { Development } from "./store-development-chart";
import { EditorLabel } from "./store-editor-label";
import { EditorPerformance } from "./store-editor-performance";
import { EditorWindows, heroGrid, heroText } from "./store-editor-windows";
import { appIcon, EvenIcon } from "./store-even-icon";
import { EvidenceLabels } from "./store-evidence-labels";
import { PsdFidelity } from "./store-file-fidelity";
import { guideScore } from "./store-file-results";
import { gradePanels } from "./store-grade-preview";
import type { GradeReasons } from "./store-grade-reasons";
import { appGrades, GradeTable, originalGrades } from "./store-grade-table";
import {
  Credits,
  FileCompatibility,
  HowWeGrade,
  Prices,
  RelatedGuides,
  SectionNav,
} from "./store-guide-parts";
import { Highlights, Recommendation } from "./store-highlights";
import { InterfaceGallery } from "./store-interface-gallery";
import { ReviewMods } from "./store-mods";
import { useModCopy } from "./store-mods-copy";
import {
  isReleasedMod,
  modCardVideo,
  modPoster,
  modsForApp,
} from "./store-mods-data";
import { sourceLink, StoreActions } from "./store-open";
import { modHref } from "./store-pages";
import { StoreDisclaimer } from "./store-parts";
import { FeatureReport } from "./store-photo-report";
import { evidenceUrl } from "./store-photo-report-data";
import { reviewCopy as copy } from "./store-review-data";
import { developmentReasons, gradeColumns } from "./store-scoring";
import { useStorePath } from "./store-site-flag";
import { StoreVideo } from "./store-video";

const text =
  "m-0 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]";
const section =
  "grid min-w-0 scroll-mt-32 gap-5 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12";
const heading = "m-0 text-2xl font-medium tracking-tight";
const link = "w-fit text-sm font-medium underline! underline-offset-4";
const words = {
  compare: "Compare other ",
  alternatives: " alternatives",
  verdict: "Should you switch?",
};

// Reviews don't link to the app page, which credits every clip. These show
// their opening clip's credit further down, under a picture or another clip.
const creditedBelow = new Set([
  "graphviz",
  "lightcraft",
  "syncthing",
  "vectorcraft",
]);

function ReviewParagraphs({ value }: { value: string }) {
  return value.split("\n\n").map((part, index) => (
    <p key={index} className={text}>
      <Highlights text={part} />
    </p>
  ));
}

export function StoreReview(props: Parameters<typeof ReviewContent>[0]) {
  return (
    <EvidenceLabels.Provider value={props.evidenceLabels}>
      <ReviewContent {...props} />
    </EvidenceLabels.Provider>
  );
}

function ReviewContent({
  review,
  score,
  originalScores,
  grid,
  trials,
  panelTrials,
  originalSpeedHref,
  separateSpeedNotice,
  translatedSpeedNotes = [],
  feedback,
  highlights,
  related,
  original: localizedOriginal,
  questions: localizedQuestions,
  taskLabels,
  featureNames,
  appendixNames,
}: ReturnType<typeof reviewReport> & {
  translatedSpeedNotes?: string[];
  featureNames?: readonly string[] | undefined;
  appendixNames?: readonly string[] | undefined;
  evidenceLabels?: Record<string, string> | undefined;
  taskLabels?: Record<string, string> | undefined;
  original?: ReturnType<typeof reviewOriginal>;
  questions?: ReturnType<
    typeof import("./store-comparison-questions").questionsFor
  >;
}) {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const listed = storeApps.find((entry) => entry.id === review.id);
  // An app that isn't in the Store links to its own website instead.
  const outside = listed ? undefined : outsideApp(review.name);
  const app = listed ?? outside;
  if (!app) throw new Error("Unknown app: " + review.id);
  const original = localizedOriginal ?? reviewOriginal(review);
  const trial = trials.at(0);
  const extras = trials.slice(1);
  const fieldwork = trial && { trial, additionalTrials: extras };
  const { compatibility } = review;
  const switching = switchingFor(
    review.original,
    [review],
    compatibility.samples ? undefined : compatibility,
  );
  const reports = [
    {
      id: "reports-" + review.id,
      name: review.name,
      icon: <EvenIcon src={appIcon(app)} size={20} />,
      highlights,
    },
    {
      id: "reports-original",
      name: original.name,
      icon: <EvenIcon src={original.icon} size={20} />,
      highlights: [],
    },
  ].flatMap((product) => {
    const item = feedbackFor({ feedback }, product.name);
    if (!item) return [];
    return [
      {
        ...product,
        item: product.highlights.length ? { ...item, quotes: [] } : item,
      },
    ];
  });
  const quoteColumn = reports.every(({ item, highlights }) =>
    hasFeedbackQuotes(item, highlights),
  );
  const pictures = reviewMedia(review);
  const { windows } = pictures;
  const path = useStorePath();
  const modCopy = useModCopy();
  const guideMods = modsForApp(app.id).filter(isReleasedMod);
  const featured = guideMods.find(
    (mod) =>
      modCardVideo(mod) &&
      !pictures.used.has(modPoster(mod)?.split("?")[0] ?? ""),
  );
  const video = featured && modCardVideo(featured);
  const poster = featured && modPoster(featured);
  const used = new Set(pictures.used);
  if (poster) used.add(poster.split("?")[0] ?? poster);
  const timings =
    trial && original.performance && review.performance
      ? {
          trial,
          text:
            trial.apart && !review.performanceText
              ? {
                  scope: trial.scope ?? "",
                  method: trial.method,
                  limits: "",
                  evidence: original.performance.evidence,
                }
              : { ...original.performance, ...review.performanceText },
          summary: review.performance,
        }
      : undefined;
  const editors = [
    {
      name: app.name,
      icon: appIcon(app),
      shot: windows[0],
      slides: pictures.app,
    },
    {
      name: original.name,
      icon: original.icon,
      shot: windows[1],
      slides: pictures.original,
    },
  ];
  // One picture has no name under it, so the other app's never stands alone.
  const hero = editors.flatMap(({ name, icon, shot, slides }) => {
    if (!windows[0] || !shot) return [];
    // The gallery below already credits an opening slide with a license of its
    // own, and the app's opening clip when it is listed in creditedBelow.
    const first = slides.at(0);
    const opening = first?.src === shot.src ? first : undefined;
    const clipCreditHref =
      opening && name === app.name && creditedBelow.has(app.id)
        ? pictureCredit(shot.src)?.credits.at(0)?.href
        : undefined;
    const own = [opening?.credit ?? []].flat().at(0);
    const galleryCreditHref = own?.license ? own.href : clipCreditHref;
    const clip = (name === app.name ? pictures.clip : undefined) ?? shot.clip;
    const creditsClip =
      clip &&
      !creditedBelow.has(app.id) &&
      (needsCredit(clip.src) ||
        (!slides.length &&
          !!pictureCredit(clip.src.split("?").at(0) ?? clip.src)));
    const alt = clip?.alt ?? shot.alt;
    const caption = clip ? undefined : shot.caption;
    return [
      { name, icon, shot, alt, caption, galleryCreditHref, creditsClip, clip },
    ];
  });
  const galleries = editors.filter(({ slides }) => slides.length > 0);
  const { verdict } = review;
  const studies = reviewSections(review, original);
  const own = appGrades(
    app,
    review.name,
    score,
    fieldwork,
    // An app nobody has reviewed yet has no reports to jump to.
    reports.some(({ id }) => id === "reports-" + app.id)
      ? "reports-" + app.id
      : "scoring",
  );
  // Each section shows the same grade as the table. Overall isn’t in the cells.
  const gradeFor = (column: keyof GradeReasons) =>
    own.cells.at(gradeColumns.indexOf(column) - 1)?.value;
  const originalProduct = originalGrades(
    original.name,
    original.name,
    original.icon,
    originalScores,
    "reports-original",
  );
  if (originalSpeedHref && originalProduct.cells[2]) {
    originalProduct.cells[2] = {
      ...originalProduct.cells[2],
      performanceHref: originalSpeedHref,
    };
  }
  const products = [own, originalProduct];
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className="flex flex-col gap-12 px-[var(--b-hero-px)] py-[var(--spacing-12)] md:gap-16">
          <header className={heroGrid(hero.length)}>
            <div className={heroText(hero.length)}>
              <EvenIcon src={appIcon(app)} size={72} />
              <h1 className="m-0 text-balance text-[clamp(2.125rem,4.25vw,4.25rem)] font-medium leading-[1.06] tracking-[-0.04em]">
                {t("store.reviewHeading", { app: app.name })}{" "}
                <span className="mt-5 block text-[clamp(1.125rem,1.8vw,1.75rem)] leading-tight font-normal tracking-[-0.02em] text-[var(--b-text-secondary)]">
                  {review.choice}
                </span>
              </h1>
              {verdict?.intro !== "" && (
                <p className="m-0 text-pretty text-lg leading-relaxed text-[var(--b-text-secondary)]">
                  {verdict ? (
                    <Highlights text={verdict.intro} />
                  ) : (
                    <Highlights text={review.intro ?? review.description} />
                  )}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-5">
                {listed && !englishTextExplainsPause(listed.id) && (
                  <StoreActions guide type="app" id={listed.id} />
                )}
                {outside && (
                  <Button variant="cta" href={outside.href}>
                    {outside.action}
                  </Button>
                )}
                {listed?.source && (
                  <a className={sourceLink} href={listed.source}>
                    {locale === "en-US" ? copy.source : t("store.source")}
                  </a>
                )}
              </div>
            </div>
            {hero.length > 0 && <EditorWindows windows={hero} />}
          </header>
          <GradeTable
            quickTake={review.quickTake}
            matrixLive={Boolean(featureNames)}
            performanceLive={Boolean(timings)}
            products={products}
            notice={separateSpeedNotice}
            notes={translatedSpeedNotes}
            panels={
              verdict &&
              ((product) =>
                gradePanels({
                  product,
                  products,
                  grid,
                  trials: panelTrials,
                  reports: feedbackFor({ feedback }, product.listed),
                  results: [score],
                  taskLabels: {
                    ...taskLabels,
                    ...original.performance?.shortLabels,
                  },
                }))
            }
          />
          {verdict && (
            <GoodAndBad
              verdict={verdict}
              level="h2"
              className="grid min-w-0 gap-8 md:grid-cols-2 md:gap-x-12"
            />
          )}
          <SectionNav
            sections={{
              interface: true,
              matrix: locale === "en-US" || Boolean(featureNames),
              "file-compatibility": true,
              performance: Boolean(timings),
              workflows: studies.length > 0,
              prices: true,
              reports: reports.length > 0,
              development: Boolean(development(review.name)),
              customization: true,
              mods: guideMods.length > 0,
            }}
          />
          <section id="interface" className={section}>
            <h2 className={heading}>{review.headline}</h2>
            <ReviewParagraphs value={review.body} />
            {galleries.length > 0 && (
              <div
                className={
                  "grid min-w-0 gap-6 " +
                  (galleries.length > 1 ? "md:grid-cols-2" : "")
                }
              >
                {galleries.map(({ name, slides }) => (
                  <div className="min-w-0" key={name}>
                    <h3 className="mt-0 mb-3 font-medium">
                      <EditorLabel name={name} />
                    </h3>
                    <InterfaceGallery slides={slides} />
                  </div>
                ))}
              </div>
            )}
            {review.clip && <ClipFigure clip={review.clip} />}
            {original.interfaceLink && (
              <a className={link} href={original.interfaceLink.href}>
                {original.interfaceLink.text}
              </a>
            )}
            <ReviewParagraphs value={review.result} />
            <ReviewParagraphs value={review.snag} />
          </section>
          {featured && video && poster && (
            <section
              className={section + " md:grid-cols-[1fr_2fr] md:gap-10"}
              data-mod-example={featured.id}
            >
              <div className="grid content-start gap-4">
                <h2 className={heading}>
                  {t("store.modDetail.customizeQuestion")}
                </h2>
                <p className={text}>
                  <Highlights text={modCopy.summary(featured.id)} />
                </p>
                <p className="m-0 select-text leading-relaxed">
                  {t("store.modDetail.modRequest", {
                    mod: modCopy.name(featured.id),
                    app: review.name,
                  })}
                </p>
                <Link className={link} to={modHref(path, featured)}>
                  {t("features.mod")} · {modCopy.name(featured.id)}
                </Link>
              </div>
              <div className="min-w-0 rounded-xl">
                <StoreVideo
                  clip={video}
                  poster={poster}
                  alt={video.alone?.alt ?? modCopy.summary(featured.id)}
                  zoom
                />
              </div>
            </section>
          )}
          <FeatureReport
            resolvedNames={featureNames}
            appendixNames={appendixNames}
            slug={review.original}
            intro={
              <div className="grid gap-3">
                <ReviewParagraphs value={review.tradeoff} />
                <Link
                  data-an-prefetch="viewport"
                  to={path(`/apps/alternatives/${review.original}/`)}
                  className={link}
                >
                  {locale === "en-US"
                    ? words.compare + original.name + words.alternatives
                    : t("alternatives.linkTitle", { product: original.name })}
                </Link>
              </div>
            }
            grid={grid}
            score={guideScore(score).values[0] ?? null}
          />
          {compatibility.samples ? (
            <PsdFidelity
              solo={compatibility}
              switching={switching}
              score={gradeFor("Compatibility")}
            />
          ) : (
            <FileCompatibility
              {...compatibility}
              switching={switching}
              score={gradeFor("Compatibility")}
            />
          )}
          {timings && (
            <EditorPerformance
              {...timings}
              extras={extras}
              slug={review.id}
              score={gradeFor("Performance")}
              taskLabels={taskLabels}
            />
          )}
          <GuideStudies studies={studies} />
          <Prices names={grid.apps} plans={original.plans} />
          {reports.length > 0 && (
            <section id="reports" className={section}>
              <h2 className={heading}>{copy.voice}</h2>
              {reports.map(({ item, ...product }) => (
                <UserFeedback
                  key={product.id}
                  {...product}
                  reports={item}
                  translatedQuotes={
                    product.highlights.length
                      ? undefined
                      : feedback.find((entry) => entry.name === product.name)
                          ?.quotes
                  }
                  quoteColumn={quoteColumn}
                />
              ))}
            </section>
          )}
          <Development
            names={[review.name, original.name]}
            note={review.activity}
            reasons={developmentReasons(products)}
          />
          <Customization
            names={grid.apps}
            modLinks={
              new Map(
                guideMods.length ? [[review.name, { href: "#mods" }]] : [],
              )
            }
          />
          <ReviewMods appId={app.id} name={review.name} used={used} />
          <Recommendation
            heading={
              locale === "en-US" ? words.verdict : t("section.recommendation")
            }
            text={review.takeaway}
          />
          <ComparisonQuestions slug={review.id} items={localizedQuestions} />

          <RelatedGuides
            title={locale === "en-US" ? copy.related : t("nav.relatedGuides")}
            items={related.map(({ icon, name, ...item }) => ({
              ...item,
              name:
                locale !== "en-US" &&
                item.path.startsWith("/apps/reviews/") &&
                name.endsWith(" review")
                  ? t("nav.appReview", {
                      app: name.slice(0, -" review".length),
                    })
                  : locale !== "en-US" &&
                      item.path.startsWith("/apps/alternatives/") &&
                      original.guideLink
                    ? original.guideLink
                    : name,
              icon: <EvenIcon src={icon} size={32} />,
            }))}
          />
          <HowWeGrade original={original.name}>
            <p className={text}>{review.edition}</p>
            {review.feedback?.split("\n\n").map((part, i) => (
              <p key={i} className={text}>
                {part}
              </p>
            ))}
            {review.method?.flatMap(paragraphs).map((parts, i) => (
              <p
                key={i}
                className={text + " [&_a]:underline! [&_a]:underline-offset-4"}
              >
                <InlineText parts={parts} />
              </p>
            ))}
            {review.proof && (
              <a
                className={link}
                href={evidenceUrl.replace(
                  "README.md",
                  "fieldwork/visual/README.md#" + review.proof,
                )}
              >
                {copy.proof}
              </a>
            )}
          </HowWeGrade>
          <Credits items={review.credits} />
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
