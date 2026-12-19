import saves from "../../../scripts/store-evidence/editors/save/results.json";
import { DataDate } from "./store-data-date";
import { Highlights } from "./store-highlights";
import launches from "../../../scripts/store-evidence/editors/access/results.json";
import desktop from "../../../scripts/store-evidence/editors/edit/desktop.json";
import oss from "../../../scripts/store-evidence/editors/edit/oss.json";
import { evidenceUrl } from "./store-photo-report-data";
import type { ReactNode } from "react";
import photo from "../../../scripts/store-evidence/photocraft/results.json";
import photoshop from "../../../scripts/store-evidence/photocraft/photoshop/results.json";
import imports from "../../../scripts/store-evidence/fig-import/results.json";

type Row = { task: string; values: number[] };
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
      {rows.map(({ task, values }) => (
        <div
          key={task}
          className="grid items-center gap-2 border-t border-[var(--b-border-subtle)] py-3 md:grid-cols-[14rem_1fr]"
        >
          <span>{task}</span>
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
                <span className="text-end">{Number(value.toFixed(2))} ms</span>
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
      <details className="border-t border-[var(--b-border-subtle)]">
        <summary className="cursor-pointer py-4 text-sm">{details}</summary>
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
  const rows = (key: "openMs" | "insertMs") =>
    desktop.medians.map((row) => ({
      task: row.MiB + " MiB text file",
      values: [
        row[key],
        oss.medians.find((other) => other.MiB === row.MiB)![key],
      ],
    }));
  const latest = (key: "openMs" | "insertMs") =>
    rows(key).find((r) => r.task === "50 MiB text file")!.values;
  return (
    <TimingSection
      summary="**Zed saved the edit fastest** among the three desktop editors we drove by keyboard. In a separate test using the same extension, **VS Code saved faster than its browser counterpart**. Compare times within each row."
      method={evidenceUrl.replace("/README.md", "/editors/README.md")}
      details="More file sizes, single edits and test conditions"
      more={
        <>
          <h3 className="my-3 text-lg font-medium">Open a file</h3>
          <TimingChart names={names} rows={rows("openMs").slice(0, 2)} />
          <h3 className="my-3 text-lg font-medium">
            Insert one character at the start
          </h3>
          <TimingChart names={names} rows={rows("insertMs")} />
          <p className="text-sm text-[var(--b-text-secondary)]">
            On an Apple M4 Max we timed five opens and 55 edits per size in
            running editors. VS Code (OSS) ran through code-server in a local
            browser. For launches we started with five fresh profiles per
            desktop editor. A helper can read the file before you can type.
            Code-server runs in a browser, so we excluded it from the desktop
            launch test. For saves, we timed eleven edits per app after a
            warmup, stopping when the file grew by one byte. We checked the full
            contents after every save. The keyboard and extension tests use
            different input methods, so their times aren’t directly comparable.
          </p>
        </>
      }
    >
      <p className="my-3 text-sm text-[var(--b-text-secondary)]">
        Median time on an Apple M4 Max · Shorter is faster · Each task has its
        own scale
      </p>
      <SpeedRow
        label="Open a large file"
        note="50 MiB plain text"
        names={names}
        values={latest("openMs")}
      />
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
      summary="Both editors found the title layer in **under a tenth of a second** on a small poster. The file has five flat image layers. A large project with live effects could feel very different."
      details="See the poster in both editors and how we timed it"
      method={evidenceUrl.replace("/README.md", "/photocraft/README.md")}
      more={
        <div className="mb-5">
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
          <p className="max-w-prose">
            We opened the{" "}
            <a className="underline" href="/store-preview/samples/riviera.psd">
              same PSD
            </a>{" "}
            seven times after a warm-up on one M4 Max. Photoshop opened a local
            file. PhotoCraft ran in Chromium with the file already in memory. We
            stopped when each editor reported the selected layer, before
            checking the screen. These different starting points limit what you
            can infer about speed.
          </p>
        </div>
      }
    >
      <TimingChart
        names={["PhotoCraft", "Photoshop"]}
        rows={[
          {
            task: "Open a five-layer PSD",
            values: [photo.medianMs, photoshop.medianMs],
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
    values: (["FigCraft", "OpenPencil"] as const).map((key) => {
      const sorted = file.trials
        .slice(1)
        .map((run) => run[key].ms)
        .sort((a, b) => a - b);
      return (sorted[3]! + sorted[4]!) / 2;
    }),
  }));
  return (
    <TimingSection
      summary="How long does it take to bring a Figma file into another editor? **Both readers imported these four files in under half a second.** This measures conversion only. Figma itself isn’t in this test."
      details="What the import times include"
      method={evidenceUrl.replace("/README.md", "/fig-import/README.md")}
      more={
        <p className="max-w-prose">
          We loaded each file into memory eight times after a warm-up on an M4
          Max. FigCraft received an editor command while OpenPencil’s importer
          ran directly. Neither time includes drawing the design on screen. We
          excluded the design kit that never finished loading.
        </p>
      }
    >
      <TimingChart names={names} rows={rows} />
    </TimingSection>
  );
}
