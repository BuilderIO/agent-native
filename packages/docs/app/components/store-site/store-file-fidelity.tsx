import { IconChevronDown, IconPhoto } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import designs from "../../../scripts/store-evidence/fig-files/summary.json";
import decoder from "../../../scripts/store-evidence/psd-import/compositor/results.json";
import psdEdits from "../../../scripts/store-evidence/psd-import/edits/results.json";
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
import { medianMs } from "./store-performance-reading";
import { evidenceUrl } from "./store-photo-report-data";

export type FileView = {
  name: string;
  result: string;
  source: string;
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
        className={
          compact
            ? "my-5 flex flex-wrap gap-2"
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
                className={i === 2 ? "m-0 col-span-2 md:col-span-1" : "m-0"}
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
    "Before the edit, the two PNGs differed by at most 2 levels out of 255 per color channel. The third image magnifies those differences.",
  images: [
    {
      editor: "Photoshop",
      label: "Photoshop",
      src: "/store-preview/samples/psd/summit-photoshop.webp",
    },
    {
      editor: "PhotoCraft",
      label: "PhotoCraft",
      src: "/store-preview/samples/psd/summit-photocraft.webp",
    },
    {
      label: "Differences amplified 100×", // i18n-ignore: English editorial edition only.
      src: "/store-preview/samples/psd/summit-diff.webp",
    },
  ],
};
function psdImages(id: string, difference = "Differences in coral") {
  return ["Photoshop", "PhotoCraft", difference].map((label, i) => ({
    ...(i < 2 ? { editor: label } : {}),
    label,
    src:
      "/store-preview/samples/psd/" +
      id +
      "-" +
      ["adobe", "web", "diff"][i] +
      ".png",
  }));
}
const editedFiles = psdEdits.map(({ id, source, edited }) => ({
  name: id === "reeds" ? "Illuminated reeds" : "Retro interface",
  anchor: "psd-" + id,
  source,
  sourceLabel: "Download original PSD",
  result:
    id === "reeds"
      ? "We raised the lights layer from 32% to 60% opacity. No color channel differed by more than " +
        edited.maxDelta +
        "/255."
      : "We hid the Screen Effects group. PhotoCraft reported a missing Fixedsys font.",
  images: psdImages(
    id,
    edited.over8Percent.toLocaleString("en-US", { maximumFractionDigits: 2 }) +
      "% of pixels over 8/255",
  ),
}));
const examples = [
  ["blend-and-clipping", "Blend modes"],
  ["huesaturation_rgb", "Hue and saturation"],
  ["patterns", "Patterns"],
  ["clipping-mask", "Clipping mask"],
  ["2layers", "Two layers"],
] as const;
const files = examples.map(([id, name]) => {
  const sample = psds.find((row) => row.id === id);
  if (sample?.over8Percent == null)
    throw new Error(`Missing PSD comparison: ${id}`);
  return {
    name,
    anchor: "psd-" + id,
    source: sample.source,
    result:
      sample.changedPixels === 0
        ? "Every pixel matched."
        : sample.over8Percent.toLocaleString("en-US", {
            maximumFractionDigits: 2,
          }) +
          "% of pixels differed by more than 8 levels out of 255." +
          (id === "blend-and-clipping"
            ? " Look at the lower-left square. Photoshop rendered it purple and PhotoCraft rendered it red."
            : ""),
    images: psdImages(id),
  };
});
export const psdExamples = [...editedFiles, summit];
function PsdExamples() {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    function reveal() {
      if (files.some((item) => location.hash === "#" + item.anchor))
        setExpanded(true);
    }
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);
  return (
    <>
      <FileGallery files={psdExamples} />
      <details
        open={expanded}
        onToggle={(e) => setExpanded(e.currentTarget.open)}
        className="mt-5"
      >
        <summary className="cursor-pointer text-sm font-medium">
          {article.isolated}
        </summary>
        <FileGallery files={files} />
      </details>
    </>
  );
}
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
export const psdGrade = {
  passed: comparedPsds.filter((row) => row.maxDelta <= psdTolerance).length,
  total: comparedPsds.length,
};

function PixelBenchmark() {
  const [limit, setLimit] = useState(psdTolerance);
  const pass = comparedPsds.filter((row) => row.maxDelta <= limit).length;
  return (
    <figure id="psd-benchmark" className="mx-0 my-6 min-w-0 scroll-mt-36">
      <figcaption className="font-medium">{article.breakdown}</figcaption>
      <p
        aria-live="polite"
        className="mt-4 mb-3 text-sm text-[var(--b-text-secondary)]"
      >
        <strong className="inline-block whitespace-nowrap text-2xl font-medium tabular-nums text-[var(--b-text-primary)]">
          {pass}/{comparedPsds.length}
        </strong>{" "}
        {limit === 0
          ? article.pixelPerfect
          : article.within.replace("{n}", String(limit))}
      </p>
      <div className="max-w-2xl space-y-3">
        {[
          {
            label: article.identical,
            count: exactCount,
            color: "bg-emerald-500",
          },
          ...(limit
            ? [
                {
                  label: article.accepted,
                  count: pass - exactCount,
                  color: "bg-amber-400",
                },
              ]
            : []),
          {
            label: article.outside,
            count: comparedPsds.length - pass,
            color: "bg-rose-500",
          },
        ].map(({ label, count, color }) => (
          <div
            key={label}
            className="grid grid-cols-[minmax(0,1fr)_2ch] items-center gap-x-4 gap-y-1 text-sm sm:grid-cols-[12rem_1fr_2ch]"
          >
            <span>{label}</span>
            <span
              className="col-span-2 row-start-2 h-2 overflow-hidden rounded-sm bg-[var(--b-border-subtle)] sm:col-span-1 sm:row-auto"
              aria-hidden
            >
              <span
                className={"block h-full " + color}
                style={{ width: (100 * count) / comparedPsds.length + "%" }}
              />
            </span>
            <strong className="text-right tabular-nums">{count}</strong>
          </div>
        ))}
      </div>
      <details className="mt-5 text-sm leading-relaxed text-[var(--b-text-secondary)]">
        <summary className="cursor-pointer font-medium">
          {article.adjust}
        </summary>
        <p className="max-w-[72ch]">{article.psdRule}</p>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium">{article.limit}</span>
          <div
            role="group"
            aria-label={article.limit}
            className="inline-flex gap-1 rounded-lg border border-[var(--b-border-default)] p-1 text-sm tabular-nums"
          >
            {[0, 1, 8, 16, 64].map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={n === limit}
                onClick={() => setLimit(n)}
                className="cursor-pointer rounded-md px-3 py-1.5 aria-pressed:bg-[var(--b-text-primary)] aria-pressed:text-[var(--b-bg-page)]"
              >
                {n === 0 ? article.exact : n}
              </button>
            ))}
          </div>
        </div>
      </details>
    </figure>
  );
}
const exactCount = comparedPsds.filter((row) => row.maxDelta === 0).length;
const psdsByDifference = psds
  .map((row) => {
    const reader = decoder.results.find(
      (item) => item.file === row.id + ".psd",
    );
    if (!reader) throw new Error("Missing PSD decoder result: " + row.id);
    return { ...row, reader };
  })
  .sort((a, b) => (b.over8Percent ?? -1) - (a.over8Percent ?? -1));

export function decoderMedian() {
  const times = decoder.results
    .filter((file) => file.outcome === "ok")
    .map((file) => file.median_ms);
  return times.length ? medianMs(times).toFixed(2) + " ms" : null;
}

function DecoderTiming() {
  const time = decoderMedian();
  if (!time) return null;
  return (
    <p
      id="psd-reader"
      className="mt-4 scroll-mt-36 lg:max-w-[75%] text-sm leading-relaxed text-[var(--b-text-secondary)]"
    >
      <a
        href="/apps/reviews/compositor/"
        className="underline! underline-offset-4"
      >
        {article.decoder}
      </a>{" "}
      · {article.decoderScope} · {decoder.ok}/{decoder.files} {article.decoded}{" "}
      ·{" "}
      <strong className="text-[var(--b-text-primary)] tabular-nums">
        {time}
      </strong>{" "}
      {article.decoderResults}
    </p>
  );
}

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

function BlendExample() {
  const sample = files.find((file) => file.anchor === "psd-blend-and-clipping");
  if (!sample) return null;
  return (
    <figure className="mx-0 my-6 grid items-center gap-5 md:grid-cols-2">
      <div className="grid grid-cols-2 gap-3">
        {(["adobe", "web"] as const).map((key, index) => {
          const src =
            "/store-preview/samples/psd/blend-and-clipping-" + key + ".png";
          return (
            <a key={key} href={src} className="grid gap-2 text-sm">
              <span className="relative block aspect-[5/3] overflow-hidden rounded-lg bg-white">
                <img
                  src={src}
                  loading="lazy"
                  decoding="async"
                  alt={index ? article.red : article.purple}
                  className="absolute top-[-395%] left-[-80%] w-[320%] max-w-none!"
                />
              </span>
              <EditorLabel name={index ? "PhotoCraft web" : "Photoshop"} />
            </a>
          );
        })}
      </div>
      <figcaption className="max-w-prose space-y-3 leading-relaxed">
        <h3 className="m-0 text-xl font-medium">{article.blend}</h3>
        <p className="m-0 text-[var(--b-text-secondary)]">{article.square}</p>
        <a
          className="inline-block text-sm underline underline-offset-4"
          href={sample.source}
        >
          {article.originalFile}
        </a>
      </figcaption>
    </figure>
  );
}

export function PsdFidelity({ solo = false }: { solo?: boolean } = {}) {
  return (
    <section
      id="file-compatibility"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {article.psdHeading}
      </h2>
      <p className="mt-3 mb-0 leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
        {article.comparison}
      </p>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {solo && <Grade value={(psdGrade.passed * 100) / psdGrade.total} />}
        <span>{article.gradeLabel}</span>
      </p>
      <BlendExample />
      <PsdExamples />
      <PixelBenchmark />
      <h3 className="mt-8 mb-2 text-xl font-medium">{article.handoff}</h3>
      <p className="m-0 max-w-[72ch] leading-relaxed">{article.existing}</p>
      <p
        id="psd-handoff"
        className="mt-5 max-w-[78ch] scroll-mt-36 text-sm leading-relaxed text-[var(--b-text-secondary)]"
      >
        <a
          className="underline! underline-offset-4"
          href={evidenceUrl.replace(
            "/README.md",
            "/psd-import/handoff/README.md",
          )}
        >
          {article.roundTrip}
        </a>{" "}
        {article.reopen}{" "}
        <a
          className="underline! underline-offset-4"
          href={evidenceUrl.replace(
            "/README.md",
            "/psd-import/edits/README.md",
          )}
        >
          {article.layerEdits}
        </a>{" "}
        <a
          className="underline! underline-offset-4"
          href={evidenceUrl.replace(
            "/README.md",
            "/photocraft/editing/README.md#photoshop-handoff",
          )}
        >
          {article.edits}
        </a>
      </p>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm underline underline-offset-4">
        <GradingLinks folder="psd-import" />
        <a download href="/store-preview/samples/psd/results.csv">
          {article.csv}
        </a>
        <a href={evidenceUrl.replace("/README.md", "/psd-import/README.md")}>
          {article.evidence}
        </a>
      </div>
      <FileDetails summary={psds.length + " " + article.resultFiles}>
        <p className="my-4 lg:max-w-[75%]">{article.psdMethod}</p>
        {!solo && <DecoderTiming />}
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
                  {article.readerMedian}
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
                  {row.maxDelta === undefined ? (
                    article.unscored
                  ) : (
                    <>
                      <span
                        className={
                          row.maxDelta <= psdTolerance
                            ? "text-emerald-300 light:text-emerald-800"
                            : "text-rose-300 light:text-rose-800"
                        }
                      >
                        {row.maxDelta <= psdTolerance
                          ? article.pass
                          : article.fail}
                      </span>
                      <span className="block text-xs">{row.maxDelta}/255</span>
                    </>
                  )}
                </td>
                {!solo && (
                  <td className="ps-2 text-right tabular-nums">
                    {row.reader.outcome === "ok"
                      ? row.reader.median_ms.toFixed(3) + " ms"
                      : article.rejected}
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
  isolated: "Layer and effect tests", // i18n-ignore: English benchmark edition.
  seeAll: "See all",
  resultFiles: "files and results",
  psdHeading: "How well did PhotoCraft handle Photoshop files?",
  gradeLabel: "17 of 22 comparable exports passed our color check.",
  red: "Red square in the PhotoCraft PNG",
  purple: "Purple square in the Photoshop PNG",
  blend: "Same PSD, different color",
  square:
    "The lower-left square came out purple in Photoshop and red in PhotoCraft’s web editor. Yet Photoshop showed the original colors again when we opened the PSD that PhotoCraft saved. Check the PNG you plan to send, even if the layers look fine.",
  originalFile: "Download this PSD",
  handoff: "Could we change the file again in Photoshop?",
  existing:
    "We brightened the lights in a photo composite and hid a group of effects in a second design. Photoshop opened both edits. When we reversed them in Photoshop, every pixel matched the original. The simpler test below only added a blank layer.",
  breakdown: "How closely the PNGs matched",
  adjust: "Change the color tolerance",
  identical: "Identical pixels",
  limit: "Allowed difference per color channel (0–255)",
  exact: "Exact",
  accepted: "Different, within limit",
  outside: "Beyond the limit",
  pixelPerfect: "files matched pixel for pixel.",
  within: "files matched within {n}/255 per color channel.",
  psdRule:
    "PhotoCraft’s score uses the share of files that stayed within 8/255 in every color channel. Adjusting the limit below changes only the chart.",
  psdGrade: "PhotoCraft · Max difference",
  readerMedian: "Compositor · Median read",
  pass: "Pass",
  fail: "Fail",
  unscored: "Unscored",
  rejected: "Rejected",
  gradeMethod: "How we grade imports",
  compareCode: "Pixel comparison code",
  filesPassed: "files passed",
  csv: "Download all 26 results (CSV)",
  roundTrip: "26/26 files reopened in Photoshop.",
  reopen: "See the blank layer test or follow",
  layerEdits: "the two edits to existing layers.",
  edits: "Text, masks and Smart Object results",
  comparison:
    "PhotoCraft’s web editor and Photoshop opened all 26 small test files. We compared their PNG exports at the same size. Three 32-bit files needed tone mapping. The fourth exclusion was a real difference in framing. Photoshop cropped to the artboard and PhotoCraft kept the full canvas.",
  decoder: "Compositor’s PSD reader",
  decoderScope: "PSD decoder only",
  decoded: "files decoded",
  decoderResults:
    "per file. We timed five reads from memory per file and took the median across the 23 file medians. The reader rejected three 32-bit files. This check excludes loading, display and editing and carries no grade.",
  psdMethod:
    "These small files isolate individual features. Photoshop cropped the artboard to 916 × 984 pixels. PhotoCraft exported the full 1154 × 1061 canvas. We compared PNGs over white and black backgrounds. In the sample comparisons, coral marks pixels where any red, green or blue value differed by more than 8 on either background. The table and coral overlays always use the 8-level cutoff. The control above changes only the file counts. A match says nothing about whether layers stay editable.",
  psdFile: "Source PSD",
  threshold: "Pixels over 8/255",
  evidence: "Test files, code and results",
  // i18n-ignore: English research edition.
  figSave:
    "On one design system, FigCraft 0.20 reopened 57 of 2,334 layers after exporting to .fig. Calendar dates and upload controls disappeared. Its native save kept all 2,334 layers. OpenPencil 0.18’s .fig export preserved the text and layer counts in both editors. We didn’t reopen these copies in Figma.",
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
