import { IconChevronDown } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import macApps from "../../../scripts/store-evidence/psd-import/mac-apps/results.json";
import psds from "../../../scripts/store-evidence/psd-import/sources.json";
import { benchmarkMethodology } from "./benchmark-pages";
import type { Switching } from "./guides/switching";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { evidenceUrl } from "./store-photo-report-data";
import { SwitchingAnswer } from "./store-switching";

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
      </summary>
      <div className="pb-5">
        {children}
        <DataDate section="features" />
      </div>
    </details>
  );
}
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
    "We hid the adjustment on the red exposure. The warm dust clouds turned blue in both editors. The two exports differed by at most six levels per color channel.",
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
      label: "PhotoCraft for Mac", // i18n-ignore: English editorial edition only.
      src: "/store-preview/samples/psd/m17-pc-off.webp",
    },
  ],
};
export const psdExamples = [omegaNebula];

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
export const compositorPsdDetail =
  "Five of those nine came back less editable: a color adjustment was dropped, or Smart Objects, shapes or fill layers became plain pixels.";
/** What the small samples show, now that they don’t count toward a grade. */
// i18n-ignore: English benchmark edition.
export const psdNote = `These ${psdGrade.total} small sample files come from an open-source test set and don’t count toward a grade. They show whether individual Photoshop features look right, not how large real projects open.`;
/** How we counted the templates behind the line under the grades. */
// i18n-ignore: English benchmark edition.
export const templateMethod =
  "We used free Photoshop templates from two design sites with PhotoCraft’s web edition, version 0.24.6, and Compositor 1.9.5. We compared how each template looked in the app and in Photoshop. Then we made one edit in the app, saved a PSD and compared it in Photoshop with the same edit made there. A script checked that each edit was there. Two AI reviewers compared the pictures without knowing which app made them. When they disagreed, a third one decided. We’d planned 20 templates, but only 19 passed our checks. A grade needs 20, so this is only a count. One download was larger than our usual 100 MB limit. After others had dropped out, we raised the limit to 250 MB to include it. Main problems in the templates that failed in PhotoCraft: texture, shine or shading that was missing or flatter when the file opened (3). In all three, the saved copy looked right in Photoshop. Main problems in the templates that failed in Compositor: texture, light or shading that was missing or flatter (7) and clearly different colors (2).";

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
const exactCount = countedPsds.filter(
  ({ photocraft }) => passesPsd(photocraft) && peakDifference(photocraft) === 0,
).length;
const psdsByDifference = psds
  .map((row) => {
    const mac = macApps.find(({ id }) => id === row.id);
    if (!mac) throw new Error("Missing Mac app result: " + row.id);
    return { ...row, mac, over8Percent: mac.photocraft.over8Percent };
  })
  .sort((a, b) => (b.over8Percent ?? -1) - (a.over8Percent ?? -1));

function GradingLinks({ folder }: { folder: "psd-import" }) {
  return (
    <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2">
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
    </div>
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
  switching,
  score,
}: {
  solo?: { heading: string; body: string };
  switching?: Switching | undefined;
  score?: number | null | undefined;
} = {}) {
  const Heading = switching ? "h3" : "h2";
  return (
    <section
      id="file-compatibility"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      {switching && (
        <div className="mb-8 grid gap-4">
          <SwitchingAnswer
            switching={switching}
            score={score}
            method={solo ? undefined : templateMethod}
          />
        </div>
      )}
      <Heading
        className={
          "m-0 font-medium tracking-tight " +
          (switching ? "text-xl" : "text-2xl")
        }
      >
        {solo?.heading ?? article.psdHeading}
      </Heading>
      {!solo && !switching && (
        <p className="mt-3 mb-0 leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
          {templateMethod}
        </p>
      )}
      <p className="mt-3 mb-0 leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
        {solo?.body ?? article.comparison}
      </p>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span>{solo ? article.soloGrade : article.gradeLabel}</span>
      </p>
      <PixelBenchmark />
      {!solo && (
        <p className="max-w-[72ch] leading-relaxed text-[var(--b-text-secondary)]">
          {article.compositor}
        </p>
      )}
      <p className="mb-3 mt-6 max-w-[74ch] text-sm text-[var(--b-text-secondary)]">
        {article.exampleScope}
      </p>
      <FileGallery files={psdExamples} />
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
      </div>
      <FileDetails summary={psds.length + " " + article.resultFiles}>
        <p className="my-4 lg:max-w-[75%]">
          {article.psdMethod}
          {!solo && " " + article.compositorCopies}
        </p>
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
                  {row.mac.photocraft.maxDelta === 0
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

// Editorial content for the English comparison edition.
const article = {
  seeAll: "See all",
  resultFiles: "files and results",
  psdHeading: "PSD compatibility",
  exampleScope:
    "The Omega Nebula example compares both Mac apps on one layered photo. It’s separate from the 22 files used for the grade.",
  gradeLabel:
    "PhotoCraft passed 17 of the 22 files we could compare. Compositor passed nine. " +
    compositorPsdDetail +
    " " +
    psdNote,
  // i18n-ignore: English review only.
  soloGrade:
    psdNote +
    " Most exports looked identical or nearly so. In one file, a Hue/Saturation layer turned pink and green areas gray.",
  soloHandoff:
    "All 26 PSDs saved in PhotoCraft’s Mac app opened in Photoshop with their layers. The only edit was adding an empty layer, so this tells you little about changes to masks, text or filters. Check brand colors against the original before sending the file.",
  handoff: "How the two Mac apps compare",
  existing:
    "All 26 files saved in PhotoCraft reopened in Photoshop after the addition of an empty layer. Changes to masks, text and filters weren’t part of that check. In the small samples, PhotoCraft differed most on patterns and Hue/Saturation. About one pixel in ten fell outside our color tolerance in those examples. The other three differences involved masks, clipping and blending. Check brand colors against the Photoshop original.",
  breakdown: "How closely did PhotoCraft match Photoshop?",
  // i18n-ignore: English editorial edition only.
  uncounted:
    "The other four of our 26 files aren’t counted here. Three are 32-bit images, which need a different kind of color comparison. The fourth has an artboard, and we couldn’t compare the two exports at the same size.",
  identical: "Identical",
  accepted: "Small differences",
  outside: "Larger differences",
  psdGrade: "PhotoCraft · Max difference",
  compositorPsdGrade: "Compositor · Max difference",
  pass: "Pass",
  fail: "Fail",
  unscored: "Not compared",
  rejected: "Rejected",
  gradeMethod: "How we checked these files",
  compareCode: "Pixel comparison code",
  comparison:
    "We also tried the same 26 small PSDs in the PhotoCraft 0.24.6 and Compositor 2.1.1 Mac apps. Each isolates a feature such as a blend mode or a color adjustment. To pass, a file has to look right in the app, then open in Photoshop from a saved copy with our edit in place and still look right.",
  compositor:
    "Compositor opened 23 of the same 26 files and turned down the three 32-bit ones. Before importing most of them, it listed what it would change or leave out. Color adjustments caused most of its misses. It skipped Brightness/Contrast, Exposure, Invert and Threshold layers, and Curves made no visible difference.",
  psdMethod:
    "We compared the red, green and blue values of every pixel on a scale of 0 to 255. A difference of up to eight levels in each channel counted as small. The percentages below show how much of the picture exported by PhotoCraft’s Mac app exceeded that limit. The number under Pass or Fail is the largest difference we found, in the app or in Photoshop after saving. We excluded three 32-bit files and one artboard with a different crop. These small compatibility samples are separate from the artwork above.",
  compositorCopies:
    "We didn’t save copies of files that already looked wrong in Compositor.",
  psdFile: "Source PSD",
  threshold: "PhotoCraft · Area outside tolerance",
  sample: "Choose a sample file",
};
