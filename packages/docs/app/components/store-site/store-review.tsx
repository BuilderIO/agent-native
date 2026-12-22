import { Link } from "react-router";

import type { reviewReport } from "../../lib/store-review.server";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { benchmarkIndex, benchmarkMethodology } from "./benchmark-pages";
import { guideScore } from "./store-benchmark-compatibility";
import { CommunityReports } from "./store-community";
import { storeApps } from "./store-content";
import { Development } from "./store-development-chart";
import { PhotoSamples } from "./store-editor-timing";
import { MeasurementsDownload, WorkflowTrial } from "./store-fieldwork";
import { PsdFidelity } from "./store-file-fidelity";
import { GuideScores } from "./store-guide-scores";
import { StoreMods } from "./store-mods";
import { StoreActions } from "./store-open";
import { StoreDisclaimer } from "./store-parts";
import { FeatureReport } from "./store-photo-report";
import { evidenceUrl } from "./store-photo-report-data";
import { EditorPrices } from "./store-quick-review";
import { reviewCopy as copy, reviews } from "./store-review-data";
import { TemplateStudy } from "./store-template-study";
import { AppIcon, StoreScreenshot } from "./store-tiles";

const text =
  "m-0 max-w-[72ch] text-base leading-relaxed text-[var(--b-text-secondary)]";
const section =
  "grid min-w-0 scroll-mt-32 gap-4 border-t border-[var(--b-border-subtle)] pt-8";
const heading = "m-0 text-2xl font-medium tracking-tight";
const link = "w-fit text-sm font-medium underline! underline-offset-4";
const words = {
  features: "See all three editors side by side",
  verdict: "Would we switch?",
  context: "Compared with Photoshop",
  more: "See the benchmark methodology",
  scores: "All benchmarks",
};

export function StoreReview({
  review,
  score,
  grid,
  trials,
}: ReturnType<typeof reviewReport>) {
  const app = storeApps.find((entry) => entry.id === review.id);
  if (!app) throw new Error("Unknown editor");
  const photo = review.id === "photocraft";
  const other = reviews.find((item) => item.id !== review.id);
  const trial = trials.at(0);
  if (!other || !trial) throw new Error("Missing comparison for " + review.id);
  const fieldwork = { trial, additionalTrials: trials.slice(1) };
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
                {review.description}
              </p>
              <p className={text + " text-sm"}>{review.edition}</p>
              <div className="flex flex-wrap items-center gap-5">
                <StoreActions type="app" id={app.id} />
                {app.source && (
                  <a className={link} href={app.source}>
                    {copy.source}
                  </a>
                )}
              </div>
            </div>
            <a href={review.image}>
              <StoreScreenshot
                hero
                width={photo ? 1560 : 1280}
                height={photo ? 1020 : 800}
                className="w-full rounded-lg"
                src={review.image}
                alt={review.alt}
              />
            </a>
          </header>
          <div>
            <p className="mt-0 mb-3 text-sm text-[var(--b-text-secondary)]">
              {words.context}
            </p>
            <GuideScores rows={[score]} fieldwork={fieldwork} />
          </div>
          <section id="recommendation" className={section}>
            <h2 className={heading}>{words.verdict}</h2>
            <p className={text}>{review.takeaway}</p>
            <div className="flex flex-wrap gap-5">
              <Link className={link} to="/apps/alternatives/photoshop/">
                {copy.guide}
              </Link>
              <Link className={link} to={other.path}>
                {other.name} review
              </Link>
            </div>
          </section>
          <section id="interface" className="grid gap-7 md:grid-cols-2">
            <div className="space-y-4">
              <h2 className={heading}>{review.headline}</h2>
              <p className={text}>{review.body}</p>
              {photo && (
                <p className={text}>
                  {copy.untested}{" "}
                  <a
                    className="underline underline-offset-4"
                    href="https://news.ycombinator.com/item?id=49982228"
                  >
                    {copy.clone}
                  </a>
                </p>
              )}
            </div>
            <div className="space-y-4">
              <h3 className={heading}>{review.check}</h3>
              <p className={text}>{review.result}</p>
              <p className={text}>{review.snag}</p>
              <a
                className={link + " inline-block"}
                href={evidenceUrl.replace(
                  "README.md",
                  "fieldwork/visual/README.md#" + review.proof,
                )}
              >
                {copy.proof}
              </a>
            </div>
          </section>
          <TemplateStudy editor={review.id} />
          {trials.map((trial, i) => (
            <WorkflowTrial
              key={trial.metric}
              trial={trial}
              id={i ? "performance-" + i : "performance"}
              names={trial.runs.map((run) => run.app)}
            />
          ))}
          <div className={link}>
            <MeasurementsDownload slug={app.id} fieldwork={fieldwork} />
          </div>
          <section className="grid gap-4">
            <h2 className={heading}>{review.comparison}</h2>
            <p className={text}>{review.tradeoff}</p>
            <Link to="/apps/alternatives/photoshop/#matrix" className={link}>
              {words.features}
            </Link>
          </section>
          <FeatureReport
            slug="photoshop"
            showIntro={false}
            grid={grid}
            score={guideScore(score).values[0] ?? null}
          />
          {photo ? (
            <>
              <PhotoSamples />
              <PsdFidelity solo />
            </>
          ) : (
            <section id="file-compatibility" className={section}>
              <h2 className={heading}>{copy.reader}</h2>
              <p className={text}>{copy.caveat}</p>
              <a
                className={link}
                href={evidenceUrl.replace(
                  "README.md",
                  "psd-import/compositor/README.md",
                )}
              >
                {copy.read}
              </a>
            </section>
          )}
          <EditorPrices names={grid.apps} />
          <section id="reports" className={section}>
            <h2 className={heading}>{copy.voice}</h2>
            <CommunityReports app={review.id} only={review.id} />
            <p className={text + " text-sm"}>{review.feedback}</p>
          </section>
          <Development names={[review.name]} />
          <StoreMods appId={app.id} />
          <section id="scoring" className={section}>
            <h2 className={heading}>{copy.methodology}</h2>
            <p className={text}>{copy.scope}</p>
            <div className="flex flex-wrap gap-5">
              <Link className={link} to={benchmarkMethodology.path}>
                {words.more}
              </Link>
              <Link className={link} to={benchmarkIndex.path}>
                {words.scores}
              </Link>
            </div>
          </section>
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
