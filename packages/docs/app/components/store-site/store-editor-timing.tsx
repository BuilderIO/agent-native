import cli from "../../../scripts/store-evidence/fig-import/cli.json";
import { IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import visible from "../../../scripts/store-evidence/editors/m2/medians.json";
import saves from "../../../scripts/store-evidence/editors/save/results.json";
import designImports from "../../../scripts/store-evidence/fig-import/results.json";
import designExports from "../../../scripts/store-evidence/figexports/chart-input.json";
import photoshop from "../../../scripts/store-evidence/photocraft/photoshop/results.json";
import photo from "../../../scripts/store-evidence/photocraft/results.json";
import large from "../../../scripts/store-evidence/psd-import/large.json";
import workflow from "../../../scripts/store-evidence/psd-import/workflow/summary.json";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { EditorOpen } from "./store-editor-open";
import { Grade } from "./store-grade";
import { Highlights } from "./store-highlights";
import { largeEditorTasks, medianMs } from "./store-performance-reading";
import { evidenceUrl } from "./store-photo-report-data";

type Row = { task: string; values: number[]; image?: string; names?: string[] };
export function TimingChart({ names, rows }: { names: string[]; rows: Row[] }) {
  const max = Math.max(...rows.flatMap((row) => row.values));
  return (
    <figure className="m-0">
      <figcaption className="mb-3 text-sm text-[var(--b-text-secondary)]">
        {article.median}
      </figcaption>
      {rows.map(({ task, values, image, names: editors = names }) => (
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
          <div className="space-y-2">
            {values.map((value, i) => (
              <div
                key={editors[i]}
                className="grid grid-cols-[minmax(0,40%)_1fr_5rem] items-center gap-2 text-xs tabular-nums sm:grid-cols-[11rem_1fr_5.5rem] sm:text-sm"
              >
                <EditorLabel
                  compact="inline"
                  name={measurement(editors[i], task)}
                />
                <div className="h-3 rounded-sm bg-white/5">
                  <div
                    className={
                      "h-full rounded-sm " +
                      ["bg-sky-300", "bg-violet-300", "bg-amber-200"][
                        names.indexOf(measurement(editors[i], task))
                      ]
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
  score,
  summary,
  children,
  more,
  method,
}: {
  heading?: string;
  score?: number | null | undefined;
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
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="m-0 text-2xl font-medium tracking-tight">{heading}</h2>
        <Grade value={score ?? null} />
      </div>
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

export function EditorTiming({
  app,
  score,
}: { app?: string; score?: number | null } = {}) {
  const allNames = ["VS Code", "VS Code (OSS)", "Lapce", "CodeEdit", "Zed"];
  const names = app ? ["VS Code", app] : allNames;
  const values = ({ VS, OSS, Lapce, CodeEdit, Zed }: typeof visible) =>
    [VS, OSS, Lapce, CodeEdit, Zed].filter((_, index) =>
      names.includes(allNames[index] ?? ""),
    );
  return (
    <TimingSection
      score={score}
      summary={
        app === "VS Code (OSS)"
          ? article.browserSummary
          : app
            ? article.pairSummary
            : article.editorSummary
      }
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
      {app !== "VS Code (OSS)" && <EditorOpen />}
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
      {(!app || app === "VS Code (OSS)") && (
        <>
          <SpeedRow
            label={article.openLarge}
            note={article.command}
            names={["VS Code", "VS Code (OSS)"]}
            values={largeEditorTasks.map((r) => r.openMs)}
          />
          <SpeedRow
            label={article.editLarge}
            note={article.command}
            names={["VS Code", "VS Code (OSS)"]}
            values={largeEditorTasks.map((r) => r.insertMs)}
          />
          <p className="my-4 text-sm text-[var(--b-text-secondary)]">
            {article.commandNote}{" "}
            <a
              className="underline"
              href={evidenceUrl.replace(
                "/README.md",
                "/editors/edit/README.md",
              )}
            >
              {article.commandSource}
            </a>
          </p>
        </>
      )}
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
            className="grid grid-cols-[8rem_1fr_5rem] items-center gap-2 text-xs tabular-nums sm:grid-cols-[8.5rem_1fr_5.5rem] sm:text-sm"
          >
            <EditorLabel compact="inline" name={name} />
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

export const photoTasks = [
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
];

export function PhotoTiming({ score }: { score?: number | null } = {}) {
  const seconds = (ms: number) => (ms / 1000).toFixed(2);
  return (
    <TimingSection
      score={score}
      summary={`**Photoshop for Mac finished faster** on this 145 MiB PSD. Opening the file, inverting a layer and exporting a PNG took **${seconds(workflow.photoshop.medianMs)} s** in Photoshop and **${seconds(workflow.photocraft.medianMs)} s** in PhotoCraft web. Only the browser test waited for a redraw. Only the PNG and JPEG saves to disk count toward the performance grade. Both used each editor’s own compression settings.`}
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
          <p>
            {article.redraw}{" "}
            <a
              className="underline!"
              href={evidenceUrl.replace(
                "/README.md",
                "/psd-import/refresh-adobe.tsv",
              )}
            >
              {article.readings}
            </a>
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
      <div id="psd-workflow" className="scroll-mt-36">
        <TimingChart
          names={["PhotoCraft web", "Photoshop desktop"]}
          rows={photoTasks}
        />
      </div>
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

export function ImportTiming({
  app,
  score,
}: { app?: string; score?: number | null } = {}) {
  const readers = (["FigCraft", "OpenPencil"] as const).filter(
    (name) => !app || app === name,
  );
  const imports = designImports.files.map(({ name, bytes, trials }) => ({
    task: name + " · " + Math.round(bytes / 1000) + " kB",
    names: readers,
    values: readers.map((reader) => {
      const times = trials
        .filter((t) => t.i > 0)
        .map((t) => t[reader].ms)
        .sort((a, b) => a - b);
      const left = measurement(
        times.at(Math.floor((times.length - 1) / 2)),
        name,
      );
      const right = measurement(times.at(Math.floor(times.length / 2)), name);
      return (left + right) / 2;
    }),
  }));
  const names = app ? ["Figma", app] : ["Figma", "FigCraft", "OpenPencil"];
  const rows = ["SVG", "PDF", "PNG", "JPEG"].map((format) => ({
    task: article.export + " " + format,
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
      score={score}
      summary={app ? article.importPair : article.exportSummary}
      method={evidenceUrl.replace("/README.md", "/figexports/README.md")}
      more={
        <div className="max-w-[76ch] space-y-3 text-sm leading-relaxed text-[var(--b-text-secondary)]">
          <p>
            {app === "FigCraft"
              ? article.figcraftImport
              : app === "OpenPencil"
                ? article.pencilImport
                : article.readers}{" "}
            <a
              className="underline! underline-offset-4"
              href={evidenceUrl.replace("/README.md", "/fig-import/README.md")}
            >
              {article.importSource}
            </a>
          </p>
          <p>{article.exportMethod}</p>
        </div>
      }
    >
      <TimingChart names={names} rows={rows} />
      <details className="group border-t border-[var(--b-border-subtle)]">
        <summary className="flex cursor-pointer list-none items-center gap-2 py-4 text-sm [&::-webkit-details-marker]:hidden">
          {article.allSizes}
          <IconChevronDown
            size={17}
            aria-hidden
            className="group-open:rotate-180"
          />
        </summary>
        <p className="mb-4 max-w-[78ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
          {article.importGap}{" "}
          <a
            className="underline! underline-offset-4"
            href={evidenceUrl.replace(
              "/README.md",
              "/storefront/figma/README.md",
            )}
          >
            {article.figmaHandoff}
          </a>
        </p>
        <TimingChart names={names} rows={imports} />
        <p className="my-4 max-w-[78ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
          {app !== "OpenPencil" && article.largeFigCraft}{" "}
          {app !== "FigCraft" && article.largePencil}
        </p>
        {app !== "OpenPencil" && (
          <>
            <h3 className="my-3 text-lg font-medium">{article.cli}</h3>
            <p className="text-sm text-[var(--b-text-secondary)]">
              {article.cliMethod}
            </p>
            <dl className="m-0">
              {cli.map((item) => (
                <div
                  key={item.name}
                  className="grid gap-1 border-t border-[var(--b-border-subtle)] py-3 sm:grid-cols-[1fr_auto]"
                >
                  <dt>{item.name}</dt>
                  <dd className="m-0 text-sm tabular-nums">
                    {Number(medianMs(item.render).toFixed(2))}{" "}
                    {article.cliRender} ·{" "}
                    {Number(medianMs(item.save).toFixed(2))} {article.cliSave}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </details>
    </TimingSection>
  );
}

// Editorial content for the English comparison edition.
const article = {
  cli: "FigCraft command line",
  cliMethod:
    "Medians of six runs on a shared M5 Pro, including startup. Rendering reads a Figma file and writes a PNG. Editing adds a rectangle to a converted document and saves it in FigCraft’s native format. All 24 edits reopened successfully.",
  cliRender: "ms to render",
  cliSave: "ms to edit and save",
  median: "Median time · Lower is faster",
  performance: "Performance comparison",
  setup: "Test setup, code and results",
  openLarge: "Open a 50 MiB text file",
  editLarge: "Insert a character in 50 MiB",
  command: "Extension command · M4 Max",
  commandNote:
    "The same extension opened a local file five times and inserted 55 characters in each editor. The timer stopped when the command finished, before checking the screen.",
  commandSource: "Large-file trials",
  browserSummary:
    "The grade combines the first visible edit on an M2 Pro with three extension commands on an M4 Max. The same extension ran in desktop VS Code and in a browser connected to code-server.",
  pairSummary:
    "The grade compares four desktop editors on an M2 Pro using the first capture with readable text and the first visible edit. Save times used different input methods, so they are shown separately.",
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
  redraw: `Photoshop 28.1 ran on macOS and PhotoCraft 0.24.6 ran in Chromium. When we required Photoshop to redraw the canvas, its median inversion time went from ${large.photoshop.invertMs} ms to 1.06 s.`,
  readings: "Redraw measurements",
  posterHeading: "Opening the Riviera poster",
  opened: "We opened the",
  samePsd: "same PSD",
  posterMethod:
    "seven times after a warm-up on one M4 Max. Photoshop opened a local file. PhotoCraft ran in Chromium with the file already in memory. We stopped when each editor reported the selected layer, before checking the screen. The",
  stepTiming:
    "We timed the individual steps separately. Opening a smaller five-layer poster after warm-up took PhotoCraft",
  photoshopTime: "and Photoshop",
  export: "Export",
  allSizes: ".fig file reads by size",
  importGap:
    "The timer stopped when the file was in memory, before the canvas appeared. We didn’t time Figma’s .fig imports. In a separate check, Figma opened a button set and updated both copies when we moved the original label.",
  figmaHandoff: "Figma file and results",
  figcraftImport:
    "We timed eight imports per file through FigCraft’s app command. The clock stopped before the design appeared on screen.",
  pencilImport:
    "We timed eight imports per file through OpenPencil’s core library. The clock stopped before the design appeared on screen.",
  readers:
    "We timed eight imports per file. FigCraft’s app command includes communication with the editor. OpenPencil’s library reads the file directly. Neither time includes drawing the canvas.",
  largeFigCraft: "FigCraft couldn’t open the 85.7 MB Nuxt UI design kit.",
  largePencil:
    "We stopped OpenPencil’s import of the 85.7 MB Nuxt UI kit after 90 seconds without a result.",
  importSource: "Import tests and files",
  importPair:
    "We exported the same 1440 × 900 frame in four formats. Figma ran online and the alternative ran locally. JPEG files differed in size, and we didn’t match compression quality.",
  exportSummary:
    "We exported the same 1440 × 900 frame in four formats. Figma ran online, while FigCraft and OpenPencil ran locally. JPEG files differed in size, and we didn’t match compression quality.",
  exportMethod:
    "We used the Aural storefront file for timing. We timed the wait from pressing Export until the file appeared on disk. All three editors ran in Chrome on the same M4 Max. Each export bar shows the median of seven exports after one warm-up. In Figma we pressed Space and checked the Downloads folder repeatedly. In FigCraft and OpenPencil we clicked Export and watched for the final filename. We excluded import and setup time. Font substitutions and compression settings can change how the files look.",
};
