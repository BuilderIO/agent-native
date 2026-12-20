import { IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import launches from "../../../scripts/store-evidence/editors/access/results.json";
import desktop from "../../../scripts/store-evidence/editors/edit/desktop.json";
import oss from "../../../scripts/store-evidence/editors/edit/oss.json";
import saves from "../../../scripts/store-evidence/editors/save/results.json";
import imports from "../../../scripts/store-evidence/fig-import/results.json";
import photoshop from "../../../scripts/store-evidence/photocraft/photoshop/results.json";
import photo from "../../../scripts/store-evidence/photocraft/results.json";
import large from "../../../scripts/store-evidence/psd-import/large.json";
import workflow from "../../../scripts/store-evidence/psd-import/workflow/summary.json";
import editable from "../../../scripts/store-evidence/storefront/editable.json";
import storefront from "../../../scripts/store-evidence/storefront/figma/results.json";
import { DataDate } from "./store-data-date";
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
                  className="size-12 rounded-md bg-white/5 object-contain"
                  src={image}
                  alt={"View " + task + " file preview"}
                />
                <img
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
  summary,
  children,
  more,
  method,
}: {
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
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {article.performance}
      </h2>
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

function median(sorted: number[]) {
  const mid = Math.floor(sorted.length / 2);
  const right = measurement(sorted[mid], "median");
  return sorted.length % 2
    ? right
    : (measurement(sorted[mid - 1], "median") + right) / 2;
}

export function EditorTiming() {
  const names = ["VS Code", "VS Code (OSS)"];
  const opens = desktop.medians.map((row) => ({
    task: row.MiB + " MiB text file",
    values: [
      row.openMs,
      measurement(
        oss.medians.find((other) => other.MiB === row.MiB),
        `OSS ${row.MiB} MiB`,
      ).openMs,
    ],
  }));
  const inserts = (first: boolean) =>
    desktop.medians.map(({ MiB }) => ({
      task: MiB + " MiB text file",
      values: [desktop, oss].map(({ runs }) => {
        const times = runs
          .filter((r) => r.trial > 0 && r.MiB === MiB)
          .flatMap((r) =>
            first ? r.insertMs.slice(0, 1) : r.insertMs.slice(1),
          )
          .sort((a, b) => a - b);
        return median(times);
      }),
    }));
  return (
    <TimingSection
      summary="We added one character to a **10 MiB file** and saved it in all five editors. **Zed** finished first by keyboard. With the same extension, **VS Code** saved sooner than the browser version running on a local server. Compare editors within each row."
      method={evidenceUrl.replace("/README.md", "/editors/README.md")}
      more={
        <>
          <h3 className="my-3 text-lg font-medium">{article.openFile}</h3>
          <TimingChart names={names} rows={opens.slice(0, 2)} />
          <h3 className="my-3 text-lg font-medium">{article.firstEdit}</h3>
          <TimingChart names={names} rows={inserts(true)} />
          <h3 className="my-3 text-lg font-medium">{article.laterEdit}</h3>
          <TimingChart names={names} rows={inserts(false)} />
          <p className="text-sm text-[var(--b-text-secondary)]">
            We timed five first inserts and 50 later inserts per size. Each
            insert ends when the editor accepts the change. It excludes typing
            and screen updates. VS Code (OSS) ran through code-server in a local
            browser. For launches we started with five fresh profiles per
            desktop editor. A helper can read the file before you can type.
            Code-server runs in a browser, so we excluded it from the desktop
            launch test. For saves, we timed eleven edits per app after a
            warmup, including a 5 ms pause before requesting a save. We stopped
            when the file grew by one byte. A background save could also trigger
            that check. We checked the full contents after every save. The
            keyboard and extension tests use different input methods, so their
            times aren’t directly comparable.
          </p>
        </>
      }
    >
      <p className="my-3 text-sm text-[var(--b-text-secondary)]">
        {article.scale}
      </p>
      <SpeedRow
        label="Edit and save by keyboard" // i18n-ignore: English editorial edition only.
        note="10 MiB · One character"
        names={["Zed", "Lapce", "CodeEdit"]}
        values={[
          saves.medians.Zed,
          saves.medians.Lapce,
          saves.medians.CodeEdit,
        ]}
      />
      <SpeedRow
        label="Edit and save by extension" // i18n-ignore: English editorial edition only.
        note="10 MiB · One character"
        names={names}
        values={[saves.medians.VS, saves.medians.OSS]}
      />
      <SpeedRow
        label="Open a large file" // i18n-ignore: English editorial edition only.
        note="50 MiB plain text"
        names={names}
        values={
          measurement(
            opens.find((row) => row.task === "50 MiB text file"),
            "50 MiB",
          ).values
        }
      />
      <SpeedRow
        label="Launch to first file access" // i18n-ignore: English editorial edition only.
        note="10 MiB · May still be loading"
        names={["Lapce", "CodeEdit", "Zed", "VS Code"]}
        values={[
          launches.medians.Lapce,
          launches.medians.CodeEdit,
          launches.medians.Zed,
          launches.medians.VS,
        ]}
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
    FigCraft: "bg-sky-300",
    "OpenPencil core": "bg-violet-300",
    Zed: "bg-amber-200",
    CodeEdit: "bg-emerald-300",
    Lapce: "bg-rose-300",
  };
  return (
    <div className="grid items-center gap-3 border-t border-[var(--b-border-subtle)] py-4 md:grid-cols-[15rem_1fr]">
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

export function importMedian(
  file: (typeof imports.files)[number],
  key: "FigCraft" | "OpenPencil",
) {
  const sorted = file.trials
    .slice(1)
    .map((run) => run[key].ms)
    .sort((a, b) => a - b);
  return median(sorted);
}
export const playerImport = importMedian(
  measurement(
    imports.files.find((file) => file.name === "demo.fig"),
    "demo.fig",
  ),
  "FigCraft",
);
export function ImportTiming() {
  const tasks: Record<string, string> = {
    "slots.fig": "Slot components",
    "circle-text.fig": "Curved logo",
    "demo.fig": "Music player",
    "gold-preview.fig": "Design system preview",
  };
  const names = ["FigCraft", "OpenPencil core"];
  const rows = imports.files.map((file) => ({
    task: tasks[file.name] ?? file.name,
    image:
      "/store-preview/samples/fig-files/open-pencil-" +
      file.name.replace(".fig", ".png"),
    values: (["FigCraft", "OpenPencil"] as const).map((key) =>
      importMedian(file, key),
    ),
  }));
  const svgTimes = ["FigCraft", "OpenPencil"].map((name) => {
    const times = editable.trials
      .filter((r) => r.name === name && r.trial > 0)
      .map((r) => r.ms)
      .sort((a, b) => a - b);
    return median(times);
  });
  const download = (format: keyof typeof storefront.elapsedMs) =>
    Number(storefront.elapsedMs[format].median.toFixed(1));
  return (
    <TimingSection
      summary="Both tools read all four .fig files in **under half a second** at the median. OpenPencil’s library was quicker on three files. FigCraft’s import command was faster on the design system preview. We stopped the clock before either tool drew the canvas."
      method={evidenceUrl.replace("/README.md", "/storefront/README.md")}
      more={
        <div className="mb-5 space-y-3 lg:max-w-[75%]">
          <p>{article.exportMethod}</p>
          <p>{article.importMethod}</p>
          <a
            className="inline-block text-sm underline underline-offset-4"
            href={evidenceUrl.replace("/README.md", "/fig-import/README.md")}
          >
            {article.importSources}
          </a>
        </div>
      }
    >
      <h3 className="mt-6 mb-3 text-lg">{article.localFiles}</h3>
      <TimingChart
        names={names}
        rows={[...rows, { task: "Export editable SVG", values: svgTimes }]}
      />
      <figure className="m-0 mt-7">
        <figcaption className="mb-3 text-lg">
          <span>{article.figmaWeb}</span> {article.storefrontDownload}
        </figcaption>
        <p className="mb-4 text-[var(--b-text-secondary)] lg:max-w-[75%]">
          {article.formatResults}
        </p>
        <dl className="m-0 grid grid-cols-2 gap-y-3 border-t border-[var(--b-border-subtle)] pt-4 sm:grid-cols-4">
          {(["svg", "png", "pdf", "jpg"] as const).map((format) => (
            <div key={format}>
              <dt className="text-sm text-[var(--b-text-secondary)]">
                {format === "jpg" ? "JPEG" : format.toUpperCase()}
              </dt>
              <dd className="m-0 mt-1 text-lg tabular-nums">
                {download(format)} ms
              </dd>
            </div>
          ))}
        </dl>
      </figure>
    </TimingSection>
  );
}

// Editorial content for the English comparison edition.
const article = {
  median: "Median time · Lower is faster",
  performance: "Performance comparison",
  setup: "Test setup, code and results",
  openFile: "Open a file",
  firstEdit: "First insert after opening · Editor API",
  laterEdit: "Later inserts · Editor API",
  scale:
    "Median time on an Apple M4 Max · Shorter is faster · Each task has its own scale",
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
  exportMethod:
    "We used an Apple M4 Max and took the median of seven exports after a warm-up. We turned off text outlines in Figma and FigCraft. We ignored repeated spaces when checking the labels. Figma substituted Inter for Arial, so the lettering can still look different.",
  importMethod:
    "We timed eight imports per file after a warm-up. FigCraft received an editor command for both tests. We called OpenPencil’s library directly, which skips that overhead. Neither local test includes drawing the canvas.",
  importSources: "Import files, code and results",
  localFiles: "Local imports and exports",
  figmaWeb: "Figma web",
  storefrontDownload: "· Download the storefront",
  formatResults:
    "Each format took under half a second to download at the median. These times include saving to disk, which the local SVG test skips.",
};
