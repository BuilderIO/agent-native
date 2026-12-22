import { IconChevronRight } from "@tabler/icons-react";
import { Fragment, useState, type ReactNode } from "react";

import type { AppReviewText, ReviewQuote, Verdict } from "./guides/types";
import { Highlights } from "./store-highlights";
import { InterfaceGallery } from "./store-interface-gallery";
import { QuestionColumns } from "./store-question-columns";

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
      <QuestionColumns
        className="lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)]"
        items={items.map(({ q, a, sources }) => (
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
      />
    </div>
  );
}

/** The quotes beside the text, and the ones behind "more". */
function splitQuotes(quotes: ReviewQuote[], both = false) {
  const lead = quotes.at(0);
  const second = both && quotes.find(({ kind }) => kind !== lead?.kind);
  const shown = quotes.filter((quote) => quote === lead || quote === second);
  return { shown, rest: quotes.filter((quote) => !shown.includes(quote)) };
}

type QuoteProps = {
  quotes: ReviewQuote[];
  /** The id of the panel with the other quotes. */
  panel: string;
  open: boolean;
  /** Also leads with the first quote from the other side. */
  both?: boolean;
  level?: "h3" | "h4";
};

/** The first quote, with a button for the others. */
export function LeadQuote({
  quotes,
  panel,
  open,
  onToggle,
  both,
  level: Heading = "h4",
}: QuoteProps & { onToggle: () => void }) {
  const { shown, rest } = splitQuotes(quotes, both);
  if (!shown.length) return null;
  return (
    <div>
      <Heading className={heading + " mb-1.5"}>{copy.quote}</Heading>
      <div className="grid gap-4">
        {shown.map((quote) => (
          <Quote key={quote.url} quote={quote} />
        ))}
      </div>
      {rest.length > 0 && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          onClick={onToggle}
          className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm lg:min-h-8"
        >
          {rest.length + copy.more + (rest.length > 1 ? "s" : "")}
          <IconChevronRight
            size={15}
            aria-hidden
            className={"transition-transform " + (open ? "rotate-90" : "")}
          />
        </button>
      )}
    </div>
  );
}

/** The other quotes, in the page's HTML even while they're closed. */
export function MoreQuotes({
  quotes,
  panel,
  open,
  both,
  className = "",
  level: Heading = "h4",
}: QuoteProps & { className?: string }) {
  const { rest } = splitQuotes(quotes, both);
  if (!rest.length) return null;
  return (
    <div
      id={panel}
      hidden={!open}
      className={"gap-x-11 gap-y-7 not-[[hidden]]:grid " + className}
    >
      {(
        [
          [copy.like, "good"],
          [copy.dislike, "bad"],
        ] as const
      ).map(([label, side]) => {
        const group = rest.filter(({ kind }) => kind === side);
        return (
          group.length > 0 && (
            <div key={label} className="min-w-0">
              <Heading className={heading + " mb-2.5"}>{label}</Heading>
              <div className="grid gap-4">
                {group.map((quote) => (
                  <Quote key={quote.url} quote={quote} />
                ))}
              </div>
            </div>
          )
        );
      })}
    </div>
  );
}

/** The quotes beside the text, and the ones behind "more". */
function splitQuotes(quotes: ReviewQuote[], both = false) {
  const lead = quotes.at(0);
  const second = both && quotes.find(({ kind }) => kind !== lead?.kind);
  const shown = quotes.filter((quote) => quote === lead || quote === second);
  return { shown, rest: quotes.filter((quote) => !shown.includes(quote)) };
}

type QuoteProps = {
  quotes: ReviewQuote[];
  /** The id of the panel with the other quotes. */
  panel: string;
  open: boolean;
  /** Also leads with the first quote from the other side. */
  both?: boolean;
  level?: "h3" | "h4";
};

/** The first quote, with a button for the others. */
export function LeadQuote({
  quotes,
  panel,
  open,
  onToggle,
  both,
  level: Heading = "h4",
}: QuoteProps & { onToggle: () => void }) {
  const { shown, rest } = splitQuotes(quotes, both);
  if (!shown.length) return null;
  return (
    <div>
      <Heading className={heading + " mb-1.5"}>{copy.quote}</Heading>
      <div className="grid gap-4">
        {shown.map((quote) => (
          <Quote key={quote.url} quote={quote} />
        ))}
      </div>
      {rest.length > 0 && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          onClick={onToggle}
          className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm lg:min-h-8"
        >
          {rest.length + copy.more + (rest.length > 1 ? "s" : "")}
          <IconChevronRight
            size={15}
            aria-hidden
            className={"transition-transform " + (open ? "rotate-90" : "")}
          />
        </button>
      )}
    </div>
  );
}

/** The other quotes, in the page's HTML even while they're closed. */
export function MoreQuotes({
  quotes,
  panel,
  open,
  both,
  className = "",
  level: Heading = "h4",
}: QuoteProps & { className?: string }) {
  const { rest } = splitQuotes(quotes, both);
  if (!rest.length) return null;
  return (
    <div
      id={panel}
      hidden={!open}
      className={"gap-x-11 gap-y-7 not-[[hidden]]:grid " + className}
    >
      {(
        [
          [copy.like, "good"],
          [copy.dislike, "bad"],
        ] as const
      ).map(([label, side]) => {
        const group = rest.filter(({ kind }) => kind === side);
        return (
          group.length > 0 && (
            <div key={label} className="min-w-0">
              <Heading className={heading + " mb-2.5"}>{label}</Heading>
              <div className="grid gap-4">
                {group.map((quote) => (
                  <Quote key={quote.url} quote={quote} />
                ))}
              </div>
            </div>
          )
        );
      })}
    </div>
  );
}

/**
 * One app as a short review: a picture, its grades and quotes beside the words.
 * The questions go under both columns, so either one can run long. On a phone
 * the grades follow the picture, the quotes follow the words, and the button is
 * last.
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
  // Every app leads with one quote from each side, when it has both.
  const quotes = {
    quotes: text.quotes ?? [],
    panel: feedbackId + "-more",
    open,
    both: true,
  };
  const quoted = quotes.quotes.length > 0;
  return (
    <div className="mt-6 flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-x-11">
      {slides.length > 0 && (
        <div className="min-w-0 lg:col-start-1">
          <InterfaceGallery slides={slides} />
        </div>
      )}
      {grades && (
        <div
          id={quoted ? undefined : feedbackId}
          className={"min-w-0 scroll-mt-32 pt-5 lg:col-start-1 " + rule}
          onClick={(event) => {
            // The User feedback grade goes to the quotes and opens the rest. A
            // first tap only shows the grade's panel.
            const link = (event.target as Element).closest("a");
            if (!event.isDefaultPrevented() && link?.hash === "#" + feedbackId)
              setOpen(true);
          }}
        >
          {grades}
        </div>
      )}
      <div className="contents lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:block">
        <VerdictText verdict={text} />
        <div className="order-last flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3 lg:mt-6">
          {actions}
        </div>
      </div>
      {quoted && (
        <div id={feedbackId} className="min-w-0 scroll-mt-32 lg:col-start-1">
          <LeadQuote {...quotes} onToggle={() => setOpen(!open)} />
        </div>
      )}
      <MoreQuotes
        {...quotes}
        className={
          "pt-5 lg:col-span-2 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] " +
          rule
        }
      />
      {text.questions.length > 0 && <Questions items={text.questions} />}
    </div>
  );
}
