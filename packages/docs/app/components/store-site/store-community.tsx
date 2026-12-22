import counts from "../../../scripts/store-evidence/community/december/counts.json";
import {
  pilotIds,
  communitySample,
  communityScore,
  benchmarkFeedback,
  benchmarkSources,
  communityNotes,
  directory,
} from "./store-community-data";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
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
export function hasFeedback(name: string) {
  return Boolean(pilotIds[name]);
}
/** What people love and miss about one product, with every source counted. */
export function ProductFeedback({ name }: { name: string }) {
  const id = pilotIds[name];
  if (!id) return null;
  const { sources, topics } = communitySample(id);
  const scored = benchmarkSources(sources);
  return (
    <>
      <dl className="m-0 grid gap-3 md:row-span-2 md:grid-rows-subgrid">
        {topics.map(({ label, body }) => (
          <div key={label}>
            <dt className="text-sm font-medium">{label}</dt>
            <dd className="m-0 mt-1 leading-relaxed text-[var(--b-text-secondary)]">
              <Highlights text={body} />
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-4">
        <PooledBreakdown sources={scored.length ? scored : sources} />
        {scored.length > 0 && scored.length !== sources.length && (
          <p className="mt-2 mb-0 text-sm text-[var(--b-text-secondary)]">
            {article.inGrade} {scored.map((source) => source.label).join(", ")}
            {communityNotes[id] && ". " + communityNotes[id]}
          </p>
        )}
      </div>
      {sources.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--b-text-secondary)]">
          {sources.map((s) => (
            <a
              key={s.label}
              href={s.href}
              className="inline-flex items-center gap-1.5 py-1 underline underline-offset-4 hover:text-[var(--b-text-primary)]"
              aria-label={[
                communitySample(id).name,
                s.label,
                s.counts.map((n, i) => n + " " + labels[i]).join(", "),
              ].join(" · ")}
            >
              {s.label}
              <span className="tabular-nums">
                {"(" + s.counts.reduce((a, b) => a + b, 0) + ")"}
              </span>
            </a>
          ))}
        </div>
      )}
    </>
  );
}
export function FeedbackMethod() {
  return (
    <div className="mt-3 flex flex-wrap justify-between gap-3 text-sm text-[var(--b-text-secondary)]">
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
export function CommunityReports({ names }: { names: readonly string[] }) {
  const products = names.filter(hasFeedback);
  if (!products.length) return null;
  return (
    <>
      <div
        className={
          "mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2 " +
          (products.length === 3 ? "xl:grid-cols-3" : "")
        }
      >
        {products.map((name) => (
          <article
            key={name}
            className="min-w-0 border-t border-[var(--b-border-subtle)] pt-4 md:row-span-5 md:grid md:grid-rows-subgrid md:gap-y-0"
          >
            <h3 className="mt-0 mb-3 flex items-center justify-between gap-2 text-base font-medium">
              <EditorLabel name={name} />
              <FeedbackGrade name={name} />
            </h3>
            <ProductFeedback name={name} />
          </article>
        ))}
      </div>
      <FeedbackMethod />
    </>
  );
}
export function FeedbackGrade({ name }: { name: string }) {
  const id = pilotIds[name];
  return id ? (
    <Grade value={benchmarkFeedback(communitySample(id).sources).score} />
  ) : null;
}

// Editorial content for the English comparison edition.
const article = {
  inGrade: "Grade and chart based on", // i18n-ignore: English editorial edition only.
  empty: "No firsthand reports",
  single: " report",
  multiple: " reports",
  sources: "Methodology and sources",
};
