import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { Fragment, useState, type ReactNode } from "react";

import type { ReviewQuote } from "./guides/types";
import { LeadQuote, MoreQuotes } from "./store-app-review";
import {
  benchmarkFeedback,
  countedReports,
  directory,
  evidenceLink,
  feedbackSummary,
  reportsNeeded,
  type Reports,
} from "./store-community-data";
import { DataDate } from "./store-data-date";
import { Grade } from "./store-grade";
import { Highlights } from "./store-highlights";

const colors = ["bg-emerald-300", "bg-amber-200", "bg-rose-300"];

/** How many reports there are of each kind, and where they come from. */
export function FeedbackCounts({ reports }: { reports: Reports }) {
  const t = useT();
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const english = locale === "en-US";
  const { sources, href, searched } = reports;
  const { counts, text, plus, phoneNote } = feedbackSummary(reports);
  const { count } = benchmarkFeedback(sources);
  const total = counts?.reduce((sum, n) => sum + n, 0) ?? 0;
  const kinds = [
    t("feedback.barPositive"),
    t("feedback.barMixed"),
    t("feedback.barNegative"),
  ];
  const summary = english
    ? text
    : total
      ? t(total === 1 ? "feedback.reportsCountOne" : "feedback.reportsCount", {
          total,
        })
      : searched
        ? t("feedback.noReports")
        : t("feedback.fewReports", { reportsNeeded });
  const needed =
    count &&
    (english
      ? countedReports(count)
      : t(count === 1 ? "feedback.countedOne" : "feedback.countedMany", {
          count,
          reportsNeeded,
        }));
  const note = "mt-2 mb-0 text-[var(--b-text-secondary)]";
  return (
    <div className="text-sm">
      <div className="flex items-center gap-3">
        {counts && (
          <div
            role="img"
            aria-label={counts.map((n, i) => n + " " + kinds[i]).join(", ")}
            className="flex h-2.5 min-w-0 flex-1 gap-px overflow-hidden rounded-sm"
          >
            {counts.map((n, i) =>
              n ? (
                <span key={i} className={colors[i]} style={{ flex: n }} />
              ) : null,
            )}
          </div>
        )}
        <span className={counts ? "shrink-0 tabular-nums" : ""}>{summary}</span>
      </div>
      {counts && (
        <ul
          aria-hidden
          className="mt-2 mb-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 tabular-nums"
        >
          {counts.map((n, i) => (
            <li key={i} className="flex items-center gap-1.5">
              <span className={"size-2.5 rounded-sm " + colors[i]} />
              {n + " " + kinds[i]}
            </li>
          ))}
        </ul>
      )}
      {(english ? [phoneNote, plus] : []).map(
        (text) =>
          text && (
            <p key={text} className={note}>
              {text}
            </p>
          ),
      )}
      {needed && <p className={note}>{needed}</p>}
      {counts && sources.length > 0 && (
        <p className={note}>
          {t("feedback.from", { sources: "" }).replace(/\s+$/, "") + " "}
          {sources.map(({ label, href }, i) => (
            <Fragment key={label}>
              {i > 0 && ", "}
              {evidenceLink(href) ? (
                <a href={href} className="underline underline-offset-4">
                  {label}
                </a>
              ) : (
                label
              )}
            </Fragment>
          ))}
        </p>
      )}
      {evidenceLink(href) && (
        <a
          href={href}
          className="mt-3 inline-block underline underline-offset-4"
        >
          {t("feedback.evidence")}
        </a>
      )}
    </div>
  );
}

export function UserFeedback({
  id,
  name,
  icon,
  highlights = [],
  reports,
  level: Heading = "h3",
}: {
  id: string;
  name: string;
  icon?: ReactNode;
  highlights?: ReviewQuote[];
  reports: Reports;
  level?: "h3" | "h4";
}) {
  const t = useT();
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const english = locale === "en-US";
  const { sources, love, miss, takeaway, quotes = [] } = reports;
  const { score } = benchmarkFeedback(sources);
  const [open, setOpen] = useState(false);
  const panel = id + "-more";
  const Label = Heading === "h3" ? "h4" : "h5";
  const label = "mt-0 mb-1.5 text-base font-medium";
  const body = "m-0 leading-relaxed text-[var(--b-text-secondary)]";
  const topics = [
    [t("feedback.love"), love],
    [t("feedback.miss"), miss],
  ] as const;
  return (
    <div
      id={id}
      className={
        "grid min-w-0 scroll-mt-32 gap-x-9 gap-y-6 border-[var(--b-border-subtle)] max-sm:[div+&]:border-t max-sm:[div+&]:pt-6 sm:rounded-xl sm:border sm:p-6 " +
        (english && (quotes.length || highlights.length)
          ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)]"
          : english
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
        <FeedbackCounts reports={reports} />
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
      {english && quotes.length > 0 && (
        <div className="min-w-0">
          <Label className={label}>{t("feedback.quotes")}</Label>
          <ul className="m-0 grid list-none gap-2.5 p-0">
            {quotes.map((quote) => (
              <li key={quote.href + quote.text} className={body}>
                “{quote.text}”{" "}
                <a
                  href={quote.href}
                  className="inline-block max-w-full text-[var(--b-text-primary)] underline underline-offset-4"
                >
                  {quote.source}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {english && highlights.length > 0 && (
        <>
          <div className="min-w-0">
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
            className="lg:col-span-3 lg:grid-cols-2"
          />
        </>
      )}
    </div>
  );
}
export function FeedbackMethod() {
  const t = useT();
  return (
    <div className="flex flex-wrap justify-between gap-3 text-sm text-[var(--b-text-secondary)]">
      <a
        href={directory + "README.md"}
        className="underline underline-offset-4"
      >
        {t("feedback.sourcesMethod")}
      </a>
      <DataDate section="sentiment" />
    </div>
  );
}
