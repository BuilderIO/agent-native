import {
  IconBrandReddit,
  IconBrandGithub,
  IconBrandYoutube,
  IconBrandSteam,
  IconStar,
  IconMessages,
} from "@tabler/icons-react";

import counts from "../../../scripts/store-evidence/community/december/counts.json";
import { DataDate } from "./store-data-date";
import { Highlights } from "./store-highlights";
import { evidenceUrl } from "./store-photo-report-data";

type Id = keyof typeof counts;
const pairs: Partial<Record<string, Id[]>> = {
  photocraft: ["photocraft", "photoshop", "compositor"],
  figcraft: ["figcraft", "figma", "openpencil"],
  miro: ["miro", "excalidraw", "mermaid"],
  "vs-code": ["vscode", "code-server", "lapce", "codeedit", "zed"],
};
const apps: Record<Id, [string, string, string, string]> = {
  compositor: [
    "Compositor",
    "icons/compositor.svg",
    "We found **only GitHub issues**, which skew toward problems.",
    "One person liked the speed but struggled with **keyboard shortcuts** on a non-English layout.",
  ],
  openpencil: [
    "OpenPencil",
    "icons/openpencil.svg",
    "One person found it **a good fit for everyday Figma work**.",
    "The other noticed **lag while sketching**. Two reports leave a lot unanswered.",
  ],
  photocraft: [
    "PhotoCraft",
    "icons/photocraft.png",
    "**Familiar controls** made everyday edits easy.",
    "Artists reported **brush lag and jagged strokes**.",
  ],
  photoshop: [
    "Photoshop",
    "brands/photoshop.png",
    "Precise **retouching and layer controls** kept people using it.",
    "People objected to **subscription costs and cancellation fees**.",
  ],
  figcraft: [
    "FigCraft",
    "icons/figcraft.png",
    "Designers used **AI to build reusable layouts** from brand guidelines.",
    "Two people hit errors **sharing work online**.",
  ],
  figma: [
    "Figma",
    "brands/figma.png",
    "Teams liked **editing together** and refining designs on one canvas.",
    "Designers struggled with branching and prototyping. The Trustpilot reviews lean heavily toward **billing and support complaints**.",
  ],
  miro: [
    "Miro",
    "brands/miro.png",
    "**Live collaboration** helped more people join workshops.",
    "Two Hacker News reports described **getting lost on large boards**.",
  ],
  mermaid: [
    "Mermaid",
    "icons/mermaid.svg",
    "**Diagrams in Markdown** were easy to keep with the code.",
    "People struggled to **position and style** complex diagrams.",
  ],
  excalidraw: [
    "Excalidraw",
    "icons/excalidraw.svg",
    "People liked **sketching quickly** and the hand-drawn look.",
    "**Organizing many drawings** got awkward as projects grew.",
  ],
  vscode: [
    "VS Code",
    "brands/vs-code.png",
    "**Extensions and remote work** were reasons to stay.",
    "Some reported **slowdowns with AI features**.",
  ],
  "code-server": [
    "code-server (browser editor)",
    "icons/code-server.svg",
    "People valued **using one server** from different devices.",
    "Some ran into **extension issues** in the browser.",
  ],
  lapce: [
    "Lapce",
    "icons/lapce.svg",
    "Some users liked its **quick startup** and Rust workflow.",
    "Earlier releases drew reports of **crashes and missing language tools**.",
  ],
  codeedit: ["CodeEdit", "icons/codeedit.svg", "", ""],
  zed: [
    "Zed",
    "icons/zed.png",
    "Users praised **responsiveness** and working alongside coding agents.",
    "Some missed **VS Code extensions** they relied on.",
  ],
};
const colors = ["bg-emerald-300", "bg-amber-200", "bg-rose-300"];
const labels = ["Positive", "Mixed", "Negative"];
const directory = evidenceUrl.replace("/README.md", "/community/december/");

const sourceNames: Record<string, string> = {
  hn: "Hacker News",
  reddit: "Reddit",
  youtube: "YouTube",
  github: "GitHub",
  trustpilot: "Trustpilot",
  osd: "Open Source Design",
};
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
    return <IconStar size={17} aria-hidden className="text-emerald-300" />;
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
            className="inline-flex items-center gap-1.5 py-1 hover:underline hover:text-white"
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
  const rows = Object.values(counts[id]) as number[][];
  const total = rows.flat().reduce((a, b) => a + b, 0);
  const points = rows.reduce((a, row) => {
    const positive = row.at(0),
      mixed = row.at(1);
    if (positive === undefined || mixed === undefined)
      throw new Error(`Incomplete sentiment counts: ${id}`);
    return a + positive + mixed / 2;
  }, 0);
  return {
    id,
    total,
    score:
      total >= 20 && Object.keys(counts[id]).some((key) => key !== "github")
        ? Math.round((100 * points) / total)
        : null,
  };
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
          const href = directory + id + ".md";
          const sources = Object.entries(counts[id]).map(([key, values]) => {
            const label = sourceNames[key] ?? key;
            return {
              label,
              counts: values as number[],
              href: href + "#" + label.toLowerCase().replaceAll(" ", "-"),
            };
          });
          const [name, icon, praise, criticism] = apps[id];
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
