import { IconChevronDown } from "@tabler/icons-react";

import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { TimingChart, timingColor } from "./store-editor-timing";
import {
  matchedTasks,
  MeasurementsDownload,
  speedRatios,
  type Trial,
} from "./store-fieldwork";
import { Grade } from "./store-grade";

// i18n-ignore: Task names match the English benchmark dataset and its chart labels.
const shortLabels: Record<string, string> = {
  "Open a 340 MB PSD": "Open PSD",
  "Write PNG after Save": "Write PNG",
  "Save a layered PSD": "Save PSD",
  "Repeat a 20 px Gaussian blur": "Blur",
  "Launch to Open dialog": "Launch",
  "Duplicate a layer": "Duplicate",
  "Undo the duplication": "Undo",
};

// i18n-ignore: Only English reviews and the en-US Photoshop report render this chart.
const copy = {
  title: "Performance",
  scope:
    "Graded on opening a 340 MB PSD and writing a full-size PNG on one M4 Max",
  scale: "Longer bars are faster",
  comparison:
    "Photoshop wrote the PNG in about half the time of either alternative. PhotoCraft came close to Photoshop when opening the large PSD, while Compositor needed just over a second.",
  photo:
    "Opening the large PSD took about four tenths of a second in either editor. Photoshop wrote the PNG in about half the time. PhotoCraft saved the layered PSD a little faster, and Gaussian blur was too close to call.",
  mac: "Compositor took 1.2 seconds to import the layered file, about three times as long as Photoshop. Both wrote identical PNG pixels in under half a second.",
  details: "Show all timings",
  collapse: "Hide timings",
  mini: "Speed by task",
  method:
    "Only open and PNG export count toward the grade. The other tasks show what to expect in individual apps. For each task we divide the editor’s median time by the fastest median. The score is 100 divided by the median of those ratios. Each small chart compares speed within one task.",
  limits:
    "We tested on one M4 Max with warm caches. Test order, different zoom levels and low scratch space may have affected the results. PNG timing starts at the final Save confirmation, so it excludes earlier preparation. Photoshop showed a scratch space warning at every launch. The launch times include that delay and carry no weight in the grade.",
  evidence: "Test files and measurements",
  shortcutEvidence: "Layer shortcut tests",
};
export function EditorPerformance({
  trial,
  extras,
  slug,
}: {
  trial: Trial;
  extras: Trial[];
  slug: string;
}) {
  const names = trial.runs.map((r) => r.app);
  const ratios = speedRatios(names, trial);
  const rows = [trial, ...extras].flatMap((t) => {
    const participants = t.runs.map((r) => r.app);
    return matchedTasks(participants, t).map((row) => ({
      ...row,
      names: participants,
    }));
  });
  return (
    <section
      id="performance"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">{copy.title}</h2>
      <p className="mt-3 mb-4 max-w-[74ch] leading-relaxed text-[var(--b-text-secondary)]">
        {names.length === 3
          ? copy.comparison
          : names.includes("PhotoCraft")
            ? copy.photo
            : copy.mac}
      </p>
      <div className="mt-3 mb-5 flex flex-wrap justify-between gap-2 text-sm text-[var(--b-text-secondary)]">
        <span>{copy.scope}</span>
        <span>{copy.scale}</span>
      </div>
      <div className="mb-5 grid gap-4">
        {names.map((name, i) => {
          const ratio = ratios[i];
          if (!ratio) return null;
          const score = 100 / ratio;
          return (
            <div
              key={name}
              className="grid grid-cols-[minmax(7.5rem,32%)_1fr_4.5rem] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr_5rem] sm:text-base"
            >
              <EditorLabel name={name} compact="inline" />
              <span className="h-3 overflow-hidden rounded-sm bg-[var(--b-border-subtle)]">
                <span
                  className={
                    "block h-full rounded-sm " + timingColor(names, name)
                  }
                  style={{ width: score + "%" }}
                />
              </span>
              <span className="text-end tabular-nums">
                <Grade value={score} />
              </span>
            </div>
          );
        })}
      </div>
      <details className="group border-t border-[var(--b-border-subtle)]">
        <summary className="cursor-pointer list-none text-sm [&::-webkit-details-marker]:hidden">
          <span className="block pt-4 group-open:hidden" aria-hidden="true">
            <span className="mb-3 block text-xs text-[var(--b-text-secondary)]">
              {copy.mini}
            </span>
            <span className="grid grid-cols-4 gap-2 pb-1 sm:flex sm:gap-6">
              {rows
                .filter(
                  (row) =>
                    row.task !== "Launch to Open dialog" &&
                    (names.length < 3 ||
                      !["Duplicate a layer", "Undo the duplication"].includes(
                        row.task,
                      )),
                )
                .map((row) => {
                  const fastest = Math.min(...row.values);
                  return (
                    <span
                      key={row.task}
                      className="grid min-w-0 flex-1 content-start gap-1.5"
                    >
                      <span className="mb-0.5 text-xs font-medium">
                        {shortLabels[row.task] ?? row.task}
                      </span>
                      {names.map((name) => {
                        const time = row.values[row.names.indexOf(name)];
                        return time ? (
                          <span
                            key={name}
                            className="block h-1.5 rounded-sm bg-[var(--b-border-subtle)]"
                          >
                            <span
                              className={
                                "block h-full rounded-sm " +
                                timingColor(names, name)
                              }
                              style={{ width: (100 * fastest) / time + "%" }}
                            />
                          </span>
                        ) : (
                          <span key={name} className="h-1.5" />
                        );
                      })}
                    </span>
                  );
                })}
            </span>
          </span>
          <span className="flex items-center gap-2 py-4 font-medium">
            <span className="group-open:hidden">{copy.details}</span>
            <span className="hidden group-open:inline">{copy.collapse}</span>
            <IconChevronDown
              size={16}
              className="group-open:rotate-180"
              aria-hidden
            />
          </span>
        </summary>
        <TimingChart names={names} rows={rows} showAll />
        <div className="mt-5 max-w-[78ch] space-y-3 text-sm leading-relaxed text-[var(--b-text-secondary)]">
          <p>{copy.method}</p>
          <p>{copy.limits}</p>

          <div className="flex flex-wrap gap-x-5 gap-y-2 underline underline-offset-4">
            <a href={trial.source}>{copy.evidence}</a>
            {extras
              .filter((t) => t.source.split("#")[0] !== trial.source)
              .map((extra) => (
                <a key={extra.source} href={extra.source}>
                  {copy.shortcutEvidence}
                </a>
              ))}
            <MeasurementsDownload
              fieldwork={{ trial, additionalTrials: extras }}
              slug={slug}
            />
          </div>
        </div>
      </details>
      <div className="mt-2">
        <DataDate section="performance" />
      </div>
    </section>
  );
}
