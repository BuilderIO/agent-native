import { IconChevronRight } from "@tabler/icons-react";
import { Fragment, useState, type ReactNode } from "react";

import type { AppReviewText, ReviewQuote, Verdict } from "./guides/types";
import { Highlights } from "./store-highlights";
import { InterfaceGallery } from "./store-interface-gallery";

// i18n-ignore: English comparison guides.
const copy = {
  good: "The good",
  bad: "The bad",
  quote: "In their words",
  more: " more user report highlight",
  like: "What people like",
  dislike: "What bothers them",
  sources: ["Source: ", "Sources: "],
};
const heading = "m-0 text-base font-medium";
const muted = "text-[var(--b-text-secondary)]";
const body = "m-0 leading-relaxed text-pretty " + muted;
const rule = "border-t border-[var(--b-border-subtle)]";
const sourceLink = "underline! underline-offset-4";

/** One person's exact words with a link to the post. */
export function Quote({ quote }: { quote: ReviewQuote }) {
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

/** The good points, then the bad ones. Full reviews set them side by side as h2. */
export function GoodAndBad({
  verdict,
  className = "",
  level = "h4",
}: {
  verdict: Pick<Verdict, "good" | "bad">;
  className?: string;
  level?: "h2" | "h4";
}) {
  return (
    <div className={className}>
      <Points label={copy.good} points={verdict.good} level={level} />
      <Points label={copy.bad} points={verdict.bad} level={level} />
    </div>
  );
}

/** The intro, then the good and the bad. */
export function VerdictText({ verdict }: { verdict: Verdict }) {
  return (
    <div className="min-w-0">
      <p className={body}>
        <Highlights text={verdict.intro} />
      </p>
      <GoodAndBad verdict={verdict} />
    </div>
  );
}

function Points({
  label,
  points,
  level: Heading,
}: {
  label: string;
  points: string[];
  level: "h2" | "h4";
}) {
  return (
    <div className={"mt-5 pt-4 " + rule}>
      <Heading
        className={
          Heading === "h2" ? "m-0 text-xl font-medium tracking-tight" : heading
        }
      >
        {label}
      </Heading>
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
    <div className={"min-w-0 lg:col-span-2 " + rule}>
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
 * One app as a short review: a picture, its grades and a quote beside the words.
 * The questions go under both columns, so either one can run long. On a phone
 * the button is last.
 */
export function AppReview({
  text,
  slides,
  grades,
  feedbackId,
  actions,
}: {
  text: AppReviewText;
  slides: Parameters<typeof InterfaceGallery>[0]["slides"];
  grades?: ReactNode;
  /** Where the User feedback grade goes. */
  feedbackId: string;
  actions: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panel = feedbackId + "-more";
  const quotes = text.quotes ?? [];
  const lead = quotes.at(0);
  const rest = quotes.slice(1);
  const groups = (
    [
      [copy.like, "good"],
      [copy.dislike, "bad"],
    ] as const
  )
    .map(
      ([label, side]) =>
        [label, rest.filter(({ kind }) => kind === side)] as const,
    )
    .filter(([, quotes]) => quotes.length > 0);
  const count = rest.length;
  return (
    <div className="mt-6 flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] lg:grid-rows-[auto_1fr_auto] lg:items-start lg:gap-x-11">
      {slides.length > 0 && (
        <div className="min-w-0">
          <InterfaceGallery slides={slides} />
        </div>
      )}
      <div className="contents lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block">
        <VerdictText verdict={text} />
        <div className="order-last flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3 lg:mt-6">
          {actions}
        </div>
      </div>
      <div
        id={feedbackId}
        className={"min-w-0 scroll-mt-32 pt-5 lg:col-start-1 " + rule}
      >
        {grades}
        {lead && (
          <div className="mt-5">
            <h4 className={heading + " mb-1.5"}>{copy.quote}</h4>
            <Quote quote={lead} />
            {count > 0 && (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={panel}
                onClick={() => setOpen(!open)}
                className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm lg:min-h-8"
              >
                {count + copy.more + (count > 1 ? "s" : "")}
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
      {text.questions.length > 0 && <Questions items={text.questions} />}
    </div>
  );
}
