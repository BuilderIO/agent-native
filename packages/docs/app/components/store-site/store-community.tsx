import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";
import { Fragment, useId, useState, type ReactNode } from "react";

import type { ReviewQuote } from "./guides/types";
import { LeadQuote, MoreQuotes, Quote } from "./store-app-review";
import {
  benchmarkFeedback,
  countedReports,
  evidenceLink,
  feedbackSummary,
  reportsNeeded,
  type Reports,
  isOwnApp,
} from "./store-community-data";
import { Grade } from "./store-grade";
import { feedbackSample } from "./store-grade-labels";
import { Highlights } from "./store-highlights";

const colors = ["bg-emerald-300", "bg-amber-200", "bg-rose-300"];

const note = "m-0 text-[var(--b-text-secondary)]";
const sourceLink =
  "text-[var(--b-text-secondary)]! underline underline-offset-4 decoration-current/40 hover:text-[var(--b-text-primary)]! focus-visible:text-[var(--b-text-primary)]!";

/** How many reports there are of each kind, or that there are none. */
export function FeedbackBar({
  reports,
  compact = false,
}: {
  reports: Reports;
  compact?: boolean;
}) {
  const t = useT();
  const { counts, finding } = feedbackSummary(reports);
  const sources = useReportSources(compact ? undefined : reports);
  if (!counts && compact) return null;
  if (!counts)
    return (
      <p className={note + " text-sm"}>
        {finding
          ? t(`feedback.${finding}`)
          : isOwnApp(reports.name)
            ? t("status.notEnoughReviews")
            : reports.searched
              ? t("feedback.noReports")
              : t("feedback.fewReports", { reportsNeeded })}
      </p>
    );
  const kinds = [
    t("feedback.barPositive"),
    t("feedback.barMixed"),
    t("feedback.barNegative"),
  ];
  return (
    <div
      className={compact ? "text-xs text-[var(--b-text-secondary)]" : "text-sm"}
    >
      <div
        role="img"
        aria-label={counts.map((n, i) => n + " " + kinds[i]).join(", ")}
        className={
          "flex gap-px overflow-hidden rounded-sm " +
          (compact ? "h-1.5 opacity-80" : "h-2.5")
        }
      >
        {counts.map((n, i) =>
          n ? <span key={i} className={colors[i]} style={{ flex: n }} /> : null,
        )}
      </div>
      <ul
        aria-hidden
        className={
          "mb-0 flex list-none flex-wrap gap-y-1 p-0 tabular-nums " +
          (compact ? "mt-1 gap-x-2" : "mt-2 gap-x-4")
        }
      >
        {counts.map((n, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {!compact && (
              <span className={"size-2.5 rounded-sm " + colors[i]} />
            )}
            {n + " " + kinds[i]}
          </li>
        ))}
      </ul>
      {sources.button && <div className="mt-1">{sources.button}</div>}
      {sources.panel}
      {finding && !compact && (
        <p className={note}>{t(`feedback.${finding}`)}</p>
      )}
    </div>
  );
}

/**
 * A small “83 reports” button, and the panel it opens: where the reports come
 * from, then the posts we don’t score. Both are missing without any reports.
 */
function useReportSources(reports: Reports | undefined) {
  const t = useT();
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const id = useId();
  const [open, setOpen] = useState(false);
  const summary = reports && feedbackSummary(reports);
  if (!reports || !summary?.counts) return {};
  const { sources, href } = reports;
  const { counts, unscored, phoneNote, mobile, note: caveat } = summary;
  const total = counts.reduce((sum, n) => sum + n, 0);
  const { count } = benchmarkFeedback(sources);
  const english = locale === "en-US";
  const button = (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={id}
      onClick={() => setOpen(!open)}
      className="flex min-h-7 cursor-pointer items-center gap-1 text-xs whitespace-nowrap text-[var(--b-text-secondary)] tabular-nums hover:text-[var(--b-text-primary)]"
    >
      {total < reportsNeeded
        ? t(
            total === 1 ? "feedback.reportsCountOne" : "feedback.reportsCount",
            { total },
          )
        : feedbackSample(total, t)}
      <IconChevronDown
        size={14}
        aria-hidden
        className={"transition-transform " + (open ? "rotate-180" : "")}
      />
    </button>
  );
  const panel = (
    <div
      id={id}
      hidden={!open}
      className="mt-2 gap-2 text-sm not-[[hidden]]:grid"
    >
      {sources.length > 0 && (
        <p className={note}>
          {t("feedback.from", { sources: "" }).replace(/\s+$/, "") + " "}
          {sources.map(({ label, href, counts }, i) => (
            <Fragment key={label}>
              {i > 0 && ", "}
              {evidenceLink(href) ? (
                <a href={href} className={sourceLink}>
                  {label}
                </a>
              ) : (
                label
              )}
              {" (" + counts.reduce((sum, n) => sum + n, 0) + ")"}
            </Fragment>
          ))}
        </p>
      )}
      {phoneNote && mobile && (
        <p className={note}>{t("feedback.mobileReports", { mobile, total })}</p>
      )}
      {caveat && <p className={note}>{t(`feedback.${caveat}`)}</p>}
      {count && !summary.finding && (
        <p className={note}>
          {english
            ? countedReports(count)
            : t(count === 1 ? "feedback.countedOne" : "feedback.countedMany", {
                count,
                reportsNeeded,
              })}
        </p>
      )}
      {english && unscored && (
        <p className={note}>
          <strong className="font-medium text-[var(--b-text-primary)]">
            {unscoredLabel}
          </strong>{" "}
          {unscored}
        </p>
      )}
      {evidenceLink(href) && (
        <a href={href} className={"w-fit " + sourceLink}>
          {t("feedback.evidence")}
        </a>
      )}
    </div>
  );
  return { button, panel };
}
const unscoredLabel = "Not scored:"; // i18n-ignore: English comparison guides.

export function hasFeedbackQuotes(
  reports: Reports,
  highlights?: ReviewQuote[],
) {
  return Boolean(reports.quotes?.length || highlights?.length);
}

export function UserFeedback({
  id,
  name,
  icon,
  highlights = [],
  reports,
  translatedQuotes,
  quoteColumn = hasFeedbackQuotes(reports, highlights),
  level: Heading = "h3",
}: {
  id: string;
  name: string;
  icon?: ReactNode;
  highlights?: ReviewQuote[];
  reports: Reports;
  translatedQuotes?: Reports["quotes"];
  quoteColumn?: boolean;
  level?: "h3" | "h4";
}) {
  const t = useT();
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const english = locale === "en-US";
  const { sources, love, miss, takeaway } = reports;
  const quotes = (english ? reports.quotes : translatedQuotes) ?? [];
  const { score } = benchmarkFeedback(sources);
  const [open, setOpen] = useState(false);
  const panel = id + "-more";
  const Label = Heading === "h3" ? "h4" : "h5";
  const label = "mt-0 mb-1.5 text-base font-medium";
  const body = "m-0 leading-relaxed text-[var(--b-text-secondary)]";
  const quoteClass = quoteColumn ? "min-w-0" : "col-span-full min-w-0";
  const topics = [
    [t("feedback.love"), love],
    [t("feedback.miss"), miss],
  ] as const;
  return (
    <div
      id={id}
      className={
        "grid min-w-0 scroll-mt-32 gap-x-9 gap-y-6 border-[var(--b-border-subtle)] max-sm:[div+&]:border-t max-sm:[div+&]:pt-6 sm:rounded-xl sm:border sm:p-6 " +
        (english && quoteColumn
          ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)]"
          : english || highlights.length || quotes.length
            ? "md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]"
            : "")
      }
    >
      <div className="min-w-0">
        <Heading className="mt-0 mb-3 flex items-center gap-2.5 text-base font-medium">
          {icon}
          {t("feedback.title", { name })}
          <Grade value={score} />
        </Heading>
        <FeedbackBar reports={reports} />
      </div>
      {english && (
        <div className="grid min-w-0 content-start gap-4">
          {topics.map(
            ([heading, text]) =>
              text && (
                <div key={heading}>
                  <Label className={label}>{heading}</Label>
                  <p className={body}>
                    <Highlights text={text} />
                  </p>
                </div>
              ),
          )}
          {takeaway && !love && !miss && (
            <p className={body}>
              <Highlights text={takeaway} />
            </p>
          )}
        </div>
      )}
      {quotes.length > 0 && (
        <div className={quoteClass}>
          <ul className="m-0 grid list-none gap-2.5 p-0">
            {quotes.map((quote) => (
              <li key={quote.href + quote.text} className={body}>
                <Quote quote={{ ...quote, url: quote.href }} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {highlights.length > 0 && (
        <>
          <div className={quoteClass}>
            <LeadQuote
              quotes={highlights}
              panel={panel}
              open={open}
              onToggle={() => setOpen(!open)}
            />
          </div>
          <MoreQuotes
            quotes={highlights}
            panel={panel}
            open={open}
            className="col-span-full lg:grid-cols-2"
          />
        </>
      )}
    </div>
  );
}
