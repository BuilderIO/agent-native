import { useT, useOptionalLocale } from "@agent-native/core/client/i18n";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { comparedFiles } from "./guides/formats";
import {
  fewReports,
  feedbackSummary,
  reportKinds,
  type Reports,
} from "./store-community-data";
import {
  development,
  newSince,
  releaseSummary,
  type ProductDevelopment,
} from "./store-development";
import {
  ChangesLine,
  chartPeak,
  hasChanges,
  hasLine,
} from "./store-development-chart";
import { matchedTasks, type Trial } from "./store-fieldwork";
import { guideScore } from "./store-file-results";
import { Grade, Native } from "./store-grade";
import {
  columnTextKeys,
  gradeTextCopy,
  gradeSampleLabel,
  feedbackSample,
} from "./store-grade-labels";
import type { GradedProduct } from "./store-grade-table";
import { Mark } from "./store-photo-report";
import type { FeatureGrid } from "./store-photo-report-data";
import {
  defaults,
  gradeColumns,
  fileTally,
  gradeSample,
  gradeCoverage,
  gradeText,
  borderlineNote,
  type GradeValue,
  pendingText,
  partlyTested,
  testedText,
  type RankingRows,
  onlyWaitsForReviews,
} from "./store-scoring";

// i18n-ignore: English comparison guides.
const copy = {
  can: "What {{app}} can do",
  releases: "{{app}} had ",
  noReleases: "We haven’t found a public release history for {{app}}.",
  tooFewMonths: "We couldn’t check every month of {{app}}’s release history.",
  noVersions: "We found no dated release notes for {{app}}.",
  noMonth: "{{app}} has no full month of releases to check yet.",
  fewUpdates:
    "{{app}} is new, and we haven’t confirmed two updates at least two weeks apart.",
  changes:
    "Changes to its public code each month, {{period}}, automated ones included. ",
  scale: "All line charts use the same scale. ",
  line: "It doesn’t affect the grade.",
  oneLine: "The line doesn’t affect the grade.",
  month: "This count includes automated changes to public code. ",
  half: "Partial support or a mod counts as half.",
  share:
    "A grade needs 3 firsthand reports. Fewer than 10 is a small sample. Mixed reports count half.",
  noFeatures: "We haven’t checked enough of {{app}}’s features to grade them.",
  noFiles: "{{app}} has no file grade.",
  untested:
    "We compare the others with {{app}}. We haven’t tested the copies it saves, so it has no grade of its own.",
  tested: "We tested it with {{format}} files.",
  noTimes: "{{app}} has no speed grade.",
  separateTimes: "{{app}}’s speed grade comes from a separate test.",
  separateWith: "{{app}} was timed in a separate test with {{others}}.",
  times: "How long each task took",
  faster: "Lower is faster.",
  fewReports: fewReports,
  reports: "What people say about {{app}}",
  gone: "{{app}} is no longer available, so it has no overall score.",
  method: "How we grade",
};
const go: Partial<Record<string, string>> = {
  Overall: copy.method,
  Features: "See the features table",
  Compatibility: "See the file tests",
  Performance: "See the speed tests",
  Development: "See active development",
  "User feedback": "See what people say",
};
// By guide. Any other result shows its own label.
const fileTests: Partial<Record<string, string>> = {
  photoshop:
    "{{passed}} of {{total}} published templates looked right in the app and again in Photoshop after saving.",
  "vs-code": "{{passed}} of {{total}} extensions we looked for were available.",
};
const muted = "text-[var(--b-text-secondary)]";
const title = "m-0 mb-2 font-medium";
const line = "m-0 text-sm " + muted;

const about = (text: string, { name }: { name: string }) =>
  text.replaceAll("{{app}}", name);
function list(items: string[]) {
  return [items.slice(0, -1).join(", "), items.at(-1)]
    .filter(Boolean)
    .join(" and ");
}

// Only one panel is open at a time.
let closeCurrent: (() => void) | undefined;
// A grade the mouse has just reached, whose panel is about to open.
let pendingHover: ReturnType<typeof setTimeout> | undefined;

/**
 * A grade that links to its part of the page. A short hover or Tab shows the
 * panel and a click goes there. On touch the first tap shows it and the second
 * goes. The panel is always in the HTML. As a native popover it can't be cut
 * off by a scrolling table, and nothing reaches it while it's closed.
 */
export function GradeLink({
  name,
  label,
  href,
  go,
  panel,
  side = "top",
  navigateOnTouch = false,
  className = "",
  children,
}: {
  name: string;
  label: string;
  href: string;
  go: string;
  panel: ReactNode;
  /** Where the panel opens when there's room. A table's goes below its row. */
  side?: "top" | "bottom";
  /** Ranking cells share the whole row’s destination, even on touch screens. */
  navigateOnTouch?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLAnchorElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const touch = useRef(false);
  const hovering = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const popover = box.current;
    const card = popover?.firstElementChild;
    if (!open || !popover || !(card instanceof HTMLElement)) return;
    const place = () => {
      const from = anchor.current?.getBoundingClientRect();
      if (!from) return;
      const edge = document.documentElement.clientWidth - 16;
      // The panel’s full height, even while it is cut to the room it has.
      const height =
        popover.offsetHeight + card.scrollHeight - card.clientHeight;
      const room = { top: from.top - 72, bottom: innerHeight - from.bottom };
      const other = side === "top" ? "bottom" : "top";
      const at =
        height < room[side] || room[side] >= room[other] ? side : other;
      const frame = popover.offsetHeight - card.offsetHeight;
      card.style.maxHeight = room[at] - frame + "px";
      // Tab reaches a panel that scrolls. Not every browser does that by itself.
      card.tabIndex = card.scrollHeight > card.clientHeight ? 0 : -1;
      popover.style.top =
        (at === "top" ? from.top - Math.min(height, room.top) : from.bottom) +
        "px";
      popover.style.left =
        Math.max(16, Math.min(from.left - 16, edge - popover.offsetWidth)) +
        "px";
    };
    const close = () => setOpen(false);
    const key = (event: KeyboardEvent) => event.key === "Escape" && close();
    const press = ({ target }: PointerEvent) => {
      const inside = [popover, anchor.current].some((el) =>
        el?.contains(target as Node),
      );
      if (!inside) close();
    };
    closeCurrent?.();
    closeCurrent = close;
    popover.showPopover();
    place();
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", press);
    addEventListener("scroll", place, true);
    addEventListener("resize", place);
    return () => {
      if (closeCurrent === close) closeCurrent = undefined;
      if (popover.isConnected) popover.hidePopover();
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", press);
      removeEventListener("scroll", place, true);
      removeEventListener("resize", place);
    };
  }, [open, side]);
  const later = (next: boolean) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), 120);
    if (next) pendingHover = timer.current;
  };
  // Tab or a tap wins over a hover that hasn't opened its panel yet, and over
  // this panel's own closing.
  const show = () => {
    clearTimeout(pendingHover);
    clearTimeout(timer.current);
    setOpen(true);
  };
  // Scrolling can slide a grade under a resting mouse. That enters it without
  // a move, so only a move counts, and the panel opened by Tab or a tap stays.
  const mouse = (next: boolean) => (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse" || hovering.current === next) return;
    hovering.current = next;
    later(next);
  };
  return (
    <div
      className="contents"
      onPointerMove={mouse(true)}
      onPointerLeave={mouse(false)}
      onBlur={({ currentTarget, relatedTarget }) => {
        if (!currentTarget.contains(relatedTarget)) later(false);
      }}
    >
      <a
        ref={anchor}
        href={href}
        aria-expanded={open}
        aria-controls={id}
        className={"no-underline! " + className}
        onPointerDown={(event) => {
          touch.current = event.pointerType !== "mouse";
        }}
        onFocus={(event) => {
          if (!touch.current && event.currentTarget.matches(":focus-visible"))
            show();
        }}
        onClick={(event) => {
          clearTimeout(timer.current);
          if (!navigateOnTouch && touch.current && !open) {
            event.preventDefault();
            show();
          } else setOpen(false);
          touch.current = false;
        }}
      >
        <span className="sr-only">{name + " " + label + " "}</span>
        {children}
      </a>
      <div
        ref={box}
        id={id}
        popover="manual"
        className="inset-auto m-0 w-[min(364px,calc(100vw-32px))] overflow-visible border-0 bg-transparent p-0 py-2 text-start"
      >
        <div className="overflow-y-auto overscroll-contain rounded-lg border border-border bg-popover p-4 text-base font-normal leading-normal whitespace-normal text-popover-foreground shadow-xl">
          {panel}
          <a
            href={href}
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="mt-3 inline-block text-sm underline! underline-offset-4"
          >
            {go}
          </a>
        </div>
      </div>
    </div>
  );
}

function FeaturePanel({
  product,
  products,
  grid,
}: {
  product: GradedProduct;
  products: GradedProduct[];
  grid: FeatureGrid | undefined;
}) {
  const place = (item: GradedProduct | undefined) =>
    grid && item
      ? grid.apps.findIndex((app) => app === item.name || app === item.listed)
      : -1;
  const own = place(product);
  if (!grid || own < 0)
    return <p className={line}>{about(copy.noFeatures, product)}</p>;
  // Beside the original, in the page's own order. The original stands alone.
  const columns = products.flatMap((item) =>
    item === product || !item.id ? (place(item) >= 0 ? [place(item)] : []) : [],
  );
  return (
    <>
      <p className={title}>{about(copy.can, product)}</p>
      <table className={"my-0 w-full text-sm " + muted}>
        <thead>
          <tr>
            <td />
            {columns.map((i) => (
              <th key={i} scope="col" className="w-10 pb-1.5">
                <span className="flex justify-center [&_img]:size-5!">
                  {products.find((item) => place(item) === i)?.icon}
                </span>
                <span className="sr-only">{grid.apps[i]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map((row) => (
            <tr key={row.id}>
              <th scope="row" className="py-1 text-start font-normal">
                {row.name}
              </th>
              {columns.map((i) => (
                <td key={i} className="py-1 text-center align-middle">
                  {row.shown?.includes(i) ? (
                    <span className="block text-xs">{row.reasons?.[i]}</span>
                  ) : (
                    <Mark status={row.values[i] ?? "unknown"} />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={line + " mt-2"}>{copy.half}</p>
    </>
  );
}

function DevelopmentPanel({
  product,
  products,
}: {
  product: GradedProduct;
  products: GradedProduct[];
}) {
  const item = development(product.name) ?? development(product.listed);
  if (!item) return <p className={line}>{about(copy.noReleases, product)}</p>;
  const since = newSince(item);
  const charted = hasChanges(item) ? item : undefined;
  const charts = products
    .flatMap(
      ({ name, listed }) => development(name) ?? development(listed) ?? [],
    )
    .filter(hasChanges);
  return (
    <>
      <p className={title}>
        {product.cells.at(4)?.reason?.sentence ??
          product.cells.at(4)?.sourceNote ??
          about(releaseLine(item), product)}
      </p>
      {item.score !== null && since && (
        <p className={line + " mt-1.5"}>{since}</p>
      )}
      {charted && (
        <>
          <div className="mt-3">
            <ChangesLine item={charted} peak={chartPeak(charts)} alone />
          </div>
          {hasLine(charted) && (
            <ol
              aria-hidden
              className={
                "m-0 mt-1.5 flex list-none justify-between p-0 text-xs tabular-nums " +
                muted
              }
            >
              {charted.changes.commits.map((count, i) => (
                <li key={charted.changes.labels[i]} className="text-center">
                  <span className="block text-[var(--b-text-primary)]">
                    {count.toLocaleString("en-US")}
                  </span>
                  {charted.changes.labels[i]}
                </li>
              ))}
            </ol>
          )}
          <p className={line + " mt-2"}>
            {hasLine(charted)
              ? copy.changes.replace("{{period}}", charted.changes.period)
              : copy.month}
            {charted.changes.scope ? charted.changes.scope + " " : ""}
            {!hasLine(charted)
              ? copy.line
              : charts.filter(hasLine).length > 1
                ? copy.scale + copy.oneLine
                : copy.oneLine}
          </p>
        </>
      )}
    </>
  );
}
function releaseLine(item: ProductDevelopment) {
  if (item.score !== null) return copy.releases + releaseSummary(item);
  if (item.status === "No dated releases") return copy.noVersions;
  if (!item.releases) return copy.noReleases;
  if (item.status !== "New") return copy.tooFewMonths;
  return item.releases.counted ? copy.fewUpdates : copy.noMonth;
}

/** Medians for the tasks this app and the original both ran. */
function PerformancePanel({
  product,
  products,
  trials,
  taskLabels,
}: {
  product: GradedProduct;
  products: GradedProduct[];
  trials: readonly Trial[];
  taskLabels: Record<string, string>;
}) {
  const hasApp = (trial: Trial, item: { name: string; listed: string }) =>
    trial.runs.some(({ app }) => app === item.name || app === item.listed);
  const timed = products.filter((item) =>
    trials.some((trial) => hasApp(trial, item)),
  );
  const original = timed.find(({ id }) => !id);
  const together = (...pair: GradedProduct[]) =>
    trials.some((trial) => pair.every((item) => hasApp(trial, item)));
  const other = timed.find(
    (item) => item !== original && (!original || together(item, original)),
  );
  const apart =
    product !== original && !(original && together(product, original))
      ? trials.find(
          (trial) => (trial.apart || trial.graded) && hasApp(trial, product),
        )
      : undefined;
  const ownTrial =
    product === original && !other
      ? trials.find((trial) => hasApp(trial, product) && trial.runs.length >= 2)
      : undefined;
  const group =
    apart ??
    ownTrial ??
    trials.find(
      (trial) =>
        trial.fullGroup && trial.runs.length < 4 && hasApp(trial, product),
    );
  const columns = group
    ? group.runs.map(({ app }) => ({
        name: app,
        listed: app,
        icon: app,
      }))
    : timed.filter(
        (item) =>
          item === original ||
          item === (product === original ? other : product),
      );
  const rows = (group ? [group] : trials).flatMap((trial) => {
    const names = columns.flatMap(
      ({ name, listed }) =>
        trial.runs.find(({ app }) => app === name || app === listed)?.app ?? [],
    );
    return names.length === columns.length ? matchedTasks(names, trial) : [];
  });
  const hasGrade = product.cells.at(2)?.value != null;
  const gradeNote = trials
    .flatMap((trial) => [
      trial.gradeNotes?.[product.name],
      trial.gradeNotes?.[product.listed],
    ])
    .find(Boolean);
  if (!timed.includes(product)) {
    if (hasGrade)
      return (
        <p className={line}>
          {gradeNote ?? about(copy.separateTimes, product)}
        </p>
      );
    // An untimed app’s grade note says why there is no timing to show.
    return (
      <p className={line}>
        {about(copy.noTimes, product)}
        {gradeNote ? " " + gradeNote : ""}
      </p>
    );
  }
  if (columns.length < 2 || !rows.length) {
    return (
      <p className={line}>
        {hasGrade
          ? (gradeNote ?? about(copy.separateTimes, product))
          : about(copy.noTimes, product)}
      </p>
    );
  }
  const separateOthers = ownTrial
    ? ownTrial.runs
        .map(({ app }) => app)
        .filter((app) => app !== product.name && app !== product.listed)
    : [];
  return (
    <>
      <p className="m-0 font-medium">{copy.times}</p>
      <p className={line + " mb-2"}>{copy.faster}</p>
      <table className={"my-0 w-full text-sm tabular-nums " + muted}>
        <thead>
          <tr>
            <td />
            {columns.map(({ name, icon }) => (
              <th key={name} scope="col" className="ps-3 pb-1.5">
                <span className="flex justify-end [&_img]:size-5!">{icon}</span>
                {!group && <span className="sr-only">{name}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ task, values }) => (
            <tr key={task}>
              <th
                scope="row"
                className="py-1 text-start font-normal whitespace-pre-line"
              >
                {taskLabels[task] ?? task}
              </th>
              {values.map((ms, i) => (
                <td
                  key={columns[i]?.name}
                  className="py-1 ps-3 text-end whitespace-nowrap"
                >
                  {shortTime(ms, Math.min(...values))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {separateOthers.length > 0 && (
        <p className={line + " mt-2"}>
          {about(copy.separateWith, product).replace(
            "{{others}}",
            list(separateOthers),
          )}
        </p>
      )}
    </>
  );
}

/** One unit per task, so its times are easy to compare. */
function shortTime(ms: number, smallest: number) {
  if (smallest >= 100) return (ms / 1000).toFixed(2) + " s";
  return ms.toFixed(smallest >= 10 ? 0 : 1) + " ms";
}

function FeedbackPanel({
  product,
  graded,
  reports,
}: {
  product: GradedProduct;
  graded: boolean;
  reports: Reports | undefined;
}) {
  const explanation = product.cells
    .at(3)
    ?.reason?.sentence?.replaceAll("'", "’");
  const summary = reports && feedbackSummary(reports);
  if (!reports || !summary?.counts)
    return (
      <p className={line}>{explanation ?? summary?.text ?? copy.fewReports}</p>
    );
  const { counts, text } = summary;
  return (
    <>
      <p className={title}>{about(copy.reports, product)}</p>
      <div className="grid gap-1.5">
        <p className={line}>
          {text}
          {": " + list(counts.map((n, i) => n + " " + reportKinds[i]))}.
        </p>
        {graded ? (
          <p className={line}>{copy.share}</p>
        ) : (
          <p className={line}>{explanation ?? copy.fewReports}</p>
        )}
      </div>
    </>
  );
}

type Graded = GradeValue & {
  sample?: string | undefined;
  label: string;
  value: number | null;
  native?: string | undefined;
};

function OverallPanel({
  product,
  grades,
}: {
  product: GradedProduct;
  grades: Graded[];
}) {
  const t = useT();
  const english = (useOptionalLocale()?.locale ?? "en-US") === "en-US";
  const textCopy = english ? undefined : gradeTextCopy(t);
  const { pending, overall } = product;
  const onlyReviews = onlyWaitsForReviews(product.name, pending?.waiting);
  const unfinished = pending && !onlyReviews;
  const reason = pending && (
    <p className={line}>
      {onlyReviews && !english
        ? t("grades.weightedOther", { app: product.name })
        : pendingText(pending, product.name)}
    </p>
  );
  if (overall === null) {
    // The same sentence as under the table, so the two can’t disagree.
    const explanation = product.overallReason?.sentence?.replaceAll("'", "’");
    return explanation ? (
      <p className={line}>{explanation}</p>
    ) : (
      (reason ?? <p className={line}>{about(copy.gone, product)}</p>)
    );
  }
  const counted = grades.filter(
    ({ label }) =>
      weightOf[label] !== undefined &&
      !(label === "Compatibility" && product.cells[1]?.fileResult?.separate),
  );
  const weights = counted.map(({ label, value, hiddenPerformance }) =>
    value === null && !hiddenPerformance ? 0 : (weightOf[label] ?? 0),
  );
  const sum = weights.reduce((a, b) => a + b, 0);
  return (
    <>
      <p className={title}>
        {t(unfinished ? "grades.scoreBreakdown" : "grades.overallBreakdown", {
          app: product.name,
        })}
      </p>
      <table className={"my-0 w-full text-sm " + muted}>
        <tbody>
          {counted.map(
            (
              {
                label,
                value,
                native,
                reason,
                sample,
                count,
                fileResult,
                hiddenPerformance,
              },
              i,
            ) => (
              <tr key={label}>
                <th scope="row" className="py-1 text-start font-normal">
                  {english ? label : t(columnTextKeys[label] ?? label)}
                </th>
                <td className="py-1 text-end">
                  {(value !== null || hiddenPerformance) &&
                    t(
                      unfinished ? "grades.scoreWeight" : "grades.gradeWeight",
                      {
                        n: Math.round((100 * (weights[i] ?? 0)) / sum),
                      },
                    )}
                </td>
                <td className="py-1 ps-3 text-end">
                  {native ? (
                    <Native
                      label={textCopy?.native}
                      note={
                        english
                          ? native
                          : t("grades.nativeNote", { app: product.name })
                      }
                    />
                  ) : value === null ? (
                    gradeText(
                      {
                        value,
                        reason,
                        hiddenPerformance,
                      },
                      textCopy,
                    )
                  ) : (
                    <Grade value={value} field={label} />
                  )}
                  {label === "User feedback" && count != null && (
                    <span className="block text-xs">
                      {feedbackSample(count, t)}
                    </span>
                  )}
                  {label === "Compatibility" && sample && (
                    <span className="block text-xs">
                      {gradeSampleLabel({ value, fileResult }, english, t)}
                    </span>
                  )}
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      {reason}
      {partlyTested(product.measured) && (
        <p className={line + " mt-1.5"}>{testedText(product.measured)}</p>
      )}
    </>
  );
}
// Same order as the weights: features, files, speed, development, feedback.
const weightOf: Partial<Record<string, number>> = Object.fromEntries(
  [1, 2, 3, 5, 4].map((column, i) => [gradeColumns[column], defaults[i]]),
);

/**
 * Every grade that applies to one product, in page order, each with its panel.
 * One we don't have yet stays, and its panel says what's missing.
 */
export function gradePanels({
  product,
  products: everyProduct,
  grid,
  trials = [],
  reports,
  results,
  taskLabels = {},
}: {
  product: GradedProduct;
  products: GradedProduct[];
  grid?: FeatureGrid | undefined;
  trials?: readonly Trial[];
  reports?: Reports | undefined;
  results?: RankingRows | undefined;
  /** Short names for long timed tasks. */
  taskLabels?: Record<string, string> | undefined;
}) {
  // An app we don’t grade has only its Overall here, and changes no other app’s charts.
  const products = everyProduct.filter(({ ungraded }) => !ungraded);
  // Development comes before user feedback here, unlike in the table.
  const order = product.ungraded ? [] : [0, 1, 2, 4, 3];
  const grades = order.flatMap((i) => {
    const cell = product.cells.at(i);
    return cell && cell.applies !== false
      ? [
          {
            label: gradeColumns.at(i + 1) ?? "",
            value: cell.value ?? null,
            hiddenPerformance: cell.hiddenPerformance,
            reason: cell.reason,
            native: cell.native,
            range: cell.range,
            note: cell.value == null ? undefined : cell.note,
            tally: fileTally(cell),
            sample: gradeSample(cell),
            fileResult: cell.fileResult,
            count: cell.count,
            href: cell.href,
            performanceHref: cell.performanceHref,
          },
        ]
      : [];
  });
  const files = product.cells.at(1);
  const row = results?.find(({ id }) => id === product.id);
  const compatibility =
    files?.fileResult ?? (row && guideScore(row).compatibility);
  const tested = row && comparedFiles[row.slug]?.tested;
  const panels: Record<string, ReactNode> = {
    Features: (
      <FeaturePanel product={product} products={products} grid={grid} />
    ),
    Compatibility: (
      <p className={line}>
        {files?.native
          ? files.native
          : compatibility?.instead
            ? compatibility.instead + "."
            : compatibility?.separate
              ? compatibility.note
              : compatibility?.total
                ? [
                    (
                      (compatibility.importChecks
                        ? "{{passed}} of {{total}} import checks."
                        : compatibility.openingOnly
                          ? "{{passed}} of {{total}} files, opening only."
                          : fileTests[row?.slug ?? ""]) ??
                      compatibility.label + ": {{passed}} of {{total}}."
                    )
                      .replace("{{passed}}", String(compatibility.passed))
                      .replace("{{total}}", String(compatibility.total)),
                    tested && copy.tested.replace("{{format}}", tested),
                    compatibility.detail,
                    !compatibility.importChecks &&
                      "A grade needs 10 files with clear results. Small samples are less certain.",
                  ]
                    .filter(Boolean)
                    .join(" ")
                : (files?.note ??
                  compatibility?.note ??
                  about(product.id ? copy.noFiles : copy.untested, product))}
      </p>
    ),
    Performance: (
      <PerformancePanel
        product={product}
        products={products}
        trials={trials}
        taskLabels={taskLabels}
      />
    ),
    Development: <DevelopmentPanel product={product} products={products} />,
  };
  return [
    {
      label: gradeColumns.at(0) ?? "",
      value: product.overall,
      reason: product.overallReason,
      native: undefined,
      range: undefined,
      note: undefined,
      count: undefined,
      tally: undefined,
      sample: undefined,
      href: "#scoring",
      go: go.Overall ?? "",
      panel: <OverallPanel product={product} grades={grades} />,
    },
    ...grades.map(
      ({
        label,
        value,
        native,
        range,
        note,
        count,
        href,
        reason,
        tally,
        sample,
        performanceHref,
      }) => {
        // Nothing to jump to until the tests are on the page.
        const untested =
          value === null &&
          (label === "Compatibility" || label === "Performance");
        const target = untested ? "scoring" : href;
        return {
          label,
          value,
          native,
          range,
          note,
          count,
          reason,
          tally,
          sample,
          href: performanceHref ?? "#" + target,
          go: (target === "scoring" ? copy.method : go[label]) ?? "",
          panel: (
            <>
              {label === "User feedback" ? (
                <FeedbackPanel
                  product={product}
                  graded={value !== null}
                  reports={reports}
                />
              ) : (
                (!performanceHref ||
                  (label === "Performance" &&
                    trials.some((trial) =>
                      trial.runs.some(
                        ({ app }) =>
                          app === product.name || app === product.listed,
                      ),
                    ))) &&
                panels[label]
              )}
              {note && <p className={line + " mt-1.5"}>{note}</p>}
              {range && (
                <p className={line + " mt-1.5"}>{borderlineNote(range)}</p>
              )}
            </>
          ),
        };
      },
    ),
  ];
}

/** Every grade for one app in a row, or three to a row on a phone. */
export function PreviewGrades(props: Parameters<typeof gradePanels>[0]) {
  const t = useT();
  const { shown } = gradeCoverage(props.products);
  const graded = gradePanels(props).filter(({ label, value, count, native }) =>
    value === null && !native
      ? (label === "User feedback" && count != null) ||
        (props.product.ungraded && label === "Overall")
      : shown[gradeColumns.findIndex((grade) => grade === label)],
  );
  if (!graded.length) return null;
  return (
    <div className="@container">
      <div
        className={
          "grid max-w-xl grid-cols-3 gap-y-3 @min-[28rem]:flex " +
          (graded.length < 5
            ? "gap-x-6"
            : "gap-x-2 @min-[28rem]:justify-between")
        }
      >
        {graded.map(
          ({
            label,
            value,
            native,
            reason,
            sample,
            count,
            href,
            go,
            panel,
          }) => (
            <GradeLink
              key={label}
              name={props.product.name}
              label={label}
              href={href}
              go={go}
              panel={panel}
              className="block w-fit rounded"
            >
              <span aria-hidden className={"block text-xs leading-5 " + muted}>
                {label}
              </span>
              <span className="mt-0.5 flex min-h-7 items-center">
                {native ? (
                  <Native note={native} />
                ) : value === null ? (
                  <span className={"text-xs " + muted}>
                    {gradeText({ value, reason })}
                  </span>
                ) : (
                  <Grade value={value} field={label} />
                )}
              </span>
              {label === "User feedback" && count != null ? (
                <span className={"block max-w-32 text-xs " + muted}>
                  {feedbackSample(count, t)}
                </span>
              ) : (
                sample && <span className="sr-only"> {sample}</span>
              )}
            </GradeLink>
          ),
        )}
      </div>
    </div>
  );
}
