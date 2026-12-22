import counts from "../../../scripts/store-evidence/community/december/counts.json";
import {
  communitySample,
  communityScore,
  benchmarkFeedback,
  benchmarkSources,
  directory,
  feedbackLabels,
  isSupportSource,
  type Reports,
} from "./store-community-data";
import { DataDate } from "./store-data-date";
import { Grade } from "./store-grade";
import { Highlights } from "./store-highlights";

type Id = keyof typeof counts;
const colors = ["bg-emerald-300", "bg-amber-200", "bg-rose-300"];
const labels = ["Positive", "Mixed", "Negative"];
type FeedbackSource = {
  label: string;
  counts: readonly number[];
};
export function PooledBreakdown({
  sources,
}: {
  sources: readonly FeedbackSource[];
}) {
  const pooled = labels.map((_, i) =>
    sources.reduce((sum, s) => sum + (s.counts[i] ?? 0), 0),
  );
  const total = pooled.reduce((a, b) => a + b, 0);
  if (!total)
    return (
      <span className="text-sm text-[var(--b-text-secondary)]">
        {article.empty}
      </span>
    );
  const issuesOnly = sources.every(
    (s) => s.label === "GitHub" || s.label === "GitHub Issues",
  );
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm tabular-nums">
        <span>{total + (total === 1 ? article.single : article.multiple)}</span>
        {pooled.map((n, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-1.5 text-[var(--b-text-secondary)]"
          >
            <span aria-hidden className={"size-2 rounded-sm " + colors[i]} />
            {n + " " + labels[i]}
          </span>
        ))}
      </div>
      {total >= 5 && !issuesOnly && (
        <div
          aria-hidden
          className="flex gap-px h-2.5 overflow-hidden rounded-sm"
        >
          {pooled.map((n, i) =>
            n ? (
              <span key={i} className={colors[i]} style={{ flex: n }} />
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}
export function sentimentIndex(id: Id) {
  return { id, ...communityScore(communitySample(id).sources) };
}

/** What people say about one product. Every guide and review draws it here. */
export function UserFeedback({
  id,
  name,
  reports,
  level: Heading = "h3",
}: {
  id: string;
  name: string;
  reports: Reports;
  level?: "h3" | "h4";
}) {
  const { sources, love, miss, takeaway, quotes = [], href } = reports;
  const Label = Heading === "h3" ? "h4" : "h5";
  const label = "mt-0 mb-1.5 text-base font-medium";
  const body = "m-0 leading-relaxed text-[var(--b-text-secondary)]";
  // The chart counts the sources the grade counts, or every source if none qualify.
  const graded = benchmarkSources(sources);
  const linked = sources.filter((source) => source.href);
  const topics = [
    [feedbackLabels.love, love],
    [feedbackLabels.miss, miss],
  ] as const;
  return (
    <div
      id={id}
      className={
        "grid min-w-0 scroll-mt-32 gap-x-9 gap-y-6 rounded-xl border border-[var(--b-border-subtle)] p-5 sm:p-6 " +
        (quotes.length
          ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)]"
          : "md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]")
      }
    >
      <div className="min-w-0">
        <Heading className="mt-0 mb-3 flex items-baseline gap-2.5 text-base font-medium">
          {article.people + name}
          <Grade value={benchmarkFeedback(sources).score} />
        </Heading>
        <PooledBreakdown sources={graded.length ? graded : sources} />
        {graded.length > 0 && graded.length !== sources.length && (
          <p className="mt-2 mb-0 text-sm text-[var(--b-text-secondary)]">
            {article.inGrade} {graded.map((source) => source.label).join(", ")}
          </p>
        )}
        {linked.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--b-text-secondary)]">
            {linked.map((source) => (
              <a
                key={source.label}
                href={source.href}
                className="inline-flex items-center gap-1.5 py-1 underline underline-offset-4 hover:text-[var(--b-text-primary)]"
                aria-label={[
                  name,
                  source.label,
                  source.counts.map((n, i) => n + " " + labels[i]).join(", "),
                ].join(" · ")}
              >
                {source.label}
                <span className="tabular-nums">
                  {"(" + source.counts.reduce((a, b) => a + b, 0) + ")"}
                </span>
              </a>
            ))}
          </div>
        )}
        {href && (
          <a
            href={href}
            className="mt-3 inline-block text-sm underline underline-offset-4"
          >
            {article.evidence}
          </a>
        )}
        {sources.some((source) => isSupportSource(source.label)) && (
          <p className="mt-3 mb-0 text-sm text-[var(--b-text-secondary)]">
            {article.support}
          </p>
        )}
      </div>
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
      {quotes.length > 0 && (
        <div className="min-w-0">
          <Label className={label}>{article.quotes}</Label>
          <ul className="m-0 grid list-none gap-2.5 p-0">
            {quotes.map((quote) => (
              <li key={quote.href + quote.text} className={body}>
                “{quote.text}”{" "}
                <a
                  href={quote.href}
                  className="whitespace-nowrap text-[var(--b-text-primary)] underline underline-offset-4"
                >
                  {quote.source}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
export function FeedbackMethod() {
  return (
    <div className="flex flex-wrap justify-between gap-3 text-sm text-[var(--b-text-secondary)]">
      <a
        href={directory + "README.md"}
        className="underline underline-offset-4"
      >
        {article.sources}
      </a>
      <DataDate section="sentiment" />
    </div>
  );
}

// Editorial content for the English comparison edition.
const article = {
  people: "What people say about ",
  quotes: "In their words",
  inGrade: "Grade and chart based on", // i18n-ignore: English editorial edition only.
  empty: "No firsthand reports",
  single: " report",
  multiple: " reports",
  sources: "Methodology and sources",
  evidence: "Read the reports",
  support:
    "The totals include support requests. We exclude them from grades because support forums attract more complaints.",
};
