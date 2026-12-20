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
import { EditorLabel } from "./store-editor-label";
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
import {
  checks,
  reportMethod,
  reportTitle,
  type Coverage,
} from "./store-report-shared";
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
function coverageCsv(rows: Report["comparisons"], byApp = false) {
  const csv = [
    [
      "Category",
      "Original",
      byApp ? "Alternative" : "Alternatives",
      "Supported",
      "Partial or via mod",
      "Missing",
      "Unverified",
    ],
    ...rows.flatMap((row) =>
      (byApp ? row.byApp : [{ app: row.alternatives.join(" / "), ...row }]).map(
        (item) => [
          row.category,
          row.name,
          item.app,
          item.supported,
          item.partial,
          item.missing,
          item.unknown,
        ],
      ),
    ),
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
                  <span className="text-5xl tracking-tighter text-emerald-300 light:text-emerald-800 md:text-6xl">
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
            <p className={prose}>
              <strong className={ink}>
                {report.outcomes.covered} {article.outOf} {o.guides}{" "}
                {article.covered}
              </strong>{" "}
              {article.in} {report.outcomes.compromise} {article.compromise}{" "}
              {article.uncertain}
            </p>
            <p className={prose}>{article.denominator}</p>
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
                  <p className="mt-0 mb-3 max-w-[72ch] leading-relaxed">
                    {categoryAdvice[c.id]}
                  </p>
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
                            {x.byApp.map((r) => (
                              <span className="block" key={r.app}>
                                {r.app} · {r.supported}/{checks(r)}
                                {r.unknown > 0 &&
                                  " · " + r.unknown + " " + article.unverified}
                              </span>
                            ))}
                          </span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-4 tabular-nums">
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
            <a
              className="mt-3 flex w-fit items-center gap-2 text-sm hover:underline"
              href={coverageCsv(comparisons, true)}
              download="feature-coverage-by-app-2026-12.csv"
            >
              <IconDownload size={16} />
              {article.downloadApps}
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
                  <figcaption className="mt-2 text-sm">
                    {suffix && label ? (
                      <EditorLabel name={label} compact />
                    ) : (
                      label
                    )}
                  </figcaption>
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
                    "/fieldwork/office/README.md#local-saves-and-exports",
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
          <section className={section} id="desktop-suites">
            <h2 className={heading}>{article.suites}</h2>
            <p className={subdued}>{article.suiteFindings}</p>
            <div className="flex flex-wrap gap-5 underline underline-offset-4">
              <a
                href={evidenceUrl.replace(
                  "/README.md",
                  "/libreoffice/README.md",
                )}
              >
                {article.libre}
              </a>
              <a href={evidenceUrl.replace("/README.md", "/genoffice.md")}>
                {article.gen}
              </a>
            </div>
          </section>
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
              {article.sentiment} {report.pairedGuides} {article.outOf}{" "}
              {o.guides} {article.paired}
            </p>
            <div className="grid gap-8 md:grid-cols-2">
              <Feedback name="Original apps" sample={o.originalFeedback} />
              <Feedback
                name="Open-source alternatives"
                sample={o.alternativeFeedback}
              />
            </div>
            <h3 className="mt-9 mb-2 text-xl font-medium">{article.forums}</h3>
            <p className={"mt-0 max-w-[75ch] leading-relaxed " + subdued}>
              {article.forumScope}
            </p>
            <table className="w-full max-w-3xl table-fixed text-sm tabular-nums sm:text-base">
              <thead>
                <tr>
                  {[
                    article.source,
                    article.originals,
                    article.alternatives,
                  ].map((label) => (
                    <th
                      key={label}
                      scope="col"
                      className="py-3 text-start font-medium"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {o.forums.map((f) => (
                  <tr
                    key={f.label}
                    className="border-t border-[var(--b-border-default)]"
                  >
                    <th className="text-start font-normal" scope="row">
                      {f.label}
                    </th>
                    {[f.original, f.alternative].map((side, i) => (
                      <td key={i} className="py-3">
                        {side.total ? (
                          <>
                            {Math.round((100 * side.positive) / side.total)}%{" "}
                            <span
                              className={
                                "block text-xs sm:inline sm:text-sm " + subdued
                              }
                            >
                              ({fmt(side.positive)}/{fmt(side.total)})
                            </span>
                          </>
                        ) : (
                          article.noData
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className={"mt-4 max-w-[75ch] leading-relaxed " + subdued}>
              {article.photoshop} <span className={ink}>{article.thread}</span>
              {article.sensitivity}
            </p>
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
            <p className={prose}>{reportMethod}</p>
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
    "Both channels preserved the entire mono recording. Each measured 3 dB below the source, so check levels before mixing in dialogue.",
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
const categoryAdvice = {
  creative:
    "Need to hand a design back to a client? Both Figma alternatives opened all 25 files. Check curved text and small details before you send a copy.",
  develop:
    "Zed and Lapce showed the first lines of our large file sooner than VS Code. If you depend on a specific extension, check its availability before switching.",
  media:
    "Choose your delivery format first. FilmCraft exported our tutorial as MOV, but the stock web build failed all three H.264 MP4 attempts.",
  documents:
    "For shared drafts, keep your current editor. Across the Word, Google Docs, Excel and Google Sheets guides, none of the editions we reviewed could replace live coediting.",
  data: "For a CSV handoff, the numbers held up. DBeaver, DataGrip and TablePlus returned the same 20 rows. Check header quoting if another script reads the file.",
  utilities:
    "For a folder you share between computers, distinguish syncing from backup. We watched Syncthing carry deletions to the other device too.",
  communication:
    "Need to send mail today? The MailCraft edition we tried opens a sample inbox. It can’t send a reply from your Outlook account.",
  productivity:
    "Switching calendar apps won’t move your data. Agent-Native Calendar still writes events to Google Calendar. We couldn’t confirm team assignments in Super Productivity.",
};
const article = {
  downloadApps: "Download feature coverage by alternative (CSV)",
  in: "In",
  covered:
    "guides had at least one alternative that covered every task on our list.",
  compromise: "guides, every option had a known gap or needed a workaround.",
  uncertain:
    "For Todoist, we couldn’t confirm team assignments in the Store edition of Super Productivity.",
  denominator:
    "The counts below include only tasks the original app fully supports. Individual guides also show features the alternatives add. Expand a category to see the trade-offs.",
  paired: "guides had enough feedback on both sides.",
  forums: "The result flips between forums",
  forumScope:
    "Hacker News had a higher share of positive reports for alternatives. On Reddit, the originals led. These forums cover different mixes of products and people. The table shows positive reports out of all qualifying reports on each forum.",
  source: "Forum",
  originals: "Original apps",
  alternatives: "Alternatives",
  noData: "No reports",
  photoshop:
    "Even one thread can change the picture. In the Photoshop Reddit sample,",
  exportTitle: "What changed on export?",
  exportIntro:
    "A diagram can look right and a recording can play all the way through. We checked what the next tool actually received.",
  download: "Download feature coverage by comparison (CSV)",
  suites: "What did two more desktop suites preserve?",
  suiteFindings:
    "LibreOffice kept all 160 formulas and their stored results when we saved 20 workbooks without editing them. The 20 documents and 20 decks also kept the content we checked. In a separate command-line test, GenOffice saved one edit in each format. It recalculated the spreadsheet correctly but added an empty paragraph after a Word table. Neither test checked the visual layout in Microsoft Office. These suites are outside the graded totals.",
  libre: "60 LibreOffice results",
  gen: "Three GenOffice edits",
  office: "Would you send the file to a client?",
  officeIntro:
    "All 30 local files passed their content checks. We ran five trials per app with Office for Mac and local Craft web builds on the same M4 Max. The text and numbers held up. Typography was less predictable.",
  attempts:
    "In separate Microsoft 365 web tests, we verified 20 of 33 attempts. We excluded interrupted runs and results we couldn’t confirm. Those exclusions don’t measure app reliability.",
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
    "GridCraft kept all 160 formulas across 20 workbooks. A slide deck changed fonts and a logo lost its curved lettering.",
  coverageLabel: "of feature checks fully supported",
  guides: "comparisons",
  features: "feature checks",
  reports: "community reports",
  howWeCounted: "How we counted",
  categoryTitle: "Which features carry over?",
  partial: "partial ·",
  missing: "missing ·",
  unverified: "unverified",
  eligible: "community reports met the criteria for this chart.",
  criteriaLink: "How we selected reports",
  about: "reports about ",
  noSample:
    "No product met both criteria. We require at least 20 reports outside support forums and no more than half from support forums.",
  feedbackTitle: "What people liked and what went wrong",
  outOf: "of",
  sentiment:
    "reports met our criteria for this chart. The two groups cover different products. Only",
  thread: "one discussion supplied 13 positive reports",
  sensitivity: ". Leave it out and positive reports fall from 61% to 43%.",
  selectionBias:
    "We included products with at least 20 reports outside support forums and no more than half from support forums. We excluded GitHub issues and Super User troubleshooting from the split. Products with more reports carry more weight. These are self-selected accounts, so the counts cannot tell us how satisfied the average user is.",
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
