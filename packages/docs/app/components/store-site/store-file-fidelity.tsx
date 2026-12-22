import { IconChevronDown } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import decoder from "../../../scripts/store-evidence/psd-import/compositor/results.json";
import psds from "../../../scripts/store-evidence/psd-import/metrics.json";
import { benchmarkMethodology } from "./benchmark-pages";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { Grade } from "./store-grade";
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
export const psdGrade = {
  passed: comparedPsds.filter((row) => row.maxDelta <= psdTolerance).length,
  total: comparedPsds.length,
};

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
    const reader = decoder.results.find(
      (item) => item.file === row.id + ".psd",
    );
    if (!reader) throw new Error("Missing PSD decoder result: " + row.id);
    return { ...row, reader };
  })
  .sort((a, b) => (b.over8Percent ?? -1) - (a.over8Percent ?? -1));

function GradingLinks({ folder }: { folder: "psd-import" }) {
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
            "/psd-import/handoff/README.md",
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
                  {article.readerStatus}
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
                      <span className="block text-xs">{row.maxDelta}</span>
                    </>
                  )}
                </td>
                {!solo && (
                  <td className="ps-2 text-right tabular-nums">
                    {row.reader.outcome === "ok"
                      ? article.decoded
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

// Editorial content for the English comparison edition.
const article = {
  seeAll: "See all",
  resultFiles: "files and results",
  psdHeading: "PSD compatibility",
  exampleScope:
    "These larger projects show what the differences look like in real artwork. We tested them separately from the graded files.",
  gradeLabel:
    "The grade covers 22 comparable exports. Twelve matched exactly and five more were close.",
  // i18n-ignore: English review only.
  soloGrade:
    "Most of our sample files came out identical or very close. In one of them, a Hue/Saturation layer turned pink and green areas gray.",
  soloExample: "Here’s a layered landscape you’d struggle to tell apart.",
  soloHandoff:
    "Going the other way works too. PSDs saved in PhotoCraft open in Photoshop. If a brand color has to match exactly, proof it against the original before you send it.",
  handoff: "Photoshop reopen results",
  existing:
    "All 26 sample files reopened in Photoshop. The biggest visible differences in the small samples were in patterns and Hue/Saturation, where roughly one pixel in ten exceeded our color tolerance. The other three involved masks, clipping and blending. If a brand color needs to match exactly, proof it against the Photoshop original.",
  breakdown: "How closely did PhotoCraft match Photoshop?",
  // i18n-ignore: English editorial edition only.
  uncounted:
    "The other four of our 26 files aren’t counted here. Three are 32-bit images, which need a different kind of color comparison. The fourth has an artboard, and PhotoCraft exported it at a larger size than Photoshop did.",
  identical: "Identical",
  accepted: "Small differences",
  outside: "Larger differences",
  psdGrade: "PhotoCraft · Max difference",
  readerStatus: "Compositor · PSD reader",
  pass: "Pass",
  fail: "Fail",
  unscored: "Unscored",
  rejected: "Rejected",
  gradeMethod: "How we grade imports",
  compareCode: "Pixel comparison code",
  csv: "Download all 26 results (CSV)",
  comparison:
    "PhotoCraft opened all 26 files in our small PSD test set. Each isolates a feature such as a blend mode or a color adjustment. Three 32-bit files needed a different color conversion and one artboard came out at the wrong size.",
  decoded: "Decoded",
  compositor:
    "Compositor’s PSD reader handled 23 of the same 26 files. It rejected the three 32-bit images. That tells us which files it could read, but the yellow nebula shows why we also look at what appears on the canvas.",
  psdMethod:
    "We compared the red, green and blue values of every pixel on a scale of 0 to 255. A difference of up to eight levels in each channel counted as small. The percentages below show how much of the picture exceeded that limit. We excluded three 32-bit files and one artboard with a different crop. These small compatibility samples are separate from the Mac performance tests and the artwork above.",
  psdFile: "Source PSD",
  threshold: "Area outside tolerance",
  evidence: "Test files, code and results",
  sample: "Choose a sample file",
};
