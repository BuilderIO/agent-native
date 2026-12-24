import { useState } from "react";

import { benchmarkHref, connections } from "./benchmark-pages";
import { outsideApp } from "./guides";
import { storeApps } from "./store-content";
import { releaseMonths } from "./store-development";
import { Grade, display, gradeStatusLabel, soFarLabel } from "./store-grade";
import { GradeLink } from "./store-grade-preview";
import {
  benchmarkFields,
  defaults,
  doesNotApply,
  inTest,
  missingFileNote,
  notCounted,
  countText,
  notGraded,
  pendingText,
  rankApps,
  rankingFields,
  rankingNote,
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
  heading: "Rankings",
  untested: "Not tested",
  blocked: "Can't test yet",
  counted: "Not graded",
  started: "In progress",
  adjust: "Score weights",
  reset: "Reset",
  gap: "Adjust the weights above to match what matters to you.",
  top: "Showing {{n}} of {{total}} ranked apps",
  few: "{{n}} of {{total}} apps have a score with these weights.",
  none: "None of these apps has a grade in the categories you gave weight to.",
  rank: "Rank",
  app: "App",
  score: "Score",
  noScore: "No score",
  apart: "Not counted yet",
  compared: "Compared with ",
  months: "Months with a release",
  open: "See its grades",
  files:
    "Some file grades come from small samples. Select a grade to see which files we used.",
};
const development = "Development";
const performance = "Performance";
/** How many apps the chart has room for. */
const charted = 12;
/** The grades that count come first, then the ones beside them. */
const everyColumn = benchmarkFields
  .map((field, i) => ({ field, i, apart: notCounted.includes(field) }))
  .sort((a, b) => Number(a.apart) - Number(b.apart));
const colors = ["#168477", "#75bfa4", "#daaa49", "#7197c6", "#aa8acc"];
const muted = "text-[var(--b-text-secondary)]";
const fine = "text-xs " + muted;
const rule = "border-t border-[var(--b-border-subtle)]";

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

/** Moves one weight and shares the rest of the 100 among the others that count. */
function redistribute(weights: Weights, index: number, next: number): Weights {
  const others = weights.flatMap((weight, i) =>
    weight === undefined || i === index ? [] : [{ i, weight }],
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
      : weight === undefined
        ? undefined
        : shares.find((share) => share.i === i)?.weight,
  );
}
export { display };
export function Ranking({
  rows,
  notes,
  children,
}: {
  rows: RankedApp[];
  /** Why some other apps aren’t here. */
  notes: string[];
  children: React.ReactNode;
}) {
  const [weights, setWeights] = useState(defaults);
  const path = useStorePath();
  const result = rankApps(rows, weights);
  const unranked = [unrankedNote(result), ...notes].filter(Boolean).join(" ");
  const listed = <T extends RankedApp>(row: T) => {
    const icon =
      storeApps.find((app) => app.id === row.id) ?? outsideApp(row.app);
    if (!icon) throw new Error("Missing benchmark app " + row.id);
    return { ...row, icon, href: benchmarkHref(row, path) };
  };
  const ranked = result.ranked.map(listed);
  const testing = result.testing.map((row) => listed({ ...row, rank: null }));
  const fields = rankingFields(result);
  const columns = everyColumn.filter(({ field }) => fields.includes(field));
  const scored = ranked.filter(({ rank }) => rank !== null);
  const compared = scored.filter((row) => row.compares);
  const missing = compared.filter((row) => row.values[1] == null).length;
  const subject =
    compared.length === 1
      ? "The only ranked app that needs a file test"
      : `${missing} of the ${compared.length} ranked apps that need a file test`;
  const note = missing
    ? `${subject} ${missing === 1 ? "doesn't" : "don't"} have a grade for it yet. ${missing === 1 ? "Its score says" : "Their scores say"} “so far” and could change.`
    : rankingNote(result);
  const top = scored.slice(0, charted);
  const caption = !scored.length
    ? text.none
    : scored.length > top.length
      ? text.top.replace("{{total}}", String(scored.length))
      : scored.length < ranked.length
        ? text.few.replace("{{total}}", String(ranked.length))
        : undefined;
  return (
    <section className={rule + " pt-6"}>
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-2xl font-medium tracking-tight">
              {text.heading}
            </h2>
            {children}
          </div>
          {note && (
            <p className={"mt-4 mb-0 max-w-[74ch] leading-relaxed " + muted}>
              {note}
            </p>
          )}
          {top.length > 0 && (
            <div className="relative mt-6 text-xs tabular-nums md:flex md:gap-1 md:ps-7">
              {[0, 25, 50, 75, 100].map((n) => (
                <div
                  key={n}
                  aria-hidden
                  className={
                    "absolute inset-x-0 ms-7 hidden border-b border-[var(--b-border-subtle)] md:block " +
                    muted
                  }
                  style={{ top: 24 + (100 - n) * 1.9 }}
                >
                  <span className="absolute end-full me-2 -translate-y-1/2">
                    {n}
                  </span>
                </div>
              ))}
              {top.map((r) => (
                <a
                  key={r.id}
                  href={r.href}
                  title={r.app + " · " + scoreText(r)}
                  aria-label={r.app + " · " + scoreText(r)}
                  className="group relative flex min-w-0 items-center gap-2 py-2 pe-16 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 md:max-w-32 md:flex-1 md:flex-col md:gap-0 md:p-0 md:pt-6"
                >
                  <span className="flex w-28 shrink-0 items-center gap-2 md:order-last md:mt-3 md:w-full md:flex-col md:gap-1">
                    <AppIcon app={r.icon} size={22} />
                    <span
                      className="line-clamp-2 max-w-full min-w-0 leading-tight group-hover:underline md:text-center md:text-[11px]"
                      title={r.app}
                    >
                      {r.app}
                    </span>
                  </span>
                  <span className="flex h-3 w-full md:h-[190px] md:max-w-11 md:flex-col-reverse">
                    {r.parts.map((p, i) => (
                      <span
                        key={i}
                        className="shrink-0"
                        style={{
                          flexBasis: p + "%",
                          backgroundColor: colors[i],
                        }}
                      />
                    ))}
                    <span className="absolute end-0 shrink-0 self-center text-end md:static md:mb-1 md:text-center">
                      <strong className="block leading-tight font-medium">
                        {display(r.score)}
                      </strong>
                      {!r.complete && (
                        <span
                          className={"block text-[10px] leading-tight " + muted}
                        >
                          {soFarLabel}
                        </span>
                      )}
                    </span>
                  </span>
                </a>
              ))}
            </div>
          )}
          {ranked.length > 0 && caption && (
            <p className={fine + " mt-4 mb-0"}>
              {caption.replace("{{n}}", String(top.length))}
            </p>
          )}
        </div>
        {ranked.length > 0 && (
          <div className="lg:border-s lg:border-[var(--b-border-subtle)] lg:ps-7">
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
              const weight = weights[i];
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
            <p className={fine + " mt-4 leading-relaxed"}>{text.gap}</p>
          </div>
        )}
      </div>
      {ranked.length + testing.length > 0 && (
        <table className="mt-7 mb-0 w-full border-separate border-spacing-0 text-sm tabular-nums">
          <thead>
            <tr className={fine}>
              <th scope="col" className={head + " w-10 pe-3 text-start"}>
                <span aria-hidden>#</span>
                <span className="sr-only">{text.rank}</span>
              </th>
              <th scope="col" className={head + " text-start"}>
                {text.app}
              </th>
              <th scope="col" className={head + " ps-3 text-end"}>
                {text.score}
              </th>
              {columns.map(({ field, apart }) => (
                <th
                  key={field}
                  scope="col"
                  className={head + " hidden ps-3 text-end lg:table-cell"}
                >
                  {field}
                  {(apart || field === development) && (
                    <span className="block font-normal">
                      {apart ? text.apart : text.months}
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ranked.map((item) => (
              <Row key={item.id} columns={columns} item={item} />
            ))}
            {testing.map((item) => (
              <Row key={item.id} columns={columns} item={item} testing />
            ))}
          </tbody>
        </table>
      )}
      {[...ranked, ...testing].some(
        ({ compatibility }) => compatibility?.note,
      ) && (
        <p
          className={
            rule +
            " mt-0 mb-0 hidden py-4 text-sm leading-relaxed lg:block " +
            muted
          }
        >
          {text.files + " " + missingFileNote}
        </p>
      )}
      {unranked && (
        <p
          className={rule + " mt-0 mb-0 pt-4 text-sm leading-relaxed " + muted}
        >
          {unranked}
        </p>
      )}
    </section>
  );
}

type Ranked = ReturnType<typeof rankApps>["ranked"][number];
type Listed = Ranked & {
  icon: Parameters<typeof AppIcon>[0]["app"];
  href: string;
};
const head = "pb-3 align-bottom font-medium";
const box = rule + " py-3";

const scoreText = ({ score, complete }: Ranked) =>
  display(score) + (complete ? "" : " " + soFarLabel);

/** The whole row opens the app’s page. An unfinished score says why first. */
function Row({
  item: r,
  columns,
  testing = false,
}: {
  item: Listed;
  columns: typeof everyColumn;
  /** Its file test could still move it a long way, so it has no score. */
  testing?: boolean;
}) {
  const fileStatus = r.reasons?.Compatibility?.status;
  const missingFileLabel =
    fileStatus === "Not graded"
      ? fileStatus
      : testing
        ? text.started
        : r.whyMissing.Compatibility
          ? text.blocked
          : text.untested;
  return (
    <tr className="group relative hover:bg-black/5">
      <td className={box + " pe-3 " + muted}>{r.rank ?? "—"}</td>
      <th scope="row" className={box + " text-start font-medium"}>
        <a
          href={r.href}
          className="flex min-w-0 items-center gap-3 after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <AppIcon app={r.icon} size={28} />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="block group-hover:underline">{r.app}</span>{" "}
            <span className={"block font-normal " + fine}>
              {text.compared + r.original}
            </span>
            {testing && (
              <span
                className={
                  "mt-1 flex flex-wrap items-baseline gap-x-4 font-normal lg:hidden " +
                  fine
                }
              >
                {columns.map(({ field, i, apart }) => {
                  const value = r.values[i] ?? null;
                  return apart || value === null ? null : (
                    <span
                      key={field}
                      className="flex flex-wrap items-baseline gap-x-1.5 whitespace-nowrap"
                    >
                      <span>{field}</span>
                      <Grade value={value} />
                      {field === development && (
                        <span>{releaseMonths(r.project)}</span>
                      )}
                    </span>
                  );
                })}
              </span>
            )}
            {connections[r.id] && (
              <span className={"block font-normal " + fine}>
                {connections[r.id]}
              </span>
            )}
          </span>
        </a>
      </th>
      <td className={box + " ps-3 text-end whitespace-nowrap"}>
        {testing ? (
          <span
            className={
              "inline-block max-w-24 leading-tight whitespace-normal " + fine
            }
          >
            {inTest}
          </span>
        ) : r.score === null ? (
          <span className={fine}>{text.noScore}</span>
        ) : r.complete ? (
          <Grade value={r.score} />
        ) : (
          <GradeLink
            name={r.app}
            label={text.score}
            href={r.href}
            go={text.open}
            side="bottom"
            className="relative z-10 inline-flex items-baseline gap-1.5 rounded py-1"
            panel={
              <p className={"m-0 text-sm " + muted}>
                {pendingText({ waiting: r.waiting, why: r.whyMissing }, r.app)}
              </p>
            }
          >
            <Grade value={r.score} soFar />
          </GradeLink>
        )}
      </td>
      {columns.map(({ field, i, apart }) => {
        const value = r.values[i] ?? null;
        const files =
          field === "Compatibility" && r.compatibility?.note
            ? r.compatibility
            : undefined;
        return (
          <td
            key={field}
            className={box + " hidden ps-3 text-end lg:table-cell"}
          >
            {testing && apart ? null : files ? (
              <GradeLink
                name={r.app}
                label={field}
                href={r.href}
                go={text.open}
                side="bottom"
                className="relative z-10 inline-flex rounded py-1"
                panel={
                  <p className={"m-0 text-sm " + muted}>
                    {[
                      files.total > 0 &&
                        `${files.label}: ${files.passed} of ${files.total}.`,
                      files.detail,
                      files.note,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </p>
                }
              >
                {value === null ? (
                  <span className={fine}>{text.counted}</span>
                ) : (
                  <Grade value={value} />
                )}
              </GradeLink>
            ) : value !== null ? (
              <>
                <Grade
                  value={value}
                  range={field === performance ? r.performanceRange : undefined}
                />
                {field === development && (
                  <span className={"block whitespace-nowrap " + fine}>
                    {releaseMonths(r.project)}
                  </span>
                )}
              </>
            ) : i === 1 && r.compares ? (
              <span className={fine}>{missingFileLabel}</span>
            ) : field === development ? (
              <span className={fine}>
                {gradeStatusLabel(r.project?.status ?? "No public record")}
              </span>
            ) : i === 1 && !r.compares ? (
              <span className={fine}>{doesNotApply}</span>
            ) : field === "User feedback" && r.feedbackCount ? (
              <span className={fine}>{countText(r.feedbackCount)}</span>
            ) : (
              <span className={fine}>
                <span aria-hidden>—</span>
                <span className="sr-only">{notGraded}</span>
              </span>
            )}
          </td>
        );
      })}
    </tr>
  );
}
