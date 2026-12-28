import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";
import { Fragment, useState, type ReactNode } from "react";

import { localizeStoreHref } from "../docs-locale";
import { clipSlide } from "./guides/clips";
import type { AppReviewText, ReviewQuote, Verdict } from "./guides/types";
import { Highlights } from "./store-highlights";
import { InterfaceGallery, useMeasuredFit } from "./store-interface-gallery";
import { GuideQuestion } from "./store-question-columns";

// i18n-ignore: English comparison guides.
const copy = {
  good: "The good",
  bad: "The bad",
  feedback: "User feedback",
  questions: "FAQs",
  more: " more user report highlight",
  like: "What people like",
  dislike: "What people dislike",
  sources: ["Source: ", "Sources: "],
  source: "source",
};
const heading = "m-0 text-base font-medium";
const muted = "text-[var(--b-text-secondary)]";
const body = "m-0 leading-relaxed text-pretty " + muted;
const rule = "border-t border-[var(--b-border-subtle)]";
const sourceLink =
  "text-[var(--b-text-secondary)]! underline! decoration-current/40 underline-offset-4 hover:text-[var(--b-text-primary)]! focus-visible:text-[var(--b-text-primary)]!";

function QuotedWords({
  text,
  emphasis,
}: Pick<ReviewQuote, "text" | "emphasis">) {
  const start = emphasis ? text.indexOf(emphasis) : -1;
  if (!emphasis || start < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, start)}
      <strong className="font-normal text-[var(--b-text-primary)]">
        {emphasis}
      </strong>
      {text.slice(start + emphasis.length)}
    </>
  );
}

/** One person's exact words with a link to the post. */
export function Quote({ quote }: { quote: Omit<ReviewQuote, "kind"> }) {
  const t = useT();
  const english = (useOptionalLocale()?.locale ?? "en-US") === "en-US";
  const sourceLabel = english ? copy.source : t("guideSections.sourceLink");
  return (
    <blockquote
      className={"m-0 border-0 p-0 leading-relaxed text-pretty " + muted}
    >
      “<QuotedWords {...quote} />”{"\u00a0"}
      <a
        href={quote.url}
        title={quote.source}
        aria-label={sourceLabel + " · " + quote.source}
        className={"inline text-sm " + sourceLink}
      >
        {sourceLabel}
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
  const t = useT();
  const english = (useOptionalLocale()?.locale ?? "en-US") === "en-US";
  return (
    <div className={className}>
      <Points
        label={english ? copy.good : t("gradePreview.theGood")}
        points={verdict.good}
        level={level}
      />
      <Points
        label={english ? copy.bad : t("gradePreview.theBad")}
        points={verdict.bad}
        level={level}
      />
    </div>
  );
}

/** The intro, then the good and the bad. */
export function VerdictText({ verdict }: { verdict: Verdict }) {
  return (
    <div className="min-w-0">
      {verdict.intro && (
        <p className={body}>
          <Highlights text={verdict.intro} />
        </p>
      )}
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
  if (!points.length) return null;
  return (
    <div className={Heading === "h2" ? "min-w-0" : "mt-5 pt-4 " + rule}>
      <Heading
        className={
          Heading === "h2" ? "m-0 text-xl font-medium tracking-tight" : heading
        }
      >
        {label}
      </Heading>
      <ul className="m-0 mt-3 grid list-none gap-2.5 p-0">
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
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const english = locale === "en-US";
  return (
    <div className={"min-w-0 pt-5 max-lg:order-7 lg:col-start-1 " + rule}>
      <h4 className={heading + " mb-1"}>
        {english ? copy.questions : t("guideSections.faqs")}
      </h4>
      <div className="min-w-0 [&>details:last-child]:border-b-0">
        {items.map(({ q, a, sources }) => (
          <GuideQuestion key={q} question={q}>
            <div className={body + " max-w-3xl pb-4"}>
              <Highlights text={a} />
              <p className="m-0 mt-1.5 text-sm">
                {english
                  ? copy.sources[Math.min(sources.length, 2) - 1]
                  : sources.length > 1
                    ? t("guideSections.sourcesPrefix")
                    : t("guideSections.sourcePrefix")}
                {sources.map(([label, href], i) => (
                  <Fragment key={href}>
                    {i > 0 && ", "}
                    <a
                      href={localizeStoreHref(href, locale)}
                      className={sourceLink}
                    >
                      {label}
                    </a>
                  </Fragment>
                ))}
              </p>
            </div>
          </GuideQuestion>
        ))}
      </div>
    </div>
  );
}

/** The quotes beside the text, and the ones behind "more". */
function splitQuotes(quotes: ReviewQuote[]) {
  const lead = quotes.at(0);
  const opposite = quotes.filter(({ kind }) => kind !== lead?.kind);
  const second =
    opposite.find(
      (q) =>
        q.url !== lead?.url &&
        q.source.split(",")[0] !== lead?.source.split(",")[0],
    ) ??
    opposite.find((q) => q.url !== lead?.url) ??
    opposite[0];
  const shown = quotes.filter((quote) => quote === lead || quote === second);
  return { shown, rest: quotes.filter((quote) => !shown.includes(quote)) };
}

type QuoteProps = {
  quotes: ReviewQuote[];
  /** The id of the panel with the other quotes. */
  panel: string;
  open: boolean;
};

export function LeadQuote({
  quotes,
  panel,
  open,
  onToggle,
}: QuoteProps & { onToggle: () => void }) {
  const t = useT();
  const english = (useOptionalLocale()?.locale ?? "en-US") === "en-US";
  const { shown, rest } = splitQuotes(quotes);
  if (!shown.length) return null;
  const moreLabel = english
    ? rest.length + copy.more + (rest.length > 1 ? "s" : "")
    : rest.length === 1
      ? t("guideSections.moreHighlightsOne", { count: rest.length })
      : t("guideSections.moreHighlightsOther", { count: rest.length });
  return (
    <div>
      <div className="grid gap-4">
        {shown.map((quote) => (
          <Quote key={quote.url + quote.text} quote={quote} />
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
          {moreLabel}
          <IconChevronDown
            size={15}
            aria-hidden
            className={"transition-transform " + (open ? "rotate-180" : "")}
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
  className = "",
}: QuoteProps & { className?: string }) {
  const t = useT();
  const english = (useOptionalLocale()?.locale ?? "en-US") === "en-US";
  const { rest } = splitQuotes(quotes);
  if (!rest.length) return null;
  const likeLabel = english ? copy.like : t("guideSections.whatPeopleLike");
  const dislikeLabel = english
    ? copy.dislike
    : t("guideSections.whatPeopleDislike");
  return (
    <div
      id={panel}
      hidden={!open}
      className={"gap-x-11 gap-y-7 not-[[hidden]]:grid " + className}
    >
      {(
        [
          [likeLabel, "good"],
          [dislikeLabel, "bad"],
        ] as const
      ).map(([label, side]) => {
        const group = rest.filter(({ kind }) => kind === side);
        return (
          group.length > 0 && (
            <div key={label} className="min-w-0">
              <h4 className={heading + " mb-2.5"}>{label}</h4>
              <div className="grid gap-4">
                {group.map((quote) => (
                  <Quote key={quote.url + quote.text} quote={quote} />
                ))}
              </div>
            </div>
          )
        );
      })}
    </div>
  );
}

export function AppReview({
  text,
  slides,
  shownAbove,
  grades,
  feedback,
  feedbackId,
  actions,
}: {
  text: AppReviewText;
  slides: Parameters<typeof InterfaceGallery>[0]["slides"];
  shownAbove?: Parameters<typeof InterfaceGallery>[0]["shownAbove"];
  grades?: ReactNode;
  /** How the reports divide, above the quotes. */
  feedback?: ReactNode;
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
  };
  const heard = quotes.quotes.length > 0 || Boolean(feedback);
  const { clip } = text;
  const gallery = clip ? [clipSlide(clip), ...slides] : slides;
  const { ref: galleryRef, fits: galleryFits } =
    useMeasuredFit<HTMLDivElement>();
  const hasGallery = gallery.length > 0;
  const gradesBlock = grades && (
    <div
      id={heard ? undefined : feedbackId}
      className={
        "min-w-0 scroll-mt-32 " +
        (hasGallery
          ? "max-lg:order-1 lg:mb-6"
          : "lg:col-start-2 lg:row-start-1")
      }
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
  );
  const feedbackBlock = heard && (
    <div
      id={feedbackId}
      className={
        "min-w-0 scroll-mt-32 " +
        (hasGallery ? "max-lg:order-5 lg:mt-6" : "lg:col-start-2")
      }
    >
      <h4 className={heading + " mb-2.5"}>{copy.feedback}</h4>
      <div className="grid gap-4">
        {feedback}
        <LeadQuote {...quotes} onToggle={() => setOpen(!open)} />
      </div>
    </div>
  );
  const actionsBlock = (
    <div className="order-last flex min-w-0 flex-wrap items-center justify-between gap-x-5 gap-y-3 lg:mt-6">
      {actions}
    </div>
  );
  return (
    <div
      className={
        "mt-6 flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)] " +
        (hasGallery ? "" : "lg:grid-rows-[auto_1fr] ") +
        "lg:items-start lg:gap-x-11"
      }
    >
      {hasGallery ? (
        <div className="contents lg:col-start-1 lg:row-start-1 lg:block">
          {gradesBlock}
          {text.intro && (
            <p className={body + " max-lg:order-2"}>
              <Highlights text={text.intro} />
            </p>
          )}
          <GoodAndBad
            verdict={text}
            className="min-w-0 max-lg:order-4 max-lg:[&>div:first-child]:mt-0"
          />
          {feedbackBlock}
          {actionsBlock}
        </div>
      ) : (
        <>
          {gradesBlock}
          <div className="contents lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:block">
            <VerdictText verdict={text} />
            {actionsBlock}
          </div>
          {feedbackBlock}
        </>
      )}
      {hasGallery && (
        <div className="min-w-0 max-lg:order-3 lg:col-start-2 lg:row-start-1 lg:self-stretch">
          <div
            ref={galleryRef}
            className={galleryFits ? "lg:sticky lg:top-[130px]" : undefined}
          >
            <InterfaceGallery
              slides={gallery}
              shownAbove={shownAbove}
              largeThumbs
            />
          </div>
        </div>
      )}
      <MoreQuotes
        {...quotes}
        className={"pt-5 max-lg:order-6 lg:col-span-2 lg:grid-cols-2 " + rule}
      />
      {text.questions.length > 0 && <Questions items={text.questions} />}
    </div>
  );
}
