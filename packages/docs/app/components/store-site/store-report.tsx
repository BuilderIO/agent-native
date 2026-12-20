import {
  IconDownload,
  IconArrowLeft,
  IconArrowRight,
  IconChevronDown,
} from "@tabler/icons-react";
import { Link } from "react-router";

import type { storeReport } from "../../lib/store-report.server";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { alternativesPath } from "./store-alternatives-data";
import { OfficeFiles } from "./store-office-files";
import { StoreDisclaimer } from "./store-parts";
import { evidenceUrl } from "./store-photo-report-data";
import {
  Chapter,
  chapters,
  chapterLabel,
  reportHeading as heading,
} from "./store-report-chapters";
import { ReportInterfaces } from "./store-report-interfaces";
import { ReportPerformance } from "./store-report-performance";
import { checks, reportTitle, type Coverage } from "./store-report-shared";
import { useStorePath } from "./store-site-flag";

type Report = ReturnType<typeof storeReport>;
const bands = [
  ["supported", "Supported", "bg-emerald-300", "fill-emerald-300"],
  ["partial", "Partial or via mod", "bg-amber-200", "fill-amber-200"],
  ["missing", "Missing", "bg-rose-300", "fill-rose-300"],
  ["unknown", "Unverified", "bg-neutral-600", "fill-neutral-600"],
] as const;
const subdued = "text-[var(--b-text-secondary)]";
const prose = "my-4 max-w-[75ch] text-lg leading-relaxed " + subdued;
const section = "scroll-mt-24 border-t border-[var(--b-border-default)] pt-9";
const ink = "text-[var(--b-text-primary)]";
const fmt = (n: number) => n.toLocaleString("en-US");
function coverageCsv(rows: Report["comparisons"]) {
  const csv = [
    [
      "Category",
      "Original",
      "Alternatives",
      "Supported",
      "Partial or via mod",
      "Missing",
      "Unverified",
    ],
    ...rows.map((row) => [
      row.category,
      row.name,
      row.alternatives.join(" / "),
      row.supported,
      row.partial,
      row.missing,
      row.unknown,
    ]),
  ]
    .map((row) =>
      row
        .map((value) => '"' + String(value).replaceAll('"', '""') + '"')
        .join(","),
    )
    .join("\r\n");
  return "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
}

function Bar({ row }: { row: Coverage }) {
  return (
    <span className="flex h-3 gap-px overflow-hidden rounded-sm" aria-hidden>
      {bands.map(
        ([key, , color]) =>
          row[key] > 0 && (
            <span className={color} key={key} style={{ flex: row[key] }} />
          ),
      )}
    </span>
  );
}
function includedReports(row: Report["overall"]) {
  return [row.originalFeedback, row.alternativeFeedback].reduce(
    (n, group) => n + group.positive + group.negative + group.mixed,
    0,
  );
}

function Feedback({
  name,
  sample,
}: {
  name: string;
  sample: Report["overall"]["originalFeedback"];
}) {
  const values = [sample.positive, sample.mixed, sample.negative];
  const total = values.reduce((a, b) => a + b, 0);
  return (
    <div className="min-w-0">
      <h3 className="mb-1 text-xl font-medium">{name}</h3>
      {sample.products === 0 ? (
        <p className={subdued}>{article.noSample}</p>
      ) : (
        <>
          <div className={subdued}>
            {fmt(total)}{" "}
            {sample.products === 1
              ? article.about + sample.soleProduct
              : article.reportsAcross +
                " " +
                sample.products +
                " " +
                article.products}
          </div>
          <div
            className="my-4 flex h-4 overflow-hidden rounded-sm gap-px"
            aria-hidden
          >
            {values.map((n, i) => (
              <span key={i} className={bands[i]?.[2]} style={{ flex: n }} />
            ))}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {["Positive", "Mixed", "Negative"].map((label, i) => (
              <span key={label} className="inline-flex items-center gap-2">
                <span className={"size-2 rounded-sm " + bands[i]?.[2]} />
                {label} {Math.round((100 * (values[i] ?? 0)) / total)}% (
                {values[i]})
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
export function StoreReport({ report }: { report: Report }) {
  const path = useStorePath();
  const { overall: o, categories, comparisons } = report;
  const total = checks(o);
  const included = includedReports(o);
  const columns = 30;
  const marks = bands.flatMap(([key, , , color]) =>
    Array<string>(o[key]).fill(color),
  );
  return (
    <div
      className={
        "builder-brand-tokens font-[family-name:var(--b-font-sans)] " + ink
      }
    >
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className="flex flex-col gap-14 px-[var(--b-hero-px)] py-12 md:gap-20">
          <header>
            <Link
              to={path(alternativesPath)}
              className="inline-flex items-center gap-2 text-sm"
            >
              <IconArrowLeft size={16} />
              {article.openSourceAlternatives}{" "}
            </Link>
            <div
              className={
                "mt-9 flex justify-between border-y border-[var(--b-border-default)] py-4 " +
                chapterLabel
              }
            >
              <span>{article.softwareReport}</span>
              <span>{article.december}</span>
            </div>
            <div className="grid items-center gap-9 py-10 md:grid-cols-2 md:gap-14 md:py-10">
              <div>
                <h1 className="m-0 max-w-[14ch] text-balance text-[clamp(2.75rem,5.4vw,5.25rem)] font-medium leading-[1.02] tracking-[-0.055em]">
                  {reportTitle}
                </h1>
                <p
                  className={
                    "mt-6 mb-0 max-w-[46ch] text-lg leading-relaxed " + subdued
                  }
                >
                  {article.lead}{" "}
                  <strong className={"font-medium " + ink}>
                    {article.leadEmphasis}
                  </strong>{" "}
                  {article.example}
                </p>
              </div>
              <figure className="m-0 min-w-0">
                <div className="mb-5 flex items-baseline gap-3">
                  <span className="text-5xl tracking-tighter text-emerald-300 md:text-6xl">
                    {Math.round((o.supported * 100) / total)}%
                  </span>
                  <span className="max-w-[18ch] leading-tight">
                    {article.coverageLabel}
                  </span>
                </div>
                <svg
                  aria-hidden="true"
                  className="block w-full"
                  viewBox={`0 0 ${columns * 10} ${Math.ceil(total / columns) * 10}`}
                >
                  {marks.map((color, i) => (
                    <rect
                      key={i}
                      className={color}
                      x={(i % columns) * 10}
                      y={Math.floor(i / columns) * 10}
                      width="7.6"
                      height="7.6"
                      rx="1.4"
                    />
                  ))}
                </svg>
                <figcaption className="mt-4 grid grid-cols-2 gap-x-5 gap-y-2 text-sm">
                  {bands.map(([key, label, color]) => (
                    <span key={key} className="flex items-center gap-2">
                      <span className={"size-2 shrink-0 rounded-sm " + color} />
                      <span className={subdued}>{label}</span>
                      <span className="ms-auto tabular-nums">{o[key]}</span>
                    </span>
                  ))}
                </figcaption>
              </figure>
            </div>
            <div className="grid grid-cols-3 gap-3 border-y border-[var(--b-border-default)] py-6">
              {[
                [fmt(o.guides), article.guides],
                [fmt(total), article.features],
                [fmt(o.reports), article.reports],
              ].map(([n, label]) => (
                <div
                  key={label}
                  className="grid gap-1 md:flex md:items-baseline md:gap-3"
                >
                  <span className="text-3xl tracking-tight md:text-4xl">
                    {n}
                  </span>
                  <span className={"text-sm md:text-base " + subdued}>
                    {label}
                  </span>
                </div>
              ))}
            </div>
            <nav className="mt-6 grid grid-cols-2 gap-x-3 gap-y-4 text-sm sm:grid-cols-3 lg:flex lg:justify-between">
              {Object.entries(chapters).map(([id, label], i) => (
                <a
                  key={id}
                  href={"#" + id}
                  className="flex items-baseline gap-2 hover:underline"
                >
                  <span className={chapterLabel}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {label}
                </a>
              ))}
            </nav>
          </header>
          <section id="features" className={section}>
            <Chapter id="features" />
            <h2 className={heading}>{article.categoryTitle}</h2>
            <p className={prose}>{article.creative} </p>
            <p className={prose}>{article.smallSamples}</p>
            <div
              className={
                "flex flex-wrap gap-x-5 gap-y-2 py-3 text-sm " + subdued
              }
            >
              {bands.map(([, label, color]) => (
                <span key={label} className="inline-flex items-center gap-2">
                  <span className={"size-2 rounded-sm " + color} />
                  {label}
                </span>
              ))}
              <a href="#method" className="underline underline-offset-4">
                {article.howWeCounted}
              </a>
            </div>
            {categories
              .filter((c) => c.guides)
              .map((c) => (
                <details
                  key={c.name}
                  className="group border-b border-[var(--b-border-subtle)]"
                >
                  <summary className="grid cursor-pointer list-none grid-cols-[1fr_auto_auto] items-center gap-x-4 gap-y-3 py-5 md:grid-cols-[15rem_1fr_6rem_auto] [&::-webkit-details-marker]:hidden">
                    <span>{c.name}</span>
                    <span className="col-span-3 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1">
                      <Bar row={c} />
                    </span>
                    <span className="text-end tabular-nums">
                      {c.supported} / {checks(c)}
                    </span>
                    <IconChevronDown
                      size={18}
                      className="group-open:rotate-180"
                    />
                  </summary>
                  <div className={"pb-4 text-sm " + subdued}>
                    {c.partial} {article.partial} {c.missing} {article.missing}{" "}
                    {c.unknown} {article.unverified}
                  </div>
                  <p className={"mb-4 text-sm " + subdued}>
                    {fmt(includedReports(c))} {article.outOf} {fmt(c.reports)}{" "}
                    {article.eligible}{" "}
                    <a
                      href="#feedback"
                      className="underline underline-offset-4"
                    >
                      {article.criteriaLink}
                    </a>
                  </p>
                  <div className="grid gap-4 md:grid-cols-2 mb-6">
                    <Feedback
                      name="Original apps"
                      sample={c.originalFeedback}
                    />
                    <Feedback
                      name="Open-source alternatives"
                      sample={c.alternativeFeedback}
                    />
                  </div>
                  {comparisons
                    .filter((x) => x.category === c.name)
                    .map((x) => (
                      <Link
                        key={x.slug}
                        to={path(alternativesPath + x.slug + "/")}
                        className="flex items-center justify-between gap-4 border-t border-[var(--b-border-subtle)] py-4 hover:underline"
                      >
                        <span className="min-w-0">
                          {x.name}
                          <span className={"block text-sm " + subdued}>
                            {x.alternatives.join(", ")}
                          </span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-4 tabular-nums">
                          {x.supported} / {checks(x)}
                          <IconArrowRight size={18} />
                        </span>
                      </Link>
                    ))}
                </details>
              ))}
            <a
              className="mt-6 inline-flex items-center gap-2 text-sm hover:underline"
              href={coverageCsv(comparisons)}
              download="feature-coverage-2026-12.csv"
            >
              <IconDownload size={16} />
              {article.download}
            </a>
          </section>
          <ReportInterfaces />
          <section id="file-compatibility" className={section}>
            <Chapter id="file-compatibility" />
            <h2 className={heading}>{article.fileTitle}</h2>
            <p className={prose}>{article.fileStory}</p>
            <div className="grid grid-cols-3 gap-3 md:gap-6 my-6">
              {[
                ["Embedded preview", ""],
                ["FigCraft", "-FigCraft-matched"],
                ["OpenPencil", "-OpenPencil-matched"],
              ].map(([label, suffix]) => (
                <figure className="m-0 min-w-0" key={label}>
                  <img
                    className="w-full rounded-lg"
                    width={400}
                    height={400}
                    loading="lazy"
                    decoding="async"
                    src={
                      "/store-preview/samples/fig-files/open-pencil-circle-text" +
                      suffix +
                      ".png"
                    }
                    alt={label}
                  />
                  <figcaption className="mt-2 text-sm">{label}</figcaption>
                </figure>
              ))}
            </div>
            <Link
              className="underline underline-offset-4"
              to={path(alternativesPath + "figma/") + "#file-compatibility"}
            >
              {article.fileSource}
            </Link>
            <div className="mt-12 grid items-start gap-7 md:grid-cols-[2fr_3fr]">
              <div>
                <h3 className="m-0 text-2xl font-medium tracking-tight">
                  {article.office}
                </h3>
                <p className={"my-4 leading-relaxed " + subdued}>
                  {article.officeIntro}
                </p>
                <a
                  className="text-sm underline underline-offset-4"
                  href={evidenceUrl.replace(
                    "/README.md",
                    "/fieldwork/office/README.md#microsoft-365-for-the-web",
                  )}
                >
                  {article.officeData}
                </a>
                <p className={"mt-3 text-sm leading-relaxed " + subdued}>
                  {article.attempts}
                </p>
              </div>
              <div>
                {office.map(([slug, format, apps, outcome]) => (
                  <Link
                    key={slug}
                    to={path(alternativesPath + slug + "/") + "#performance"}
                    className="group grid grid-cols-[3.6rem_1fr_auto] items-baseline gap-3 border-t border-[var(--b-border-default)] py-4"
                  >
                    <span className={chapterLabel}>{format}</span>
                    <div>
                      <span className="font-medium group-hover:underline">
                        {apps}
                      </span>
                      <p className={"mt-1 mb-0 leading-relaxed " + subdued}>
                        {outcome}
                      </p>
                    </div>
                    <IconArrowRight size={16} />
                  </Link>
                ))}
              </div>
            </div>
          </section>
          <OfficeFiles />
          <section className={section} id="export-checks">
            <h2 className={heading}>{article.exportTitle}</h2>
            <p className={prose}>{article.exportIntro}</p>
            {exportChecks.map(([slug, app, finding]) => (
              <Link
                key={slug}
                className="group grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 border-t border-[var(--b-border-default)] py-4 sm:grid-cols-[9rem_1fr_auto]"
                to={path(alternativesPath + slug + "/") + "#performance"}
              >
                <span className="font-medium group-hover:underline">{app}</span>
                <span
                  className={
                    "col-span-2 leading-relaxed sm:col-span-1 " + subdued
                  }
                >
                  {finding}
                </span>
                <IconArrowRight
                  aria-hidden
                  size={16}
                  className="col-start-2 row-start-1 sm:col-start-3"
                />
              </Link>
            ))}
          </section>
          <ReportPerformance csvExports={report.csvExports} />
          <section id="feedback" className={section}>
            <Chapter id="feedback" />
            <h2 className={heading}>{article.feedbackTitle}</h2>
            <p className={prose}>
              {fmt(included)} {article.outOf} {fmt(o.reports)}{" "}
              {article.sentiment} <span className={ink}>{article.thread}</span>
              {article.sensitivity}{" "}
            </p>
            <div className="grid gap-8 md:grid-cols-2">
              <Feedback name="Original apps" sample={o.originalFeedback} />
              <Feedback
                name="Open-source alternatives"
                sample={o.alternativeFeedback}
              />
            </div>
            <p
              className={"mt-6 max-w-[78ch] text-sm leading-relaxed " + subdued}
            >
              {article.selectionBias}{" "}
              <Link
                className="underline"
                to={path(alternativesPath + "photoshop/") + "#reports"}
              >
                {article.sampleLink}{" "}
              </Link>
            </p>
          </section>
          <aside className="rounded-xl border border-[var(--b-border-default)] bg-[var(--b-bg-raised)] p-6 md:p-10">
            <h2 className={heading}>{article.conclusionTitle}</h2>
            <p className={prose}>
              {article.test} <span className={ink}>{article.handoff} </span>{" "}
              {article.finalExport}{" "}
            </p>
            <Link
              className="inline-flex items-center gap-2"
              to={path(alternativesPath)}
            >
              {article.findYourApp} <IconArrowRight size={17} />
            </Link>
          </aside>
          <section id="method" className={section}>
            <Chapter id="method" />
            <h2 className={heading}>{article.howWeCounted}</h2>
            <p className={prose}>{article.disclosure} </p>
            <p className={prose}>{article.criteria} </p>
            <p className={prose}>
              {article.weCounted} {fmt(o.reports)} {article.selection}{" "}
            </p>
            <a href={evidenceUrl} className="underline underline-offset-4">
              {article.sources}{" "}
            </a>
          </section>
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}

// English editorial edition, served only on the English report route.
const exportChecks = [
  [
    "dbdiagram-io",
    "drawDB",
    "SQLite rejected a book without a matching author. The relationship worked, but the export dropped both text field lengths.",
  ],
  [
    "ableton-live",
    "openDAW",
    "The entire eight-second recording survived. A loop made from the exported WAV would include an extra 245 ms of silence at the end.",
  ],
  [
    "audition",
    "SoundCraft",
    "The same recording came back 3 dB quieter in our stereo mix. We couldn’t isolate which mixer setting caused the change.",
  ],
] as const;
const office = [
  [
    "word",
    "DOCX",
    "Word and WordCraft",
    "All seven paragraphs survived the heading change. WordCraft warned about a missing font.",
  ],
  [
    "excel",
    "XLSX",
    "Excel and GridCraft",
    "Both kept all eight formulas. Adding ten to one cell raised the annual total from 478 to 488.",
  ],
  [
    "powerpoint",
    "PDF",
    "PowerPoint and DeckCraft",
    "Both exported three slides in order with all six lines of text. DeckCraft substituted a font.",
  ],
] as const;
const article = {
  exportTitle: "What changed on export?",
  exportIntro:
    "A diagram can look right and a recording can play all the way through. We checked what the next tool actually received.",
  download: "Download feature coverage by comparison (CSV)",
  office: "Would you send the file to a client?",
  officeIntro:
    "We checked four exports per editor for each file type. The text and numbers held up. Typography was less predictable.",
  attempts:
    "Across five Microsoft tasks, we verified 20 of 33 attempts. We excluded interrupted runs and results we couldn’t confirm. Those exclusions don’t measure app reliability.",
  officeData: "Office files and trial results",
  fileTitle: "The file opened. The lettering moved.",
  fileStory:
    "FigCraft and OpenPencil both opened all 25 Figma files. We could compare 21 against the preview stored inside the file. In this logo, FigCraft straightened the curved lettering. An import check alone would have missed it.",
  fileSource: "See the pixel differences and download the original files",
  reportsAcross: "reports across",
  products: "products",
  openSourceAlternatives: "Open-source alternatives",
  softwareReport: "Software report",
  december: "December 2026",
  lead: "An open-source alternative can handle the work and still",
  leadEmphasis: "change what you deliver.",
  example:
    "In our tests, GridCraft kept all eight Excel formulas. A slide deck changed fonts and a logo lost its curved lettering.",
  coverageLabel: "of feature checks fully supported",
  guides: "comparisons",
  features: "feature checks",
  reports: "community reports",
  howWeCounted: "How we counted",
  categoryTitle: "Which features carry over?",
  creative:
    "Creative tools fully supported 100 of 144 checks. Another 23 needed a mod or covered only part of the task. A drawing app can handle the sketch you made in Miro and still leave you without a way to run a team vote.",
  smallSamples:
    "The smaller samples deserve a closer look. Productivity tools covered 11 of 12 checks, but that tells us much less about the whole category. Each comparison counts only tasks the original app fully supports. Expand a row to see the apps and results.",
  partial: "partial ·",
  missing: "missing ·",
  unverified: "unverified",
  eligible: "community reports met the criteria for this chart.",
  criteriaLink: "How we selected reports",
  about: "reports about ",
  noSample:
    "No product met both criteria. We require at least 20 reports per product, with at least half from outside GitHub issues.",
  feedbackTitle: "What people liked and what went wrong",
  outOf: "of",
  sentiment:
    "reports met our criteria for this chart. Half the reports about alternatives were positive, compared with 44% for the original apps. The mix of discussions matters. In the Photoshop Reddit sample,",
  thread: "one discussion supplied 13 positive reports",
  sensitivity: ". Leave it out and positive reports fall from 61% to 43%.",
  selectionBias:
    "We included products with at least 20 reports and at least half from outside GitHub issues. Products with more reports carry more weight. These are self-selected accounts, so the counts cannot tell us how satisfied the average user is.",
  sampleLink: "Explore the Photoshop sample",
  conclusionTitle: "Try a round trip before switching",
  test: "Take a copy of a project you finished last week. Make the change a client would actually ask for, then have a teammate reopen it in the original app.",
  handoff: "Can they edit the headline, move the mask or change the formula?",
  finalExport:
    "If all you deliver is a finished image or PDF, you can skip that last step and compare the exports instead.",
  findYourApp: "Find your app",
  disclosure:
    "Agent-Native distributes many of the alternatives here. We selected tools from our Store and paired them with products people use for similar work. Some are specialized tools. We make no claim that this sample represents all open-source software.",
  criteria:
    "Each square on the cover represents one feature check. We included a task when the original product supported it. A guide with three alternatives contributes three checks per eligible task. A feature available only through a mod counts as partial. Sources include product documentation and hands-on tests, labeled in each guide. The percentage describes the tasks we chose. It cannot predict how much of your work will transfer.",
  weCounted: "We counted",
  selection:
    "reports across the collection, including issue trackers. We used one sample per product and kept the dedicated study when samples overlapped. The same 62 Mermaid reports appear in both Creative tools and Data and diagrams. We counted them once overall. We timed specific tasks and kept different workflows separate.",
  sources: "Test files, methods and source data",
};
