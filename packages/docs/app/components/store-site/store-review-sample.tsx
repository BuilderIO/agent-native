import { IconChevronRight } from "@tabler/icons-react";
import { useId } from "react";
import { Link } from "react-router";

import { buttonClassName } from "../website-redesign/ds/button";
import { FeedbackBar } from "./store-community";
import { GradeLink } from "./store-grade-preview";
import { Mark } from "./store-photo-report";
import { labels } from "./store-photo-report-data";
import {
  allFeaturesPath,
  releasesByMonth,
  sampleNotes,
  reviewSampleCopy as copy,
  type ReviewSample,
} from "./store-review-samples";

const muted = "text-[var(--b-text-secondary)]";
const line = "border-[var(--b-border-subtle)]";
const heading = "m-0 text-lg font-medium leading-snug";
const link =
  "underline! underline-offset-4 decoration-current/40 hover:decoration-current";
const tones = {
  good: "bg-emerald-400",
  fair: "bg-amber-300",
  poor: "bg-rose-400",
};

function Features({ sample, to }: { sample: ReviewSample; to: string }) {
  return (
    <div className="grid content-start gap-2">
      {sample.editionNote && (
        <p className={"m-0 text-sm " + muted}>{sample.editionNote}</p>
      )}
      <table className="my-0 w-full table-fixed border-collapse text-start text-[15px]">
        <thead>
          <tr className={"border-b " + line}>
            {[copy.features, ...sample.apps].map((name, i) => (
              <th
                key={name}
                scope="col"
                className={
                  "py-2 pe-1 text-start text-sm font-medium [overflow-wrap:anywhere] " +
                  (i ? "w-[30%] sm:w-[24%] lg:max-xl:w-[30%]" : "")
                }
              >
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sample.features.map(({ id, name, values }) => (
            <tr key={id} className={"border-b " + line}>
              <th
                scope="row"
                className="py-2 pe-4 [overflow-wrap:anywhere] text-start align-top font-normal"
              >
                {name}
              </th>
              {values.map((status, i) => (
                <td key={sample.apps[i]} className="py-2 align-top">
                  <span className="inline-flex max-w-full items-center gap-1 max-sm:text-[13px] sm:gap-2 lg:max-xl:gap-1 lg:max-xl:text-[13px]">
                    <Mark status={status} />
                    <span aria-hidden className="[overflow-wrap:anywhere]">
                      {labels[status]}
                    </span>
                  </span>
                </td>
              ))}
            </tr>
          ))}
          {sample.userNote && sample.chart && (
            <ResultRow chart={sample.chart} to={to} app={sample.apps[0]} />
          )}
        </tbody>
      </table>
      <Link
        to={allFeaturesPath(to)}
        className={"w-fit text-sm " + muted + " " + link}
      >
        {copy.all(sample.count)}
      </Link>
    </div>
  );
}

function ResultRow({
  chart,
  to,
  app,
}: {
  chart: NonNullable<ReviewSample["chart"]>;
  to: string;
  app: string;
}) {
  const first = chart.bars.at(0);
  if (!first) throw new Error("Missing result for " + chart.title);
  const passed = first.value;
  const total = chart.bars.reduce((sum, bar) => sum + bar.value, 0);
  return (
    <tr className={"border-b " + line}>
      <th scope="row" className="py-2 pe-4 text-start font-normal">
        {chart.title}
      </th>
      <td colSpan={2} className="py-2">
        <GradeLink
          name={app}
          label={chart.title}
          href={to + "#file-compatibility"}
          go={copy.results}
          panel={<Chart chart={chart} />}
          className="inline-flex items-center gap-2"
        >
          {passed > 0 && passed < total && <Mark status="partial" />}
          <span className={link}>
            {passed}/{total} {first.label.toLowerCase()}
          </span>
        </GradeLink>
      </td>
    </tr>
  );
}

function Chart({ chart }: { chart: NonNullable<ReviewSample["chart"]> }) {
  return (
    <div className="grid content-start gap-3">
      <h3 className={heading}>{chart.title}</h3>
      <p className="m-0 text-[15px] leading-snug">{chart.label}</p>
      <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-sm">
        {chart.bars.map(({ label, value, tone }) => (
          <span key={label} className={tones[tone]} style={{ flex: value }} />
        ))}
      </div>
      <ul className="m-0 grid list-none gap-1 p-0 text-sm tabular-nums">
        {chart.bars.map(({ label, value, tone }) => (
          <li key={label} className="flex items-center gap-2">
            <span
              aria-hidden
              className={"size-2.5 shrink-0 rounded-sm " + tones[tone]}
            />
            <span className={"flex-1 " + muted}>{label}</span>
            {value}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Releases({
  releases,
}: {
  releases: NonNullable<ReviewSample["releases"]>;
}) {
  return (
    <div className="grid content-start gap-3">
      <h3 className={heading}>{copy.development}</h3>
      <p className="m-0 text-[15px] leading-snug">{copy.count(releases)}</p>
      <MonthlyReleases months={releasesByMonth(releases)} />
    </div>
  );
}
function MonthlyReleases({
  months,
}: {
  months: ReturnType<typeof releasesByMonth>;
}) {
  const most = Math.max(...months.map(({ count }) => count));
  return (
    <div
      role="img"
      aria-label={months
        .map(({ month, count }) => `${month} ${count}`)
        .join(", ")}
      className={"flex items-end gap-2 text-xs leading-none " + muted}
    >
      {months.at(0)?.month}
      <span className="flex h-7 items-end gap-1">
        {months.map(({ month, count }) => (
          <span
            key={month}
            className="w-2.5 rounded-t-xs bg-[var(--b-text-primary)]"
            style={{ height: `${(100 * count) / most}%` }}
          />
        ))}
      </span>
      {months.at(-1)?.month}
    </div>
  );
}

/** One row from the review, between About and the app's mods. */
export function InsideReview({
  sample,
  to,
}: {
  sample: ReviewSample;
  to: string;
}) {
  const id = useId();
  return (
    <section className="grid gap-5" aria-labelledby={id}>
      <h2
        id={id}
        className="m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]"
      >
        {copy.heading(sample.apps[0])}
      </h2>

      <div
        className={
          "grid gap-8 lg:gap-0 lg:*:px-8 lg:*:first:ps-0 lg:*:last:pe-0 " +
          "lg:*:not-first:border-s lg:*:not-first:border-[var(--b-border-subtle)] " +
          (sample.userNote || (sample.chart && (sample.releases || sample.note))
            ? "lg:grid-cols-[1.5fr_1.1fr_.8fr]"
            : "lg:grid-cols-[1.5fr_1.1fr]")
        }
      >
        <Features sample={sample} to={to} />
        {!sample.userNote && sample.chart && <Chart chart={sample.chart} />}
        {sampleNotes(sample).map(
          ({ heading: title, text, reports, action }) => (
            <div key={title} className="grid content-start gap-2">
              <h3 className={heading}>{title}</h3>
              <p className="m-0 text-[15px] leading-snug">{text}</p>
              {reports && <FeedbackBar reports={reports} compact />}
              {action && (
                <Link
                  to={to + action.anchor}
                  className={"w-fit text-sm " + muted + " " + link}
                >
                  {action.label}
                </Link>
              )}
            </div>
          ),
        )}
        {sample.releases && <Releases releases={sample.releases} />}
      </div>
      <Link
        to={to}
        className={buttonClassName({
          variant: "secondary",
          className: "w-fit max-w-full whitespace-normal! text-start",
        })}
      >
        {copy.more(sample.apps[0])}
        <IconChevronRight size={16} className="shrink-0" aria-hidden />
      </Link>
    </section>
  );
}
