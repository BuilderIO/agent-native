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
        <span>Median time · Lower is faster</span>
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
  details,
}: {
  summary: string;
  children: ReactNode;
  more: ReactNode;
  method: string;
  details: string;
}) {
  return (
    <section
      id="performance"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-7"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        Performance comparison
      </h2>
      <p className="my-4 lg:max-w-[75%] leading-relaxed text-[var(--b-text-secondary)]">
        <Highlights text={summary} />
      </p>
      {children}
      <details className="group border-t border-[var(--b-border-subtle)]">
        <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden py-4 text-sm">
          {details}
          <IconChevronDown
            size={17}
            aria-hidden
            className="shrink-0 group-open:rotate-180"
          />
        </summary>
        {more}
      </details>
      <div className="flex flex-wrap justify-between gap-3">
        <a className="text-sm underline underline-offset-4" href={method}>
          Test setup, code and results
        </a>
        <DataDate section="performance" />
      </div>
    </section>
  );
}
export function EditorTiming() {
  const names = ["VS Code", "VS Code (OSS)"];
  const opens = desktop.medians.map((row) => ({
    task: row.MiB + " MiB text file",
    values: [
      row.openMs,
      oss.medians.find((other) => other.MiB === row.MiB)!.openMs,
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
        const mid = Math.floor(times.length / 2);
        return times.length % 2
          ? times[mid]!
          : (times[mid - 1]! + times[mid]!) / 2;
      }),
    }));
  return (
    <TimingSection
      summary="We added one character to a **10 MiB file** and saved it in all five editors. **Zed** finished first by keyboard. With the same extension, **VS Code** saved sooner than the browser version running on a local server. Compare editors within each row."
      method={evidenceUrl.replace("/README.md", "/editors/README.md")}
      details="More file sizes, single edits and test conditions"
      more={
        <>
          <h3 className="my-3 text-lg font-medium">Open a file</h3>
          <TimingChart names={names} rows={opens.slice(0, 2)} />
          <h3 className="my-3 text-lg font-medium">
            First insert after opening · Editor API
          </h3>
          <TimingChart names={names} rows={inserts(true)} />
          <h3 className="my-3 text-lg font-medium">
            Later inserts · Editor API
          </h3>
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
        Median time on an Apple M4 Max · Shorter is faster · Each task has its
        own scale
      </p>
      <SpeedRow
        label="Edit and save by keyboard"
        note="10 MiB · One character"
        names={["Zed", "Lapce", "CodeEdit"]}
        values={[
          saves.medians.Zed,
          saves.medians.Lapce,
          saves.medians.CodeEdit,
        ]}
      />
      <SpeedRow
        label="Edit and save by extension"
        note="10 MiB · One character"
        names={names}
        values={[saves.medians.VS, saves.medians.OSS]}
      />
      <SpeedRow
        label="Open a large file"
        note="50 MiB plain text"
        names={names}
        values={opens.find((row) => row.task === "50 MiB text file")!.values}
      />
      <SpeedRow
        label="Launch to first file access"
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
                  width: (100 * values[i]!) / Math.max(...values) + "%",
                }}
              />
            </div>
            <span className="text-end">{Number(values[i]!.toFixed(2))} ms</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PhotoTiming() {
  return (
    <TimingSection
      summary="On the same Mac, **Photoshop finished the edit sooner**. We opened a 145 MiB mountain photo, inverted the top layer and saved a PNG. PhotoCraft’s browser test includes waiting for the screen to update. Photoshop ran a desktop script."
      details="How we timed the mountain photo and a smaller poster"
      method={evidenceUrl.replace("/README.md", "/psd-import/README.md")}
      more={
        <div className="mb-5">
          <p className="lg:max-w-[75%]">
            For the{" "}
            <a
              className="underline"
              href={evidenceUrl.replace(
                "/README.md",
                "/psd-import/workflow/README.md",
              )}
            >
              complete edit
            </a>
            , we kept the inversion. The two PNGs differed by at most two levels
            per color channel. We timed the individual steps separately. We used
            the same M4 Max and took the median of five runs after a warm-up.
            The 3,600 × 2,400 image came from{" "}
            <a
              className="underline"
              href="https://www.pexels.com/photo/417173/"
            >
              Pexels
            </a>
            . We undid the edit before saving. Both exports ended on disk, with
            different quality settings. Desktop redraw time can add to the wait.
          </p>
          <h3 className="text-base">
            For comparison, a small five-layer poster
          </h3>
          <TimingChart
            names={["PhotoCraft", "Photoshop"]}
            rows={[
              {
                task: "Open a five-layer PSD",
                values: [photo.medianMs, photoshop.medianMs],
              },
            ]}
          />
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
            We opened the{" "}
            <a className="underline" href="/store-preview/samples/riviera.psd">
              same PSD
            </a>{" "}
            seven times after a warm-up on one M4 Max. Photoshop opened a local
            file. PhotoCraft ran in Chromium with the file already in memory. We
            stopped when each editor reported the selected layer, before
            checking the screen. A separate simulated drop in PhotoCraft took
            348 ms and opened two tabs for one file. We excluded that run
            because it followed a different path. We haven’t confirmed the
            duplicate tab with a manual drag.
          </p>
        </div>
      }
    >
      <TimingChart
        names={["PhotoCraft", "Photoshop"]}
        rows={[
          {
            task: "Open, invert and save PNG",
            values: [workflow.photocraft.medianMs, workflow.photoshop.medianMs],
          },
          {
            task: "Open the PSD",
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
    </TimingSection>
  );
}

export function ImportTiming() {
  const tasks: Record<string, string> = {
    "slots.fig": "Slot components",
    "circle-text.fig": "Curved logo",
    "demo.fig": "Product tour",
    "gold-preview.fig": "Gold preview",
  };
  const names = ["FigCraft", "OpenPencil core"];
  const rows = imports.files.map((file) => ({
    task: tasks[file.name]!,
    image:
      "/store-preview/samples/fig-files/open-pencil-" +
      file.name.replace(".fig", ".png"),
    values: (["FigCraft", "OpenPencil"] as const).map((key) => {
      const sorted = file.trials
        .slice(1)
        .map((run) => run[key].ms)
        .sort((a, b) => a - b);
      return (sorted[3]! + sorted[4]!) / 2;
    }),
  }));
  const svgTimes = ["FigCraft", "OpenPencil"].map((name) => {
    const times = editable.trials
      .filter((r) => r.name === name && r.trial > 0)
      .map((r) => r.ms)
      .sort((a, b) => a - b);
    return times[Math.floor(times.length / 2)]!;
  });
  const download = (format: keyof typeof storefront.elapsedMs) =>
    Number(storefront.elapsedMs[format].median.toFixed(1));
  return (
    <TimingSection
      summary="All three tools kept **all 62 labels editable** when we exported the same storefront as an SVG. Figma’s web downloads took **less than half a second** at the median in each format. We measured the other two tools in memory, so their times exclude the download."
      details="How we timed exports and imports"
      method={evidenceUrl.replace("/README.md", "/storefront/README.md")}
      more={
        <div className="mb-5 space-y-3 lg:max-w-[75%]">
          <p>
            We used an Apple M4 Max and took the median of seven exports after a
            warm-up. We turned off text outlines in Figma and FigCraft. We
            ignored repeated spaces when checking the labels. Figma substituted
            Inter for Arial, so the lettering can still look different.
          </p>
          <p>
            We timed eight imports per file after a warm-up. FigCraft received
            an editor command for both tests. We called OpenPencil’s library
            directly, which skips that overhead. Neither local test includes
            drawing the canvas.
          </p>
          <a
            className="inline-block text-sm underline underline-offset-4"
            href={evidenceUrl.replace("/README.md", "/fig-import/README.md")}
          >
            Import files, code and results
          </a>
        </div>
      }
    >
      <h3 className="mt-6 mb-2 text-lg">Download the storefront from Figma</h3>
      <p className="mb-4 text-[var(--b-text-secondary)]">
        From pressing Export to the file appearing on disk in Chrome.
      </p>
      <TimingChart
        names={["Figma web"]}
        rows={[
          { task: "SVG with editable text", values: [download("svg")] },
          { task: "PNG", values: [download("png")] },
          { task: "PDF", values: [download("pdf")] },
          { task: "JPEG", values: [download("jpg")] },
        ]}
      />
      <h3 className="mt-7 mb-2 text-lg">Generate the same SVG locally</h3>
      <p className="mb-4 text-[var(--b-text-secondary)]">
        We stopped when the SVG was ready in memory. FigCraft’s time includes
        sending a command to the editor. OpenPencil ran as a library.
      </p>
      <SpeedRow
        label="SVG with editable text"
        note="Median · No download"
        names={names}
        values={svgTimes}
      />
      <h3 className="mt-7 mb-2 text-lg">Import a local .fig file</h3>
      <p className="mb-4 text-[var(--b-text-secondary)]">
        Both readers opened all four files in under a second at the median. The
        curved logo lost its text alignment in FigCraft. Select a thumbnail to
        see OpenPencil’s rendering.
      </p>
      <TimingChart names={names} rows={rows} />
    </TimingSection>
  );
}
