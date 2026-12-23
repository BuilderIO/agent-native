import { IconChevronDown } from "@tabler/icons-react";

import type { PerformanceText } from "./guides/types";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { TimingChart, timingColor } from "./store-editor-timing";
import {
  gradedTasks,
  matchedTasks,
  MeasurementsDownload,
  speedRatios,
  type Trial,
} from "./store-fieldwork";
import { Grade } from "./store-grade";
import { Highlights } from "./store-highlights";
import { notCountedText, notGraded } from "./store-scoring";

// i18n-ignore: Only English reviews and the en-US Photoshop report render this chart.
const copy = {
  title: "Performance",
  scale: "Longer bars are faster",
  details: "Show all timings",
  collapse: "Hide timings",
  mini: "Speed by task",
};
export function EditorPerformance({
  trial,
  extras,
  slug,
  text,
  summary,
  speeds,
}: {
  trial: Trial;
  extras: Trial[];
  slug: string;
  text: PerformanceText;
  summary: string;
  /** Ratios from the full guide, when this page shows only some of its editors. */
  speeds?: Record<string, number | null>;
}) {
  const names = trial.runs.map((r) => r.app);
  const ratios = speeds
    ? names.map((name) => speeds[name] ?? null)
    : speedRatios(names, trial, undefined, extras);
  // The bars above grade these tasks, so the small charts show the same ones.
  const graded = gradedTasks(names, trial, extras);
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
        <Highlights text={summary} /> {notCountedText(["Performance"])}
      </p>
      <div className="mt-3 mb-5 flex flex-wrap justify-between gap-2 text-sm text-[var(--b-text-secondary)]">
        <span>{text.scope}</span>
        <span>{copy.scale}</span>
      </div>
      <div className="mb-5 grid gap-4">
        {names.map((name, i) => {
          const ratio = ratios[i];
          const score = ratio ? 100 / ratio : null;
          return (
            <div
              key={name}
              className="grid grid-cols-[minmax(7.5rem,32%)_1fr_4.5rem] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr_5.5rem] sm:text-base"
            >
              <EditorLabel name={name} compact="inline" />
              <span className="h-3 overflow-hidden rounded-sm bg-[var(--b-border-subtle)]">
                {score !== null && (
                  <span
                    className={
                      "block h-full rounded-sm " + timingColor(names, name)
                    }
                    style={{ width: score + "%" }}
                  />
                )}
              </span>
              <span className="text-end tabular-nums">
                {score === null ? (
                  <span className="text-xs text-[var(--b-text-secondary)] sm:whitespace-nowrap">
                    {notGraded}
                  </span>
                ) : (
                  <Grade value={score} />
                )}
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
              {graded.map((row) => {
                const fastest = Math.min(...row.values);
                return (
                  <span
                    key={row.task}
                    className="grid min-w-0 flex-1 content-start gap-1.5"
                  >
                    <span className="mb-0.5 text-xs font-medium">
                      {text.shortLabels?.[row.task] ?? row.task}
                    </span>
                    {row.values.map((value, i) => (
                      <span
                        key={row.names[i]}
                        className="block h-1.5 rounded-sm bg-[var(--b-border-subtle)]"
                      >
                        <span
                          className={
                            "block h-full rounded-sm " +
                            timingColor(names, row.names.at(i) ?? "")
                          }
                          style={{
                            width: (100 * fastest) / value + "%",
                          }}
                        />
                      </span>
                    ))}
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
          <p>{text.method}</p>
          <p>{text.limits}</p>

          <div className="flex flex-wrap gap-x-5 gap-y-2 underline underline-offset-4">
            <a href={trial.source}>{text.evidence}</a>
            {extras
              .filter((t) => t.source.split("#")[0] !== trial.source)
              .map((extra) => (
                <a key={extra.source} href={extra.source}>
                  {text.extraEvidence ?? text.evidence}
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
