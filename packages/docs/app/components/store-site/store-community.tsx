import { IconBrandReddit } from "@tabler/icons-react";
import counts from "../../../scripts/store-evidence/community/december/counts.json";
import { DataDate } from "./store-data-date";
import { Highlights } from "./store-highlights";
import { evidenceUrl } from "./store-photo-report-data";

type Id = keyof typeof counts;
const pairs: Record<string, Id[]> = {
  photocraft: ["photocraft", "photoshop"],
  figcraft: ["figcraft", "figma"],
  miro: ["miro", "excalidraw", "mermaid"],
  "vs-code": ["vscode", "code-server", "lapce", "codeedit", "zed"],
};
const apps: Record<Id, [string, string, string, string]> = {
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
    "Four Reddit reports raised **subscription costs or cancellation fees**.",
  ],
  figcraft: [
    "FigCraft",
    "icons/figcraft.png",
    "Designers used **AI to build reusable layouts** from brand guidelines.",
    "**Imported components lost links** and some large files froze.",
  ],
  figma: [
    "Figma",
    "brands/figma.png",
    "Teams liked **editing together** and refining designs on one canvas.",
    "Complaints about **branching and prototyping** came from a thread asking about frustrations.",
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
    "One developer preferred **reviewing AI edits in VS Code**.",
  ],
};
const colors = ["bg-emerald-300", "bg-amber-200", "bg-rose-300"];
const labels = ["Positive", "Mixed", "Negative"];
const directory = evidenceUrl.replace("/README.md", "/community/december/");
function Breakdown({ id, source }: { id: Id; source: "hn" | "reddit" }) {
  const row: Partial<Record<"hn" | "reddit", number[]>> = counts[id];
  const values = row[source];
  const total = values?.reduce((a, b) => a + b, 0) ?? 0;
  const name = source === "hn" ? "Hacker News" : "Reddit";
  return (
    <a
      href={
        directory + id + ".md#" + (source === "hn" ? "hacker-news" : "reddit")
      }
      className="group grid grid-cols-[7.75rem_1fr] items-center gap-3 py-1.5 text-sm"
      aria-label={
        apps[id][0] +
        " · " +
        name +
        " · " +
        (values
          ? values.map((n, i) => n + " " + labels[i]).join(", ")
          : "Too few reports")
      }
    >
      <span className="flex gap-2 items-center group-hover:underline">
        {source === "hn" ? (
          <span
            aria-hidden
            className="inline-grid size-4 place-items-center rounded-sm bg-orange-600 text-xs text-white"
          >
            Y
          </span>
        ) : (
          <IconBrandReddit size={17} aria-hidden className="text-orange-400" />
        )}
        {name}
      </span>
      {values ? (
        <span className="flex items-center gap-2">
          <span className="text-xs tabular-nums text-[var(--b-text-secondary)]">
            {total} reports
          </span>
          <span
            className="flex flex-1 h-2.5 rounded-sm gap-px overflow-hidden"
            aria-hidden
          >
            {values.map((n, i) =>
              n ? (
                <span key={i} className={colors[i]} style={{ flex: n }} />
              ) : null,
            )}
          </span>
          <span
            className="grid grid-cols-3 gap-1 text-end tabular-nums text-xs"
            title={total + " reports"}
          >
            {values.map((n, i) => (
              <span
                className={
                  ["text-emerald-300", "text-amber-200", "text-rose-300"][i]
                }
                key={i}
              >
                {n}
              </span>
            ))}
          </span>
        </span>
      ) : (
        <span className="text-[var(--b-text-secondary)]">Too few reports</span>
      )}
    </a>
  );
}
export function CommunityReports({ app }: { app: string }) {
  const ids = pairs[app];
  if (!ids) return null;
  return (
    <>
      <div className="my-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--b-text-secondary)]">
        {labels.map((label, i) => (
          <span key={label} className="flex items-center gap-2">
            <span aria-hidden className={"size-2 rounded-sm " + colors[i]} />
            {label}
          </span>
        ))}
        <a
          className="underline underline-offset-4"
          href={directory + "README.md"}
        >
          How we counted
        </a>
      </div>
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
        {ids.map((id) => {
          const [name, icon, praise, criticism] = apps[id];
          return (
            <article
              key={id}
              className="min-w-0 border-t border-[var(--b-border-subtle)] pt-4"
            >
              <h3 className="mt-0 mb-3 flex items-center gap-2 text-base font-medium">
                <img
                  alt=""
                  className="size-6 rounded-md"
                  src={"/store-preview/" + icon}
                />
                {name}
              </h3>
              <Breakdown id={id} source="hn" />
              <Breakdown id={id} source="reddit" />
              <p className="mt-3 mb-0 leading-relaxed text-[var(--b-text-secondary)]">
                <Highlights
                  text={
                    praise
                      ? praise + " " + criticism
                      : "The only account we found described changing the source code. That tells us little about using the released editor."
                  }
                />
              </p>
              {id === "photocraft" && (
                <p className="mt-2 mb-0 text-sm leading-relaxed text-[var(--b-text-secondary)]">
                  66 of 77 Reddit reports came from{" "}
                  <a
                    className="underline underline-offset-4"
                    href={directory + "photocraft.md#reddit"}
                  >
                    r/ArtCraftAI
                  </a>
                  .
                </p>
              )}
              {id === "figma" && (
                <p className="mt-2 mb-0 text-sm text-[var(--b-text-secondary)]">
                  <a
                    className="underline underline-offset-4"
                    href={directory + "figma.md#reddit"}
                  >
                    That discussion
                  </a>{" "}
                  supplied 14 of the 19 negative Reddit reports.
                </p>
              )}
              {id === "photoshop" && (
                <p className="mt-2 mb-0 text-sm leading-relaxed text-[var(--b-text-secondary)]">
                  <a
                    className="underline underline-offset-4"
                    href={directory + "photoshop.md#reddit"}
                  >
                    One photography discussion
                  </a>{" "}
                  supplied 13 of the 25 positive Reddit reports.
                </p>
              )}
            </article>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm text-[var(--b-text-secondary)]">
        <p className="m-0 lg:max-w-[75%]">
          Selected firsthand reports include older versions. The counts don’t
          measure overall satisfaction.{" "}
          {app === "miro"
            ? "Mermaid covers several editors."
            : app === "vs-code"
              ? "Lapce reports on Hacker News span 2022–25. Many code-server reports cover tablets."
              : "Each row links to its sources."}
        </p>
        <DataDate section="sentiment" />
      </div>
    </>
  );
}
