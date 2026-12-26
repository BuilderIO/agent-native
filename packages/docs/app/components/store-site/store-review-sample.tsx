import { IconChevronRight } from "@tabler/icons-react";
import { useId } from "react";
import { Link } from "react-router";

import { buttonClassName } from "../website-redesign/ds/button";
import { Mark } from "./store-photo-report";
import { labels } from "./store-photo-report-data";
import {
  allFeaturesPath,
  releasesByMonth,
  reviewSampleCopy as copy,
  type ReviewSample,
} from "./store-review-samples";

const muted = "text-[var(--b-text-secondary)]";
const small = "m-0 text-sm leading-relaxed " + muted;
const line = "border-[var(--b-border-subtle)]";
const heading = "m-0 text-lg font-medium leading-snug";
const link =
  "underline! underline-offset-4 decoration-current/40 hover:decoration-current";
const tones = {
  good: "bg-emerald-400",
  fair: "bg-amber-300",
  poor: "bg-rose-400",
};

function Features({
  sample,
  count,
  to,
}: {
  sample: ReviewSample;
  count: number;
  to: string;
}) {
  return (
    <div className="grid content-start gap-2">
      <table className="my-0 w-full table-fixed border-collapse text-start text-[15px]">
        <thead>
          <tr className={"border-b " + line}>
            {[copy.features, ...sample.apps].map((name, i) => (
              <th
                key={name}
                scope="col"
                className={
                  "py-2 text-start text-sm font-medium " +
                  (i ? "w-[27%] sm:w-[24%]" : "")
                }
              >
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sample.features.map(({ id, name, values, note }) => (
            <tr key={id} className={"border-b " + line}>
              <th
                scope="row"
                className="py-2 pe-4 text-start align-top font-normal"
              >
                {name}
                {note && (
                  <span className={"block text-sm leading-snug " + muted}>
                    {note}
                  </span>
                )}
              </th>
              {values.map((status, i) => (
                <td key={sample.apps[i]} className="py-2 align-top">
                  <span className="inline-flex items-center gap-2">
                    <Mark status={status} />
                    <span
                      aria-hidden
                      className="max-sm:hidden lg:max-xl:hidden"
                    >
                      {labels[status]}
                    </span>
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Link
        to={allFeaturesPath(to)}
        className={"w-fit text-sm " + muted + " " + link}
      >
        {copy.all(count)}
      </Link>
      <p className={small}>{sample.featuresNote}</p>
    </div>
  );
}

function Chart({ chart }: Pick<ReviewSample, "chart">) {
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
      <p className={small}>{chart.note}</p>
    </div>
  );
}

function Releases({ releases }: Pick<ReviewSample, "releases">) {
  const months = releasesByMonth(releases);
  const most = Math.max(...months.map(({ count }) => count));
  return (
    <div className="grid content-start gap-3">
      <h3 className={heading}>{copy.development}</h3>
      <p className="m-0 text-[15px] leading-snug">{copy.count(releases)}</p>
      <ul className="m-0 flex max-w-64 list-none items-end gap-3 p-0">
        {months.map(({ month, count }) => (
          <li key={month} className="grid flex-1 gap-1 text-center text-sm">
            <span className="tabular-nums">{count}</span>
            <span
              aria-hidden
              className="block rounded-t-sm bg-[var(--b-text-primary)]"
              style={{ height: (2.5 * count) / most + "rem" }}
            />
            <span className={muted}>{month}</span>
          </li>
        ))}
      </ul>
      {releases.installed && <p className={small}>{releases.installed}</p>}
      <a
        className={"w-fit text-sm " + muted + " " + link}
        href={releases.source}
      >
        {copy.notes}
      </a>
    </div>
  );
}

/** One row from the review, between About and the app's mods. */
export function InsideReview({
  sample,
  count,
  to,
}: {
  sample: ReviewSample;
  /** Rows in the review's whole feature table. */
  count: number;
  to: string;
}) {
  const id = useId();
  return (
    <section className="grid gap-4" aria-labelledby={id}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2
          id={id}
          className="m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]"
        >
          {copy.heading(sample.apps[0])}
        </h2>
        <Link
          to={to}
          className={buttonClassName({
            variant: "secondary",
            className: "max-w-full whitespace-normal! text-start",
          })}
        >
          {copy.more(sample.apps[0])}
          <IconChevronRight size={16} className="shrink-0" aria-hidden />
        </Link>
      </div>
      <div
        className={
          "grid gap-8 lg:grid-cols-[1.5fr_1.1fr_.8fr] lg:gap-0 lg:*:px-8 lg:*:first:ps-0 lg:*:last:pe-0 " +
          "lg:*:not-first:border-s lg:*:not-first:border-[var(--b-border-subtle)]"
        }
      >
        <Features sample={sample} count={count} to={to} />
        <Chart chart={sample.chart} />
        <Releases releases={sample.releases} />
      </div>
    </section>
  );
}
