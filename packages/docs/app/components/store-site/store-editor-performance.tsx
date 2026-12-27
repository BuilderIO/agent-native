import { IconChevronDown } from "@tabler/icons-react";

import type { PerformanceText } from "./guides/types";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { TimingChart, timingColor } from "./store-editor-timing";
import {
  gradedTasks,
  matchedTasks,
  MeasurementsDownload,
  separateTestExtras,
  speedScores,
  type Trial,
} from "./store-fieldwork";
import { Grade, GradedHeading } from "./store-grade";
import { Highlights } from "./store-highlights";

// i18n-ignore: Only English reviews and the en-US Photoshop report render this chart.
const copy = {
  title: "Performance",
  scale: "Longer bars are faster",
  details: "Show all timings",
  collapse: "Hide timings",
  mini: "Speed by task",
};
const listed = new Intl.ListFormat("en");

function ApartGrades({ trial }: { trial: Trial }) {
  const apps = trial.runs.map((r) => r.app);
  const scores = speedScores(apps, trial);
  return (
    <ul className="m-0 mb-4 flex list-none flex-wrap gap-x-6 gap-y-2 p-0 text-sm">
      {apps.map((app, i) => (
        <li key={app} className="flex items-baseline gap-2">
          {app}
          <Grade value={scores[i]?.score ?? null} />
        </li>
      ))}
    </ul>
  );
}

export function EditorPerformance({
  trial,
  extras,
  slug,
  text,
  summary,
  score,
}: {
  trial: Trial;
  extras: Trial[];
  slug: string;
  text: PerformanceText;
  summary: string;
  /** A review shows its app’s Performance grade. */
  score?: number | null | undefined;
}) {
  const names = trial.runs.map((r) => r.app);
  const notes = [
    ...new Set(names.flatMap((name) => trial.gradeNotes?.[name] ?? [])),
  ];
  const detailNotes = [
    ...new Set(names.flatMap((name) => trial.detailNotes?.[name] ?? [])),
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
  const gradedExtras = separateTestExtras(trial, extras);
  const hasGradedExtras = gradedExtras.length > 0;
  const methodLinks = new Map<string, Set<string>>();
  for (const extra of extras) {
    if (extra.source.split("#")[0] === trial.source) continue;
    const apps = methodLinks.get(extra.source) ?? new Set<string>();
    for (const run of extra.runs) apps.add(run.app);
    methodLinks.set(extra.source, apps);
  }
  const nameLinks = hasGradedExtras || methodLinks.size > 0;
  const linkText = (apps: Iterable<string>) =>
    nameLinks ? listed.format(apps) + " " + text.evidence : text.evidence;
  const roundsOf = (t: Trial) => t.runs[0]?.tasks[0]?.ms.length ?? 0;
  return (
    <section
      id="performance"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12"
    >
      <GradedHeading value={score}>{copy.title}</GradedHeading>
      <div className="mt-4 mb-6 grid max-w-[68ch] gap-3 leading-relaxed text-[var(--b-text-secondary)]">
        {summary.split("\n\n").map((paragraph, index) => (
          <p key={index} className="m-0">
            <Highlights text={paragraph} />
          </p>
        ))}
        {trial.apart && <ApartGrades trial={trial} />}
        {gradedExtras.map((extra) => (
          <div key={extra.source} className="grid gap-3">
            {extra.summary.split("\n\n").map((paragraph, index) => (
              <p key={index} className="m-0">
                <Highlights text={paragraph} />
              </p>
            ))}
            {extra.apart && (
              <>
                <ApartGrades trial={extra} />
                {[...new Set(Object.values(extra.gradeNotes ?? {}))].map(
                  (note) => (
                    <p key={note} className="m-0 text-sm">
                      {note}
                    </p>
                  ),
                )}
              </>
            )}
          </div>
        ))}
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
        <li className="ms-auto text-[var(--b-text-secondary)]">{copy.scale}</li>
      </ul>
      {notes.map((note) => (
        <p
          key={note}
          className="mt-0 mb-5 max-w-[68ch] text-sm text-[var(--b-text-secondary)]"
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
                const [task, ...context] = (
                  text.shortLabels?.[row.task] ?? row.task
                ).split("\n");
                return (
                  <span
                    key={row.task}
                    className="grid min-w-0 flex-1 grid-rows-[1fr] gap-1.5"
                  >
                    <span className="mb-0.5 text-xs font-medium">
                      {task}
                      {context.length > 0 && (
                        <span className="block font-normal whitespace-pre-line text-[var(--b-text-secondary)]">
                          {context.join("\n")}
                        </span>
                      )}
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
        {hasGradedExtras && (
          <p className="pt-4 text-sm font-medium">
            {listed.format(names)} · {roundsOf(trial)}{" "}
            {roundsOf(trial) === 1 ? "round" : "rounds"}
          </p>
        )}
        <TimingChart
          names={names}
          rows={[
            trial,
            ...extras.filter((t) => !gradedExtras.includes(t)),
          ].flatMap(rowsFor)}
          showAll
        />
        <div className="mt-5 max-w-[68ch] space-y-3 text-sm leading-relaxed text-[var(--b-text-secondary)]">
          <p>{text.scope}</p>
          {text.note && <p>{text.note}</p>}
          {detailNotes.map((note) => (
            <p key={note}>{note}</p>
          ))}
          <p>{text.method}</p>
          <p>{text.limits}</p>
          {gradedExtras.map((extra) => {
            const extraNames = extra.runs.map((r) => r.app);
            const extraDetailNotes = [
              ...new Set(
                extraNames.flatMap((name) => extra.detailNotes?.[name] ?? []),
              ),
            ];
            return (
              <div key={extra.source} className="space-y-3">
                <p className="font-medium text-[var(--b-text-primary)]">
                  {listed.format(extraNames)} · {roundsOf(extra)}{" "}
                  {roundsOf(extra) === 1 ? "round" : "rounds"}
                </p>
                <TimingChart names={extraNames} rows={rowsFor(extra)} showAll />
                {extraDetailNotes.map((note) => (
                  <p key={note}>{note}</p>
                ))}
                <p>{extra.method}</p>
              </div>
            );
          })}

          <div className="flex flex-wrap gap-x-5 gap-y-2 underline underline-offset-4">
            <a href={trial.source}>{linkText(names)}</a>
            {[...methodLinks].map(([source, apps]) => (
              <a key={source} href={source}>
                {linkText(apps)}
              </a>
            ))}
            <MeasurementsDownload
              fieldwork={{ trial, additionalTrials: extras }}
              slug={slug}
            />
          </div>
          <DataDate section="performance" />
        </div>
      </details>
    </section>
  );
}
