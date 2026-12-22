import { IconChevronRight } from "@tabler/icons-react";

import { guideScore } from "./store-benchmark-compatibility";
import type { Fieldwork } from "./store-fieldwork";
import { Grade, letterGrade, gradeColors } from "./store-grade";
import { validSeries } from "./store-performance-reading";
import { benchmarkFields, type RankingRows } from "./store-scoring";

const copy = {
  overall: "Overall", // i18n-ignore: English comparison guides.
  unscored: "Unscored",

  activity: "Development",
  cli: "Scripted CLI speed",
};
export function GuideScores({
  rows,
  showName = false,
  fieldwork,
  measuredOnly = false,
}: {
  rows: RankingRows;
  showName?: boolean;
  measuredOnly?: boolean;
  fieldwork?: Fieldwork | undefined;
}) {
  return (
    <div className="divide-y divide-[var(--b-border-subtle)] border-t border-[var(--b-border-subtle)]">
      {rows.map((row) => {
        const { score, values, project, compatibility } = guideScore(row);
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
            <div
              className={
                "grid grid-cols-2 gap-x-5 gap-y-4 sm:gap-5 " +
                (measuredOnly && values.filter((v) => v != null).length === 3
                  ? "sm:grid-cols-4"
                  : "sm:grid-cols-3 xl:grid-cols-6")
              }
            >
              {[score, ...values].map((value, i) => {
                if (measuredOnly && value == null) return null;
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
                    className="group flex min-w-0 flex-col gap-1 no-underline! sm:gap-2"
                  >
                    <span className="flex items-center justify-between gap-1 text-sm font-medium group-hover:underline">
                      {label}
                      <IconChevronRight
                        aria-hidden
                        size={15}
                        className="hidden opacity-60 group-hover:opacity-100 sm:block"
                      />
                    </span>
                    {grade ? (
                      <Grade large grade={grade} value={value} />
                    ) : (
                      <span className="text-base leading-10 font-normal text-[var(--b-text-secondary)] sm:text-lg">
                        {copy.unscored}
                      </span>
                    )}
                    <span
                      aria-hidden
                      className="h-1.5 overflow-hidden rounded-xs bg-[var(--b-border-default)]"
                    >
                      {grade && (
                        <span
                          className={
                            "block h-full rounded-xs bg-current " +
                            gradeColors[grade]
                          }
                          style={{ width: value + "%" }}
                        />
                      )}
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
