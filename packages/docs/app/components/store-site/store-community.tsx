import counts from "../../../scripts/store-evidence/community/december/counts.json";
import {
  communitySample,
  communityScore,
  benchmarkFeedback,
  benchmarkSources,
  directory,
} from "./store-community-data";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { Grade } from "./store-grade";
import { Highlights } from "./store-highlights";

type Id = keyof typeof counts;
const pairs: Partial<Record<string, Id[]>> = {
  photocraft: ["photocraft", "photoshop", "compositor"],
  figcraft: ["figcraft", "figma", "openpencil"],
  miro: ["miro", "excalidraw", "mermaid"],
  "vs-code": ["vscode", "code-server", "lapce", "codeedit", "zed"],
};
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
export function CommunityReports({ app, only }: { app: string; only?: Id }) {
  const ids: Id[] | undefined = only ? [only, "photoshop"] : pairs[app];
  if (!ids) return null;
  return (
    <>
      <div
        className={
          "mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2 " +
          (ids.length === 3 ? "xl:grid-cols-3" : "")
        }
      >
        {ids.map((id) => {
          const { sources, name, praise, criticism, topics } =
            communitySample(id);
          const scored = only ? benchmarkSources(sources) : [];
          return (
            <article
              key={id}
              className={
                "min-w-0 border-t border-[var(--b-border-subtle)] pt-4" +
                (topics
                  ? " md:row-span-5 md:grid md:grid-rows-subgrid md:gap-y-0"
                  : "")
              }
            >
              <h3 className="mt-0 mb-3 flex items-center justify-between gap-2 text-base font-medium">
                <EditorLabel name={name} />
                {(only || app !== "photocraft") && (
                  <Grade value={benchmarkFeedback(sources).score} />
                )}
              </h3>
              {topics ? (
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
              ) : (
                sources.length > 0 && (
                  <p className="mt-3 mb-0 leading-relaxed text-[var(--b-text-secondary)]">
                    <Highlights text={praise + " " + criticism} />
                  </p>
                )
              )}
              <div className="mt-4">
                <PooledBreakdown sources={scored.length ? scored : sources} />
                {scored.length > 0 && scored.length !== sources.length && (
                  <p className="mt-2 mb-0 text-sm text-[var(--b-text-secondary)]">
                    {article.inGrade}{" "}
                    {scored.map((source) => source.label).join(", ")}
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
                        name,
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
            </article>
          );
        })}
      </div>
      {!only && app !== "photocraft" && (
        <p className="mt-5 max-w-3xl text-sm text-[var(--b-text-secondary)]">
          {article.selection}
        </p>
      )}
      <div className="mt-3 flex flex-wrap justify-between gap-3 text-sm text-[var(--b-text-secondary)]">
        <a
          href={directory + "README.md"}
          className="underline underline-offset-4"
        >
          {article.sources}
        </a>
        <DataDate section="sentiment" />
      </div>
    </>
  );
}

// Editorial content for the English comparison edition.
const article = {
  inGrade: "Grade and chart based on", // i18n-ignore: English editorial edition only.
  empty: "No firsthand reports",
  single: " report",
  multiple: " reports",
  selection:
    "The grade uses sources with at least 40 reports and excludes support threads. The counts include all the reports in our sample.",
  sources: "Methodology and sources",
};
