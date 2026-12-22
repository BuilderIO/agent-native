import type { ReactNode } from "react";

import { guideScore } from "./store-benchmark-compatibility";
import { FeedbackGrade, hasFeedback } from "./store-community";
import type { App } from "./store-content";
import {
  feedbackFor,
  type Fieldwork,
  FieldFeedbackGrade,
} from "./store-fieldwork";
import { Grade, letterGrade } from "./store-grade";
import { copy as scoreCopy, scoreLinks } from "./store-guide-scores";
import type { RankingRows } from "./store-scoring";
import { AppIcon } from "./store-tiles";

// i18n-ignore: English comparison guides.
const copy = {
  app: "App",
  note: "There’s no overall grade until we’ve measured performance.",
  columns: [
    "Overall",
    "Features",
    "Compatibility",
    "Performance",
    "Development",
    "User feedback",
  ],
};

function Row({
  id,
  name,
  children,
}: {
  id?: string;
  name: ReactNode;
  children: ReactNode[];
}) {
  return (
    <tr
      id={id}
      className="scroll-mt-32 border-t border-[var(--b-border-subtle)]"
    >
      <th scope="row" className="px-4 py-3 text-start font-medium">
        {name}
      </th>
      {children.map((cell, i) => (
        <td key={copy.columns[i]} className="px-3 py-3">
          {cell ?? (
            <span className="text-xs text-[var(--b-text-secondary)]">
              {scoreCopy.unscored}
            </span>
          )}
        </td>
      ))}
    </tr>
  );
}

/** Every product on an alternatives page, the original first. */
export function GradeTable({
  slug,
  original,
  apps,
  scores,
  fieldwork,
  linked,
}: {
  slug: string;
  original: string;
  apps: App[];
  scores: RankingRows;
  fieldwork?: Fieldwork | undefined;
  /** Whether the original has its own section to link to. */
  linked: boolean;
}) {
  if (!scores.length) return null;
  const rows = apps.map((app) => {
    const row = scores.find(({ id }) => id === app.id);
    return { app, row, result: row && guideScore(row) };
  });
  const name = "flex w-fit items-center gap-3 whitespace-nowrap";
  const reports = feedbackFor(fieldwork, original);
  const label = (
    <>
      <img
        alt=""
        src={`/store-preview/brands/${slug}.png`}
        className="size-7 rounded-[22%] object-contain"
      />
      {original}
    </>
  );
  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-[var(--b-border-subtle)]">
        <table className="my-0 w-full min-w-[760px] text-sm">
          <thead>
            <tr className="text-xs text-[var(--b-text-secondary)]">
              {[copy.app, ...copy.columns].map((label, i) => (
                <th
                  key={label}
                  scope="col"
                  className={
                    "py-3 text-start font-medium " + (i ? "px-3" : "px-4")
                  }
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Row
              name={
                linked ? (
                  <a href="#option-original" className={name}>
                    {label}
                  </a>
                ) : (
                  <span className={name}>{label}</span>
                )
              }
            >
              {copy.columns.map((_, i) =>
                i === 5 && (reports || hasFeedback(original)) ? (
                  <a
                    key={i}
                    href="#reports"
                    aria-label={original + " · " + copy.columns[i]}
                  >
                    {reports ? (
                      <FieldFeedbackGrade sources={reports.sources} />
                    ) : (
                      <FeedbackGrade name={original} />
                    )}
                  </a>
                ) : null,
              )}
            </Row>
            {rows.map(({ app, row, result }) => (
              <Row
                key={app.id}
                id={"score-" + app.id}
                name={
                  <a href={"#option-" + app.id} className={name}>
                    <AppIcon app={app} size={28} />
                    {app.name}
                  </a>
                }
              >
                {copy.columns.map((label, i) => {
                  const value = i ? result?.values[i - 1] : result?.score;
                  if (!row || !result || value == null) return null;
                  return (
                    <a
                      key={label}
                      href={"#" + scoreLinks(row, fieldwork)[i]}
                      aria-label={app.name + " · " + label}
                    >
                      <Grade
                        large={i === 0}
                        value={value}
                        grade={
                          i === 4 && result.project
                            ? result.project.grade
                            : letterGrade(value)
                        }
                      />
                    </a>
                  );
                })}
              </Row>
            ))}
          </tbody>
        </table>
      </div>
      {rows.every(({ result }) => result?.score == null) && (
        <p className="mt-3 mb-0 text-sm text-[var(--b-text-secondary)]">
          {copy.note}
        </p>
      )}
    </div>
  );
}
