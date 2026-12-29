import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import macApps from "../../../scripts/store-evidence/psd-import/mac-apps/results.json";
import psds from "../../../scripts/store-evidence/psd-import/sources.json";
import { localizeStoreHref } from "../docs-locale";
import { benchmarkMethodology } from "./benchmark-pages";
import type { Switching } from "./guides/switching";
import type { Credit, FileCell, Inline } from "./guides/types";
import { works } from "./guides/works";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { Highlights } from "./store-highlights";
import { evidenceUrl } from "./store-photo-report-data";
import { CreditLine, creditText } from "./store-picture-credit";
import { SwitchingAnswer } from "./store-switching";

function usePsdCopy() {
  const i18n = useOptionalLocale();
  const translate = useT();
  const isLocalized = Boolean(i18n && i18n.locale !== "en-US");
  const psdText = (key: string, params?: Record<string, string | number>) =>
    isLocalized ? translate("psdFidelity." + key, params) : undefined;
  return { locale: i18n?.locale, isLocalized, psdText };
}

export type FileView = {
  name: string;
  result: string;
  source: string;
  credit?: Credit;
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
  const { psdText } = usePsdCopy();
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
        aria-label={psdText("sample") ?? article.sample}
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
  const { psdText } = usePsdCopy();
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
              <span className={creditText}>
                <CreditLine credits={[file.credit]} />
              </span>
            )}
            <a className="underline! underline-offset-4" href={file.source}>
              {file.sourceLabel ??
                psdText("viewSourceFile") ??
                "View source file"}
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
  const { psdText } = usePsdCopy();
  return (
    <details className="group mt-6 border-y border-[var(--b-border-subtle)] text-sm leading-relaxed text-[var(--b-text-secondary)]">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 py-4 [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-2 text-[var(--b-text-primary)]">
          {psdText("seeAll", { summary }) ?? article.seeAll + " " + summary}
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
const omegaNebula: FileView & { sourceLabel: string } = {
  anchor: "psd-m17",
  name: "Omega Nebula", // i18n-ignore: English editorial edition only.
  source: "https://esahubble.org/projects/fits_liberator/m17data/",
  sourceLabel: "Download the Hubble project",
  result:
    "Hiding the adjustment on the red exposure turned the warm dust clouds blue in both editors.",
  credit: works.omegaNebula,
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
export const psdNote = `These ${psdGrade.total} small sample files don’t count toward a grade.`;
/** How we counted the templates behind the line under the grades. */
// i18n-ignore: English benchmark edition.
export const templateMethod =
  "We used free Photoshop templates from two design sites with PhotoCraft’s web edition, version 0.24.6, and Compositor 1.9.5. We compared how each template looked in the app and in Photoshop. Then we made one edit in the app, saved a PSD and compared it in Photoshop with the same edit made there. A script checked that each edit was there. Two AI reviewers compared the pictures without knowing which app made them. When they disagreed, a third one decided. We’d planned 20 templates, but only 19 passed our checks. One download was larger than our usual 100 MB limit. After others had dropped out, we raised the limit to 250 MB to include it. Main problems in the templates that failed in PhotoCraft: texture, shine or shading that was missing or flatter when the file opened (3). In all three, the saved copy looked right in Photoshop. Main problems in the templates that failed in Compositor: texture, light or shading that was missing or flatter (7) and clearly different colors (2).";

function PixelBenchmark() {
  const { psdText } = usePsdCopy();
  return (
    <figure id="psd-benchmark" className="m-0 min-w-0 scroll-mt-36">
      <figcaption className="mb-4 font-medium">
        {psdText("breakdown", { total: psdGrade.total }) ?? article.breakdown}
      </figcaption>
      <div className="grid gap-3">
        {[
          {
            label: psdText("identical") ?? article.identical,
            count: exactCount,
            color: "bg-emerald-400",
          },
          {
            label: psdText("accepted") ?? article.accepted,
            count: psdGrade.passed - exactCount,
            color: "bg-amber-300",
          },
          {
            label: psdText("outside") ?? article.outside,
            count: psdGrade.total - psdGrade.passed,
            color: "bg-rose-400",
          },
        ].map(({ label, count, color }) => (
          <div
            className="grid grid-cols-[minmax(0,9rem)_minmax(3rem,1fr)_2ch] items-center gap-3 text-sm"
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
  const { locale, psdText } = usePsdCopy();
  return (
    <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2">
      <a
        className="underline! underline-offset-4"
        href={localizeStoreHref(
          benchmarkMethodology.path + "#evidence",
          locale,
        )}
      >
        {psdText("gradeMethod") ?? article.gradeMethod}
      </a>
      <a
        className="underline! underline-offset-4"
        href={evidenceUrl.replace("/README.md", "/" + folder + "/compare.py")}
      >
        {psdText("compareCode") ?? article.compareCode}
      </a>
    </div>
  );
}

function PsdResult({ opened, ...result }: MacResult & { opened: boolean }) {
  const { psdText } = usePsdCopy();
  const difference = peakDifference(result);
  if (difference === undefined)
    return opened
      ? (psdText("unscored") ?? article.unscored)
      : (psdText("rejected") ?? article.rejected);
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
        {passed
          ? (psdText("pass") ?? article.pass)
          : (psdText("fail") ?? article.fail)}
      </span>
      <span className="block text-xs">{difference}</span>
    </>
  );
}

function localizeSwitching(
  switching: Switching,
  psdText: (
    key: string,
    params?: Record<string, string | number>,
  ) => string | undefined,
): Switching {
  const translateCell = (cell: FileCell): FileCell => {
    if (typeof cell !== "object") return cell;
    const lookedRight = /^(\d+) of (\d+) looked right$/.exec(cell.text);
    if (lookedRight) {
      return {
        ...cell,
        text:
          psdText("switchLookedRight", {
            passed: Number(lookedRight[1]),
            total: Number(lookedRight[2]),
          }) ?? cell.text,
      };
    }
    const map: Record<string, string> = {
      "Kept, still editable": "switchKeptEditable",
      "Kept, but less editable": "switchKeptLessEditable",
      "Opened our small test file": "switchOpenedSmall",
      "Didn’t open": "switchDidntOpen",
    };
    const key = map[cell.text];
    return key ? { ...cell, text: psdText(key) ?? cell.text } : cell;
  };
  const rowMap: Record<string, string> = {
    "Photoshop templates": "switchRowTemplates",
    "Moving or hiding one layer in them": "switchRowLayer",
    "32-bit PSDs": "switchRow32Bit",
  };
  const cols = switching.table.columns;
  const appsText =
    cols.length === 2
      ? (psdText("switchOr", { a: cols[0] ?? "", b: cols[1] ?? "" }) ??
        cols.join(" or "))
      : cols.join(", ");
  const translateNote = (parts: Inline[]): Inline[] =>
    parts.map((part) => {
      if (typeof part === "string") {
        if (part.startsWith("**In PhotoCraft’s web edition (0.24.6)"))
          return psdText("switchNoteWebSamples") ?? part;
        if (
          part.startsWith(
            "**A file can look different in PhotoCraft and still look right back in Photoshop.**",
          )
        )
          return psdText("switchNoteBackInPs") ?? part;
        return part;
      }
      if (part.text === "Results")
        return { ...part, text: psdText("switchNoteResultsLink") ?? part.text };
      if (part.text === "Files back in Photoshop")
        return {
          ...part,
          text: psdText("switchNoteBackInPsLink") ?? part.text,
        };
      return part;
    });
  return {
    ...switching,
    heading: psdText("switchHeading", { apps: appsText }) ?? switching.heading,
    table: {
      ...switching.table,
      rowLabel: psdText("switchBring") ?? switching.table.rowLabel,
      takeaway: psdText("switchLead") ?? switching.table.takeaway,
      rows: switching.table.rows.map((row) => {
        const key = rowMap[row.app];
        return {
          ...row,
          app: (key && psdText(key)) || row.app,
          cells: row.cells.map(translateCell),
        };
      }),
    },
    notes: switching.notes.map(translateNote),
  };
}

/** `solo` is a review's own heading and introduction. */
export function PsdFidelity({
  solo,
  switching,
  score,
}: {
  solo?: {
    heading: string;
    body: string;
    warning?: string;
    sampleDetails?: string;
  };
  switching?: Switching | undefined;
  score?: number | null | undefined;
} = {}) {
  const { isLocalized, psdText } = usePsdCopy();
  const Heading = switching ? "h3" : "h2";
  const localizedSwitching =
    switching && isLocalized
      ? localizeSwitching(switching, psdText)
      : switching;
  const localizedMethod = psdText("templateMethod") ?? templateMethod;
  const examples: FileView[] = isLocalized
    ? [
        {
          ...omegaNebula,
          name: psdText("omegaName") ?? omegaNebula.name,
          sourceLabel: psdText("omegaSourceLabel") ?? omegaNebula.sourceLabel,
          result: psdText("omegaResultText") ?? omegaNebula.result,
          images: omegaNebula.images.map((img) => ({
            ...img,
            label:
              img.label === "Original"
                ? (psdText("omegaOriginal") ?? img.label)
                : img.label === "PhotoCraft for Mac"
                  ? (psdText("omegaPhotoCraftMac") ?? img.label)
                  : img.label,
          })),
        },
      ]
    : psdExamples;
  const summaryText =
    psdText("resultFiles", { count: psds.length }) ??
    psds.length + " " + article.resultFiles;
  return (
    <section
      id="file-compatibility"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      {localizedSwitching && (
        <div className="mb-8 grid gap-4">
          <SwitchingAnswer
            switching={localizedSwitching}
            score={score}
            method={solo ? undefined : localizedMethod}
          />
        </div>
      )}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-12">
        <div className="grid min-w-0 content-start gap-3.5">
          <Heading
            className={
              "m-0 font-medium tracking-tight " +
              (switching ? "text-xl" : "text-2xl")
            }
          >
            {solo?.heading ?? psdText("psdHeading") ?? article.psdHeading}
          </Heading>
          {(solo?.body ?? psdText("comparison") ?? article.comparison)
            .split("\n\n")
            .map((paragraph) => (
              <p
                key={paragraph}
                className="m-0 max-w-[68ch] leading-relaxed text-[var(--b-text-secondary)]"
              >
                <Highlights text={paragraph} />
              </p>
            ))}
          {solo?.warning && (
            <p className="m-0 leading-relaxed">{solo.warning}</p>
          )}
        </div>
        <div className="min-w-0">
          <PixelBenchmark />
        </div>
      </div>
      <FileDetails summary={summaryText}>
        <p className="my-4 lg:max-w-[75%]">
          {psdText("exclusions") ?? article.exclusions}
        </p>
        {!solo && !switching && (
          <p className="my-4 lg:max-w-[75%]">{localizedMethod}</p>
        )}
        {solo?.sampleDetails?.split("\n\n").map((part) => (
          <p key={part} className="my-4 lg:max-w-[75%]">
            <Highlights text={part} />
          </p>
        ))}
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span>
            {solo
              ? (psdText("soloGrade", { total: psdGrade.total }) ??
                article.soloGrade)
              : (psdText("gradeLabel", { total: psdGrade.total }) ??
                article.gradeLabel)}
          </span>
        </p>
        {!solo && (
          <p className="max-w-[72ch] leading-relaxed text-[var(--b-text-secondary)]">
            {psdText("compositor") ?? article.compositor}
          </p>
        )}
        <p className="mb-3 mt-6 max-w-[74ch] text-sm text-[var(--b-text-secondary)]">
          {psdText("exampleScope") ?? article.exampleScope}
        </p>
        <FileGallery files={examples} />
        <p
          id="psd-handoff"
          className="mt-5 max-w-[72ch] scroll-mt-36 leading-relaxed text-[var(--b-text-secondary)]"
        >
          {solo
            ? (psdText("soloHandoff") ?? article.soloHandoff)
            : (psdText("existing") ?? article.existing)}
        </p>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm underline underline-offset-4">
          <a
            href={evidenceUrl.replace(
              "/README.md",
              "/psd-import/mac-apps/README.md",
            )}
          >
            {psdText("handoff") ?? article.handoff}
          </a>
        </div>
        <p className="my-4 lg:max-w-[75%]">
          {psdText("sampleScope") ?? article.sampleScope}
        </p>
        <p className="my-4 lg:max-w-[75%]">
          {psdText("psdMethod") ?? article.psdMethod}
        </p>
        <p className="my-4 lg:max-w-[75%]">
          {psdText("photoshopMisses") ?? article.photoshopMisses}
        </p>
        {!solo && (
          <>
            <p className="my-4 lg:max-w-[75%]">
              {psdText("compositorCopies") ?? article.compositorCopies}
            </p>
            <p className="my-4 lg:max-w-[75%]">
              {psdText("posterScope") ?? article.posterScope}
            </p>
          </>
        )}
        <p className="my-4 lg:max-w-[75%]">
          {psdText("thresholdKey") ?? article.thresholdKey}
        </p>
        <p className="my-4 lg:max-w-[75%]">
          {psdText("omegaResult") ?? article.omegaResult}
        </p>
        <GradingLinks folder="psd-import" />

        <table className="w-full table-fixed text-left text-xs [overflow-wrap:anywhere] sm:text-sm">
          <thead>
            <tr>
              <th scope="col" className="w-[32%] font-medium">
                {psdText("psdFile") ?? article.psdFile}
              </th>
              <th scope="col" className="text-right font-medium">
                {psdText("threshold") ?? article.threshold}
              </th>
              <th scope="col" className="w-[22%] ps-2 text-right font-medium">
                {psdText("psdGrade") ?? article.psdGrade}
              </th>
              {!solo && (
                <th scope="col" className="w-[24%] ps-2 text-right font-medium">
                  {psdText("compositorPsdGrade") ?? article.compositorPsdGrade}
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
                    ? (psdText("exact") ?? "Exact")
                    : row.over8Percent === undefined
                      ? row.depth === 8
                        ? (psdText("sizeDiffers") ?? "Size differs")
                        : (psdText("bitDepth", { depth: row.depth }) ??
                          row.depth + "-bit")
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
    "Compare the color of the dust clouds in this separate example, a layered photo of the Omega Nebula.",
  gradeLabel:
    "PhotoCraft passed 17 of the 22 files eligible for comparison. Compositor passed nine. " +
    compositorPsdDetail +
    " " +
    psdNote,
  // i18n-ignore: English review only.
  soloGrade:
    psdNote +
    " In our original test, a Hue/Saturation adjustment turned green areas gray. The green returned in Agent-Native Desktop 0.2.2541, though colors on the left still differed.",
  soloHandoff:
    "All 26 PhotoCraft PSDs reopened in Photoshop with their layers. The only edit was an empty layer, so these results don’t cover changes to masks, text or filters.",
  handoff: "How the two Mac apps compare",
  existing:
    "All 26 files saved in PhotoCraft reopened in Photoshop. The only edit was an empty layer. Patterns and Hue/Saturation adjustments could still shift colors.",
  breakdown: `Color differences across ${psdGrade.total} PSDs`,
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
    "A PSD can look right and still be harder to edit. For a pass, the picture had to look right in both editors and keep an added layer when it returned to Photoshop.",
  compositor:
    "Compositor couldn’t open the three 32-bit files. It warned about most changes, skipped Brightness/Contrast, Exposure, Invert and Threshold layers and showed no visible effect for Curves.",
  posterScope:
    "In separate examples, Compositor 2.1.1 changed the nebula’s colors and clipped the city name, while 1.9.5 turned a poster headline into pixels on export. We used PhotoCraft’s Mac app for the city name, mask, cutout and brush comparisons.",
  sampleScope:
    "Each of the 26 open-source samples isolates one feature, so these results don’t tell us how large projects open. Our only edit in PhotoCraft 0.24.6 or Compositor 2.1.1 for Mac was an empty layer, so we didn’t test changes to masks, text or filters.",
  exclusions:
    "On Mac, we compared colors in 22 of the 26 PSDs. Three 32-bit files needed a different color comparison, and one artboard exported at different sizes.",
  photoshopMisses:
    "In the original PhotoCraft test, about one pixel in ten exceeded the limit on patterns and Hue/Saturation. The other three misses involved masks, clipping and blending. When we retested the Hue/Saturation file in Agent-Native Desktop 0.2.2541, the share of pixels more than eight levels off Photoshop’s saved image fell from 10.25% to 2.33%. Colors on the left still differed.",
  omegaResult:
    "With the red exposure adjustment hidden, the Omega Nebula exports from Photoshop and PhotoCraft on Mac differed by at most six levels per color channel.",
  thresholdKey:
    "The number under Pass or Fail shows the larger color difference, either in the app or back in Photoshop after saving. These samples are separate from the artwork above.",
  psdMethod:
    "We compared the red, green and blue values of every pixel on a scale of 0 to 255. The percentages below show how much of PhotoCraft’s export differed by more than eight levels in any channel.",
  compositorCopies:
    "Compositor 2.1.1 opened 23 of the same 26 files, skipping Brightness/Contrast, Exposure, Invert and Threshold layers and showing no effect for Curves. We didn’t save copies that already looked wrong.",
  psdFile: "Source PSD",
  threshold: "PhotoCraft · Area outside tolerance",
  sample: "Choose a sample file",
};
