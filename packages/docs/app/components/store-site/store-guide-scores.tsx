import { IconChevronRight } from "@tabler/icons-react";

import { guideScore } from "./store-benchmark-compatibility";
import type { Fieldwork } from "./store-fieldwork";
import { display, letterGrade } from "./store-grade";
import { validSeries } from "./store-performance-reading";
import { benchmarkFields, type RankingRows } from "./store-scoring";

const copy = {
  overall: "Overall", // i18n-ignore: English comparison guides.
  unscored: "Unscored",

  activity: "Development",
  cli: "Scripted CLI speed",
  support: "supported",
  scored: "reports scored",
  weeks: "of 12 weeks active",
  tasks: "tasks measured",
  median: "median",
  task: "task measured",
  missing: "No matched tests",
  unavailable: "Insufficient data",
  untested: "No file tests",
  excludes: "Excludes speed",
  categories: "categories scored",
  archived: "Archived project",
};
const grades = {
  A: "text-emerald-300 light:text-emerald-800",
  B: "text-blue-300 light:text-blue-800",
  C: "text-orange-300 light:text-orange-800",
  D: "text-rose-300 light:text-rose-800",
};

export function GuideScores({
  rows,
  showName = false,
  fieldwork,
}: {
  rows: RankingRows;
  showName?: boolean;
  fieldwork?: Fieldwork | undefined;
}) {
  return (
    <div className="divide-y divide-[var(--b-border-subtle)] border-t border-[var(--b-border-subtle)]">
      {rows.map((row) => {
        const { score, values, total, project, compatibility } =
          guideScore(row);
        const tasks = [
          fieldwork?.trial,
          ...(fieldwork?.additionalTrials ?? []),
        ].reduce(
          (n, trial) =>
            n +
            (trial?.runs
              .find((run) => run.app === row.app)
              ?.tasks.filter(validSeries).length ?? 0),
          0,
        );
        const measured = values.filter((v) => v !== null).length;
        const files =
          row.slug === "vs-code"
            ? "extension-catalog"
            : ["figma", "photoshop"].includes(row.slug)
              ? "file-compatibility"
              : "office-files";
        const hrefs = [
          "scoring",
          "matrix",
          compatibility || (row.slug === "photoshop" && row.id === "compositor")
            ? files
            : "scoring",
          tasks || row.performance !== null ? "performance" : "scoring",
          "development",
          "reports",
        ];
        const observation =
          row.slug === "photoshop" && row.performance === null
            ? row.reading
            : undefined;
        const details = [
          measured === 4 && row.performance === null
            ? copy.excludes
            : measured + " " + copy.categories,
          row.supported + " of " + total + " " + copy.support,
          compatibility
            ? compatibility.passed +
              "/" +
              compatibility.total +
              " · " +
              compatibility.label
            : row.slug === "photoshop" && row.id === "compositor"
              ? "23/26 decoded"
              : copy.untested,
          observation
            ? observation.task + " · " + copy.median
            : tasks
              ? tasks + " " + (tasks === 1 ? copy.task : copy.tasks)
              : row.performance !== null
                ? "2 " + copy.tasks
                : copy.missing,
          project
            ? project.archived
              ? copy.archived
              : project.active + " " + copy.weeks
            : copy.unavailable,
          row.reports ? row.reports + " " + copy.scored : copy.unavailable,
        ];
        return (
          <section
            key={row.id}
            id={"score-" + row.id}
            aria-label={row.app + " · " + copy.overall}
            className="scroll-mt-32 py-5"
          >
            {(showName || rows.length > 1) && (
              <h2 className="mt-0 mb-3 text-lg font-medium">{row.app}</h2>
            )}
            <div className="grid gap-y-1 sm:grid-cols-3 sm:gap-5 xl:grid-cols-6">
              {[score, ...values].map((value, i) => {
                const grade =
                  value == null
                    ? null
                    : i === 4 && project
                      ? project.grade
                      : letterGrade(value);
                const label =
                  i === 0
                    ? copy.overall
                    : i === 4
                      ? copy.activity
                      : i === 3 && row.slug === "claude-code"
                        ? copy.cli
                        : benchmarkFields[i - 1];
                return (
                  <a
                    key={i}
                    href={"#" + hrefs[i]}
                    className="group grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,42%)] items-center gap-x-3 gap-y-1 py-2 no-underline! sm:flex sm:flex-col sm:items-stretch sm:gap-2 sm:py-0"
                  >
                    <span className="flex items-center justify-between gap-1 text-sm font-medium group-hover:underline">
                      {label}
                      <IconChevronRight
                        aria-hidden
                        size={15}
                        className="hidden opacity-60 group-hover:opacity-100 sm:block"
                      />
                    </span>
                    <span className="flex items-baseline gap-3 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
                      {grade ? (
                        <>
                          <span className={grades[grade]}>{grade}</span>
                          {display(value)}
                        </>
                      ) : (
                        <span className="text-base leading-8 font-normal text-[var(--b-text-secondary)] sm:text-lg">
                          {i === 3 && observation
                            ? observation.time
                            : copy.unscored}
                        </span>
                      )}
                    </span>
                    <span
                      aria-hidden
                      className="h-1.5 overflow-hidden rounded-xs bg-[var(--b-border-default)]"
                    >
                      {grade && (
                        <span
                          className={
                            "block h-full rounded-xs bg-current " +
                            grades[grade]
                          }
                          style={{ width: value + "%" }}
                        />
                      )}
                    </span>
                    <span className="text-xs leading-4 text-[var(--b-text-secondary)]">
                      {details[i]}
                    </span>
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
