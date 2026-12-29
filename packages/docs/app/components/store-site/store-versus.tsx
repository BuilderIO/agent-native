import { useT } from "@agent-native/core/client/i18n";
import { IconArrowRight, IconArrowUpRight } from "@tabler/icons-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";

import type { versusReport } from "../../lib/store-versus.server";
import { buttonClassName } from "../website-redesign/ds/button";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  ClipFigure,
  StorySection,
  GuideStudies,
  InlineText,
} from "./guides/studies";
import type { StudyClip } from "./guides/types";
import type { VersusGuide } from "./guides/versus/types";
import { AppReview } from "./store-app-review";
import { FeedbackBar } from "./store-community";
import { options } from "./store-comparison-sources";
import { storeApps } from "./store-content";
import { development } from "./store-development";
import { Development } from "./store-development-chart";
import { EditorPerformance } from "./store-editor-performance";
import { EditorWindows, heroGrid, heroText } from "./store-editor-windows";
import { appIcon, EvenIcon } from "./store-even-icon";
import { EvidenceLabels } from "./store-evidence-labels";
import { gradePanels, PreviewGrades } from "./store-grade-preview";
import { appGrades, GradeTable } from "./store-grade-table";
import { ComparisonCustomization } from "./store-guide-mods";
import {
  Credits,
  HowWeGrade,
  Prices,
  RelatedGuides,
  SectionNav,
} from "./store-guide-parts";
import { Highlights, Recommendation } from "./store-highlights";
import { modsForApp, offersMods } from "./store-mods-data";
import { StoreActions } from "./store-open";
import { StoreDisclaimer } from "./store-parts";
import { FeatureReport } from "./store-photo-report";
import { useStorePath } from "./store-site-flag";

const lead =
  "m-0 text-pretty text-lg leading-relaxed text-[var(--b-text-secondary)]";
const note =
  "m-0 max-w-[68ch] leading-relaxed text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4";

/** “X vs Y”, from the same parts as our reviews and alternatives pages. */
export function StoreVersus({
  guide,
  apps: rows,
  trials,
  evidenceLabels,
  afterFeatures,
  afterPerformance,
  excludeMods,
}: ReturnType<typeof versusReport> & {
  /** Something only this page shows, such as a chart. Pass it in the route, not from the loader. */
  evidenceLabels?: Record<string, string>;
  afterFeatures?: ReactNode;
  afterPerformance?: ReactNode;
  excludeMods?: readonly string[];
}) {
  const t = useT();
  const path = useStorePath();
  const { performance } = guide;
  const trial = trials.at(0);
  const extras = trials.slice(1);
  const fieldwork = trial && { trial, additionalTrials: extras };
  const apps = rows.map((entry) => {
    const listed = storeApps.find(({ id }) => id === entry.id);
    const app = listed ?? (entry.outside && { ...entry, ...entry.outside });
    if (!app) throw new Error("Unknown app: " + entry.id);
    return {
      ...entry,
      listed,
      icon: appIcon(app),
      grades: {
        ...appGrades(
          app,
          entry.name,
          entry.score,
          fieldwork,
          entry.reports || entry.text.quotes?.length
            ? "reports-" + entry.id
            : "scoring",
          "#option-" + entry.id,
        ),
        price: entry.outside?.price,
      },
    };
  });
  const products = apps.map(({ grades }) => grades);
  const names = apps.map(({ name }) => name);
  const modAppIds = apps.flatMap(({ listed }) =>
    listed && offersMods(listed.id) ? [listed.id] : [],
  );
  const excluded = excludeMods?.length ? new Set(excludeMods) : undefined;
  const modList = excluded
    ? modAppIds.flatMap(modsForApp).filter((mod) => !excluded.has(mod.id))
    : undefined;
  const hasCustomization = names.some((name) => options[name]);
  const taskLabels = performance?.text.shortLabels;
  const shared = {
    products,
    grid: guide.grid,
    trials,
    results: apps.map(({ score }) => score),
    taskLabels,
  };
  return (
    <EvidenceLabels.Provider value={evidenceLabels}>
      <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
        <PageSection gridLines="edges" className="overflow-clip!">
          <GridInner className="flex flex-col gap-12 px-[var(--b-hero-px)] py-[var(--spacing-12)] md:gap-16">
            <header className={heroGrid(apps.length)}>
              <div className={heroText(apps.length)}>
                <div className="flex gap-3">
                  {apps.map(({ id, icon }) => (
                    <EvenIcon key={id} src={icon} size={56} />
                  ))}
                </div>
                <h1 className="m-0 text-balance text-[clamp(2.125rem,4.25vw,4.25rem)] font-medium leading-[1.06] tracking-[-0.04em] [overflow-wrap:anywhere]">
                  {guide.heading}
                </h1>
                {guide.lead.split("\n\n").map((part) => (
                  <p key={part} className={lead}>
                    <Highlights text={part} />
                  </p>
                ))}
                {guide.disclosure && (
                  <p className="m-0 text-sm leading-relaxed text-[var(--b-text-secondary)]">
                    {guide.disclosure}
                  </p>
                )}
              </div>
              <EditorWindows
                windows={apps.map(({ name, icon, opening }) => ({
                  name,
                  icon,
                  shot: { ...opening, src: opening.poster },
                  alt: opening.alt,
                  clip: opening,
                }))}
              />
            </header>
            <GradeTable
              quickTake={guide.quickTake}
              matrixLive
              localizedCoverage={!!evidenceLabels}
              performanceLive={Boolean(trial)}
              products={products}
              panels={(product) =>
                gradePanels({
                  ...shared,
                  product,
                  reports: apps.find(({ id }) => id === product.id)?.reports,
                })
              }
            />
            <SectionNav
              apps={products}
              order={["workflows", "matrix", "interface", "performance"]}
              sections={{
                workflows:
                  Boolean(guide.interfaceIntro) || guide.stories.length > 0,
                matrix: true,
                performance: Boolean(trial),
                interface: true,
                prices: true,
                development: names.some(development),
                customization: hasCustomization,
                "editor-mods": modAppIds.length > 0,
                recommendation: Boolean(guide.recommendation),
                questions: false,
              }}
            />
            {guide.interfaceIntro ? (
              <WorkflowsSection
                title={t("section.workflows")}
                intro={guide.interfaceIntro}
                modes={guide.interfaceModes}
                apps={apps}
              />
            ) : (
              <GuideStudies studies={guide.stories} />
            )}
            <FeatureReport
              slug={guide.slug}
              grid={guide.grid}
              intro={
                guide.gridIntro && (
                  <p className={note}>
                    <Highlights text={guide.gridIntro} />
                  </p>
                )
              }
            />
            {afterFeatures}
            <section id="interface" className="scroll-mt-32 space-y-10">
              <h2 className="sr-only">{t("section.interface")}</h2>
              {apps.map((app) => (
                <section
                  key={app.id}
                  id={"option-" + app.id}
                  className="scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12"
                >
                  <h3 className="m-0 inline-flex items-center gap-3 text-2xl font-medium tracking-tight">
                    <EvenIcon src={app.icon} size={36} />
                    {app.name}
                  </h3>
                  <AppReview
                    text={app.text}
                    slides={[]}
                    grades={
                      <PreviewGrades
                        {...shared}
                        filesLive={false}
                        product={app.grades}
                        reports={app.reports}
                      />
                    }
                    feedback={
                      app.reports && <FeedbackBar reports={app.reports} />
                    }
                    feedbackId={"reports-" + app.id}
                    actions={
                      <>
                        {app.review && (
                          <Link
                            data-an-prefetch="viewport"
                            to={path(app.review)}
                            className={buttonClassName({
                              variant: "secondary",
                            })}
                          >
                            {t("nav.appReview", { app: app.name })}
                            <IconArrowRight size={16} aria-hidden />
                          </Link>
                        )}
                        {app.listed ? (
                          <StoreActions
                            guide
                            type="app"
                            id={app.listed.id}
                            link
                          />
                        ) : (
                          app.outside && (
                            <a
                              href={app.outside.href}
                              className="inline-flex items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"
                            >
                              {app.outside.action}
                              <IconArrowUpRight size={16} aria-hidden />
                            </a>
                          )
                        )}
                      </>
                    }
                  />
                </section>
              ))}
            </section>
            {trial && performance && (
              <EditorPerformance
                slug={guide.slug}
                trial={trial}
                extras={extras}
                text={performance.text}
                summary={performance.summary}
                taskLabels={taskLabels}
              />
            )}
            {afterPerformance}
            {guide.interfaceIntro &&
              guide.stories.map((study) => (
                <StorySection key={study.id} study={study} />
              ))}
            <Prices
              localized={!!evidenceLabels}
              names={names}
              plans={guide.prices}
              outside={Object.fromEntries(
                apps.flatMap(({ name, outside }) =>
                  outside ? [[name, outside]] : [],
                ),
              )}
            />
            <Development names={names} />
            <ComparisonCustomization
              key={guide.slug}
              names={hasCustomization ? names : []}
              modAppIds={modAppIds}
              list={modList}
              optionName={(app) =>
                apps.find(({ id }) => id === app.id)?.name ?? app.name
              }
            />
            {guide.recommendation && (
              <Recommendation
                heading={t("section.recommendation")}
                text={guide.recommendation}
              />
            )}
            {guide.related.length > 0 && (
              <RelatedGuides
                title={t("nav.relatedGuides")}
                items={guide.related.map((item) => ({
                  ...item,
                  name:
                    item.path === "/apps/reviews/opencode/"
                      ? t("nav.appReview", { app: "OpenCode" })
                      : item.name,
                  icon: <EvenIcon src={item.icon} size={32} />,
                }))}
              />
            )}
            <HowWeGrade localized={!!evidenceLabels}>
              {guide.method.map((parts, i) => (
                <p key={i} className={note}>
                  <InlineText parts={parts} />
                </p>
              ))}
            </HowWeGrade>
            <Credits items={guide.credits} />
          </GridInner>
        </PageSection>
        <StoreDisclaimer />
      </div>
    </EvidenceLabels.Provider>
  );
}

function WorkflowsSection({
  title,
  intro,
  modes,
  apps,
}: {
  title: string;
  intro: string;
  modes?: VersusGuide["interfaceModes"];
  apps: {
    id: string;
    name: string;
    icon: string;
    interfaceClip?: StudyClip;
    opening: StudyClip;
  }[];
}) {
  const [modeIndex, setModeIndex] = useState(0);
  const activeMode = modes?.at(modeIndex) ?? modes?.at(0);
  const activeIntro = activeMode ? activeMode.intro : intro;

  return (
    <section
      id="workflows"
      className="grid min-w-0 scroll-mt-32 gap-6 border-t border-[var(--b-border-subtle)] pt-10"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-2xl font-medium tracking-tight">{title}</h2>
        {modes && modes.length > 1 && (
          <div
            role="tablist"
            aria-label={title}
            className="inline-flex rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-secondary)] p-0.5"
          >
            {modes.map((mode, index) => {
              const active = index === modeIndex;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setModeIndex(index)}
                  className={
                    "cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors " +
                    (active
                      ? "bg-[var(--b-bg-primary)] text-[var(--b-text-primary)] shadow-xs"
                      : "text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]")
                  }
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <p className={note}>
        <Highlights text={activeIntro} />
      </p>
      <div className="grid min-w-0 gap-6 md:grid-cols-2">
        {apps.map(({ id, name, icon, interfaceClip, opening }, index) => {
          const clip = activeMode
            ? index === 0
              ? activeMode.clips[0]
              : activeMode.clips[1]
            : (interfaceClip ?? opening);
          return (
            <div key={id} className="grid min-w-0 content-start gap-3">
              <h3 className="m-0 flex items-center gap-2 text-xl font-medium">
                <EvenIcon src={icon} size={24} />
                {name}
              </h3>
              <ClipFigure
                key={(activeMode?.id ?? "default") + "-" + id}
                clip={clip}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
