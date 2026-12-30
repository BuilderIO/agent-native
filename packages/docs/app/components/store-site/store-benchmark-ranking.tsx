import { Fragment, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { buttonClassName } from "../website-redesign/ds/button";
import { benchmarkHref, connections } from "./benchmark-pages";
import { outsideApp, reviewFor } from "./guides";
import { useChartTip } from "./store-chart-tooltip";
import { fewReports } from "./store-community-data";
import { storeApps } from "./store-content";
import { Grade, display, gradeStatusLabel } from "./store-grade";
import { GradeLink } from "./store-grade-preview";
import { missingReason, type GradeReasons } from "./store-grade-reasons";
import { GuideQuestion } from "./store-question-columns";
import {
  benchmarkFields,
  borderlineNote,
  defaults,
  doesNotApply,
  fileSample,
  gradeSample,
  missingFileNote,
  outsideOverall,
  pendingText,
  rankApps,
  rankedFrom,
  rankingNote,
  retimings,
  testedText,
  unrankedNote,
  type RankedApp,
  type Weights,
} from "./store-scoring";
import { useStorePath } from "./store-site-flag";
import { AppIcon } from "./store-tiles";
export {
  benchmarkFields,
  defaults,
  fitScore,
  type RankingRows,
} from "./store-scoring";
// i18n-ignore: English research edition.
const text = {
  edit: "Edit weights",
  about: "About these grades",
  untested: "Not tested",
  blocked: "Can’t test yet",
  counted: "Not graded",
  adjust: "Score weights",
  reset: "Reset",
  showAll: "Show all {{count}} apps",
  few: "{{n}} of {{total}} ranked apps have a score with these weights.",
  none: "None of these apps has a grade in the categories you gave weight to.",
  noneRanked: "We’re still testing these apps, so none has a rank yet.",
  testing: "Still being tested",
  rank: "Rank",
  app: "App",
  score: "Score",
  noScore: "No score",
  compared: "Compared with ",
  months:
    "Development measures how much real work landed recently and how steadily. Each app’s page shows the counts.",
  overall: "{{n}} overall",
  testedMeans:
    "Apps enter the rankings once we've tested at least " +
    rankedFrom +
    "% of their weighted score.",
  open: "See its grades",
  files:
    "Some file grades come from small samples. Select a grade to see which files we used.",
};
const development = "Development";
const everyColumn = benchmarkFields.map((field, i) => ({ field, i }));
const colors = ["#168477", "#75bfa4", "#daaa49", "#7197c6", "#aa8acc"];
const muted = "text-[var(--b-text-secondary)]";
const fine = "text-xs " + muted;
const rule = "border-t border-[var(--b-border-subtle)]";

const tabled = 20;
// Browsers pick a dark or light track for each accent color. These draw their own, so they all match.
const slider =
  "mt-2 mb-1 block h-1.5 w-full cursor-pointer appearance-none rounded-full [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-[var(--fill)] [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[var(--fill)]";
/** The track is filled up to the middle of the thumb, which is 1rem wide. */
const sliderFill = (weight: number, color = "currentColor") => {
  const end = `calc(${weight}% + ${0.5 - weight / 100}rem)`;
  return {
    "--fill": color,
    background: `linear-gradient(to right, ${color} ${end}, color-mix(in oklab, var(--b-text-primary) 18%, transparent) ${end})`,
  } as React.CSSProperties;
};

/** Moves one weight and shares the rest of the 100 among the others. */
function redistribute(weights: Weights, index: number, next: number): Weights {
  const others = weights.flatMap((weight, i) =>
    i === index ? [] : [{ i, weight }],
  );
  const before = others.reduce((sum, { weight }) => sum + weight, 0);
  const shares = others.map(({ i, weight }) => ({
    i,
    weight: Math.round(
      (100 - next) * (before ? weight / before : 1 / others.length),
    ),
  }));
  // Rounding can leave a point over. The largest weight takes it.
  const largest = [...shares].sort((a, b) => b.weight - a.weight).at(0);
  if (largest)
    largest.weight +=
      100 - next - shares.reduce((sum, { weight }) => sum + weight, 0);
  return weights.map((weight, i) =>
    i === index
      ? next
      : (shares.find((share) => share.i === i)?.weight ?? weight),
  );
}
export { display };
export function Expand({
  count,
  expanded,
  onClick,
}: {
  count: number;
  expanded: boolean;
  onClick: () => void;
}) {
  return (
    <div className="mt-5 flex justify-center">
      <button
        type="button"
        aria-expanded={expanded}
        className={buttonClassName({
          variant: "secondary",
          className: "min-h-11 min-w-48",
        })}
        onClick={onClick}
      >
        {expanded
          ? "Show fewer"
          : text.showAll.replace("{{count}}", String(count))}
        <span aria-hidden>{expanded ? "↑" : "↓"}</span>
      </button>
    </div>
  );
}
export function Ranking({
  rows,
  places,
  notes,
  title,
  tables,
  weights,
  setWeights,
}: {
  rows: RankedApp[];
  places?: ReadonlyMap<string, number | null>;
  notes: string[];
  title: string;
  tables: boolean;
  weights: Weights;
  setWeights: (w: Weights) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const section = useRef<HTMLElement>(null);
  const path = useStorePath();
  const result = rankApps(rows, weights);
  const listed = <T extends RankedApp>(row: T) => {
    const icon =
      storeApps.find((app) => app.id === row.id) ?? outsideApp(row.app);
    if (!icon) throw new Error("Missing benchmark app " + row.id);
    return {
      ...row,
      icon,
      href: reviewFor(row.id)?.path ?? benchmarkHref(row, path),
    };
  };
  const ranked = result.ranked.map(listed);
  const note = rankingNote(result);
  const about = [
    note,
    ranked.length > 0 ? text.testedMeans : "",
    ranked.length > 0 ? text.months : "",
    ranked.some(({ compatibility }) => compatibility?.note)
      ? text.files + " " + missingFileNote
      : "",
    [unrankedNote(result), ...notes].filter(Boolean).join(" "),
  ].filter(Boolean);
  const placeable = ranked.filter(({ testing }) => !testing);
  const scored = placeable.filter(({ rank }) => rank !== null);
  const count = tables ? ranked.length : scored.length;
  const limit = tables ? tabled : 8;
  const bars = expanded ? scored : scored.slice(0, limit);
  const short = !expanded && ranked.length > tabled;
  return (
    <section aria-label={title} ref={section} className={rule + " pt-7"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-2xl font-medium tracking-tight md:text-3xl">
          {title}
        </h2>
        <button
          type="button"
          aria-expanded={editing}
          className={
            "cursor-pointer py-2 text-sm underline! underline-offset-4 " + muted
          }
          onClick={() => setEditing(!editing)}
        >
          {text.edit}
        </button>
      </div>
      {editing && (
        <div className="my-4 max-w-xl">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="m-0 text-lg font-medium">{text.adjust}</h3>
            <button
              type="button"
              className="cursor-pointer text-xs underline! underline-offset-4"
              onClick={() => setWeights(defaults)}
            >
              {text.reset}
            </button>
          </div>
          {benchmarkFields.map((label, i) => {
            const weight = weights.at(i);
            if (weight === undefined) return null;
            return (
              <label key={label} className="mb-3 block text-sm">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="h-2 w-4"
                    style={{ background: colors[i] }}
                  />
                  {label}
                  <span className="ms-auto tabular-nums">
                    {Math.round(weight)}%
                  </span>
                </span>
                <input
                  className={slider}
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  aria-label={label}
                  value={weight}
                  style={sliderFill(weight, colors[i])}
                  onChange={(event) =>
                    setWeights(
                      redistribute(
                        weights,
                        i,
                        event.currentTarget.valueAsNumber,
                      ),
                    )
                  }
                />
              </label>
            );
          })}
        </div>
      )}
      {!tables && (
        <>
          <div className={"mt-4 mb-5 flex flex-wrap gap-x-5 gap-y-2 " + fine}>
            {benchmarkFields.map((field, i) => (
              <span className="flex items-center gap-1.5" key={field}>
                <span
                  className="size-2.5 rounded-xs"
                  style={{ background: colors[i] }}
                />
                {field} {weights[i]}%
              </span>
            ))}
          </div>
          {bars.map((r) => (
            <BarLink
              key={r.id}
              item={r}
              className="grid grid-cols-[34%_1fr_4ch] items-center gap-2 py-2 text-sm no-underline! hover:opacity-80 md:grid-cols-[22%_1fr_5ch] md:gap-4 md:text-base"
            >
              <span className="flex min-w-0 items-center gap-2 leading-tight [overflow-wrap:anywhere]">
                <AppIcon app={r.icon} size={22} />
                {r.app}
              </span>
              <span className="flex h-5 overflow-hidden rounded-sm">
                {r.parts.map((part, i) => (
                  <span
                    key={i}
                    style={{ width: part + "%", backgroundColor: colors[i] }}
                  />
                ))}
              </span>
              <strong className="text-end font-medium tabular-nums">
                {display(r.score)}
              </strong>
            </BarLink>
          ))}
          {scored.length < placeable.length && scored.length > 0 && (
            <p role="status" className={fine}>
              {text.few
                .replace("{{n}}", String(scored.length))
                .replace("{{total}}", String(placeable.length))}
            </p>
          )}
        </>
      )}
      {!scored.length && (
        <p role="status">
          {ranked.some((r) => r.score !== null) ? text.noneRanked : text.none}
        </p>
      )}
      {tables && ranked.length > 0 && (
        <table className="mt-7 mb-0 w-full border-separate border-spacing-0 text-sm tabular-nums lg:[&_strong+span]:w-[4ch]">
          <thead>
            <tr className={fine}>
              <th
                scope="col"
                className={head + " w-10 pe-3 text-start lg:ps-3"}
              >
                <span aria-hidden>#</span>
                <span className="sr-only">{text.rank}</span>
              </th>
              <th scope="col" className={head + " text-start"}>
                {text.app}
              </th>
              <th scope="col" className={head + " ps-3 text-end"}>
                {text.score}
              </th>
              {everyColumn.map(({ field }) => (
                <th
                  key={field}
                  scope="col"
                  className={
                    head + " hidden ps-3 text-end lg:table-cell lg:last:pe-3"
                  }
                >
                  {field}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* Every app stays in the HTML, so search engines find them all. */}
            {ranked.map((item, i) => {
              const hidden = short && i >= tabled;
              return (
                <Fragment key={item.id}>
                  {i === placeable.length && <TestingHeading hidden={hidden} />}
                  <Row
                    item={item}
                    overall={places?.get(item.id)}
                    hidden={hidden}
                  />
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}
      {count > limit && (
        <Expand
          count={count}
          expanded={expanded}
          onClick={() => {
            flushSync(() => setExpanded(!expanded));
            if (expanded) section.current?.scrollIntoView({ block: "start" });
            else
              section.current
                ?.querySelectorAll<HTMLElement>(
                  tables ? "tbody th a" : "a[aria-label]",
                )
                [limit]?.focus({ preventScroll: true });
          }}
        />
      )}
      {!places && about.length > 0 && (
        <GuideQuestion compact question={text.about}>
          <div className="space-y-3 pb-6">
            {about.map((line) => (
              <p
                key={line}
                className={"m-0 max-w-[88ch] text-sm leading-relaxed " + muted}
              >
                {line}
              </p>
            ))}
          </div>
        </GuideQuestion>
      )}
    </section>
  );
}

type Ranked = ReturnType<typeof rankApps>["ranked"][number];
type Listed = Ranked & {
  icon: Parameters<typeof AppIcon>[0]["app"];
  href: string;
};
/** One app in the chart. The tooltip names the grades its bar is made of. */
function BarLink({
  item: r,
  className,
  children,
}: {
  item: Listed;
  className: string;
  children: React.ReactNode;
}) {
  const { props, tooltip } = useChartTip(
    {
      title: r.app,
      value: display(r.score),
      rows: everyColumn.flatMap(({ field, i }) => {
        const value = r.values[i] ?? null;
        return value === null
          ? []
          : [
              {
                name: field,
                value: display(value),
                swatch: { style: { background: colors[i] } },
              },
            ];
      }),
    },
    { link: true },
  );
  return (
    <a
      href={r.href}
      aria-label={r.app + " · " + display(r.score)}
      className={className}
      {...props}
    >
      {children}
      {tooltip}
    </a>
  );
}
const head = "pb-3 align-bottom font-medium";
const box = rule + " py-3";
/** One grade in the table, or the reason there is none. */
function gradeCell(r: Listed, { field, i }: (typeof everyColumn)[number]) {
  const value = r.values[i] ?? null;
  const files = field === "Compatibility" ? r.compatibility : undefined;
  const reason =
    field === "User feedback"
      ? missingReason(
          field,
          { value, gap: r.feedbackGap, count: r.feedbackCount },
          { overall: r.score, cells: [] },
          r.reasons ?? {},
        )
      : value === null
        ? r.reasons?.[field as keyof GradeReasons]
        : undefined;
  const fileStatus = r.reasons?.Compatibility?.status;
  const status =
    value !== null
      ? undefined
      : files?.note
        ? text.counted
        : field === "Compatibility"
          ? !r.compares
            ? doesNotApply
            : fileStatus === "Not graded"
              ? fileStatus
              : r.whyMissing.Compatibility
                ? text.blocked
                : text.untested
          : gradeStatusLabel(
              field === development
                ? (r.project?.status ?? "No public record")
                : (reason?.status ?? text.counted),
            );
  const details = files?.instead
    ? [files.instead]
    : files?.note || files?.detail
      ? [
          files.total > 0 &&
            `${files.label}: ${files.passed} of ${files.total}.`,
          !files.separate && files.detail,
          files.note,
          value === null && r.score !== null && outsideOverall,
        ]
      : field === "Performance" && value !== null
        ? [
            r.performanceRange && borderlineNote(r.performanceRange),
            r.performanceNote,
            r.retiming && retimings[r.retiming].note,
          ]
        : [
            reason?.sentence ??
              (field === "User feedback" && value === null && fewReports),
          ];
  return {
    value,
    status,
    /** How many people’s reports are behind the grade, or counted so far. */
    reports: files?.total
      ? fileSample(files)
      : field === "User feedback" && r.feedbackCount != null
        ? gradeSample({ value, count: r.feedbackCount })
        : undefined,
    details: details.filter(Boolean).join(" "),
  };
}

function TestingHeading({ hidden }: { hidden: boolean }) {
  return (
    <tr hidden={hidden}>
      <th
        scope="rowgroup"
        colSpan={3}
        className={rule + " pt-8 pb-4 text-start"}
      >
        <span className="block text-lg font-medium">{text.testing}</span>
      </th>
      <td
        colSpan={everyColumn.length}
        className={rule + " hidden lg:table-cell"}
      />
    </tr>
  );
}

/** The whole row opens the app’s page. Apps without a review link to the comparison. */
function Row({
  item: r,
  overall,
  hidden,
}: {
  item: Listed;
  /** Its place among all apps, in a filtered list. */
  overall?: number | null | undefined;
  hidden: boolean;
}) {
  return (
    <tr hidden={hidden} className="group relative">
      <td className={box + " pe-3 lg:ps-3 " + muted}>
        {overall == null ? (
          (r.rank ?? (r.testing ? null : "—"))
        ) : (
          <span className="flex items-baseline gap-2 whitespace-nowrap">
            <span className="text-[var(--b-text-primary)]">{r.rank}</span>{" "}
            <span className="text-xs">
              {text.overall.replace("{{n}}", "#" + overall)}
            </span>
          </span>
        )}
      </td>
      <th scope="row" className={box + " text-start font-medium"}>
        <a
          href={r.href}
          className="flex min-w-0 items-center gap-3 no-underline! rounded hover:bg-black/5 dark:hover:bg-white/5 focus-visible:outline-2"
        >
          <AppIcon app={r.icon} size={28} />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="block">{r.app}</span>{" "}
            <span className={"block font-normal " + fine}>
              {text.compared + r.original}
            </span>
            {connections[r.id] && (
              <span className={"block font-normal " + fine}>
                {connections[r.id]}
              </span>
            )}
            {/* Narrow screens leave out the speed grade, and its note. */}
            {r.retiming && (
              <span className={"hidden font-normal lg:block " + fine}>
                {retimings[r.retiming].note}
              </span>
            )}
          </span>
        </a>
      </th>
      <td className={box + " ps-3 text-end whitespace-nowrap"}>
        {r.score === null ? (
          <span className={fine}>{text.noScore}</span>
        ) : (
          <a
            href={r.href}
            className="inline-flex rounded no-underline! hover:bg-black/5 dark:hover:bg-white/5 focus-visible:outline-2"
            aria-label={
              r.app + " " + text.overall.replace("{{n}}", display(r.score))
            }
          >
            <Grade value={r.score} />
          </a>
        )}
        {!r.complete && (
          <span className="sr-only">
            {pendingText({ ...r, why: r.whyMissing }, r.app)}
          </span>
        )}
        <span className="sr-only"> {testedText(r.measured)}</span>
      </td>
      {everyColumn.map((column) => {
        const { field } = column;
        const { value, status, reports, details } = gradeCell(r, column);
        const explanation = [reports, details].filter(Boolean).join(" · ");
        const grade =
          value === null ? (
            <span className={fine}>{status}</span>
          ) : (
            <Grade value={value} field={field} />
          );
        return (
          <td
            key={field}
            className={box + " hidden ps-3 text-end lg:table-cell lg:last:pe-3"}
          >
            {explanation ? (
              <GradeLink
                name={r.app}
                label={field}
                href={r.href}
                navigateOnTouch
                go={text.open}
                side="bottom"
                className="relative z-10 inline-flex rounded hover:bg-black/5 dark:hover:bg-white/5 focus-visible:outline-2"
                panel={<p className={"m-0 text-sm " + muted}>{explanation}</p>}
              >
                {grade}
              </GradeLink>
            ) : (
              grade
            )}
          </td>
        );
      })}
    </tr>
  );
}
