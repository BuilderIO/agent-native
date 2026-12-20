import { Link } from "react-router";

import decoder from "../../../scripts/store-evidence/psd-import/compositor/results.json";
import type { benchmarkDetail } from "../../lib/store-benchmark-detail.server";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  benchmarkIndex,
  benchmarkMethodology,
  benchmarkPairs,
} from "./benchmark-pages";
import { alternatives } from "./store-alternatives-data";
import { fileResult } from "./store-benchmark-compatibility";
import { benchmarkFields, defaults, fitScore } from "./store-benchmark-ranking";
import { CodingComparison } from "./store-coding-comparison";
import { appScreenshots, storeApps } from "./store-content";
import { DesignBenchmark } from "./store-design-benchmark";
import { Development } from "./store-development-chart";
import { DiagramPerformance } from "./store-diagram-timing";
import { EditorTiming, ImportTiming, PhotoTiming } from "./store-editor-timing";
import { ExtensionCatalog } from "./store-extension-catalog";
import { FieldFeedback, WorkflowTrial } from "./store-fieldwork";
import { DecoderTiming, PsdFidelity } from "./store-file-fidelity";
import { Grade } from "./store-grade";
import { InterfaceGallery } from "./store-interface-gallery";
import { OfficeFiles } from "./store-office-files";
import { StoreDisclaimer } from "./store-parts";
import { FeatureReport } from "./store-photo-report";
import { useStorePath } from "./store-site-flag";
import { AppIcon } from "./store-tiles";

type Detail = NonNullable<ReturnType<typeof benchmarkDetail>>;
const link = "underline! underline-offset-4";
const muted = "text-sm leading-relaxed text-[var(--b-text-secondary)]";
const heading = "m-0 text-2xl font-medium tracking-tight";
const section =
  "min-w-0 space-y-5 border-t border-[var(--b-border-subtle)] pt-8";
const copy = {
  rankings: "All benchmarks", // i18n-ignore: English benchmark edition.
  scoring: "Scoring method",
  score: "Overall score",
  observations: "View timings",
  explanation:
    "Only scores out of 100 count toward the overall grade. We leave out ungraded measures and show individual task times where available.",
  screens: "Interfaces",
  decoder: "PSD compatibility",
  decoderScope: "PSD decoder only",
  decoded: "files decoded",
  related: "Related links",
  openCode: "A scripted conversation in a sample project.",
  t3: "A desktop workspace with a sample project.",
};

function Decoder() {
  return (
    <section id="performance" className={section}>
      <h2 className={heading}>{copy.decoder}</h2>
      <p className={muted}>{copy.decoderScope}</p>
      <p className="text-xl font-medium tabular-nums">
        {decoder.ok}/{decoder.files} {copy.decoded}
      </p>
      <div aria-hidden className="flex gap-1">
        {decoder.results.map((r) => (
          <span
            key={r.file}
            title={r.file}
            className={
              "h-5 flex-1 rounded-sm " +
              (r.outcome === "ok" ? "bg-emerald-600" : "bg-red-500")
            }
          />
        ))}
      </div>
      <DecoderTiming />
    </section>
  );
}

function PairResults({
  detail,
}: {
  detail: Extract<Detail, { kind: "pair" }>;
}) {
  const { row, grid, trial, feedback } = detail;
  const guide = alternatives.find((g) => g.slug === row.slug);
  const score = fitScore(
    { ...row, compatibility: fileResult(row.app) },
    defaults,
  );
  const path = useStorePath();
  return (
    <>
      <section className="space-y-4">
        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-5 border-y border-[var(--b-border-subtle)] py-6 sm:grid-cols-3 xl:grid-cols-6">
          {[copy.score, ...benchmarkFields].map((label, i) => (
            <div key={label} className="flex flex-col justify-between gap-2">
              <dt className={muted}>{label}</dt>
              <dd className="m-0">
                {i === 3 && row.reading ? (
                  <a
                    href="#performance"
                    className="text-sm underline underline-offset-4"
                  >
                    {copy.observations}
                  </a>
                ) : (i === 0 ? score.score : score.values[i - 1]) == null ? (
                  "—"
                ) : (
                  <Grade
                    large
                    value={
                      i === 0 ? score.score : (score.values[i - 1] ?? null)
                    }
                    grade={i === 4 ? score.project?.grade : undefined}
                  />
                )}
              </dd>
            </div>
          ))}
        </dl>
        <p className={muted}>
          {copy.explanation}{" "}
          <Link to={path(benchmarkMethodology.path)} className={link}>
            {copy.scoring}
          </Link>
        </p>
      </section>
      {row.id === "photocraft" && <PhotoTiming score={row.performance} />}
      {row.slug === "miro" && (
        <DiagramPerformance app={row.app} score={row.performance} />
      )}
      {row.slug === "vs-code" && (
        <EditorTiming score={row.performance} app={row.app} />
      )}
      {row.slug === "figma" && (
        <ImportTiming score={row.performance} app={row.app} />
      )}
      {trial && (
        <WorkflowTrial
          score={row.performance}
          names={grid.apps}
          trial={trial}
        />
      )}
      <FeatureReport
        slug={row.slug}
        guide={guide}
        grid={grid}
        showIntro={false}
        score={score.values[0] ?? null}
      />
      {row.id === "photocraft" && <PsdFidelity study />}
      {row.id === "code-server" && <ExtensionCatalog />}
      {row.slug === "figma" && <DesignBenchmark editor={row.app} />}
      {row.id === "compositor" && <Decoder />}
      {row.category === "office" && <OfficeFiles slug={row.slug} />}
      {feedback.length > 0 && <FieldFeedback benchmark feedback={feedback} />}
      <Development names={[row.app]} />
    </>
  );
}

function BenchmarkHero({ detail }: { detail: Detail }) {
  const { pair } = detail;
  const path = useStorePath();
  const coding = detail.kind === "coding";
  const candidate = storeApps.find(
    (app) => app.id === (coding ? "t3" : pair.id),
  );
  const original = coding
    ? storeApps.find((app) => app.id === "opencode")
    : undefined;
  const images: Extract<Detail, { kind: "pair" }>["images"] =
    detail.kind === "pair"
      ? detail.images
      : [original, candidate].flatMap((app) => {
          if (!app) return [];
          const shot = appScreenshots(app).at(0);
          if (!shot) return [];
          const caption = app.id === "opencode" ? copy.openCode : copy.t3;
          return [
            {
              name: app.name,
              slides: [
                {
                  src: shot.src,
                  alt: app.name + " · " + caption,
                  caption,
                  source: undefined,
                },
              ],
            },
          ];
        });
  return (
    <header className="grid min-w-0 items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-10">
      <div className="flex min-w-0 flex-col items-start gap-5">
        <div aria-hidden className="relative h-16 w-[102px]">
          {original ? (
            <AppIcon app={original} size={56} />
          ) : (
            <img
              src={`/store-preview/brands/${pair.slug}.png`}
              width={56}
              height={56}
              loading="lazy"
              decoding="async"
              alt=""
              className="size-14 rounded-[22%] object-contain"
            />
          )}
          {candidate && (
            <span className="absolute end-0 bottom-0 rounded-[22%] bg-[var(--b-bg-page)] shadow-sm ring-2 ring-[var(--b-bg-page)]">
              <AppIcon app={candidate} size={56} />
            </span>
          )}
        </div>
        <h1 className="m-0 text-balance text-[clamp(2rem,3.4vw,3.5rem)] leading-[1.07] font-medium tracking-[-0.045em]">
          {pair.title}
        </h1>
        <Link className={link + " text-sm"} to={path(benchmarkIndex.path)}>
          {copy.rankings}
        </Link>
      </div>
      <section
        id="interfaces"
        aria-label={copy.screens}
        className="grid min-w-0 grid-cols-2 gap-3 sm:gap-5"
      >
        {images.map(({ name, slides }) => (
          <InterfaceGallery key={name} name={name} slides={slides} />
        ))}
      </section>
    </header>
  );
}

export function StoreBenchmarkDetail({ detail }: { detail: Detail }) {
  const path = useStorePath();
  const { pair } = detail;
  const appId = detail.kind === "coding" ? "t3" : pair.id;
  const guide = alternatives.find((g) => g.slug === pair.slug);
  const otherGuides = alternatives.filter(
    (g) => g !== guide && g.apps.some((app) => app.id === appId),
  );
  const related = benchmarkPairs.filter(
    (p) =>
      p.id !== pair.id &&
      (p.slug === pair.slug ||
        ([pair.id, p.id].includes("t3-code") &&
          [pair.id, p.id].includes("opencode"))),
  );
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className="flex flex-col gap-10 px-[var(--b-hero-px)] py-10 md:gap-14 md:py-12">
          <BenchmarkHero key={pair.id} detail={detail} />
          {detail.kind === "coding" ? (
            <>
              <CodingComparison />
              <Development names={["OpenCode", "T3 Code"]} />
            </>
          ) : (
            <PairResults key={pair.id} detail={detail} />
          )}
          <section className={section}>
            <h2 className={heading}>{copy.related}</h2>
            <nav
              aria-label={copy.related}
              className="flex flex-wrap gap-x-6 gap-y-3"
            >
              {guide && (
                <Link className={link} to={path(guide.path)}>
                  {guide.name + " alternatives"}
                </Link>
              )}
              {otherGuides.map((g) => (
                <Link key={g.slug} className={link} to={path(g.path)}>
                  {g.name + " alternatives"}
                </Link>
              ))}
              {related.map((p) => (
                <Link key={p.id} className={link} to={path(p.path)}>
                  {p.title.replace(/ benchmarks$/, "")}
                </Link>
              ))}
              <Link className={link} to={path("/apps/store/" + appId + "/")}>
                {pair.app + " in the Store"}
              </Link>
            </nav>
          </section>
          <StoreDisclaimer />
        </GridInner>
      </PageSection>
    </div>
  );
}
