import launches from "../../../scripts/store-evidence/editors/launch/results.json";
import desktop from "../../../scripts/store-evidence/editors/edit/desktop.json";
import oss from "../../../scripts/store-evidence/editors/edit/oss.json";
import { evidenceUrl } from "./store-photo-report-data";
import type { ReactNode } from "react";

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
      className="min-w-0 scroll-mt-24 border-t border-[var(--b-border-subtle)] pt-7"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        Performance comparison
      </h2>
      <p className="my-4 max-w-[76ch] leading-relaxed text-[var(--b-text-secondary)]">
        {summary}
      </p>
      {children}
      <details className="border-t border-[var(--b-border-subtle)]">
        <summary className="cursor-pointer py-4 text-sm">{details}</summary>
        {more}
      </details>
      <a className="text-sm underline underline-offset-4" href={method}>
        Test setup, code and results
      </a>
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
  return (
    <TimingSection
      summary="Microsoft’s desktop editor opened the same plain text files faster than VS Code (OSS) running through code-server in a local browser. Once the largest file was open, the browser edition applied a single edit faster."
      method={evidenceUrl.replace("/README.md", "/editors/README.md")}
      details="See single-character edits, launch times and test conditions"
      more={
        <>
          <h3 className="my-3 text-lg font-medium">
            Insert one character at the start
          </h3>
          <TimingChart names={names} rows={rows("insertMs")} />
          <p className="text-sm text-[var(--b-text-secondary)]">
            We measured five opens and 55 edits per size on an Apple M4 Max.
            Both editors were already running. The timers stop when each command
            finishes, before we can tell when pixels appear. These results don’t
            measure typing lag or syntax highlighting.
          </p>
          <h3 className="mt-6 mb-3 text-lg font-medium">
            Launching with a 10 MiB file
          </h3>
          <TimingChart
            names={["Zed", "CodeEdit", "VS Code"]}
            rows={[
              {
                task: "Filename in window title",
                values: [
                  launches.medians.Zed,
                  launches.medians.CodeEdit,
                  launches.medians.VS,
                ],
              },
            ]}
          />
          <p className="text-sm text-[var(--b-text-secondary)]">
            Five fresh profiles per editor on the same Mac. The filename can
            appear before you can type. Lapce never showed the filename, and
            code-server opens in a browser, so neither has a comparable result.
          </p>
        </>
      }
    >
      <h3 className="my-3 text-lg font-medium">Open a file</h3>
      <TimingChart names={names} rows={rows("openMs")} />
    </TimingSection>
  );
}
