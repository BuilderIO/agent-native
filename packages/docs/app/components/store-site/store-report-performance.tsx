import { IconArrowUpRight } from "@tabler/icons-react";
import { Link } from "react-router";

import exportsData from "../../../scripts/store-evidence/figexports/chart-input.json";
import photo from "../../../scripts/store-evidence/psd-import/workflow/summary.json";
import type { storeReport } from "../../lib/store-report.server";
import { alternativesPath } from "./store-alternatives-data";
import { DataDate } from "./store-data-date";
import { EditorOpen } from "./store-editor-open";
import { medianMs } from "./store-fieldwork";
import { Highlights } from "./store-highlights";
import { evidenceUrl } from "./store-photo-report-data";
import { Chapter, reportHeading } from "./store-report-chapters";
import { useStorePath } from "./store-site-flag";

type Timing = { medianMs: number; minMs: number; maxMs: number };
type Series = Timing & { app: string; color: string };
const editors = [
  ["Figma", "text-sky-300 light:text-sky-800"],
  ["FigCraft", "text-violet-300 light:text-violet-800"],
  ["OpenPencil", "text-amber-200 light:text-amber-800"],
] as const;
const exportsByFormat = ["PNG", "SVG", "PDF", "JPEG"].map((task) => ({
  task,
  results: editors.map(([app, color]) => {
    const timing = exportsData.series.find(
      (row) => row.app === app && row.format === task,
    );
    if (!timing) throw new Error(`Missing ${app} ${task} export`);
    return { ...timing, color };
  }),
}));

// Editorial copy for the English report.
const copy = {
  heading: "How long do everyday edits take?", // i18n-ignore: English research article.
  guide:
    "In the design and database charts, the dot marks the **median time**. The line spans the fastest and slowest runs. Shorter waits sit farther left. We ran the two design tests on an M4 Max and the database test on an M5. We excluded one warm-up per test.",
  exportHeading: "Export a storefront design",
  exportFinding:
    "For this 1440 × 900 design, **SVG showed the biggest gap**. A typical export took 30 ms in OpenPencil, 63 ms in FigCraft and 459 ms in Figma. For PNG, the two local editors’ medians were just 6 ms apart.",
  exportSetup:
    "We timed seven runs per format from pressing Export until the file appeared on disk. All three ran in Chrome windows. Figma ran online, FigCraft and OpenPencil locally. We used the Space key and repeated folder checks for Figma, clicks and file notifications for the other two. Small gaps may reflect those differences.",
  exportImage: "The Aural headphones storefront used in all three editors",
  exportLink: "Compare the design tools",
  editHeading: "Turn a layered PSD into a PNG",
  editFinding:
    "On a 145 MiB photo, **the two exports looked nearly identical**. Both editors opened the same 11 layers, inverted the top layer and saved the full image. The resulting PNGs differed by at most two levels per color channel out of 255.",
  editSetup:
    "Five runs per editor, timed continuously from opening the file through saving the PNG. The timers stopped at different points. Photoshop used a desktop script. PhotoCraft’s browser test also waited for the image to redraw and ran Quick Export as PNG through the command palette.",
  editImage: "Mountain photograph from the 11-layer Photoshop document",
  editLink: "Compare the photo editors",
  editTask: "Open, invert and save",
  evidence: "View the trials",
  sql: "Save the same 20 rows",
  finding:
    "All three tools returned the same regional totals from 100,000 orders. **The numbers matched in all 12 files**, including warm-ups. DBeaver added quotes around column names, which changed the file without changing the data.",
  setup:
    "Three timed saves per app, from the final click until the file timestamp changed. This measures only the last step of a warm export. It excludes the query and the time spent in export dialogs.",
  sqlAxis: "Median save time",
};
const editRows = [
  {
    task: copy.editTask,
    results: [
      {
        ...photo.photoshop,
        app: "Photoshop",
        color: "text-sky-300 light:text-sky-800",
      },
      {
        ...photo.photocraft,
        app: "PhotoCraft",
        color: "text-violet-300 light:text-violet-800",
      },
    ],
  },
];

function TimePlot({
  rows,
  end,
  unit,
}: {
  rows: { task: string; results: Series[] }[];
  end: number;
  unit: "ms" | "s";
}) {
  const ticks =
    end === 200
      ? [0, 50, 100, 150, 200]
      : unit === "s"
        ? [0, 2000, 4000, 6000]
        : [0, 200, 400, 600];
  const position = (ms: number) => `${(100 * ms) / end}%`;
  const amount = (ms: number) =>
    (unit === "s" ? Number((ms / 1000).toFixed(2)) : Math.round(ms)) +
    " " +
    unit;
  return (
    <div className="min-w-0 text-sm tabular-nums">
      <div
        aria-hidden
        className="relative ms-24 me-16 h-4 text-xs text-[var(--b-text-secondary)] sm:ms-28"
      >
        {ticks.map((tick) => (
          <span
            className="absolute -translate-x-1/2 whitespace-nowrap max-[390px]:[&:not(:first-child):not(:last-child)]:hidden"
            key={tick}
            style={{ left: position(tick) }}
          >
            {amount(tick)}
          </span>
        ))}
      </div>
      {rows.map(({ task, results }) => (
        <figure
          key={task}
          className="m-0 mt-3 border-t border-[var(--b-border-subtle)] pt-2"
        >
          <figcaption className="mb-1 font-medium">{task}</figcaption>
          {results.map(({ app, color, minMs, medianMs, maxMs }) => (
            <div
              key={app}
              className="grid grid-cols-[6rem_1fr_4rem] items-center sm:grid-cols-[7rem_1fr_4rem]"
            >
              <span className="text-[var(--b-text-secondary)]">{app}</span>
              <span className={"relative h-8 " + color} aria-hidden>
                {ticks.map((tick) => (
                  <span
                    key={tick}
                    className="absolute inset-y-0 w-px bg-white/10"
                    style={{ left: position(tick) }}
                  />
                ))}
                <span className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
                <span
                  className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-current opacity-50"
                  style={{
                    left: position(minMs),
                    width: position(maxMs - minMs),
                  }}
                />
                <span
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-2 ring-neutral-950"
                  style={{ left: position(medianMs) }}
                />
              </span>
              <span className="text-end whitespace-nowrap">
                {amount(medianMs)}
                <span className="sr-only">
                  {" (" + amount(minMs) + " – " + amount(maxMs) + ")"}
                </span>
              </span>
            </div>
          ))}
        </figure>
      ))}
    </div>
  );
}

export function ReportPerformance({
  csvExports,
}: {
  csvExports: ReturnType<typeof storeReport>["csvExports"];
}) {
  const exportsByApp = new Map(
    csvExports.flatMap(({ runs }) =>
      runs.map(({ app, tasks }) => {
        const save = tasks.find(
          (task) => task.task === "Save a 20-row CSV after confirmation",
        );
        if (!save) throw new Error("Missing CSV results for " + app);
        return [app, save.ms] as const;
      }),
    ),
  );
  const storePath = useStorePath();
  return (
    <section
      id="performance"
      aria-labelledby="performance-title"
      className="mx-auto w-full min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <Chapter id="performance" />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="performance-title" className={reportHeading}>
          {copy.heading}
        </h2>
        <DataDate section="performance" />
      </div>
      <p className="mt-3 mb-7 max-w-3xl leading-relaxed text-[var(--b-text-secondary)]">
        <Highlights text={copy.guide} />
      </p>
      {[
        {
          heading: copy.exportHeading,
          finding: copy.exportFinding,
          setup: copy.exportSetup,
          comparison: copy.exportLink,
          slug: "figma",
          path: "figexports",
          image: "storefront/figma.webp",
          alt: copy.exportImage,
          plot: <TimePlot rows={exportsByFormat} end={630} unit="ms" />,
        },
        {
          heading: copy.editHeading,
          finding: copy.editFinding,
          setup: copy.editSetup,
          comparison: copy.editLink,
          slug: "photoshop",
          path: "psd-import/workflow",
          image: "psd/summit-photoshop.webp",
          alt: copy.editImage,
          plot: <TimePlot rows={editRows} end={6000} unit="s" />,
        },
      ].map(
        ({
          heading,
          finding,
          setup,
          comparison,
          slug,
          path,
          image,
          alt,
          plot,
        }) => (
          <article
            key={slug}
            className="grid min-w-0 items-start gap-5 border-t border-[var(--b-border-default)] py-8 md:grid-cols-[2fr_3fr] md:gap-x-10 lg:gap-x-16"
          >
            <div className={slug === "photoshop" ? "md:row-span-2" : undefined}>
              <h3 className="m-0 text-xl font-medium tracking-tight">
                {heading}
              </h3>
              <p className="mt-3 mb-4 leading-relaxed text-[var(--b-text-secondary)]">
                <Highlights text={finding} />
              </p>
              <img
                loading="lazy"
                decoding="async"
                width={slug === "figma" ? 1440 : 1080}
                height={slug === "figma" ? 900 : 720}
                className={
                  slug === "figma"
                    ? "block w-full rounded-lg"
                    : "block w-full rounded-lg object-cover md:aspect-[5/2]"
                }
                src={"/store-preview/samples/" + image}
                alt={alt}
              />
            </div>
            <div
              className={
                slug === "figma"
                  ? "min-w-0 md:row-span-2"
                  : "min-w-0 md:col-start-2 md:self-end"
              }
            >
              {plot}
            </div>
            <div
              className={slug === "figma" ? "md:col-start-1" : "md:col-start-2"}
            >
              <p className="mt-0 mb-3 text-sm leading-relaxed text-[var(--b-text-secondary)]">
                {setup}
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <Link
                  className="underline underline-offset-4"
                  to={storePath(alternativesPath + slug + "/") + "#performance"}
                >
                  {comparison}
                </Link>
                <a
                  className="inline-flex items-center gap-1 text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]"
                  href={evidenceUrl.replace(
                    "/README.md",
                    "/" + path + "/README.md",
                  )}
                >
                  {copy.evidence}
                  <IconArrowUpRight size={15} aria-hidden />
                </a>
              </div>
            </div>
          </article>
        ),
      )}
      <article className="grid gap-6 border-t border-[var(--b-border-default)] pt-8 md:grid-cols-[2fr_3fr] md:gap-12">
        <div>
          <h3 className="m-0 text-xl font-medium">{copy.sql}</h3>
          <p className="mt-3 leading-relaxed text-[var(--b-text-secondary)]">
            <Highlights text={copy.finding} />
          </p>
          <a
            className="text-sm underline underline-offset-4"
            href={evidenceUrl.replace("/README.md", "/fieldwork/sql/README.md")}
          >
            {copy.evidence}
          </a>
        </div>
        <div className="min-w-0">
          <TimePlot
            unit="ms"
            end={200}
            rows={[
              {
                task: copy.sqlAxis,
                results: Array.from(exportsByApp, ([app, ms]) => ({
                  app,
                  medianMs: medianMs(ms),
                  minMs: Math.min(...ms),
                  maxMs: Math.max(...ms),
                  color:
                    app === "DBeaver"
                      ? "text-violet-300 light:text-violet-800"
                      : app === "TablePlus"
                        ? "text-amber-200 light:text-amber-800"
                        : "text-sky-300 light:text-sky-800",
                })),
              },
            ]}
          />
          <p className="mt-4 mb-0 text-sm leading-relaxed text-[var(--b-text-secondary)]">
            {copy.setup}
          </p>
          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            {csvExports.map(({ slug, runs }) => (
              <Link
                key={slug}
                className="underline underline-offset-4"
                to={storePath(alternativesPath + slug + "/") + "#performance"}
              >
                {runs.map((r) => r.app).join(" vs ")}
              </Link>
            ))}
          </div>
        </div>
      </article>
      <EditorOpen />
    </section>
  );
}
