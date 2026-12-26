import { IconArrowUpRight, IconChevronRight } from "@tabler/icons-react";
import { Link } from "react-router";

import { buttonClassName } from "../website-redesign/ds/button";
import { Mark } from "./store-photo-report";
import { labels } from "./store-photo-report-data";
import { creditText } from "./store-picture-credit";
import {
  allFeaturesPath,
  releasesByMonth,
  reviewSampleCopy as copy,
  type ReviewSample,
} from "./store-review-samples";
import { Shelf } from "./store-tiles";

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
    <div className="grid gap-3">
      <table className="my-0 w-full table-fixed border-collapse text-start text-[15px]">
        <thead>
          <tr className={"border-b " + line}>
            {[copy.features, ...sample.apps].map((name, i) => (
              <th
                key={name}
                scope="col"
                className={
                  "py-2.5 text-start text-sm font-medium " +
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
                className="py-2.5 pe-4 text-start align-top font-normal"
              >
                {name}
                {note && (
                  <span className={"block text-sm leading-snug " + muted}>
                    {note}
                  </span>
                )}
              </th>
              {values.map((status, i) => (
                <td key={sample.apps[i]} className="py-2.5 align-top">
                  <span className="inline-flex items-center gap-2">
                    <Mark status={status} />
                    <span aria-hidden className="max-sm:hidden">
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
  // One scale for every bar, so their lengths compare across the groups.
  const most = Math.max(
    ...chart.groups.flatMap(({ bars }) => bars.map(({ value }) => value)),
  );
  return (
    <div className="grid gap-4">
      <h3 className={heading}>{chart.title}</h3>
      {chart.groups.map(({ label, bars }) => (
        <div
          key={label}
          className="grid gap-1.5"
          role="group"
          aria-label={label}
        >
          <p className="m-0 text-[15px]">{label}</p>
          {bars.map((bar) => (
            <div
              key={bar.label}
              className="grid grid-cols-[12rem_1fr_1.5rem] items-center gap-3 text-sm tabular-nums"
            >
              <span className={muted}>{bar.label}</span>
              <span aria-hidden className="block h-3">
                <span
                  className={"block h-full rounded-sm " + tones[bar.tone]}
                  style={{ width: (100 * bar.value) / most + "%" }}
                />
              </span>
              <span className="text-end">{bar.value}</span>
            </div>
          ))}
        </div>
      ))}
      <p className={small}>{chart.note}</p>
    </div>
  );
}

function Pictures({
  title,
  images,
  credit,
}: NonNullable<ReviewSample["pictures"]>) {
  return (
    <div className="grid gap-2.5">
      <p className="m-0 text-[15px]">{title}</p>
      <div className="grid grid-cols-2 gap-3">
        {images.map(({ label, src, alt }) => (
          <figure key={src} className="m-0 grid gap-1.5">
            <img
              src={src}
              alt={alt}
              width={2000}
              height={1250}
              loading="lazy"
              decoding="async"
              className="block h-auto w-full rounded-lg"
            />
            <figcaption className={"text-sm " + muted}>{label}</figcaption>
          </figure>
        ))}
      </div>
      <p className={"m-0 " + creditText}>
        {credit.map(({ text, href }) =>
          href ? (
            <a key={text} href={href} className={link}>
              {text}
            </a>
          ) : (
            text
          ),
        )}
      </p>
    </div>
  );
}

function Releases({ releases }: Pick<ReviewSample, "releases">) {
  const months = releasesByMonth(releases);
  const most = Math.max(...months.map(({ count }) => count));
  return (
    <div className="grid content-start gap-4">
      <h3 className={heading}>{copy.development}</h3>
      <p className="m-0 text-[15px]">{copy.count(releases)}</p>
      <ul
        className={
          "m-0 flex max-w-80 list-none items-end gap-5 border-b p-0 " + line
        }
      >
        {months.map(({ month, count }) => (
          <li key={month} className="grid flex-1 gap-1 text-center text-sm">
            <span className="tabular-nums">{count}</span>
            <span
              aria-hidden
              className={"block rounded-t-sm bg-[var(--b-text-primary)]"}
              style={{ height: (4 * count) / most + "rem" }}
            />
            <span className={"py-1 " + muted}>{month}</span>
          </li>
        ))}
      </ul>
      <ul className="m-0 grid list-none p-0 text-[15px] leading-normal">
        {releases.changes.map(({ date, version, text }) => (
          <li
            key={version}
            className={
              "grid grid-cols-[4rem_1fr] gap-x-3 border-b py-2.5 " + line
            }
          >
            <span className={"text-sm leading-6 " + muted}>{date}</span>
            <span>
              {text} <span className={"text-sm " + muted}>{version}</span>
            </span>
          </li>
        ))}
      </ul>
      {releases.installed && <p className={small}>{releases.installed}</p>}
      <a className={"w-fit text-sm " + link} href={releases.source}>
        {copy.notes}
      </a>
    </div>
  );
}

/** A zoomed-out look at the review, between About and the app's mods. */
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
  return (
    <Shelf title={copy.heading(sample.apps[0])}>
      <div className="grid gap-10">
        <Features sample={sample} count={count} to={to} />
        <div
          className={
            "grid gap-10 lg:grid-cols-2 lg:gap-0 lg:*:first:pe-12 lg:*:last:border-s lg:*:last:ps-12 " +
            "lg:*:last:border-[var(--b-border-subtle)]"
          }
        >
          <div className="grid content-start gap-8">
            <Chart chart={sample.chart} />
            {sample.pictures && <Pictures {...sample.pictures} />}
          </div>
          <Releases releases={sample.releases} />
        </div>
        <Link
          to={to}
          className={buttonClassName({
            variant: "secondary",
            className:
              "max-w-full justify-self-center whitespace-normal! px-6! py-4! text-base!",
          })}
        >
          {copy.more(sample.apps[0])}
          <IconChevronRight size={18} className="shrink-0" aria-hidden />
        </Link>
      </div>
    </Shelf>
  );
}

/** The quiet link that ends About when the sample follows it. */
export function ReviewTextLink({ name, to }: { name: string; to: string }) {
  return (
    <Link
      to={to}
      className={
        "inline-flex w-fit items-center gap-1 text-sm " + muted + " " + link
      }
    >
      {copy.link(name)}
      <IconArrowUpRight size={14} aria-hidden />
    </Link>
  );
}
