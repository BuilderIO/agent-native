import {
  IconBrandReddit,
  IconBrandGithub,
  IconBrandYoutube,
  IconBrandSteam,
  IconStar,
  IconMessages,
} from "@tabler/icons-react";

import counts from "../../../scripts/store-evidence/community/december/counts.json";
import {
  communitySample,
  communityScore,
  directory,
} from "./store-community-data";
import { DataDate } from "./store-data-date";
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
  href?: string;
};
function SourceIcon({ source }: { source: string }) {
  if (source === "Hacker News")
    return (
      <span
        aria-hidden
        className="inline-grid size-4 place-items-center rounded-sm bg-orange-600 text-xs text-white"
      >
        Y
      </span>
    );
  if (source === "Reddit")
    return (
      <IconBrandReddit size={17} aria-hidden className="text-orange-400" />
    );
  if (source === "YouTube")
    return <IconBrandYoutube size={17} aria-hidden className="text-red-400" />;
  if (source === "GitHub") return <IconBrandGithub size={17} aria-hidden />;
  if (source === "Steam") return <IconBrandSteam size={17} aria-hidden />;
  if (source === "Trustpilot")
    return (
      <IconStar
        size={17}
        aria-hidden
        className="text-emerald-300 light:text-emerald-800"
      />
    );
  return <IconMessages size={17} aria-hidden />;
}
export function PooledBreakdown({
  sources,
  href,
  name,
}: {
  sources: readonly FeedbackSource[];
  href: string;
  name?: string;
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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--b-text-secondary)]">
        {sources.map((s) => (
          <a
            key={s.label}
            href={s.href ?? href}
            className="inline-flex items-center gap-1.5 py-1 hover:underline hover:text-[var(--b-text-primary)]"
            aria-label={[
              name,
              s.label,
              s.counts.map((n, i) => n + " " + labels[i]).join(", "),
            ]
              .filter(Boolean)
              .join(" · ")}
          >
            <SourceIcon source={s.label} />
            {s.label}
            <span className="tabular-nums">
              {"(" + s.counts.reduce((a, b) => a + b, 0) + ")"}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
export function sentimentIndex(id: Id) {
  return { id, ...communityScore(communitySample(id).sources) };
}
export function CommunityReports({ app }: { app: string }) {
  const ids = pairs[app];
  if (!ids) return null;
  return (
    <>
      <p className="my-4 max-w-3xl text-[var(--b-text-secondary)]">
        {article.selection}
      </p>
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
        {ids.map((id) => {
          const { href, sources, icon, name, praise, criticism } =
            communitySample(id);
          return (
            <article
              key={id}
              className="min-w-0 border-t border-[var(--b-border-subtle)] pt-4"
            >
              <h3 className="mt-0 mb-3 flex items-center gap-2 text-base font-medium">
                <img
                  decoding="async"
                  loading="lazy"
                  alt=""
                  className="size-6 rounded-md"
                  src={"/store-preview/" + icon}
                />
                {name}
              </h3>
              <PooledBreakdown sources={sources} href={href} name={name} />
              {sources.length > 0 && (
                <p className="mt-3 mb-0 leading-relaxed text-[var(--b-text-secondary)]">
                  <Highlights text={praise + " " + criticism} />
                </p>
              )}
            </article>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm text-[var(--b-text-secondary)]">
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
  empty: "No firsthand reports",
  single: " report",
  multiple: " reports",
  selection:
    "These are selected experiences. A single discussion can shape the results, and support forums attract complaints. Follow each source to see what people tried and when.",
  sources: "Methodology and sources",
};
