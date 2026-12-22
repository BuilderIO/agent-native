import { IconChevronRight } from "@tabler/icons-react";
import { Fragment, useState, type ReactNode } from "react";

import type { AppReviewText, ReviewQuote, Verdict } from "./guides/types";
import {
  benchmarkFeedback,
  feedbackSummary,
  type Reports,
} from "./store-community-data";
import { Grade } from "./store-grade";
import { Highlights } from "./store-highlights";
import { InterfaceGallery } from "./store-interface-gallery";

// i18n-ignore: English comparison guides.
const copy = {
  good: "The good",
  bad: "The bad",
  feedback: "User feedback",
  quote: "In their words",
  more: " more from user reports",
  like: "What people like",
  dislike: "What bothers them",
  sources: ["Source: ", "Sources: "],
};
const colors = ["bg-emerald-300", "bg-amber-200", "bg-rose-300"];
const labels = ["positive", "mixed", "negative"];
const heading = "m-0 text-base font-medium";
const muted = "text-[var(--b-text-secondary)]";
const body = "m-0 leading-relaxed text-pretty " + muted;
const rule = "border-t border-[var(--b-border-subtle)]";
const sourceLink = "underline! underline-offset-4";

/** The bar needs 20 reports. With fewer, only the count shows. */
function Feedback({ id, reports }: { id: string; reports: Reports }) {
  const { counts, text, plus } = feedbackSummary(reports);
  return (
    <div id={id} className="min-w-0 flex-1 basis-52 scroll-mt-32">
      <h4 className={"m-0 text-sm font-normal " + muted}>{copy.feedback}</h4>
      {counts && (
        <div className="mt-1 flex min-h-7 items-center gap-3.5">
          <Grade value={benchmarkFeedback(reports.sources).score} />
          <div
            role="img"
            aria-label={counts.map((n, i) => n + " " + labels[i]).join(", ")}
            className="flex h-2 min-w-0 flex-1 gap-0.5"
          >
            {counts.map(
              (n, i) =>
                n > 0 && (
                  <span
                    key={i}
                    className={"rounded-sm " + colors[i]}
                    style={{ flex: n }}
                  />
                ),
            )}
          </div>
        </div>
      )}
      <p className={"mt-1 mb-0 text-sm text-balance " + muted}>
        {text + (plus ? ", " + plus : "")}
      </p>
    </div>
  );
}

/** One person's exact words with a link to the post. */
export function Quote({ quote }: { quote: Omit<ReviewQuote, "kind"> }) {
  return (
    <blockquote
      className={"m-0 border-0 p-0 leading-relaxed text-pretty " + muted}
    >
      “{quote.text}”
      <a href={quote.url} className={"mt-1 block w-fit text-sm " + sourceLink}>
        {quote.source}
      </a>
    </blockquote>
  );
}

/** The intro, then the good and the bad. Section pages and full reviews share it. */
export function VerdictText({ verdict }: { verdict: Verdict }) {
  return (
    <div className="min-w-0">
      <p className={body}>
        <Highlights text={verdict.intro} />
      </p>
      <Points label={copy.good} points={verdict.good} />
      <Points label={copy.bad} points={verdict.bad} />
    </div>
  );
}

function Points({ label, points }: { label: string; points: string[] }) {
  return (
    <div className={"mt-5 pt-4 " + rule}>
      <h4 className={heading}>{label}</h4>
      <ul className="m-0 mt-2 grid list-none gap-2.5 p-0">
        {points.map((point) => (
          <li key={point} className={body}>
            <Highlights text={point} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Questions({ items }: { items: AppReviewText["questions"] }) {
  return (
    <div className={"min-w-0 lg:mt-5 " + rule}>
      {items.map(({ q, a, sources }) => (
        <details
          key={q}
          className="group border-b border-[var(--b-border-subtle)]"
        >
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 [&::-webkit-details-marker]:hidden">
            {q}
            <IconChevronRight
              size={18}
              aria-hidden
              className={
                "shrink-0 transition-transform group-open:rotate-90 " + muted
              }
            />
          </summary>
          <div className={body + " max-w-3xl pb-4"}>
            <Highlights text={a} />
            <p className="m-0 mt-1.5 text-sm">
              {copy.sources[Math.min(sources.length, 2) - 1]}
              {sources.map(([label, href], i) => (
                <Fragment key={href}>
                  {i > 0 && ", "}
                  <a href={href} className={sourceLink}>
                    {label}
                  </a>
                </Fragment>
              ))}
            </p>
          </div>
        </details>
      ))}
    </div>
  );
}

/**
 * One app as a short review: a picture, its grades and a quote beside the words,
 * with questions about this app under the bad points. On a phone the button is last.
 */
export function AppReview({
  text,
  slides,
  grades,
  reports,
  feedbackId,
  actions,
}: {
  text: AppReviewText;
  slides: Parameters<typeof InterfaceGallery>[0]["slides"];
  grades?: ReactNode;
  reports?: Reports | undefined;
  feedbackId: string;
  actions: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panel = feedbackId + "-more";
  const groups = (
    [
      [copy.like, text.more?.like ?? []],
      [copy.dislike, text.more?.dislike ?? []],
    ] as const
  ).filter(([, quotes]) => quotes.length > 0);
  const count = groups.reduce((sum, [, quotes]) => sum + quotes.length, 0);
  return (
    <div className="mt-6 flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] lg:grid-rows-[auto_1fr_auto] lg:items-start lg:gap-x-11">
      {slides.length > 0 && (
        <div className="min-w-0">
          <InterfaceGallery slides={slides} />
        </div>
      )}
      <div className="contents lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block">
        <VerdictText verdict={text} />
        <div className="order-last grid min-w-0 gap-6">
          {text.questions.length > 0 && <Questions items={text.questions} />}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {actions}
          </div>
        </div>
      </div>
      <div className={"min-w-0 pt-5 lg:col-start-1 " + rule}>
        <div className="flex flex-wrap items-start gap-x-10 gap-y-5">
          <div className="empty:hidden">
            {grades}
            {text.note && (
              <p className={"mt-1 mb-0 text-sm " + muted}>{text.note}</p>
            )}
          </div>
          {reports && <Feedback id={feedbackId} reports={reports} />}
        </div>
        {text.quote && (
          <div className="mt-5">
            <h4 className={heading + " mb-1.5"}>{copy.quote}</h4>
            <Quote quote={text.quote} />
            {count > 0 && (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={panel}
                onClick={() => setOpen(!open)}
                className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm lg:min-h-8"
              >
                {count + copy.more}
                <IconChevronRight
                  size={15}
                  aria-hidden
                  className={
                    "transition-transform " + (open ? "rotate-90" : "")
                  }
                />
              </button>
            )}
          </div>
        )}
      </div>
      {count > 0 && (
        <div
          id={panel}
          hidden={!open}
          className={
            "gap-x-11 gap-y-7 pt-5 not-[[hidden]]:grid lg:col-span-2 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] " +
            rule
          }
        >
          {groups.map(([label, quotes]) => (
            <div key={label} className="min-w-0">
              <h4 className={heading + " mb-2.5"}>{label}</h4>
              <div className="grid gap-4">
                {quotes.map((quote) => (
                  <Quote key={quote.url} quote={quote} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
