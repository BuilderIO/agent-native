import { useState } from "react";

import {
  development,
  developmentRule,
  developmentTitle,
  months,
  newSince,
  through,
} from "./store-development";
import { EditorLabel } from "./store-editor-label";
import { Grade } from "./store-grade";
import { Highlights } from "./store-highlights";

const text = {
  active: "active weeks",
  last: "Last commit",
  archive: "Archived",
  method: "How we grade development",
  measure: "Monthly activity",
  scales: "Each chart uses its own scale.",
  cadence:
    "PhotoCraft’s grade reflects how regularly the project changed. The commit count includes automated work, so the jump in October and November doesn’t tell you how many new features shipped.",
  weekly: "Weekly announcements",
  announcements: "announcements",
  announced: "Latest announcement",
  proxy:
    "We use Google’s stable Chrome updates for Mac as a proxy for development. We count each announcement once. Rollouts can take several days.",
  detail:
    "The percentage compares the last three full months with the previous three. Each chart starts at zero. Volume doesn’t affect the grade. We count commits on the default branch, including automated work. Reopened issues are excluded. A closed issue may be a duplicate. Merged changes may take time to reach a release.",
  source: "Data and method",
  changesTo: "Changes made to", // i18n-ignore: English reviews only.
  perMonth: "per month.",
  project: "See the project on GitHub", // i18n-ignore: English reviews only.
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

type Activity = NonNullable<ReturnType<typeof development>>;
type Project = Extract<Activity, { kind: "repository" }>;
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

function ActivityHeading({
  item,
  showGrade,
}: {
  item: Activity;
  showGrade: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <a href={item.url} className={"font-medium " + link}>
        <EditorLabel name={item.name} />
      </a>
      {showGrade && (
        <span className={"text-xl font-semibold " + colors[item.grade]}>
          {item.grade}
        </span>
      )}
    </div>
  );
}

function ReleaseChart({
  item,
  showGrade,
}: {
  item: Extract<Activity, { kind: "releases" }>;
  showGrade: boolean;
}) {
  return (
    <div className="row-span-3 grid min-w-0 grid-rows-subgrid gap-y-0">
      <div>
        <ActivityHeading item={item} showGrade={showGrade} />
        <p className={"mt-1 mb-0 text-sm " + muted}>
          {item.label} · {item.active}/12 {text.active}
        </p>
        <p className={"mt-1 mb-0 text-xs " + muted}>
          {item.total} {text.announcements} ·{" "}
          <a className={link} href={item.latest.source_url}>
            {text.announced} {format(item.latest.blog_date)}
          </a>
        </p>
      </div>
      <div className="mt-4 text-xs tabular-nums">
        <ol
          className="m-0 grid list-none grid-cols-12 gap-1 p-0"
          aria-label={item.label + " · " + text.weekly}
        >
          {item.weeks.map((dates, index) => (
            <li
              key={index}
              className="flex h-24 flex-col items-center justify-end gap-1"
              title={dates.map((date) => format(date)).join(", ")}
            >
              <span>{dates.length}</span>
              {dates.map((date) => (
                <span
                  key={date}
                  aria-hidden
                  className="h-7 w-full max-w-5 rounded-sm bg-[var(--b-text-link)]"
                />
              ))}
            </li>
          ))}
        </ol>
        <div
          className={
            "flex justify-between gap-2 border-t border-[var(--b-border-default)] pt-1 " +
            muted
          }
        >
          <time dateTime={item.start}>{format(item.start)}</time>
          <span className="text-center">{text.weekly}</span>
          <time dateTime={through}>{format(through)}</time>
        </div>
      </div>
      <p className={"mt-4 mb-0 text-sm leading-relaxed " + muted}>
        {text.proxy}
      </p>
    </div>
  );
}

function MonthlyTrend({ item, metric }: { item: Project; metric: number }) {
  const values = monthlyCounts(item, metric);
  const peak = Math.max(1, ...values.map(({ value }) => value));
  // Center each point over its month, with half a column at either end.
  const width = values.length * 2;
  const points = values
    .map(({ value }, i) => [i * 2 + 1, 100 - (100 * value) / peak].join(","))
    .join(" ");
  const period = (offset: number) => {
    const slice = values.slice(offset, offset + 3);
    const first = slice.at(0);
    const last = slice.at(2);
    if (!first || !last)
      throw new Error("Incomplete activity period for " + item.repo);
    return {
      label: [first, last]
        .map(({ month }) => format(month + "-01", true))
        .join("–"),
      total: slice.reduce((sum, { value }) => sum + value, 0),
    };
  };
  const earlier = period(0);
  const recent = period(3);
  const delta = recent.total - earlier.total;
  return (
    <div className="mt-4 text-xs tabular-nums">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-sm">
        <span className="flex flex-wrap items-baseline gap-x-2">
          {[earlier, recent].map(({ label, total }, index) => (
            <span key={label} className="whitespace-nowrap">
              {index === 1 && (
                <span aria-hidden className={"me-2 " + muted}>
                  →
                </span>
              )}
              <span className={muted}>{label}</span>{" "}
              <strong className="font-medium">
                {total.toLocaleString("en-US")}
              </strong>
            </span>
          ))}
        </span>
        {earlier.total > 0 && (
          <span className="font-medium">
            {(delta / earlier.total).toLocaleString("en-US", {
              style: "percent",
              signDisplay: "exceptZero",
              maximumFractionDigits: 1,
            })}
          </span>
        )}
      </div>
      <div className="relative mt-4 mb-2 h-16 text-[var(--b-text-link)]">
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${width} 100`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          <polygon
            points={`1,100 ${points} ${width - 1},100`}
            fill="currentColor"
            opacity=".08"
          />
          <polyline
            points={points}
            vectorEffect="non-scaling-stroke"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
        {values.map(({ month, value }, i) => (
          <span
            key={month}
            aria-hidden
            className="absolute size-1.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-current"
            style={{
              left: ((i + 0.5) / values.length) * 100 + "%",
              bottom: (value / peak) * 100 + "%",
            }}
          />
        ))}
      </div>
      <div
        className="grid grid-cols-6 text-center"
        role="list"
        aria-label={item.name + " · " + text.metrics[metric]}
      >
        {values.map(({ month, value }) => (
          <div
            key={month}
            className="flex min-w-0 flex-col items-center"
            role="listitem"
          >
            <span>{value.toLocaleString("en-US")}</span>
            <time className={muted} dateTime={month}>
              {format(month + "-01", true)}
            </time>
          </div>
        ))}
      </div>
    </div>
  );
}

function Chart({
  item,
  metric,
  showGrade,
}: {
  item: Project;
  metric: number;
  showGrade: boolean;
}) {
  return (
    <div className="row-span-3 grid min-w-0 grid-rows-subgrid gap-y-0">
      <div>
        <ActivityHeading item={item} showGrade={showGrade} />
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
        <MonthlyTrend item={item} metric={metric} />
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

/** One app's monthly changes as bars, with what they mean. */
export function MonthlyChanges({ name, note }: { name: string; note: string }) {
  const item = development(name);
  if (item?.kind !== "repository") return null;
  const values = monthlyCounts(item, 4);
  const peak = Math.max(1, ...values.map(({ value }) => value));
  const recent = newSince(item);
  return (
    <section
      id="development"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          {developmentTitle}
        </h2>
        <span className="flex items-center gap-3">
          {recent && <span className={"text-sm " + muted}>{recent}</span>}
          <Grade
            grade={item.grade}
            value={item.releases?.score ?? (100 * item.active) / 12}
          />
        </span>
      </div>
      <p className={"mt-4 mb-0 max-w-[72ch] leading-relaxed " + muted}>
        <Highlights text={note} />
      </p>
      <p className={"mt-2.5 mb-0 text-sm " + muted}>
        {text.changesTo} {name} {text.perMonth}{" "}
        <a className={link} href={item.url}>
          {text.project}
        </a>
      </p>
      <ol
        aria-label={name + " · " + text.metrics[4]}
        className="mt-5 mb-0 grid list-none grid-cols-6 gap-1 p-0 text-center text-xs tabular-nums"
      >
        {values.map(({ month, value }) => (
          <li key={month} className="min-w-0">
            <span className="flex h-36 flex-col justify-end border-b border-[var(--b-border-default)] sm:h-52">
              <span className={"mb-1 " + muted}>
                {value.toLocaleString("en-US")}
              </span>
              <span
                aria-hidden
                className="block min-h-px rounded-t-xs bg-sky-300 light:bg-sky-700"
                style={{ height: (88 * value) / peak + "%" }}
              />
            </span>
            <time className={"mt-1.5 block " + muted} dateTime={month}>
              {format(month + "-01", true)}
            </time>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Development({
  names,
  showGrade = true,
}: {
  names: readonly string[];
  showGrade?: boolean;
}) {
  const items = names
    .map(development)
    .filter((item): item is Activity => !!item);
  const [metric, setMetric] = useState(4);
  if (!items.length) return null;
  const projects = items.filter((item) => item.kind === "repository");
  const soleProject =
    projects.length === 1 && items.length > 1 ? projects.at(0) : undefined;
  return (
    <section
      id="development"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          {developmentTitle}
        </h2>
        <div className={"flex flex-wrap items-center gap-3 text-sm " + muted}>
          <time dateTime={through}>{format(through)}</time>
          {projects.length > 0 && (
            <select
              className="cursor-pointer rounded-md border border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-2 py-1.5 text-[var(--b-text-primary)]"
              aria-label={text.measure}
              value={metric}
              onChange={(e) => setMetric(Number(e.target.value))}
            >
              {[4, 3, 2, 1, 0].map((i) => (
                <option value={i} key={i}>
                  {soleProject ? soleProject.name + " · " : ""}
                  {text.metrics[i]}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
      {metric === 4 && names.includes("PhotoCraft") && (
        <p className={"mt-3 mb-1 max-w-[70ch] leading-relaxed " + muted}>
          {text.cadence}
        </p>
      )}
      {projects.length > 1 && (
        <p className={"mt-2 mb-0 text-xs " + muted}>{text.scales}</p>
      )}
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
        {items.map((item) =>
          item.kind === "releases" ? (
            <ReleaseChart showGrade={showGrade} key={item.name} item={item} />
          ) : (
            <Chart
              showGrade={showGrade}
              key={item.name}
              item={item}
              metric={metric}
            />
          ),
        )}
      </div>
      <details className={"mt-5 max-w-3xl text-sm leading-relaxed " + muted}>
        <summary className="cursor-pointer">{text.method}</summary>
        <p>{developmentRule}</p>
        {projects.length > 0 && (
          <p>
            {text.detail}{" "}
            <a
              className={link}
              href="https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/activity/README.md"
            >
              {text.source}
            </a>
          </p>
        )}
      </details>
    </section>
  );
}
