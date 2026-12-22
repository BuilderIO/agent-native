import { IconChevronDown, IconPhoto } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import designs from "../../../scripts/store-evidence/fig-files/summary.json";
import macApps from "../../../scripts/store-evidence/psd-import/mac-apps/results.json";
import psds from "../../../scripts/store-evidence/psd-import/metrics.json";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { benchmarkMethodology } from "./benchmark-pages";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { Grade } from "./store-grade";
import { Highlights } from "./store-highlights";
import { evidenceUrl } from "./store-photo-report-data";

export type FileView = {
  name: string;
  result: string;
  source: string;
  credit?: React.ReactNode;
  sourceLabel?: string;
  anchor?: string;
  images: { label: string; src: string; editor?: string }[];
};

function SampleTabs<T extends Pick<FileView, "name" | "anchor">>({
  files,
  thumbnail,
  compact = false,
  children,
}: {
  files: T[];
  thumbnail: (file: T) => string | undefined;
  compact?: boolean;
  children: (file: T) => React.ReactNode;
}) {
  const [selected, select] = useState(0);
  useEffect(() => {
    if (!files.some((item) => item.anchor)) return;
    function showSample() {
      const index = files.findIndex(
        (item) => item.anchor && "#" + item.anchor === window.location.hash,
      );
      if (index >= 0) select(index);
    }
    showSample();
    window.addEventListener("hashchange", showSample);
    return () => window.removeEventListener("hashchange", showSample);
  }, [files]);
  const file = files.at(selected) ?? files.at(0);
  if (!file) return null;
  return (
    <div className="min-w-0">
      <div
        hidden={files.length === 1}
        className={
          compact
            ? "my-5 flex flex-wrap gap-2 [&[hidden]]:hidden"
            : "my-5 grid max-w-3xl grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3"
        }
        role="group"
        aria-label={article.sample}
      >
        {files.map((sample, i) => {
          const { name, anchor } = sample;
          const src = thumbnail(sample);
          return (
            <button
              key={name}
              id={anchor}
              type="button"
              aria-pressed={selected === i}
              className={
                "flex min-w-0 scroll-mt-36 cursor-pointer gap-1.5 rounded-lg border-2 border-transparent p-1 text-xs text-[var(--b-text-secondary)] hover:bg-[var(--b-border-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:border-current aria-pressed:text-[var(--b-text-primary)] " +
                (compact ? "items-center pe-2" : "flex-col")
              }
              onClick={() => {
                select(i);
                if (anchor && location.hash !== "#" + anchor) {
                  history.replaceState(history.state, "", "#" + anchor);
                }
              }}
            >
              {src && (
                <img
                  alt=""
                  loading="lazy"
                  decoding="async"
                  src={src}
                  className={
                    "rounded bg-[var(--b-border-subtle)] object-contain " +
                    (compact ? "size-7 shrink-0" : "aspect-[5/3] w-full")
                  }
                />
              )}
              <span className="w-full pb-0.5 text-center leading-tight">
                {name}
              </span>
            </button>
          );
        })}
      </div>
      {children(file)}
    </div>
  );
}

export function FileGallery({ files }: { files: FileView[] }) {
  return (
    <SampleTabs
      compact
      files={files}
      thumbnail={(file) => file.images.at(0)?.src}
    >
      {(file) => (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6">
            {file.images.map(({ label, src, editor }, i) => (
              <figure
                key={label}
                className={
                  i === 2
                    ? "m-0 col-span-2 w-1/2 justify-self-center md:col-span-1 md:w-full"
                    : "m-0 min-w-0"
                }
              >
                <a
                  href={src}
                  className="flex aspect-[4/3] max-h-72 items-center justify-center"
                >
                  <img
                    decoding="async"
                    loading="lazy"
                    src={src}
                    alt={file.name + " · " + label}
                    className="h-auto max-h-full w-auto max-w-full rounded-xl bg-white/5"
                  />
                </a>
                <figcaption className="mt-2 text-center text-sm">
                  {editor ? <EditorLabel name={editor} label={label} /> : label}
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap justify-between gap-3 text-sm">
            <span aria-live="polite">{file.result}</span>
            {file.credit && (
              <span className="text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4">
                {file.credit}
              </span>
            )}
            <a className="underline! underline-offset-4" href={file.source}>
              {file.sourceLabel ?? "View source file"}
            </a>
          </div>
        </>
      )}
    </SampleTabs>
  );
}

function MatchBar({
  editor,
  name,
  labels,
  counts,
}: {
  editor: string;
  name: string;
  labels: string[];
  counts: number[];
}) {
  const total = counts.reduce((sum, count) => sum + count, 0);
  const colors = ["bg-emerald-400", "bg-amber-300", "bg-rose-400"];
  return (
    <figure className="m-0 min-w-0">
      <figcaption className="mb-2 text-sm">
        <EditorLabel name={editor} label={name} />
      </figcaption>
      <div
        aria-hidden
        className="flex h-2.5 gap-0.5 overflow-hidden rounded-sm"
      >
        {counts.map((count, i) => (
          <span
            key={labels[i]}
            className={colors[i]}
            style={{ width: (100 * count) / total + "%" }}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-[var(--b-text-secondary)]">
        {labels.map((label, i) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={"size-2 rounded-sm " + colors[i]} />
            <span className="text-[var(--b-text-primary)]">{counts[i]}</span>
            {label}
          </span>
        ))}
      </div>
    </figure>
  );
}
export function FileDetails({
  summary,
  children,
}: {
  summary: string;
  children: React.ReactNode;
}) {
  return (
    <details className="group mt-6 border-y border-[var(--b-border-subtle)] text-sm leading-relaxed text-[var(--b-text-secondary)]">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 py-4 [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-2 text-[var(--b-text-primary)]">
          {article.seeAll} {summary}
          <IconChevronDown
            size={17}
            aria-hidden
            className="group-open:rotate-180"
          />
        </span>
        <DataDate section="features" />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}
const summit: FileView = {
  anchor: "psd-summit",
  name: "Mountain landscape", // i18n-ignore: English editorial edition only.
  source: evidenceUrl.replace(
    "/README.md",
    "/psd-import/README.md#a-larger-file",
  ),
  sourceLabel: "Recreate this PSD",
  result:
    "The two landscapes look almost identical, even in the fine texture of the rock. The third picture magnifies the color differences 100 times so you can see where they are.",
  images: [
    {
      editor: "Photoshop",
      label: "Photoshop",
      src: "/store-preview/samples/psd/summit-photoshop.webp",
    },
    {
      editor: "PhotoCraft",
      label: "PhotoCraft web", // i18n-ignore: English editorial edition only.
      src: "/store-preview/samples/psd/summit-photocraft.webp",
    },
    {
      label: "Differences amplified 100×", // i18n-ignore: English editorial edition only.
      src: "/store-preview/samples/psd/summit-diff.webp",
    },
  ],
};
const attribution = {
  omega: "Messier 17", // i18n-ignore: English editorial image credit.
  cropCredit: "Cropped and color adjusted", // i18n-ignore: English editorial image credit.
};
const omegaNebula: FileView = {
  anchor: "psd-m17",
  name: "Omega Nebula", // i18n-ignore: English editorial edition only.
  source: "https://esahubble.org/projects/fits_liberator/m17data/",
  sourceLabel: "Download the Hubble project",
  result:
    "The warm dust clouds turn blue when the red adjustment is hidden. The two edits look alike, though the largest color difference here was six levels, compared with one in the Bug Nebula.",
  credit: (
    <>
      {attribution.omega} · <a href="https://www.esa.int/">ESA</a>,{" "}
      <a href="https://www.nasa.gov/">NASA</a> and J. Hester (Arizona State
      University) ·{" "}
      <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> ·{" "}
      {attribution.cropCredit}
    </>
  ),
  images: [
    { label: "Original", src: "/store-preview/samples/psd/m17-embedded.webp" },
    {
      editor: "Photoshop",
      label: "Photoshop",
      src: "/store-preview/samples/psd/m17-ps-off.webp",
    },
    {
      editor: "PhotoCraft",
      label: "PhotoCraft",
      src: "/store-preview/samples/psd/m17-pc-off.webp",
    },
  ],
};
export const psdExamples = [summit, omegaNebula];
const comparedPsds = psds
  .flatMap((file) => {
    if (file.depth === 32 || file.id === "artboard") return [];
    const { pixelCount, changedPixels, over8, over8Percent, maxDelta } = file;
    if (
      !pixelCount ||
      ![changedPixels, over8, over8Percent, maxDelta].every(Number.isFinite)
    ) {
      throw new Error(`Incomplete PSD comparison: ${file.id}`);
    }
    return [
      { ...file, pixelCount, changedPixels, over8, over8Percent, maxDelta },
    ];
  })
  .sort((a, b) => a.maxDelta - b.maxDelta);

const psdTolerance = 8;
type MacResult = { maxDelta?: number; returned?: { maxDelta?: number } };
/** The larger of two differences: in the app, and in Photoshop after saving. */
const peakDifference = ({ maxDelta, returned }: MacResult) =>
  maxDelta === undefined
    ? undefined
    : Math.max(maxDelta, returned?.maxDelta ?? 0);
// Compositor’s copies weren’t saved when the file already looked wrong.
const passesPsd = ({ maxDelta, returned }: MacResult) =>
  maxDelta !== undefined &&
  returned?.maxDelta !== undefined &&
  Math.max(maxDelta, returned.maxDelta) <= psdTolerance;
const countedPsds = macApps.filter(({ counted }) => counted);
const gradePsds = (app: "photocraft" | "compositor") => ({
  passed: countedPsds.filter((row) => passesPsd(row[app])).length,
  total: countedPsds.length,
});
export const psdGrade = gradePsds("photocraft");
export const compositorPsdGrade = gradePsds("compositor");
// i18n-ignore: English benchmark edition.
export const compositorPsdNote =
  "Five of those nine came back less editable: a color adjustment was dropped, or Smart Objects, shapes or fill layers became plain pixels.";

function PixelBenchmark() {
  return (
    <figure id="psd-benchmark" className="mx-0 my-6 max-w-3xl scroll-mt-36">
      <figcaption className="mb-4 font-medium">{article.breakdown}</figcaption>
      <div className="grid gap-3">
        {[
          {
            label: article.identical,
            count: exactCount,
            color: "bg-emerald-400",
          },
          {
            label: article.accepted,
            count: psdGrade.passed - exactCount,
            color: "bg-amber-300",
          },
          {
            label: article.outside,
            count: psdGrade.total - psdGrade.passed,
            color: "bg-rose-400",
          },
        ].map(({ label, count, color }) => (
          <div
            className="grid grid-cols-[9rem_1fr_2ch] items-center gap-3 text-sm"
            key={label}
          >
            <span>{label}</span>
            <span
              aria-hidden
              className="h-2 overflow-hidden rounded-sm bg-[var(--b-border-subtle)]"
            >
              <span
                className={"block h-full " + color}
                style={{ width: (100 * count) / psdGrade.total + "%" }}
              />
            </span>
            <strong className="text-end tabular-nums">{count}</strong>
          </div>
        ))}
      </div>
      <p className="mt-4 mb-0 text-sm leading-relaxed text-[var(--b-text-secondary)]">
        {article.uncounted}
      </p>
    </figure>
  );
}
const exactCount = comparedPsds.filter((row) => row.maxDelta === 0).length;
const psdsByDifference = psds
  .map((row) => {
    const mac = macApps.find(({ id }) => id === row.id);
    if (!mac) throw new Error("Missing Mac app result: " + row.id);
    return { ...row, mac };
  })
  .sort((a, b) => (b.over8Percent ?? -1) - (a.over8Percent ?? -1));

function GradingLinks({ folder }: { folder: "fig-files" | "psd-import" }) {
  return (
    <>
      <a
        className="underline! underline-offset-4"
        href={benchmarkMethodology.path + "#evidence"}
      >
        {article.gradeMethod}
      </a>
      <a
        className="underline! underline-offset-4"
        href={evidenceUrl.replace("/README.md", "/" + folder + "/compare.py")}
      >
        {article.compareCode}
      </a>
    </>
  );
}

function PsdResult({ opened, ...result }: MacResult & { opened: boolean }) {
  const difference = peakDifference(result);
  if (difference === undefined)
    return opened ? article.unscored : article.rejected;
  const passed = passesPsd(result);
  return (
    <>
      <span
        className={
          passed
            ? "text-emerald-300 light:text-emerald-800"
            : "text-rose-300 light:text-rose-800"
        }
      >
        {passed ? article.pass : article.fail}
      </span>
      <span className="block text-xs">{difference}</span>
    </>
  );
}

/** `solo` is a review's own heading and introduction. */
export function PsdFidelity({
  solo,
}: { solo?: { heading: string; body: string } } = {}) {
  return (
    <section
      id="file-compatibility"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {solo?.heading ?? article.psdHeading}
      </h2>
      <p className="mt-3 mb-0 leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
        {solo?.body ?? article.comparison}
      </p>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {solo && <Grade value={(psdGrade.passed * 100) / psdGrade.total} />}
        <span>{solo ? article.soloGrade : article.gradeLabel}</span>
      </p>
      <PixelBenchmark />
      {!solo && (
        <p className="max-w-[72ch] leading-relaxed text-[var(--b-text-secondary)]">
          {article.compositor}
        </p>
      )}
      <p className="mb-3 mt-6 max-w-[74ch] text-sm text-[var(--b-text-secondary)]">
        {solo ? article.soloExample : article.exampleScope}
      </p>
      <FileGallery files={solo ? [summit] : psdExamples} />
      <p
        id="psd-handoff"
        className="mt-5 max-w-[72ch] scroll-mt-36 leading-relaxed text-[var(--b-text-secondary)]"
      >
        {solo ? article.soloHandoff : article.existing}
      </p>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm underline underline-offset-4">
        <a
          href={evidenceUrl.replace(
            "/README.md",
            "/psd-import/mac-apps/README.md",
          )}
        >
          {article.handoff}
        </a>
        <a download href="/store-preview/samples/psd/results.csv">
          {article.csv}
        </a>
        <a href={evidenceUrl.replace("/README.md", "/psd-import/README.md")}>
          {article.evidence}
        </a>
      </div>
      <FileDetails summary={psds.length + " " + article.resultFiles}>
        <p className="my-4 lg:max-w-[75%]">{article.psdMethod}</p>
        <GradingLinks folder="psd-import" />

        <table className="w-full table-fixed text-left text-xs [overflow-wrap:anywhere] sm:text-sm">
          <thead>
            <tr>
              <th scope="col" className="w-[32%] font-medium">
                {article.psdFile}
              </th>
              <th scope="col" className="text-right font-medium">
                {article.threshold}
              </th>
              <th scope="col" className="w-[22%] ps-2 text-right font-medium">
                {article.psdGrade}
              </th>
              {!solo && (
                <th scope="col" className="w-[24%] ps-2 text-right font-medium">
                  {article.compositorPsdGrade}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {psdsByDifference.map((row) => (
              <tr
                key={row.id}
                className="border-t border-[var(--b-border-subtle)]"
              >
                <td className="py-2 [overflow-wrap:anywhere]">
                  <a
                    href={row.source}
                    className="underline! underline-offset-4"
                  >
                    {row.id}
                  </a>
                  <span className="block text-xs tabular-nums">
                    {row.width} × {row.height} px
                  </span>
                </td>
                <td className="text-right tabular-nums">
                  {row.over8Percent !== undefined && (
                    <span
                      aria-hidden
                      className="me-3 hidden h-2 w-1/2 overflow-hidden rounded-sm bg-[var(--b-border-subtle)] align-middle sm:inline-block"
                    >
                      <span
                        className="block h-full bg-rose-400"
                        style={{ width: row.over8Percent + "%" }}
                      />
                    </span>
                  )}
                  {row.changedPixels === 0
                    ? "Exact"
                    : row.over8Percent === undefined
                      ? row.depth === 8
                        ? "Size differs"
                        : row.depth + "-bit"
                      : row.over8Percent.toFixed(2) + "%"}
                </td>
                <td className="ps-2 text-right tabular-nums">
                  <PsdResult {...row.mac.photocraft} />
                </td>
                {!solo && (
                  <td className="ps-2 text-right tabular-nums">
                    <PsdResult {...row.mac.compositor} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </FileDetails>
    </section>
  );
}

function designMatch(key: "figcraft" | "pencil") {
  const values = designs
    .map((row) => row[key])
    .filter((v) => v !== null)
    .sort((a, b) => a - b);
  const median = values.at(Math.floor(values.length / 2));
  if (median === undefined)
    throw new Error(`Missing design comparisons: ${key}`);
  return { values, match: (100 - median).toFixed(2) + "%" };
}
const editors = [
  ["FigCraft", "figcraft"],
  ["OpenPencil", "pencil"],
] as const;

const passLimit = 5;
export const designGrades = editors.map(([app, key]) => {
  const { values, match } = designMatch(key);
  const passed = values.filter((delta) => delta <= passLimit).length;
  const total = values.length;
  return {
    app,
    values,
    match,
    passed,
    total,
    grade: (100 * passed) / total,
  };
});

const designExamples = [
  ["open-pencil-circle-text", "Curved logo"],
  ["openfig-cli-medium-complex", "Shield"],
  ["open-pencil-checkout", "Checkout"],
  ["open-pencil-slots", "Components"],
  ["open-pencil-demo", "Product tour"],
  ["open-pencil-gold-preview", "Design system"],
] as const;

const designSamples = designExamples.map(([id, name]) => {
  const sample = designs.find((row) => row.id === id);
  if (!sample) throw new Error("Missing .fig example " + id);
  const base = "/store-preview/samples/fig-files/" + id;
  return {
    name,
    anchor: "fig-" + id,
    source: sample.url,
    preview: base + ".png",
    renders: editors.map(([app, key]) => {
      const delta = sample[key];
      if (delta === null)
        throw new Error("Missing preview measurement for " + id);
      const prefix = base + "-" + app;
      return {
        app,
        delta,
        src: prefix + "-matched.png",
        diff: prefix + "-diffs.png",
      };
    }),
  };
});

function PixelDiff({
  app,
  delta,
  diff,
}: {
  app: string;
  delta: number;
  diff: string;
}) {
  const [open, setOpen] = useState(false);
  const tone =
    delta <= passLimit
      ? "text-emerald-300 light:text-emerald-800"
      : delta <= 10
        ? "text-amber-200 light:text-amber-800"
        : "text-rose-300 light:text-rose-800";
  const label = delta.toFixed(2) + "% diff";
  const view = app + " · " + article.amplified;
  return (
    <span className="ms-auto inline-flex items-center gap-1 text-xs">
      <a
        className="inline-flex min-h-9 min-w-9 items-center gap-0.5 whitespace-nowrap hover:underline! focus-visible:underline!"
        href={diff}
        title={view}
        aria-label={view}
      >
        <IconPhoto size={15} aria-hidden />
        {article.amplification}
      </a>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger
          type="button"
          className={
            "min-h-9 cursor-help whitespace-nowrap rounded-sm font-medium tabular-nums underline decoration-dotted underline-offset-4 " +
            tone
          }
          aria-label={app + " · " + label}
          onClick={(event) => {
            // Radix dismisses on click by default. Keep the explanation available on touch.
            event.preventDefault();
            setOpen(true);
          }}
        >
          {label}
        </TooltipTrigger>
        <TooltipContent
          collisionPadding={12}
          className="max-w-[min(18rem,calc(100vw-24px))] p-3 leading-relaxed"
        >
          {delta + "% " + article.criterion}{" "}
          {delta <= passLimit ? article.passed : article.failed}
        </TooltipContent>
      </Tooltip>
    </span>
  );
}

function DesignImage({
  src,
  alt,
  children,
}: {
  src: string;
  alt: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="m-0 col-span-2 min-w-0 md:col-span-1">
      <a
        href={src}
        className="flex aspect-square max-h-72 items-center justify-center rounded-xl"
      >
        <img
          decoding="async"
          loading="lazy"
          src={src}
          alt={alt}
          className="max-h-full max-w-full rounded-xl object-contain"
        />
      </a>
      <figcaption className="mt-2 flex min-h-9 flex-wrap items-center justify-between gap-x-1 text-sm">
        {children}
      </figcaption>
    </figure>
  );
}

function DesignGallery() {
  return (
    <SampleTabs files={designSamples} thumbnail={(file) => file.preview}>
      {(file) => (
        <TooltipProvider delayDuration={150}>
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {file.name +
              " · " +
              file.renders
                .map(
                  ({ app, delta }) => app + " " + delta.toFixed(2) + "% diff",
                )
                .join(", ")}
          </span>
          <div
            key={file.anchor}
            className="grid grid-cols-4 gap-3 md:grid-cols-3 md:gap-6 max-md:[&>figure:first-child]:col-start-2"
          >
            <DesignImage
              src={file.preview}
              alt={file.name + " · " + article.reference}
            >
              <EditorLabel name="Figma" compact="inline" />
              <a
                className="ms-auto inline-flex min-h-9 items-center text-xs underline! underline-offset-4"
                href={file.source}
              >
                {article.source}
              </a>
            </DesignImage>
            {file.renders.map((render) => (
              <DesignImage
                key={render.app}
                src={render.src}
                alt={file.name + " · " + render.app}
              >
                <EditorLabel name={render.app} compact="inline" />
                <PixelDiff {...render} />
              </DesignImage>
            ))}
          </div>
        </TooltipProvider>
      )}
    </SampleTabs>
  );
}

function DesignMatchBars() {
  return designGrades.map(({ app, values, match, passed, total, grade }) => (
    <div key={app} className="min-w-0">
      <p className="mt-0 mb-2 flex items-center gap-3 text-sm">
        <Grade value={grade} />
        <span>
          {passed}/{total} {article.filesPassed}
        </span>
      </p>
      <MatchBar
        editor={app}
        name={app + " · " + match + " median pixel match"}
        labels={["≤5% diff", ">5–10% diff", ">10% diff"]}
        counts={[
          passed,
          values.filter((x) => x > passLimit && x <= 10).length,
          values.filter((x) => x > 10).length,
        ]}
      />
    </div>
  ));
}
function DesignHandoff() {
  return (
    <p className="mt-5 max-w-[78ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
      {article.figSave}{" "}
      <a
        className="underline! underline-offset-4"
        href={evidenceUrl.replace("/README.md", "/fig-handoff/README.md")}
      >
        {article.figSaveLink}
      </a>
    </p>
  );
}
export function DesignFidelity() {
  return (
    <section
      id="file-compatibility"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {article.figHeading}
      </h2>
      <p className="my-4 leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
        <Highlights text="**Both importers opened all 25 files** in our command-line test. We compared 21 designs with their saved previews. Even a close match can hide a problem. Look at the lettering on the logo in FigCraft or the shield in OpenPencil." />
      </p>
      <div className="my-6 grid gap-5 lg:grid-cols-2 lg:gap-10">
        <DesignMatchBars />
      </div>
      <DesignGallery />
      <DesignHandoff />
      <p className="mt-5 lg:max-w-[75%] text-sm leading-relaxed text-[var(--b-text-secondary)]">
        {article.figMedian}
      </p>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <GradingLinks folder="fig-files" />
      </div>
      <FileDetails summary={designs.length + " " + article.resultFiles}>
        <p className="my-4 lg:max-w-[75%]">{article.figMethod}</p>
        <table className="w-full table-fixed text-left text-sm">
          <thead>
            <tr>
              <th className="w-[40%] font-medium">{article.figFile}</th>
              <th className="text-right font-medium">
                <EditorLabel compact name="FigCraft" />
              </th>
              <th className="text-right font-medium">
                <EditorLabel compact name="OpenPencil" />
              </th>
            </tr>
          </thead>
          <tbody>
            {designs.map((row) => (
              <tr
                key={row.id}
                className="border-t border-[var(--b-border-subtle)]"
              >
                <td className="py-2 [overflow-wrap:anywhere]">
                  <a className="underline underline-offset-4" href={row.url}>
                    {row.id}
                  </a>
                </td>
                {[row.figcraft, row.pencil].map((v, i) => (
                  <td key={i} className="text-right tabular-nums">
                    {v == null ? article.unscored : v.toFixed(2) + "%"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <a
          className="mt-4 inline-block underline underline-offset-4"
          href={evidenceUrl.replace("/README.md", "/fig-files/README.md")}
        >
          {article.instructions}
        </a>
      </FileDetails>
    </section>
  );
}

// Editorial content for the English comparison edition.
const article = {
  seeAll: "See all",
  resultFiles: "files and results",
  psdHeading: "PSD compatibility",
  exampleScope:
    "These larger projects show what the differences look like in real artwork. We tested them separately from the graded files.",
  gradeLabel:
    "PhotoCraft passed 17 of the 22 files we could compare. Compositor passed nine. " +
    compositorPsdNote,
  // i18n-ignore: English review only.
  soloGrade:
    "Most of our sample files came out identical or very close. In one of them, a Hue/Saturation layer turned pink and green areas gray.",
  soloExample: "Here’s a layered landscape you’d struggle to tell apart.",
  soloHandoff:
    "Going the other way works too. All 26 PSDs we saved in PhotoCraft’s Mac app opened in Photoshop with their layers. We only added an empty layer, so this doesn’t test changing a mask, text or a filter. If a brand color has to match exactly, proof it against the original before you send it.",
  handoff: "Results in both Mac apps",
  existing:
    "All 26 files we saved in PhotoCraft reopened in Photoshop. Our edit was only an empty layer, so this doesn’t test changing a mask, text or a filter. PhotoCraft’s biggest visible differences in the small samples were in patterns and Hue/Saturation, where roughly one pixel in ten exceeded our color tolerance. The other three involved masks, clipping and blending. If a brand color needs to match exactly, proof it against the Photoshop original.",
  breakdown: "How closely did PhotoCraft match Photoshop?",
  // i18n-ignore: English editorial edition only.
  uncounted:
    "The other four of our 26 files aren’t counted here. Three are 32-bit images, which need a different kind of color comparison. The fourth has an artboard, and PhotoCraft exported it at a larger size than Photoshop did.",
  identical: "Identical",
  accepted: "Small differences",
  outside: "Larger differences",
  psdGrade: "PhotoCraft · Max difference",
  compositorPsdGrade: "Compositor · Max difference",
  pass: "Pass",
  fail: "Fail",
  unscored: "Unscored",
  rejected: "Rejected",
  gradeMethod: "How we grade imports",
  compareCode: "Pixel comparison code",
  filesPassed: "files passed",
  csv: "Download all 26 results (CSV)",
  comparison:
    "We opened the same 26 small PSDs in both Mac apps. Each isolates a feature such as a blend mode or a color adjustment. To pass, a file has to look right in the app, then open in Photoshop from a saved copy with our edit in place and still look right.",
  compositor:
    "Compositor 2.1.1 opened 23 of the same 26 files and turned down the three 32-bit ones. Before importing most of them, it listed what it would change or leave out. Color adjustments caused most of its misses. It skipped Brightness/Contrast, Exposure, Invert and Threshold layers, and Curves made no visible difference.",
  psdMethod:
    "We compared the red, green and blue values of every pixel on a scale of 0 to 255. A difference of up to eight levels in each channel counted as small. The percentages below show how much of PhotoCraft’s picture exceeded that limit. The number under Pass or Fail is the largest difference we found, in the app or in Photoshop after saving. We didn’t save copies of files that already looked wrong in Compositor. We excluded three 32-bit files and one artboard with a different crop. These small compatibility samples are separate from the Mac performance tests and the artwork above.",
  psdFile: "Source PSD",
  threshold: "PhotoCraft · Area outside tolerance",
  evidence: "Test files, code and results",
  // i18n-ignore: English research edition.
  figSave:
    "On one design system, FigCraft 0.20’s web version reopened 57 of 2,334 layers after exporting to .fig. Calendar dates and upload controls disappeared. Its native save kept all 2,334 layers. OpenPencil 0.18’s web version exported a .fig file that preserved the text and layer counts in both editors. We didn’t reopen these copies in Figma.",
  figSaveLink: "Save and reopen results", // i18n-ignore: English research edition.
  figHeading: "Compatibility",
  figMedian:
    "A file passes if at least 95% of its pixels match the saved Figma preview within 16 levels per color channel on a 0–255 scale. The score is the percentage of files that passed. The bars group files by how many pixels fell outside that tolerance. Previews can be out of date, and fonts and smoothing affect the result.",
  figMethod:
    "We counted pixels where any RGB channel differed by more than 16 out of 255. Smaller percentages mean a closer match to the saved preview. Three files lacked previews and one was blank. Both tools also opened a second empty file.",
  figFile: "Source .fig",
  instructions: "Download instructions, code and results",
  sample: "Choose a sample file",
  reference: "Figma preview embedded in the .fig file",
  source: "Source .fig",
  amplified: "View pixel differences amplified 4×",
  amplification: "4×",
  criterion:
    "of pixels differ from the preview embedded in the .fig file by more than 16 out of 255 in at least one RGB channel.",
  passed: "Passed (5% or less).",
  failed: "Failed (over 5%).",
};
