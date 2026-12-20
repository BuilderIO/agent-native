import {
  IconArrowLeft,
  IconArrowRight,
  IconChevronDown,
} from "@tabler/icons-react";
import { Link } from "react-router";

import type { storeReport } from "../../lib/store-report.server";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { alternativesPath } from "./store-alternatives-data";
import { StoreDisclaimer } from "./store-parts";
import { evidenceUrl } from "./store-photo-report-data";
import { ReportInterfaces } from "./store-report-interfaces";
import { ReportPerformance } from "./store-report-performance";
import { useStorePath } from "./store-site-flag";

type Report = ReturnType<typeof storeReport>;
type Coverage = Pick<
  Report["overall"],
  "supported" | "partial" | "missing" | "unknown"
>;
const bands = [
  ["supported", "Supported", "bg-emerald-300"],
  ["partial", "Partial or via mod", "bg-amber-200"],
  ["missing", "Missing", "bg-rose-300"],
  ["unknown", "Unverified", "bg-neutral-600"],
] as const;
const subdued = "text-[var(--b-text-secondary)]";
const prose = "my-4 max-w-[75ch] text-lg leading-relaxed " + subdued;
const section = "scroll-mt-24 border-t border-[var(--b-border-default)] pt-9";
const heading =
  "m-0 text-balance text-3xl md:text-4xl font-medium tracking-tight";
const ink = "text-[var(--b-text-primary)]";
const fmt = (n: number) => n.toLocaleString("en-US");
export function checks(row: Coverage) {
  return row.supported + row.partial + row.missing + row.unknown;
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
      <div className={subdued}>
        {fmt(total)} {article.reportsAcross} {sample.products}{" "}
        {article.products}{" "}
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
            {label} {values[i]}
          </span>
        ))}
      </div>
    </div>
  );
}
export const reportPath = "/apps/alternatives/report/";
export const reportTitle = "Can open source replace your apps?";
export const reportDescription =
  "We compared open-source alternatives with the apps they aim to replace. See which features carry over, how real files export and where switching gets difficult.";
export function StoreReport({ report }: { report: Report }) {
  const path = useStorePath();
  const { overall: o, categories, comparisons } = report;
  const total = checks(o);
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
            <div className="mt-12 flex flex-wrap items-center gap-3 text-sm text-emerald-200">
              {article.softwareReport} <span aria-hidden>·</span>{" "}
              {article.december}{" "}
            </div>
            <h1 className="my-5 max-w-[16ch] text-balance text-[clamp(2.6rem,6vw,5.6rem)] font-medium leading-[1.02] tracking-[-0.055em]">
              {reportTitle}
            </h1>
            <p className={prose}>
              {article.lead}{" "}
              <span className={ink}>{article.leadEmphasis} </span>{" "}
              {article.example}{" "}
            </p>
            <div className="mt-9 grid gap-6 rounded-2xl border border-[var(--b-border-default)] bg-[var(--b-bg-raised)] p-6 md:grid-cols-[1fr_2fr] md:items-center md:p-9">
              <div>
                <div className="text-6xl tracking-tighter text-emerald-200 md:text-8xl">
                  {Math.round((o.supported * 100) / total)}%
                </div>
                <div className="mt-2 text-base">{article.coverageLabel} </div>
              </div>
              <div>
                <Bar row={o} />
                <div className="my-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {bands.map(([key, label, color]) => (
                    <div key={key}>
                      <div className="text-2xl tabular-nums">{o[key]}</div>
                      <span
                        className={
                          "inline-flex items-center gap-1.5 text-sm " + subdued
                        }
                      >
                        <span
                          className={"size-2 shrink-0 rounded-sm " + color}
                        />
                        {label}
                      </span>
                    </div>
                  ))}
                </div>
                <div className={"text-sm leading-relaxed " + subdued}>
                  {total} {article.checksAcross} {o.guides}{" "}
                  {article.coverageScope}{" "}
                  <a href="#method" className="underline underline-offset-4">
                    {article.howWeCounted}{" "}
                  </a>
                </div>
              </div>
            </div>
            <nav className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-sm">
              {[
                ["features", "Features"],
                ["interfaces", "Interfaces"],
                ["file-compatibility", "File imports"],
                ["performance", "Performance"],
                ["feedback", "User feedback"],
                ["method", "Methods"],
              ].map(([id, label]) => (
                <a key={id} href={"#" + id} className="hover:underline">
                  {label}
                </a>
              ))}
            </nav>
          </header>
          <section id="features" className={section}>
            <h2 className={heading}>{article.categoryTitle}</h2>
            <p className={prose}>{article.creative} </p>
            <p className={prose}>{article.smallSamples}</p>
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
                    {c.unknown} {article.unverified} {fmt(c.reports)}{" "}
                    {article.communityReports}{" "}
                  </div>
                  <div className="grid gap-4 md:grid-cols-2 mb-6">
                    {c.originalFeedback.products > 0 && (
                      <Feedback
                        name="Original apps"
                        sample={c.originalFeedback}
                      />
                    )}
                    {c.alternativeFeedback.products > 0 && (
                      <Feedback
                        name="Open-source alternatives"
                        sample={c.alternativeFeedback}
                      />
                    )}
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
          </section>
          <ReportInterfaces />
          <section id="file-compatibility" className={section}>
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
          </section>
          <ReportPerformance />
          <section id="feedback" className={section}>
            <h2 className={heading}>{article.feedbackTitle}</h2>
            <p className={prose}>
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
          <section className={section}>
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
          </section>
          <section id="method" className={section}>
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
const article = {
  fileTitle: "The file opened. The lettering moved.",
  fileStory:
    "FigCraft and OpenPencil both opened all 25 Figma files. We could compare 21 against the preview stored inside the file. In this logo, FigCraft straightened the curved lettering. An import check alone would have missed it.",
  fileSource: "See the pixel differences and download the original files",
  reportsAcross: "reports across",
  products: "products",
  openSourceAlternatives: "Open-source alternatives",
  softwareReport: "Software report",
  december: "December 2026",
  lead: "For an individual project, switching can be surprisingly easy. For a team, the real test is",
  leadEmphasis: "whether the next person can keep editing.",
  example:
    "We compared the features, file handling and speed of the tools you might switch to.",
  coverageLabel: "of feature checks fully supported",
  checksAcross: "checks across",
  coverageScope:
    "comparisons. We counted each alternative separately and kept unknowns in the denominator.",
  howWeCounted: "How we counted",
  categoryTitle: "What carries over in your category?",
  creative:
    "Creative tools covered 99 of 144 checks. Another 22 worked only in part. A drawing app can handle the sketch you made in Miro and still leave you without a way to run a team vote.",
  smallSamples:
    "The smaller samples deserve a closer look. Productivity tools covered 11 of 12 checks, but that tells us much less about the whole category. Expand a row to see exactly which apps we included.",
  partial: "partial ·",
  missing: "missing ·",
  unverified: "unverified ·",
  communityReports: "community reports",
  feedbackTitle: "What people liked and what went wrong",
  sentiment:
    "The two groups drew a similar mix of praise and criticism. Which conversations we found mattered more than the small gap between them. In the Photoshop Reddit sample,",
  thread: "one discussion supplied 13 positive reports",
  sensitivity: ". Leave it out and positive reports fall from 61% to 43%.",
  selectionBias:
    "We excluded products where every report came from an issue tracker. Products with more reports carry more weight. These are self-selected accounts, so the counts cannot tell us how satisfied the average user is.",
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
    "We included a task when the original product supported it. A guide with three alternatives contributes three checks per eligible task. A feature available only through a mod counts as partial. Sources include product documentation and hands-on tests, labeled in each guide. The percentage describes the tasks we chose. It cannot predict how much of your work will transfer.",
  weCounted: "We counted",
  selection:
    "reports across the collection, including issue trackers. We used one sample per product and kept the dedicated study when samples overlapped. Products can appear in multiple categories, so category totals can overlap. We timed specific tasks and kept different workflows separate.",
  sources: "Test files, methods and source data",
};
