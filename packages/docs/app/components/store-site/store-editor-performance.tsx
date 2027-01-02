import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";
import { useState } from "react";

import type { PerformanceText } from "./guides/types";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import {
  TimeBar,
  TimingChart,
  timeWidth,
  timingColors,
} from "./store-editor-timing";
import {
  gradedTasks,
  matchedTasks,
  MeasurementsDownload,
  separateTestExtras,
  ApartGrades,
  timingNotes,
  TrialPictures,
  type Trial,
} from "./store-fieldwork";
import { GradedHeading } from "./store-grade";
import { Highlights } from "./store-highlights";
import { formatPerformanceList, taskTimes } from "./store-performance-reading";

// i18n-ignore: Only English reviews and the en-US Photoshop report render this chart.
const copy = {
  title: "Performance",
  scale: "Shorter bars are faster",
  howTimed: "How we timed it",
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
  score,
  taskLabels,
}: {
  trial: Trial;
  extras: Trial[];
  slug: string;
  text: PerformanceText;
  summary: string;
  /** A review shows its app’s Performance grade. */
  score?: number | null | undefined;
  taskLabels?: Record<string, string> | undefined;
}) {
  const t = useT();
  const [allOpen, setAllOpen] = useState(false);
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const english = locale === "en-US";
  const localizedList = (apps: Iterable<string>) =>
    formatPerformanceList([...apps], locale);
  const formatRounds = (count: number) =>
    english
      ? `${count} ${count === 1 ? "round" : "rounds"}`
      : count === 1
        ? t("guideSections.roundOne", { count })
        : t("guideSections.roundOther", { count });
  const names = trial.runs.map((r) => r.app);
  // The short view leaves out tasks that measure something small, like a shortcut.
  const rowsFor = (t: Trial) => {
    const participants = t.runs.map((r) => r.app);
    // The full list also shows the jobs we don’t grade.
    const all = { ...t, ungradedTasks: [] };
    return matchedTasks(participants, all).map((row) => ({
      ...row,
      names: participants,
    }));
  };
  const gradedExtras = separateTestExtras(trial, extras);
  const hasGradedExtras = gradedExtras.length > 0;
  const charted =
    gradedExtras.find(
      (extra) =>
        String(extra.runs.map((r) => r.app)) === String(text.chart ?? []),
    ) ?? trial;
  const chartNames = charted.runs.map((r) => r.app);
  const allRows = [
    trial,
    ...extras.filter((t) => !gradedExtras.includes(t)),
  ].flatMap(rowsFor);
  const color = timingColors(
    chartNames,
    [...allRows, ...gradedExtras.flatMap(rowsFor)].flatMap((row) => row.names),
  );
  const graded = gradedTasks(
    chartNames,
    charted,
    charted === trial ? extras : [],
  );
  const methodLinks = new Map<string, Set<string>>();
  for (const extra of extras) {
    if (extra.source.split("#")[0] === trial.source) continue;
    const apps = methodLinks.get(extra.source) ?? new Set<string>();
    for (const run of extra.runs) apps.add(run.app);
    methodLinks.set(extra.source, apps);
  }
  const nameLinks = hasGradedExtras || methodLinks.size > 0;
  const linkText = (apps: Iterable<string>) =>
    nameLinks ? localizedList(apps) + " " + text.evidence : text.evidence;
  const roundLabel = (t: Trial) => {
    const count = t.runs[0]?.tasks[0]?.ms.length ?? 0;
    return t.scope &&
      t.runs.some((run) => run.tasks.some((task) => task.ms.length !== count))
      ? t.scope
      : formatRounds(count);
  };
  // It sits next to this test’s own times, in whichever view shows them.
  const timesNote = trial.timesNote && (
    <p className="mt-0 mb-4 max-w-[68ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
      {trial.timesNote}
    </p>
  );
  return (
    <section
      id="performance"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12"
    >
      <GradedHeading value={score}>
        {english ? copy.title : t("guideSections.performanceTitle")}
      </GradedHeading>
      <div className="mt-4 mb-6 grid max-w-[68ch] gap-3 leading-relaxed text-[var(--b-text-secondary)]">
        {summary.split("\n\n").map((paragraph, index) => (
          <p key={index} className="m-0">
            <Highlights text={paragraph} />
          </p>
        ))}
        {trial.apart && <ApartGrades trial={trial} />}
        {extras.map((extra) => (
          <TrialPictures key={extra.source} trial={extra} />
        ))}
        {gradedExtras.map((extra) => (
          <div key={extra.source} className="grid gap-3">
            {extra.summary.split("\n\n").map((paragraph, index) => (
              <p key={index} className="m-0">
                <Highlights text={paragraph} />
              </p>
            ))}
            {extra.apart && <ApartGrades trial={extra} />}
          </div>
        ))}
      </div>
      <ul className="m-0 mb-5 flex list-none flex-wrap gap-x-6 gap-y-2 p-0 text-sm">
        {chartNames.map((name) => (
          <li key={name} className="flex items-center gap-2">
            <span aria-hidden className={"size-3 rounded-sm " + color(name)} />
            <EditorLabel name={name} compact="inline" />
          </li>
        ))}
        <li className="ms-auto text-[var(--b-text-secondary)]">
          {english ? copy.scale : t("guideSections.shorterBarsFaster")}
        </li>
      </ul>
      <div
        hidden={allOpen}
        className="border-t border-[var(--b-border-subtle)] pt-4 pb-3"
      >
        {charted === trial && timesNote}
        <span className="mb-3 block text-xs text-[var(--b-text-secondary)]">
          {english ? copy.mini : t("guideSections.speedByTask")}
        </span>
        <span
          data-chart
          className={
            "gap-2 pb-1 sm:flex sm:gap-6 " +
            (graded.length < 4 ? "flex" : "grid grid-cols-2 gap-y-4")
          }
        >
          {graded.map((row) => {
            const rawLabel =
              (!english && taskLabels?.[row.task]) ||
              text.shortLabels?.[row.task] ||
              row.task;
            const times = taskTimes(row.values, locale);
            const [task, ...context] = rawLabel.split("\n");
            return (
              <span
                key={row.task}
                className="grid min-w-0 flex-1 grid-rows-[1fr]"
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
                  <TimeBar
                    key={row.names[i]}
                    thin
                    task={rawLabel}
                    app={row.names[i] ?? ""}
                    time={times[i] ?? ""}
                    color={color(row.names.at(i) ?? "")}
                  >
                    <span className="mb-1 flex flex-wrap justify-between gap-x-2 text-xs">
                      <span className="text-[var(--b-text-secondary)]">
                        {row.names[i]}
                      </span>
                      <span className="tabular-nums">{times[i]}</span>
                    </span>
                    <span className="block h-1.5 rounded-sm bg-[var(--b-border-subtle)]">
                      <span
                        className={
                          "block h-full rounded-sm " +
                          color(row.names.at(i) ?? "")
                        }
                        style={{ width: timeWidth(row.values, value) }}
                      />
                    </span>
                  </TimeBar>
                ))}
              </span>
            );
          })}
        </span>
      </div>
      <details
        className="group border-t border-[var(--b-border-subtle)]"
        onToggle={(event) => setAllOpen(event.currentTarget.open)}
      >
        <summary className="cursor-pointer list-none text-sm [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2 py-4 font-medium">
            <span className="group-open:hidden">
              {english ? copy.details : t("guideSections.showAllTimings")}
            </span>
            <span className="hidden group-open:inline">
              {english ? copy.collapse : t("guideSections.hideTimings")}
            </span>
            <IconChevronDown
              size={16}
              className="group-open:rotate-180"
              aria-hidden
            />
          </span>
        </summary>
        {hasGradedExtras && (
          <p className="pt-4 text-sm font-medium">
            {localizedList(names)} · {roundLabel(trial)}
          </p>
        )}
        {timesNote && <div className="pt-4">{timesNote}</div>}
        <TimingChart
          names={names}
          rows={allRows}
          color={color}
          showAll
          taskLabels={taskLabels}
        />
        {extras.map(
          (extra) =>
            !gradedExtras.includes(extra) &&
            extra.timesNote && (
              <p
                key={extra.source}
                className="mt-4 mb-0 max-w-[68ch] text-sm leading-relaxed text-[var(--b-text-secondary)]"
              >
                {extra.timesNote}
              </p>
            ),
        )}
        {gradedExtras.map((extra) => {
          const extraNames = extra.runs.map((r) => r.app);
          return (
            <div key={extra.source} className="space-y-3 pt-5">
              <p className="text-sm font-medium">
                {localizedList(extraNames)} · {roundLabel(extra)}
              </p>
              {extra.apart && extra.timesNote && (
                <p className="m-0 max-w-[68ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
                  {extra.timesNote}
                </p>
              )}
              <TimingChart
                names={extraNames}
                rows={rowsFor(extra)}
                color={color}
                showAll
                taskLabels={taskLabels}
              />
            </div>
          );
        })}
      </details>
      <details className="group/how border-t border-[var(--b-border-subtle)]">
        <summary className="flex cursor-pointer list-none items-center gap-2 py-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
          {english ? copy.howTimed : t("guideSections.howWeTimed")}
          <IconChevronDown
            size={16}
            className="group-open/how:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="space-y-3 pb-4 text-sm leading-relaxed text-[var(--b-text-secondary)]">
          <p>{text.scope}</p>
          {text.note && <p>{text.note}</p>}
          {timingNotes(trial, summary).map((note) => (
            <p key={note}>{note}</p>
          ))}
          <p>{text.method}</p>
          {text.limits && <p>{text.limits}</p>}
          {gradedExtras.map((extra) => {
            const extraNames = extra.runs.map((r) => r.app);
            return (
              <div key={extra.source} className="space-y-3">
                <p className="font-medium text-[var(--b-text-primary)]">
                  {localizedList(extraNames)} · {roundLabel(extra)}
                </p>
                {timingNotes(extra, extra.summary).map((note) => (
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
