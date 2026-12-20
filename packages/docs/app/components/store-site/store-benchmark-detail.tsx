import { Link } from "react-router";

import decoder from "../../../scripts/store-evidence/psd-import/compositor/results.json";
import type { benchmarkDetail } from "../../lib/store-benchmark-detail.server";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  benchmarkIndex,
  benchmarkMethodology,
  benchmarkPairs,
} from "./benchmark-pages";
import { alternatives, alternativesPath } from "./store-alternatives-data";
import { fileResult } from "./store-benchmark-compatibility";
import {
  benchmarkFields,
  defaults,
  display,
  fitScore,
} from "./store-benchmark-ranking";
import { CodingComparison } from "./store-coding-comparison";
import { storeApps } from "./store-content";
import { DesignBenchmark } from "./store-design-benchmark";
import { Development } from "./store-development-chart";
import { DiagramPerformance } from "./store-diagram-timing";
import { EditorTiming, ImportTiming, PhotoTiming } from "./store-editor-timing";
import { ExtensionCatalog } from "./store-extension-catalog";
import { FieldFeedback, WorkflowTrial } from "./store-fieldwork";
import { PsdFidelity } from "./store-file-fidelity";
import { OfficeFiles } from "./store-office-files";
import { StoreDisclaimer } from "./store-parts";
import { FeatureReport } from "./store-photo-report";
import { evidenceUrl } from "./store-photo-report-data";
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
  catalog: "Extension availability",
  explanation:
    "Only scores out of 100 count toward the overall grade. We leave out ungraded measures and show individual task times where available.",
  screens: "Interfaces",
  credit: "Publisher screenshot",
  decoder: "PSD compatibility",
  decoded: "files decoded",
  limit:
    "We timed the Swift decoder alone, with each file already in memory. The summary shows the median of five-run medians for the 23 files it read. It rejected three 32-bit files. We didn’t test how the app displayed or edited the other files, so decoding doesn’t count toward the compatibility score.",
  source: "Decoder results",
  related: "Related benchmarks",
};

function Decoder() {
  return (
    <section id="performance" className={section}>
      <h2 className={heading}>{copy.decoder}</h2>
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
      <p className={muted}>
        {copy.limit}{" "}
        <a
          className={link}
          href={evidenceUrl.replace(
            "/README.md",
            "/psd-import/compositor/README.md",
          )}
        >
          {copy.source}
        </a>
      </p>
    </section>
  );
}

function Score({ value, overall }: { value: number | null; overall: boolean }) {
  if (value === null)
    return <dd className="m-0 text-3xl text-[var(--b-text-secondary)]">—</dd>;
  const score = Number(display(value));
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 50 ? "C" : "D";
  const tone =
    score >= 75
      ? "text-emerald-300 light:text-emerald-800"
      : score >= 50
        ? "text-amber-200 light:text-amber-800"
        : "text-rose-300 light:text-rose-800";
  return (
    <dd
      className={
        "m-0 text-3xl tracking-tight tabular-nums " +
        tone +
        (overall ? " font-semibold" : "")
      }
    >
      {display(value)}
      {overall && <span className="ms-2 text-lg">{grade}</span>}
    </dd>
  );
}

function PairResults({
  detail,
}: {
  detail: Extract<Detail, { kind: "pair" }>;
}) {
  const { row, grid, images, trial, feedback } = detail;
  const guide = alternatives.find((g) => g.slug === row.slug);
  const score = fitScore(
    { ...row, compatibility: fileResult(row.app) },
    defaults,
  );
  const path = useStorePath();
  const icon = storeApps.find((app) => app.id === row.id);
  return (
    <>
      <section className="space-y-4">
        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-5 border-y border-[var(--b-border-subtle)] py-6 sm:grid-cols-3 xl:grid-cols-6">
          {[copy.score, ...benchmarkFields].map((label, i) => (
            <div key={label} className="flex flex-col justify-between gap-2">
              <dt className={muted}>
                {i === 3
                  ? (row.reading?.task ?? trial?.metric ?? label)
                  : i === 2 && row.id === "code-server"
                    ? copy.catalog
                    : label}
              </dt>
              {i === 3 && row.reading ? (
                <dd className="m-0 whitespace-nowrap text-2xl tracking-tight tabular-nums">
                  <a
                    className="underline-offset-4 hover:underline"
                    href="#performance"
                  >
                    {row.reading.time}
                  </a>
                </dd>
              ) : (
                <Score
                  value={i === 0 ? score.score : (score.values[i - 1] ?? null)}
                  overall={i === 0}
                />
              )}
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
      {row.id === "photocraft" && <PhotoTiming />}
      {row.slug === "miro" && <DiagramPerformance app={row.app} />}
      {row.slug === "vs-code" && <EditorTiming app={row.app} />}
      {row.slug === "figma" && <ImportTiming app={row.app} />}
      {trial && <WorkflowTrial names={grid.apps} trial={trial} />}
      <FeatureReport
        slug={row.slug}
        guide={guide}
        grid={grid}
        showIntro={false}
      />
      {row.id === "photocraft" && <PsdFidelity study />}
      {row.id === "code-server" && <ExtensionCatalog />}
      {row.slug === "figma" && <DesignBenchmark editor={row.app} />}
      {row.id === "compositor" && <Decoder />}
      {row.category === "office" && <OfficeFiles slug={row.slug} />}
      {images.length > 0 && (
        <section className="flex flex-col gap-5">
          <h2 className={heading}>{copy.screens}</h2>
          <div className="grid gap-6 md:grid-cols-2">
            {images.map(({ name, src, caption, alt, source }) => (
              <figure key={name} className="m-0 min-w-0">
                <a href={src} className="block cursor-zoom-in">
                  <img
                    src={src}
                    alt={alt}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[16/10] w-full rounded-xl bg-[var(--b-border-subtle)] object-contain"
                  />
                </a>
                <figcaption className="mt-3 space-y-1">
                  <span className="inline-flex items-center gap-2 font-medium">
                    {name === row.app && icon ? (
                      <AppIcon app={icon} size={22} />
                    ) : (
                      <img
                        src={"/store-preview/brands/" + row.slug + ".png"}
                        alt=""
                        width={22}
                        height={22}
                        loading="lazy"
                        decoding="async"
                        className="size-[22px] rounded"
                      />
                    )}
                    {name}
                  </span>
                  <span className={"block " + muted}>
                    {caption}{" "}
                    {source && (
                      <a href={source} className={link}>
                        {copy.credit}
                      </a>
                    )}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      {feedback.length > 0 && <FieldFeedback feedback={feedback} />}
      <Development names={[row.app]} />
    </>
  );
}

export function StoreBenchmarkDetail({ detail }: { detail: Detail }) {
  const path = useStorePath();
  const { pair } = detail;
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
          <header className="flex flex-col gap-5">
            <h1 className="m-0 text-balance text-[clamp(2.15rem,4.6vw,4.25rem)] leading-[1.05] font-medium tracking-[-0.045em]">
              {pair.title}
            </h1>
            <nav className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
              <Link className={link} to={path(benchmarkIndex.path)}>
                {copy.rankings}
              </Link>
              {detail.kind === "pair" && (
                <Link
                  className={link}
                  to={path(alternativesPath + pair.slug + "/")}
                >
                  {pair.original + " alternatives"}
                </Link>
              )}
            </nav>
          </header>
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
            <nav className="flex flex-wrap gap-x-6 gap-y-3">
              <Link className={link} to={path(benchmarkIndex.path)}>
                {copy.rankings}
              </Link>
              <Link className={link} to={path(benchmarkMethodology.path)}>
                {copy.scoring}
              </Link>
              {related.map((p) => (
                <Link key={p.id} className={link} to={path(p.path)}>
                  {p.title}
                </Link>
              ))}
            </nav>
          </section>
          <StoreDisclaimer />
        </GridInner>
      </PageSection>
    </div>
  );
}
