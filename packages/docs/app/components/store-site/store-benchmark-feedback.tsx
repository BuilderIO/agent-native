import { useState } from "react";

import { benchmarkHref } from "./benchmark-pages";
import { reviewFor } from "./guides";
import { Expand } from "./store-benchmark-ranking";
import { display } from "./store-grade";
import { defaults, fitScore, type RankedApp } from "./store-scoring";
import { useStorePath } from "./store-site-flag";

// i18n-ignore: English research edition.
const copy = {
  higher: "Higher score",
  tests: "Tests higher",
  feedback: "Feedback higher",
  empty: "No matching comparisons.",
};
const testWeights = [...defaults.slice(0, 3), 0, 0];
export function FeedbackComparison({
  rows,
  tables,
  tests = false,
}: {
  rows: RankedApp[];
  tables: boolean;
  tests?: boolean;
}) {
  const path = useStorePath();
  const [minimum, setMinimum] = useState(true);
  const [higher, setHigher] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const title = tests
    ? "Where test scores and user feedback diverge"
    : "Where open source leads on feedback";
  const pairs = rows
    .flatMap((row) => {
      const original = row.originalFeedback;
      const other = tests ? fitScore(row, testWeights).score : original.score;
      const feedback = row.feedback;
      if (
        other == null ||
        feedback == null ||
        (minimum && (row.reports < 20 || (!tests && original.reports < 20)))
      )
        return [];
      const gap = Number(display(feedback)) - Number(display(other));
      if (tests && !higher ? gap >= 0 : gap <= 0) return [];
      return [{ row, other, feedback, gap }];
    })
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
  return (
    <section
      aria-label={title}
      className="border-t border-[var(--b-border-subtle)] pt-7"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight md:text-3xl">
        {title}
      </h2>
      <p className="mt-2 mb-4 text-sm text-[var(--b-text-secondary)]">
        {tests
          ? "Feedback minus the test score. Tests use the default weights for features, compatibility and performance."
          : "Feedback scores come from separate sets of user reports for each app."}
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-sm">
        <label>
          <input
            type="checkbox"
            checked={minimum}
            onChange={(e) => setMinimum(e.target.checked)}
          />{" "}
          {tests
            ? "Only include apps with at least 20 reports"
            : "Only include pairs where both apps have at least 20 reports"}
        </label>
        {tests && (
          <select
            aria-label={copy.higher}
            className="rounded-lg border border-[var(--b-border-default)] bg-[var(--b-bg-raised)] p-2"
            value={higher ? "feedback" : "tests"}
            onChange={(e) => setHigher(e.target.value === "feedback")}
          >
            <option value="tests">{copy.tests}</option>
            <option value="feedback">{copy.feedback}</option>
          </select>
        )}
      </div>
      <table className="w-full table-fixed text-end text-sm tabular-nums">
        <thead className="text-xs text-[var(--b-text-secondary)]">
          <tr>
            <th className="w-[38%] text-start md:w-[28%]">App</th>
            {tables ? (
              <>
                <th>{tests ? "Tests" : "Original"}</th>
                <th>Feedback</th>
              </>
            ) : (
              <th className="text-start">
                <span className="me-3 inline-block">
                  ● {tests ? "Tests" : "Original"}
                </span>
                <span className="inline-block text-teal-700 dark:text-teal-300">
                  ● {tests ? "Feedback" : "Open source"}
                </span>
              </th>
            )}
            <th className="w-14">Gap</th>
          </tr>
        </thead>
        <tbody>
          {pairs
            .slice(0, expanded ? pairs.length : 5)
            .map(({ row, other, feedback, gap }) => (
              <tr key={row.id}>
                <th
                  scope="row"
                  className="py-2 pe-2 text-start font-normal [overflow-wrap:anywhere]"
                >
                  <a
                    className="font-medium hover:underline"
                    href={reviewFor(row.id)?.path ?? benchmarkHref(row, path)}
                  >
                    {row.app}
                  </a>{" "}
                  <span className="text-xs">· {row.reports} reports</span>
                  {!tests && (
                    <span className="block text-xs text-[var(--b-text-secondary)]">
                      vs. {row.original} · {row.originalFeedback.reports}{" "}
                      reports
                    </span>
                  )}
                </th>
                {tables ? (
                  <>
                    <td>{display(other)}</td>
                    <td>{display(feedback)}</td>
                  </>
                ) : (
                  <td>
                    <div
                      className="relative mx-2 h-1 rounded-full bg-[var(--b-border-subtle)]"
                      title={display(other) + " → " + display(feedback)}
                    >
                      <span className="sr-only">
                        {display(other)} → {display(feedback)}
                      </span>
                      <span
                        className="absolute inset-y-0 bg-slate-400"
                        style={{
                          left: Math.min(other, feedback) + "%",
                          width: Math.abs(gap) + "%",
                        }}
                      />
                      {[other, feedback].map((score, i) => (
                        <span
                          key={i}
                          style={{ left: score + "%" }}
                          className={
                            "absolute top-1/2 size-3 -translate-1/2 rounded-full " +
                            (i
                              ? "bg-teal-700 dark:bg-teal-300"
                              : "bg-slate-500")
                          }
                        />
                      ))}
                    </div>
                  </td>
                )}
                <td className="font-medium">
                  {gap > 0 ? "+" : ""}
                  {gap.toFixed(1)}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      {!pairs.length && <p>{copy.empty}</p>}
      {pairs.length > 5 && (
        <Expand
          count={pairs.length}
          expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        />
      )}
    </section>
  );
}
