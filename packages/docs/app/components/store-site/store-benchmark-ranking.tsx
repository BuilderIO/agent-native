import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { buttonClassName } from "../website-redesign/ds/button";
import { CarouselIconButton } from "../website-redesign/ds/carousel-icon-button";
import { benchmarkHref, connections } from "./benchmark-pages";
import { outsideApp } from "./guides";
import { fewReports } from "./store-community-data";
import { storeApps } from "./store-content";
import { partialReleaseNote } from "./store-development";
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
  testedText,
  testingNote,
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
  about: "About these grades",
  untested: "Not tested",
  blocked: "Can’t test yet",
  counted: "Not graded",
  adjust: "Score weights",
  reset: "Reset",
  gap: "Adjust the weights above to match what matters to you.",
  range: "Showing {{from}} to {{to}} of {{total}} ranked apps",
  showAll: "Show all {{count}} apps",
  previousBars: "Previous apps in the chart",
  nextBars: "Next apps in the chart",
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
    "Development is the share of recent months with a release. Each app’s page shows its months.",
  overall: "{{n}} overall",
  testedMeans:
    "“80% tested” means the grades we have make up 80% of the full weight. Missing grades share their weight among the rest, so an app we’ve tested less can still score high. An app gets a rank once it’s at least " +
    rankedFrom +
    "% tested.",
  empty: "No apps match these filters.",
  clear: "Clear filters",
  open: "See its grades",
  all: "All grades for {{app}}",
  files:
    "Some file grades come from small samples. Select a grade to see which files we used.",
};
const development = "Development";
const everyColumn = benchmarkFields.map((field, i) => ({ field, i }));
/** A narrow row shows these two before it’s opened. */
const inView = ["Performance", "User feedback"];
const colors = ["#168477", "#75bfa4", "#daaa49", "#7197c6", "#aa8acc"];
const muted = "text-[var(--b-text-secondary)]";
const fine = "text-xs " + muted;
const rule = "border-t border-[var(--b-border-subtle)]";

/** How many apps the chart has room for with names you can read. Phones list them instead. */
function useCharted() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(
      "(min-width: 48rem) and (max-width: 79.99rem)",
    );
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return narrow ? 9 : 12;
}
/** How many apps the table shows until you ask for all of them. */
const tabled = 20;
/** A button at either end stays in place, so it keeps the focus. */
const turn = (blocked: boolean, onTurn: () => void) => ({
  "aria-disabled": blocked,
  onClick: () => !blocked && onTurn(),
});
const turnStyle =
  "aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent";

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
export function Ranking({
  rows,
  everyone,
  onClear,
  notes,
  children,
}: {
  rows: RankedApp[];
  /** All ranked apps, when `rows` is only some of them. */
  everyone?: RankedApp[] | undefined;
  /** Shows every app again. */
  onClear?: (() => void) | undefined;
  /** Why some other apps aren’t here. */
  notes: string[];
  children: React.ReactNode;
}) {
  const [weights, setWeights] = useState(defaults);
  const charted = useCharted();
  const apps = rows.map(({ id }) => id).join();
  // Another filter, weight or chart size starts the chart over.
  const list = [charted, apps, ...weights].join();
  const [at, setAt] = useState({ list, page: 0 });
  if (at.list !== list) setAt({ list, page: 0 });
  // Another filter shortens the table again. A weight only changes its order.
  const [opened, setOpened] = useState<string>();
  const table = useRef<HTMLTableElement>(null);
  const showAll = () => {
    flushSync(() => setOpened(apps));
    // The button is gone, so the first new app in its place takes the focus.
    table.current
      ?.querySelectorAll<HTMLElement>("tbody th a")
      [tabled]?.focus({ preventScroll: true });
  };
  const path = useStorePath();
  const result = rankApps(rows, weights);
  const listed = <T extends RankedApp>(row: T) => {
    const icon =
      storeApps.find((app) => app.id === row.id) ?? outsideApp(row.app);
    if (!icon) throw new Error("Missing benchmark app " + row.id);
    return { ...row, icon, href: benchmarkHref(row, path) };
  };
  const ranked = result.ranked.map(listed);
  const whole = everyone && rankApps(everyone, weights);
  const places =
    whole && new Map(whole.ranked.map(({ id, rank }) => [id, rank] as const));
  const note = rankingNote(result);
  const about = [
    ranked.length > 0 ? text.testedMeans : "",
    ranked.length > 0 ? text.months : "",
    ranked.some(({ compatibility }) => compatibility?.note)
      ? text.files + " " + missingFileNote
      : "",
    [unrankedNote(result), ...notes].filter(Boolean).join(" "),
  ].filter(Boolean);
  const placeable = ranked.filter(({ testing }) => !testing);
  const scored = placeable.filter(({ rank }) => rank !== null);
  const chartPages = Math.ceil(scored.length / charted);
  const short = ranked.length > tabled && opened !== apps;
  const bars = scored.slice(at.page * charted, (at.page + 1) * charted);
  const caption = !scored.length
    ? ranked.some(({ score }) => score !== null)
      ? text.noneRanked
      : text.none
    : chartPages > 1
      ? text.range
          .replace("{{from}}", String(at.page * charted + 1))
          .replace("{{to}}", String(at.page * charted + bars.length))
          .replace("{{total}}", String(scored.length))
      : scored.length < placeable.length
        ? text.few
            .replace("{{n}}", String(scored.length))
            .replace("{{total}}", String(placeable.length))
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
          {everyone && (
            <p
              role="status"
              className={ranked.length ? "sr-only" : "mt-6 mb-0"}
            >
              {ranked.length
                ? ranked.length + (ranked.length === 1 ? " app" : " apps")
                : text.empty}
            </p>
          )}
          {!ranked.length && onClear && (
            <button
              type="button"
              className="mt-2 cursor-pointer py-2 text-sm font-medium underline! underline-offset-4"
              onClick={onClear}
            >
              {text.clear}
            </button>
          )}
          {note && ranked.length > 0 && (
            <p className={"mt-4 mb-0 max-w-[74ch] leading-relaxed " + muted}>
              {note}
            </p>
          )}
          {bars.length > 0 && (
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
              {bars.map((r) => (
                <a
                  key={r.id}
                  href={r.href}
                  title={r.app + " · " + display(r.score)}
                  aria-label={r.app + " · " + display(r.score)}
                  className="group relative flex min-w-0 items-center gap-2 py-2 pe-16 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 md:max-w-32 md:flex-1 md:flex-col md:gap-0 md:p-0 md:pt-6"
                >
                  <span className="flex w-28 shrink-0 items-center gap-2 md:order-last md:mt-3 md:w-full md:flex-col md:gap-1">
                    <AppIcon app={r.icon} size={22} />
                    <span
                      className="line-clamp-3 max-w-full min-w-0 leading-tight group-hover:underline md:min-h-[3lh] md:text-center md:text-[11px]"
                      title={r.app}
                    >
                      {/* A name too long for its line breaks before an inner capital. */}
                      {r.app
                        .replace(/([a-z])(?=[A-Z])/g, "$1\n")
                        .split("\n")
                        .map((part, i) => (
                          <Fragment key={i}>
                            {i > 0 && <wbr />}
                            {part}
                          </Fragment>
                        ))}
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
                    </span>
                  </span>
                </a>
              ))}
            </div>
          )}
          {ranked.length > 0 && caption && (
            <div className="mt-4 flex items-center justify-between gap-4">
              <p role="status" className={fine + " m-0"}>
                {caption}
              </p>
              {chartPages > 1 && (
                <div className="flex gap-2">
                  <CarouselIconButton
                    aria-label={text.previousBars}
                    className={turnStyle + " max-md:size-11"}
                    {...turn(at.page === 0, () =>
                      setAt({ list, page: at.page - 1 }),
                    )}
                  >
                    <IconChevronLeft size={20} aria-hidden />
                  </CarouselIconButton>
                  <CarouselIconButton
                    aria-label={text.nextBars}
                    className={turnStyle + " max-md:size-11"}
                    {...turn(at.page === chartPages - 1, () =>
                      setAt({ list, page: at.page + 1 }),
                    )}
                  >
                    <IconChevronRight size={20} aria-hidden />
                  </CarouselIconButton>
                </div>
              )}
            </div>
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
      {ranked.length > 0 && (
        <table
          ref={table}
          className="mt-7 mb-0 w-full border-separate border-spacing-0 text-sm tabular-nums"
        >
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
              {everyColumn.map(({ field }) => (
                <th
                  key={field}
                  scope="col"
                  className={head + " hidden ps-3 text-end lg:table-cell"}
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
                  <NarrowGrades item={item} hidden={hidden} />
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}
      {short && (
        <div className="mt-4 mb-6 flex justify-center">
          <button
            type="button"
            className={buttonClassName({
              variant: "secondary",
              className: "max-md:min-h-11",
            })}
            onClick={showAll}
          >
            {text.showAll.replace("{{count}}", String(ranked.length))}
          </button>
        </div>
      )}
      {about.length > 0 && (
        <GuideQuestion question={text.about}>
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
const head = "pb-3 align-bottom font-medium";
const box = rule + " py-3";
/** Marks a letter that opens an explanation. */
const explained =
  "inline-flex border-b border-dotted border-[var(--b-text-secondary)]";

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
  const partial =
    field === development ? partialReleaseNote(r.project?.releases) : undefined;
  const fileStatus = r.reasons?.Compatibility?.status;
  const status =
    value !== null
      ? undefined
      : files?.note || partial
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
          ]
        : [
            partial,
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
    evidence:
      field === "Performance" && r.performanceHref?.startsWith("https://")
        ? r.performanceHref
        : undefined,
  };
}

/** Too narrow for more columns, so these grades get a line that opens the rest. */
function NarrowGrades({ item: r, hidden }: { item: Listed; hidden: boolean }) {
  const grades = everyColumn.map((column) => ({
    ...column,
    ...gradeCell(r, column),
  }));
  const shown = ({ field, value, status }: (typeof grades)[number]) =>
    value === null ? (
      <span>{status}</span>
    ) : (
      <Grade value={value} field={field} />
    );
  return (
    <tr hidden={hidden} className="lg:hidden">
      <td />
      <td colSpan={2} className="pb-3">
        <details className={"group/grades " + fine}>
          <summary className="flex cursor-pointer list-none items-start gap-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
            <span className="grid min-w-0 flex-1 gap-x-4 gap-y-1 sm:flex sm:flex-wrap sm:items-baseline">
              {grades
                .filter(({ field }) => inView.includes(field))
                .map((grade) => (
                  <span
                    key={grade.field}
                    className="flex flex-wrap items-baseline gap-x-2"
                  >
                    {grade.field}{" "}
                    {grade.value !== null && grade.details ? (
                      <span className={explained}>{shown(grade)}</span>
                    ) : (
                      shown(grade)
                    )}
                    {grade.reports && (
                      <span
                        className={
                          grade.field === "User feedback" ? fine : "sr-only"
                        }
                      >
                        {" "}
                        {grade.reports}
                      </span>
                    )}
                  </span>
                ))}
            </span>
            <span className="sr-only">
              {text.all.replace("{{app}}", r.app)}
            </span>
            <span
              aria-hidden
              className="mt-1.5 me-1 size-2 shrink-0 rotate-45 border-e border-b border-current group-open/grades:mt-2.5 group-open/grades:rotate-[225deg]"
            />
          </summary>
          <dl className="m-0 mt-2 space-y-2">
            {grades
              .filter(
                ({ field, details, reports }) =>
                  !inView.includes(field) || details || reports,
              )
              .map((grade) => (
                <div
                  key={grade.field}
                  className="flex flex-wrap items-baseline justify-between gap-x-3"
                >
                  <dt>{grade.field}</dt>
                  <dd className="m-0 text-end">
                    {shown(grade)}
                    {grade.reports && <span> · {grade.reports}</span>}
                  </dd>
                  {grade.details && (
                    <dd className="m-0 w-full leading-relaxed">
                      {grade.evidence ? (
                        <a
                          className="relative z-10 underline"
                          href={grade.evidence}
                        >
                          {grade.details}
                        </a>
                      ) : (
                        grade.details
                      )}
                    </dd>
                  )}
                </div>
              ))}
          </dl>
        </details>
      </td>
    </tr>
  );
}

/** Starts the apps that have a score but no place yet. */
function TestingHeading({ hidden }: { hidden: boolean }) {
  return (
    <tr hidden={hidden}>
      <th
        scope="rowgroup"
        colSpan={3}
        className={rule + " pt-8 pb-4 text-start"}
      >
        <span className="block text-lg font-medium">{text.testing}</span>
        <span
          className={
            "mt-1 block max-w-[74ch] text-sm leading-relaxed font-normal " +
            muted
          }
        >
          {testingNote}
        </span>
      </th>
      <td
        colSpan={everyColumn.length}
        className={rule + " hidden lg:table-cell"}
      />
    </tr>
  );
}

/** The whole row opens the app’s page. An unfinished score says why first. */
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
    <tr hidden={hidden} className="group relative hover:bg-black/5">
      <td className={box + " pe-3 " + muted}>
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
          className="flex min-w-0 items-center gap-3 after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <AppIcon app={r.icon} size={28} />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="block group-hover:underline">{r.app}</span>{" "}
            <span className={"block font-normal " + fine}>
              {text.compared + r.original}
            </span>
            {connections[r.id] && (
              <span className={"block font-normal " + fine}>
                {connections[r.id]}
              </span>
            )}
          </span>
        </a>
      </th>
      <td className={box + " ps-3 text-end whitespace-nowrap"}>
        {r.score === null ? (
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
                {pendingText({ ...r, why: r.whyMissing }, r.app)}
              </p>
            }
          >
            <Grade value={r.score} />
          </GradeLink>
        )}
        <span className={r.testing ? "block " + fine : "sr-only"}>
          {" "}
          {testedText(r.measured)}
        </span>
      </td>
      {everyColumn.map((column) => {
        const { field } = column;
        const { value, status, reports, details, evidence } = gradeCell(
          r,
          column,
        );
        const explanation = [reports, details].filter(Boolean).join(" · ");
        const grade =
          value === null ? (
            <span className={fine}>{status}</span>
          ) : explanation ? (
            <span className={explained}>
              <Grade value={value} field={field} />
            </span>
          ) : (
            <Grade value={value} field={field} />
          );
        return (
          <td
            key={field}
            className={box + " hidden ps-3 text-end lg:table-cell"}
          >
            {explanation ? (
              <GradeLink
                name={r.app}
                label={field}
                href={evidence ?? r.href}
                go={text.open}
                side="bottom"
                className="relative z-10 inline-flex rounded py-1"
                panel={<p className={"m-0 text-sm " + muted}>{explanation}</p>}
              >
                {grade}
              </GradeLink>
            ) : (
              grade
            )}
            {field === "User feedback" && reports && (
              <span className={"block " + fine}>{reports}</span>
            )}
          </td>
        );
      })}
    </tr>
  );
}
