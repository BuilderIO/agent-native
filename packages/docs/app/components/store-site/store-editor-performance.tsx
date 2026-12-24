import { IconChevronDown } from "@tabler/icons-react";

import type { PerformanceText } from "./guides/types";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { TimingChart, timingColor } from "./store-editor-timing";
import {
  gradedTasks,
  matchedTasks,
  MeasurementsDownload,
  type Trial,
} from "./store-fieldwork";
import { Highlights } from "./store-highlights";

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
}: {
  trial: Trial;
  extras: Trial[];
  slug: string;
  text: PerformanceText;
  summary: string;
}) {
  const names = trial.runs.map((r) => r.app);
  const notes = [
    ...new Set(names.flatMap((name) => trial.gradeNotes?.[name] ?? [])),
  ];
  // The short view leaves out tasks that measure something small, like a shortcut.
  const graded = gradedTasks(names, trial, extras);
  const rowsFor = (t: Trial) => {
    const participants = t.runs.map((r) => r.app);
    return matchedTasks(participants, t).map((row) => ({
      ...row,
      names: participants,
    }));
  };
  const gradedExtras = extras.filter((t) => t.graded);
  const extraApps = [
    ...new Set(
      gradedExtras
        .flatMap((t) => t.runs.map((r) => r.app))
        .filter((name) => !names.includes(name)),
    ),
  ];
  const roundsOf = (t: Trial) => t.runs[0]?.tasks[0]?.ms.length ?? 0;
  return (
    <section
      id="performance"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">{copy.title}</h2>
      <p className="mt-3 mb-4 max-w-[74ch] leading-relaxed text-[var(--b-text-secondary)]">
        <Highlights text={summary} />
      </p>
      <div className="mt-3 mb-5 flex flex-wrap justify-between gap-2 text-sm text-[var(--b-text-secondary)]">
        <span>{text.scope}</span>
        <span>{copy.scale}</span>
      </div>
      <ul className="m-0 mb-5 flex list-none flex-wrap gap-x-6 gap-y-2 p-0 text-sm">
        {names.map((name) => (
          <li key={name} className="flex items-center gap-2">
            <span
              aria-hidden
              className={"size-3 rounded-sm " + timingColor(names, name)}
            />
            <EditorLabel name={name} compact="inline" />
          </li>
        ))}
        {extraApps.map((name) => {
          const panel =
            gradedExtras
              .find((t) => t.runs.some((r) => r.app === name))
              ?.runs.map((r) => r.app) ?? names;
          return (
            <li key={name} className="flex items-center gap-2">
              <span
                aria-hidden
                className={"size-3 rounded-sm " + timingColor(panel, name)}
              />
              <EditorLabel name={name} compact="inline" />
            </li>
          );
        })}
      </ul>
      {notes.map((note) => (
        <p
          key={note}
          className="mt-0 mb-5 max-w-[74ch] text-sm text-[var(--b-text-secondary)]"
        >
          {note}
        </p>
      ))}
      <details className="group border-t border-[var(--b-border-subtle)]">
        <summary className="cursor-pointer list-none text-sm [&::-webkit-details-marker]:hidden">
          <span className="block pt-4 group-open:hidden" aria-hidden="true">
            <span className="mb-3 block text-xs text-[var(--b-text-secondary)]">
              {copy.mini}
            </span>
            <span
              className={
                "gap-2 pb-1 sm:flex sm:gap-6 " +
                (graded.length < 4 ? "flex" : "grid grid-cols-4")
              }
            >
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
        <p className="pt-4 text-sm font-medium">
          {names.join(" and ")} · {roundsOf(trial)}{" "}
          {roundsOf(trial) === 1 ? "round" : "rounds"}
        </p>
        <TimingChart names={names} rows={rowsFor(trial)} showAll />
        <div className="mt-5 max-w-[78ch] space-y-3 text-sm leading-relaxed text-[var(--b-text-secondary)]">
          <p>{text.method}</p>
          <p>{text.limits}</p>
          {gradedExtras.map((extra) => {
            const extraNames = extra.runs.map((r) => r.app);
            return (
              <div key={extra.source} className="space-y-3">
                <p className="font-medium text-[var(--b-text-primary)]">
                  {extraNames.join(" and ")} · {roundsOf(extra)}{" "}
                  {roundsOf(extra) === 1 ? "round" : "rounds"}
                </p>
                <TimingChart names={extraNames} rows={rowsFor(extra)} showAll />
                <p>{extra.method}</p>
              </div>
            );
          })}

          <div className="flex flex-wrap gap-x-5 gap-y-2 underline underline-offset-4">
            <a href={trial.source}>
              {names.join(" and ")} {text.evidence}
            </a>
            {extras
              .filter((t) => t.source.split("#")[0] !== trial.source)
              .map((extra) => (
                <a key={extra.source} href={extra.source}>
                  {extra.runs.map((r) => r.app).join(" and ")} {text.evidence}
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
