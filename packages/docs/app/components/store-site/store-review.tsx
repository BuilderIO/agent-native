import { Link } from "react-router";

import type { reviewReport } from "../../lib/store-review.server";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { benchmarkIndex, benchmarkMethodology } from "./benchmark-pages";
import { reviewOriginal, reviewSections } from "./guides";
import { GuideStudies, InlineText } from "./guides/studies";
import { guideScore } from "./store-benchmark-compatibility";
import { CommunityReports } from "./store-community";
import { ComparisonQuestions } from "./store-comparison-questions";
import { storeApps } from "./store-content";
import { Development, MonthlyChanges } from "./store-development-chart";
import { EditorLabel } from "./store-editor-label";
import { EditorPerformance } from "./store-editor-performance";
import { EditorWindows } from "./store-editor-windows";
import { PsdFidelity } from "./store-file-fidelity";
import { GuideScores } from "./store-guide-scores";
import { Highlights, Recommendation } from "./store-highlights";
import { InterfaceGallery } from "./store-interface-gallery";
import { ReviewMods } from "./store-mods";
import { modsForApp } from "./store-mods-data";
import { StoreActions } from "./store-open";
import { StoreDisclaimer } from "./store-parts";
import { FeatureReport } from "./store-photo-report";
import { evidenceUrl } from "./store-photo-report-data";
import { Customization, EditorPrices } from "./store-quick-review";
import { reviewCopy as copy } from "./store-review-data";
import { AppIcon } from "./store-tiles";

const text =
  "m-0 max-w-[72ch] text-base leading-relaxed text-[var(--b-text-secondary)]";
const section =
  "grid min-w-0 scroll-mt-32 gap-4 border-t border-[var(--b-border-subtle)] pt-8";
const heading = "m-0 text-2xl font-medium tracking-tight";
const link = "w-fit text-sm font-medium underline! underline-offset-4";
const words = {
  contents: "On this page", // i18n-ignore: English review routes only.
  compare: "Compare more ", // i18n-ignore: English review routes only.
  alternatives: " alternatives side by side", // i18n-ignore: English review routes only.
  verdict: "Would we switch?", // i18n-ignore: English review routes only.
  context: "Compared with ", // i18n-ignore: English review routes only.
  more: "See the benchmark methodology", // i18n-ignore: English review routes only.
  scores: "All benchmarks", // i18n-ignore: English review routes only.
};

// i18n-ignore: English review routes only.
const contents = [
  ["interface", "Interface"],
  ["matrix", "Features"],
  ["performance", "Performance"],
  ["color-adjustments", "Editing"],
  ["file-compatibility", "PSD files"],
  ["prices", "Price"],
  ["reports", "User reports"],
  ["development", "Development"],
  ["customization", "Customization"],
  ["mods", "Mods"],
  ["recommendation", "Would we switch?"],
  ["questions", "FAQs"],
  ["scoring", "How we grade"],
] as const;

export function StoreReview({
  review,
  score,
  grid,
  trials,
  speeds,
  related,
}: ReturnType<typeof reviewReport>) {
  const app = storeApps.find((entry) => entry.id === review.id);
  if (!app) throw new Error("Unknown editor");
  const original = reviewOriginal(review);
  const trial = trials.at(0);
  const extras = trials.slice(1);
  const fieldwork = trial && { trial, additionalTrials: extras };
  const { compatibility, pairs } = review;
  const windows = pairs?.windows ?? [review.window, original.window];
  const editors = [
    {
      name: app.name,
      icon: "/store-preview/icons/" + app.icon,
      shot: windows[0],
      alt: windows[0].alt,
      slides: pairs ? [pairs.slides[0]] : review.slides,
    },
    {
      name: original.name,
      icon: original.icon,
      shot: windows[1],
      alt: windows[1].alt,
      slides: pairs
        ? [pairs.slides[1]]
        : [...original.slides].sort(
            (a, b) =>
              Number(b.src === review.originalLead) -
              Number(a.src === review.originalLead),
          ),
    },
  ];
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className="flex flex-col gap-10 px-[var(--b-hero-px)] py-[var(--spacing-12)] md:gap-14">
          <header className="grid items-center gap-8 md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-5">
              <AppIcon app={app} size={72} />
              <h1 className="m-0 text-balance text-[clamp(2.25rem,4.5vw,4.5rem)] font-medium leading-[1.06] tracking-[-0.04em]">
                {app.name}
                <span className="mt-2 block text-[clamp(1.25rem,2vw,2rem)] leading-tight font-normal tracking-[-0.02em] text-[var(--b-text-secondary)]">
                  {review.choice}
                </span>
              </h1>
              <p className="m-0 text-pretty text-lg leading-relaxed text-[var(--b-text-secondary)]">
                {review.intro ?? review.description}
              </p>

              <div className="flex flex-wrap items-center gap-5">
                <StoreActions type="app" id={app.id} />
                {app.source && (
                  <a className={link} href={app.source}>
                    {copy.source}
                  </a>
                )}
              </div>
            </div>
            <EditorWindows windows={editors} />
          </header>
          <div>
            <p className="mt-0 mb-3 text-sm text-[var(--b-text-secondary)]">
              {words.context + original.name}
            </p>
            <GuideScores rows={[score]} fieldwork={fieldwork} />
          </div>
          <nav
            aria-label={words.contents}
            className="flex min-w-0 gap-x-[22px] gap-y-1.5 overflow-x-auto text-sm whitespace-nowrap text-[var(--b-text-secondary)] [scrollbar-width:none] sm:flex-wrap"
          >
            {contents.map(([id, label]) => (
              <a
                key={id}
                href={"#" + id}
                className="no-underline! last:text-[var(--b-text-link)] hover:text-[var(--b-text-primary)] sm:last:ms-auto"
              >
                {label}
              </a>
            ))}
          </nav>
          <section id="interface" className={section}>
            <h2 className={heading}>{review.headline}</h2>
            <p className={text}>
              <Highlights text={review.body} />
            </p>
            <div className="grid min-w-0 gap-6 md:grid-cols-2">
              {editors.map(({ name, slides }) => (
                <div className="min-w-0" key={name}>
                  <h3 className="mt-0 mb-3 font-medium">
                    <EditorLabel name={name} />
                  </h3>
                  <InterfaceGallery slides={slides} />
                </div>
              ))}
            </div>
            <p className={text}>{review.result}</p>
            <p className={text}>{review.snag}</p>
          </section>
          <FeatureReport
            slug={review.original}
            intro={
              <div className="mt-3 mb-5 grid gap-3">
                <p className={text}>
                  <Highlights text={review.tradeoff} />
                </p>
                <Link
                  to={`/apps/alternatives/${review.original}/#matrix`}
                  className={link}
                >
                  {words.compare + original.name + words.alternatives}
                </Link>
              </div>
            }
            grid={grid}
            score={guideScore(score).values[0] ?? null}
          />
          {trial && (
            <EditorPerformance
              trial={trial}
              extras={extras}
              slug={review.id}
              text={{ ...original.performance, ...review.performanceText }}
              summary={review.performance}
              speeds={speeds}
            />
          )}
          <GuideStudies studies={reviewSections(review)} />
          {compatibility.samples ? (
            <PsdFidelity solo={compatibility} />
          ) : (
            <section id="file-compatibility" className={section}>
              <h2 className={heading}>{compatibility.heading}</h2>
              <p className={text}>{compatibility.body}</p>
              <a className={link} href={compatibility.evidence.href}>
                {compatibility.evidence.label}
              </a>
            </section>
          )}

          <EditorPrices names={grid.apps} plans={original.plans} />
          <section id="reports" className={section}>
            <h2 className={heading}>{copy.voice}</h2>
            <CommunityReports names={[review.name, original.name]} />
          </section>
          {review.activity ? (
            <MonthlyChanges name={review.name} note={review.activity} />
          ) : (
            <Development names={[review.name]} />
          )}
          <Customization
            names={grid.apps}
            showGrade={false}
            modLinks={
              new Map(
                modsForApp(app.id).length
                  ? [[review.name, { href: "#mods" }]]
                  : [],
              )
            }
          />
          <ReviewMods appId={app.id} />
          <Recommendation heading={words.verdict} text={review.takeaway} />
          <ComparisonQuestions slug={review.id} />

          <section id="scoring" className={section}>
            <h2 className={heading}>{copy.methodology}</h2>
            <p className={text}>{review.edition}</p>
            <p className={text}>{copy.scope}</p>
            <p className={text}>{review.feedback}</p>
            {review.method?.map((parts, i) => (
              <p
                key={i}
                className={text + " [&_a]:underline! [&_a]:underline-offset-4"}
              >
                <InlineText parts={parts} />
              </p>
            ))}
            <a
              className={link}
              href={evidenceUrl.replace(
                "README.md",
                "fieldwork/visual/README.md#" + review.proof,
              )}
            >
              {copy.proof}
            </a>
            <div className="flex flex-wrap gap-5">
              <Link className={link} to={benchmarkMethodology.path}>
                {words.more}
              </Link>
              <Link className={link} to={benchmarkIndex.path}>
                {words.scores}
              </Link>
            </div>
          </section>
          <nav aria-labelledby="related-guides" className={section}>
            <h2 className={heading} id="related-guides">
              {copy.related}
            </h2>
            <div className="flex flex-wrap gap-x-6 gap-y-3">
              {related.map(({ name, path }) => (
                <Link key={path} className={link} to={path}>
                  {name}
                </Link>
              ))}
            </div>
          </nav>
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
