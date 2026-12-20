import { IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import visible from "../../../scripts/store-evidence/editors/m2/medians.json";
import saves from "../../../scripts/store-evidence/editors/save/results.json";
import designExports from "../../../scripts/store-evidence/figexports/chart-input.json";
import photoshop from "../../../scripts/store-evidence/photocraft/photoshop/results.json";
import photo from "../../../scripts/store-evidence/photocraft/results.json";
import large from "../../../scripts/store-evidence/psd-import/large.json";
import workflow from "../../../scripts/store-evidence/psd-import/workflow/summary.json";
import { DataDate } from "./store-data-date";
import { EditorOpen } from "./store-editor-open";
import { Highlights } from "./store-highlights";
import { evidenceUrl } from "./store-photo-report-data";

type Row = { task: string; values: number[]; image?: string };
export function TimingChart({ names, rows }: { names: string[]; rows: Row[] }) {
  const max = Math.max(...rows.flatMap((row) => row.values));
  return (
    <figure className="m-0">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm">
        <span>{article.median}</span>
        <span className="flex flex-wrap gap-4">
          {names.map((name, i) => (
            <span key={name} className="inline-flex items-center gap-2">
              <span
                aria-hidden
                className={
                  "size-3 rounded-sm " +
                  ["bg-sky-300", "bg-violet-300", "bg-amber-200"][i]
                }
              />
              {name}
            </span>
          ))}
        </span>
      </figcaption>
      {rows.map(({ task, values, image }) => (
        <div
          key={task}
          className="grid items-center gap-2 border-t border-[var(--b-border-subtle)] py-3 md:grid-cols-[14rem_1fr]"
        >
          <span className="flex items-center gap-3">
            {image && (
              <a href={image} className="group relative shrink-0">
                <img
                  decoding="async"
                  loading="lazy"
                  className="size-12 rounded-md bg-white/5 object-contain"
                  src={image}
                  alt={"View " + task + " file preview"}
                />
                <img
                  decoding="async"
                  loading="lazy"
                  aria-hidden
                  alt=""
                  src={image}
                  className="pointer-events-none absolute bottom-full start-0 z-20 mb-1 hidden w-56 max-w-none rounded-lg bg-black shadow-xl group-hover:block group-focus-visible:block"
                />
              </a>
            )}
            {task}
          </span>
          <div className="space-y-1">
            {values.map((value, i) => (
              <div
                key={names[i]}
                className="grid grid-cols-[1fr_5.5rem] items-center gap-3 text-sm tabular-nums"
              >
                <span className="sr-only">{names[i]}</span>
                <div className="h-3 rounded-sm bg-white/5">
                  <div
                    className={
                      "h-full rounded-sm " +
                      ["bg-sky-300", "bg-violet-300", "bg-amber-200"][i]
                    }
                    style={{ width: (100 * value) / max + "%" }}
                  />
                </div>
                <span className="text-end">
                  {value >= 1000
                    ? (value / 1000).toFixed(2) + " s"
                    : Number(value.toFixed(2)) + " ms"}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </figure>
  );
}
export function TimingSection({
  heading = article.performance,
  summary,
  children,
  more,
  method,
}: {
  heading?: string;
  summary: string;
  children: ReactNode;
  more: ReactNode;
  method: string;
}) {
  return (
    <section
      id="performance"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-7"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">{heading}</h2>
      <p className="my-4 lg:max-w-[75%] leading-relaxed text-[var(--b-text-secondary)]">
        <Highlights text={summary} />
      </p>
      {children}
      <details className="group border-t border-[var(--b-border-subtle)]">
        <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden py-4 text-sm">
          Methodology
          <IconChevronDown
            size={17}
            aria-hidden
            className="shrink-0 group-open:rotate-180"
          />
        </summary>
        {more}
        <a
          className="inline-block my-4 text-sm underline underline-offset-4"
          href={method}
        >
          {article.setup}
        </a>
      </details>
      <div className="mt-2">
        <DataDate section="performance" />
      </div>
    </section>
  );
}
function measurement<T>(value: T | undefined, label: string): T {
  if (value === undefined) throw new Error(`Missing benchmark data: ${label}`);
  return value;
}

export function EditorTiming() {
  const names = ["VS Code", "VS Code (OSS)", "Lapce", "CodeEdit", "Zed"];
  const values = ({ VS, OSS, Lapce, CodeEdit, Zed }: typeof visible) => [
    VS,
    OSS,
    Lapce,
    CodeEdit,
    Zed,
  ];
  return (
    <TimingSection
      summary={article.editorSummary}
      method={evidenceUrl.replace("/README.md", "/editors/save/README.md")}
      more={
        <>
          <p className="text-sm leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
            {article.visibleMethod}{" "}
            <a
              className="underline underline-offset-4"
              href={evidenceUrl.replace("/README.md", "/editors/m2/README.md")}
            >
              {article.visibleSource}
            </a>
          </p>
          <p className="text-sm leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
            {article.saveMethod}
          </p>
        </>
      }
    >
      <EditorOpen />
      <SpeedRow
        label={article.visibleEdit}
        note={article.visibleScale}
        names={names}
        values={values(visible)}
      />
      <SpeedRow
        label={article.editAndSave}
        note={article.saveScale}
        names={names}
        values={values(saves.medians)}
      />
    </TimingSection>
  );
}
function SpeedRow({
  label,
  note,
  names,
  values,
}: {
  label: string;
  note: string;
  names: string[];
  values: number[];
}) {
  const colors: Record<string, string> = {
    "VS Code": "bg-sky-300",
    "VS Code (OSS)": "bg-violet-300",
    Zed: "bg-amber-200",
    CodeEdit: "bg-emerald-300",
    Lapce: "bg-rose-300",
  };
  return (
    <div
      role="group"
      aria-label={label}
      className="grid items-center gap-3 border-t border-[var(--b-border-subtle)] py-4 md:grid-cols-[15rem_1fr]"
    >
      <div>
        {label}
        <span className="block text-sm text-[var(--b-text-secondary)]">
          {note}
        </span>
      </div>
      <div className="space-y-2">
        {names.map((name, i) => (
          <div
            key={name}
            className="grid grid-cols-[7rem_1fr_5.5rem] items-center gap-2 text-sm tabular-nums"
          >
            <span>{name}</span>
            <div className="h-3 rounded-sm bg-white/5">
              <div
                className={"h-full rounded-sm " + colors[name]}
                style={{
                  width:
                    (100 * measurement(values[i], name)) / Math.max(...values) +
                    "%",
                }}
              />
            </div>
            <span className="text-end">
              {Number(measurement(values[i], name).toFixed(2))} ms
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PhotoTiming() {
  const seconds = (ms: number) => (ms / 1000).toFixed(2);
  return (
    <TimingSection
      summary={`Opening an 11-layer photo, inverting one layer and saving a PNG took **${seconds(workflow.photoshop.medianMs)} seconds in Photoshop** and **${seconds(workflow.photocraft.medianMs)} seconds in PhotoCraft** on the same Mac. Only the browser test included waiting for the image to redraw.`}
      method={evidenceUrl.replace("/README.md", "/psd-import/README.md")}
      more={
        <div className="mb-5">
          <p className="lg:max-w-[75%]">
            {article.psdSetup}{" "}
            <a
              className="underline"
              href="https://www.pexels.com/photo/417173/"
            >
              mountain photo
            </a>
            {article.psdRepeat}{" "}
            <a
              className="underline"
              href={evidenceUrl.replace(
                "/README.md",
                "/psd-import/workflow/README.md",
              )}
            >
              complete edit
            </a>
            {article.psdResults}
          </p>
          <h3 className="text-base">{article.posterHeading}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {[
              ["PhotoCraft", "editor"],
              ["Photoshop", "photoshop"],
            ].map(([app, file]) => (
              <figure key={file} className="m-0">
                <a href={"/store-preview/samples/riviera-" + file + ".webp"}>
                  <img
                    decoding="async"
                    loading="lazy"
                    className="aspect-video w-full object-contain"
                    src={"/store-preview/samples/riviera-" + file + ".webp"}
                    alt={"Riviera poster and its layers in " + app}
                  />
                </a>
                <figcaption>{app}</figcaption>
              </figure>
            ))}
          </div>
          <p className="lg:max-w-[75%]">
            {article.opened}{" "}
            <a className="underline" href="/store-preview/samples/riviera.psd">
              {article.samePsd}
            </a>{" "}
            {article.posterMethod}{" "}
            <a
              className="underline"
              href={evidenceUrl.replace("/README.md", "/photocraft/README.md")}
            >
              poster results
            </a>{" "}
            include the warm-up and the excluded drag-and-drop test.
          </p>
        </div>
      }
    >
      <TimingChart
        names={["PhotoCraft web", "Photoshop desktop"]}
        rows={[
          {
            task: "Complete edit",
            values: [workflow.photocraft.medianMs, workflow.photoshop.medianMs],
          },
          {
            task: "Open the 145 MiB PSD",
            values: [large.photocraft.openMs, large.photoshop.openMs],
          },
          {
            task: "Invert one layer",
            values: [large.photocraft.invertMs, large.photoshop.invertMs],
          },
          {
            task: "Export PNG",
            values: [large.photocraft.pngMs, large.photoshop.pngMs],
          },
          {
            task: "Export JPEG",
            values: [large.photocraft.jpegMs, large.photoshop.jpegMs],
          },
        ]}
      />
      <p className="my-4 lg:max-w-[75%] leading-relaxed text-[var(--b-text-secondary)]">
        {article.stepTiming}{" "}
        <span className="text-[var(--b-text-primary)]">
          {Number(photo.medianMs.toFixed(2))} ms
        </span>{" "}
        {article.photoshopTime}{" "}
        <span className="text-[var(--b-text-primary)]">
          {Number(photoshop.medianMs.toFixed(2))} ms
        </span>
        .
      </p>
    </TimingSection>
  );
}

export function ImportTiming() {
  const names = ["FigCraft", "Figma", "OpenPencil"];
  const rows = ["PNG", "JPEG", "SVG", "PDF"].map((format) => ({
    task: format,
    values: names.map((app) =>
      measurement(
        designExports.series.find(
          (row) => row.app === app && row.format === format,
        )?.medianMs,
        app + " " + format,
      ),
    ),
  }));
  return (
    <TimingSection
      summary={article.exportSummary}
      method={evidenceUrl.replace("/README.md", "/figexports/README.md")}
      more={
        <p className="text-sm leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
          {article.exportMethod}
        </p>
      }
    >
      <TimingChart names={names} rows={rows} />
    </TimingSection>
  );
}

// Editorial content for the English comparison edition.
const article = {
  median: "Median time · Lower is faster",
  performance: "Performance comparison",
  setup: "Test setup, code and results",
  editorSummary:
    "In four editors, we saw the **first typed character within 67 ms** in the median trial. CodeEdit took 131 ms. The character could appear between screenshots, so close results are hard to distinguish. The separate save test used a larger file on a different Mac.",
  visibleEdit: "First visible edit",
  visibleScale: "1.8 MiB YAML · Median on M2 Pro",
  visibleMethod:
    "We sent an x to the start of an open file and timed the first screenshot showing it. Each median covers three runs and includes capture time. VS Code (OSS) ran in Chrome through a local code-server.",
  visibleSource: "See the paired screenshots and edit timings",
  editAndSave: "Edit and save",
  saveScale: "10 MiB text · Median on M4 Max",
  saveMethod:
    "We sent keyboard shortcuts to Lapce, CodeEdit and Zed. An extension sent commands to VS Code and VS Code (OSS), which ran locally in a browser. Each time, we added a letter, waited 5 ms and requested a save. We stopped the clock when the file grew, then checked every byte. We used the middle of 11 runs per editor after a warm-up on a shared Mac.",
  psdSetup: "We used an M4 Max and a 145 MiB PSD built from a",
  psdRepeat: ". After a warm-up, we took the median of five runs. In the",
  psdResults:
    ", both apps saved the inverted image. Their PNGs differed by at most two levels per color channel. In separate tests we undid the edit before exporting. The apps used different compression settings.",
  posterHeading: "Opening the Riviera poster",
  opened: "We opened the",
  samePsd: "same PSD",
  posterMethod:
    "seven times after a warm-up on one M4 Max. Photoshop opened a local file. PhotoCraft ran in Chromium with the file already in memory. We stopped when each editor reported the selected layer, before checking the screen. The",
  stepTiming:
    "We timed the individual steps separately. Opening a smaller five-layer poster after warm-up took PhotoCraft",
  photoshopTime: "and Photoshop",
  exportSummary:
    "For the same storefront design, **all four formats typically took under half a second** in each editor. We timed the wait from pressing Export to seeing the file on disk. Figma ran online, while FigCraft and OpenPencil ran locally. That difference makes it hard to tell how much time each editor spent rendering.",
  exportMethod:
    "We exported one 1440 × 900 frame on the same M4 Max Mac. All three ran in Chrome windows. Each bar shows the median of seven exports after one warm-up. In Figma we pressed Space and checked the Downloads folder repeatedly. In FigCraft and OpenPencil we clicked Export and watched for the final filename. We excluded import and setup time. Font substitutions and compression settings can change how the files look.",
};
