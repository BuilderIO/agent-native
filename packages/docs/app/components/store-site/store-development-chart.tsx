import { useState } from "react";

import {
  development,
  developmentRule,
  developmentTitle,
  months,
  through,
} from "./store-development";
import { EditorLabel } from "./store-editor-label";

const text = {
  active: "active weeks",
  last: "Last commit",
  archive: "Archived",
  method: "How we grade development",
  measure: "Monthly activity",
  detail:
    "We count weeks with a commit on the default branch, including automated work. The charts use one scale for the six full months shown. Reopened issues are excluded. A closed issue may be a duplicate. Merged changes may take time to reach a release.",
  source: "Data and method",
  disabled: "This repository has issues turned off.",
  changes: "Merged",
  metrics: [
    "Issues opened",
    "Issues closed",
    "Pull requests opened",
    "Pull requests merged",
    "Commits",
  ],
};
const colors = {
  A: "text-emerald-300 light:text-emerald-800",
  B: "text-amber-200 light:text-amber-800",
  C: "text-amber-200 light:text-amber-800",
  D: "text-rose-300 light:text-rose-800",
};
const muted = "text-[var(--b-text-secondary)]";
const link =
  "underline! underline-offset-4 decoration-current/40 hover:decoration-current";
const format = (date: string, monthOnly = false) =>
  new Date(date + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    ...(!monthOnly && { day: "numeric", year: "numeric" }),
    timeZone: "UTC",
  });

type Project = NonNullable<ReturnType<typeof development>>;
function monthlyCounts(item: Project, metric: number) {
  return months.map((month, index) => {
    const value = item.counts.at(index)?.at(metric);
    if (value === undefined || !Number.isSafeInteger(value) || value < 0)
      throw new Error(
        "Invalid activity count for " + item.repo + " in " + month,
      );
    return { month, value };
  });
}

function Chart({
  item,
  metric,
  peak,
  values,
}: {
  item: Project;
  metric: number;
  peak: number;
  values: ReturnType<typeof monthlyCounts>;
}) {
  return (
    <div className="row-span-3 grid min-w-0 grid-rows-subgrid gap-y-0">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <a href={item.url} className={"font-medium " + link}>
            <EditorLabel name={item.name} />
          </a>
          <span className={"text-xl font-semibold " + colors[item.grade]}>
            {item.grade}
          </span>
        </div>
        <p className={"mt-1 mb-0 text-sm " + muted}>
          {item.archived ? text.archive + " · " : ""}
          {item.active}/12 {text.active} ·{" "}
          <a
            className={link + " whitespace-nowrap"}
            href={item.url + "/commit/" + item.oid}
          >
            {text.last} {format(item.last)}
          </a>
        </p>
        {item.scope && (
          <p className={"mt-1 mb-0 text-xs " + muted}>{item.scope}</p>
        )}
      </div>
      {!item.issues && metric < 2 ? (
        <p className={"text-sm " + muted}>{text.disabled}</p>
      ) : (
        <div
          className="mt-4 grid grid-cols-6 gap-1 text-center text-xs tabular-nums"
          role="list"
          aria-label={item.name + " · " + text.metrics[metric]}
        >
          {values.map(({ month, value }) => (
            <div
              key={month}
              className="flex min-w-0 flex-col items-center"
              role="listitem"
            >
              <span className="flex h-24 flex-col items-center justify-end gap-1">
                <span>{value.toLocaleString("en-US")}</span>
                <span
                  aria-hidden
                  className="w-6 rounded-t-sm bg-[var(--b-text-primary)] sm:w-7"
                  style={{
                    height: value ? Math.max(1, (value / peak) * 72) : 0,
                  }}
                />
              </span>
              <time
                className={
                  "w-full border-t border-[var(--b-border-default)] pt-1 " +
                  muted
                }
                dateTime={month}
              >
                {format(month + "-01", true)}
              </time>
            </div>
          ))}
        </div>
      )}
      {item.fixes.slice(0, 1).map((fix) => (
        <p key={fix.number} className="mt-4 mb-0 text-sm leading-relaxed">
          <a className={link} href={item.url + "/pull/" + fix.number}>
            {text.changes} {format(fix.date)}
          </a>{" "}
          · {fix.summary}
        </p>
      ))}
    </div>
  );
}

export function Development({
  names,
  compact = false,
}: {
  names: readonly string[];
  compact?: boolean;
}) {
  const items = names
    .map(development)
    .filter((item): item is Project => !!item);
  const [metric, setMetric] = useState(4);
  if (!items.length) return null;
  const charts = items.map((item) => ({
    item,
    values: monthlyCounts(item, metric),
  }));
  const peak = Math.max(
    1,
    ...charts.flatMap(({ values }) => values.map(({ value }) => value)),
  );
  const body = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!compact && (
          <h2 className="m-0 text-2xl font-medium tracking-tight">
            {developmentTitle}
          </h2>
        )}
        <div className={"flex flex-wrap items-center gap-3 text-sm " + muted}>
          <time dateTime={through}>{format(through)}</time>
          <select
            className="cursor-pointer rounded-md border border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-2 py-1.5 text-[var(--b-text-primary)]"
            aria-label={text.measure}
            value={metric}
            onChange={(e) => setMetric(Number(e.target.value))}
          >
            {[4, 3, 2, 1, 0].map((i) => (
              <option value={i} key={i}>
                {text.metrics[i]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div
        className={
          "mt-5 grid gap-x-8 gap-y-6 " +
          (items.length === 1
            ? "max-w-xl"
            : items.length === 2
              ? "md:grid-cols-2"
              : "md:grid-cols-2 xl:grid-cols-3")
        }
      >
        {charts.map(({ item, values }) => (
          <Chart
            key={item.name}
            item={item}
            values={values}
            metric={metric}
            peak={peak}
          />
        ))}
      </div>
      <details className={"mt-5 max-w-3xl text-sm leading-relaxed " + muted}>
        <summary className="cursor-pointer">{text.method}</summary>
        <p>{developmentRule}</p>
        <p>
          {text.detail}{" "}
          <a
            className={link}
            href="https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/activity/README.md"
          >
            {text.source}
          </a>
        </p>
      </details>
    </>
  );
  if (compact)
    return (
      <details className="min-w-0 lg:col-span-2">
        <summary className={"cursor-pointer text-sm " + muted}>
          {developmentTitle} ·{" "}
          {items.map((item) => (
            <span key={item.name} className="me-3 inline-block">
              {item.name}{" "}
              <strong className={colors[item.grade]}>{item.grade}</strong>
            </span>
          ))}
        </summary>
        <div className="pt-4">{body}</div>
      </details>
    );
  return (
    <section
      id="development"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      {body}
    </section>
  );
}
