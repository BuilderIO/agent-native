import counts from "../../../scripts/store-evidence/community/december/counts.json";
import { evidenceUrl } from "./store-photo-report-data";

type Id = keyof typeof counts;
export const pilotIds: Partial<Record<string, Id>> = {
  FigCraft: "figcraft",
  Figma: "figma",
  OpenPencil: "openpencil",
  PhotoCraft: "photocraft",
  Photoshop: "photoshop",
  Compositor: "compositor",
  Miro: "miro",
  Excalidraw: "excalidraw",
  "Mermaid Live Editor": "mermaid",
  "VS Code": "vscode",
  "VS Code (OSS)": "code-server",
  Lapce: "lapce",
  CodeEdit: "codeedit",
  Zed: "zed",
};

const apps: Record<Id, [string, string, string, string]> = {
  compositor: [
    "Compositor",
    "icons/compositor.svg",
    "Compositor reports flagged **edits that crossed selection boundaries** and keyboard shortcuts that failed on non-English layouts.",
    "All eight accounts came from GitHub issues. They point to trouble spots and tell us little about everyday satisfaction.",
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
    "People coming from Photoshop liked being able to **work with layers and masks** right away. Some kept PhotoCraft around for quick file conversions.",
    "Drawing exposed a different side of the editor. Artists described **brush lag and jagged strokes**, and some users had trouble getting a clean cutout with Select Subject.",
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
export const directory = evidenceUrl.replace(
  "/README.md",
  "/community/december/",
);

const sourceNames: Record<string, string> = {
  hn: "Hacker News",
  reddit: "Reddit",
  youtube: "YouTube",
  bluesky: "Bluesky",
  github: "GitHub",
  trustpilot: "Trustpilot",
  osd: "Open Source Design",
};

export function productIcon(id: Id) {
  return apps[id][1];
}

export function communitySample(id: Id) {
  const href = directory + id + ".md";
  const sources = Object.entries(counts[id]).map(([key, values]) => {
    const label = sourceNames[key] ?? key;
    const [positive = 0, mixed = 0, negative = 0] = values as number[];
    if (values.length !== 3)
      throw new Error("Missing community counts for " + id);
    const countsForSource: [number, number, number] = [
      positive,
      mixed,
      negative,
    ];
    return {
      label,
      counts: countsForSource,
      href: href + "#" + label.toLowerCase().replaceAll(" ", "-"),
    };
  });
  const [name, icon, praise, criticism] = apps[id];
  return { name, icon, praise, criticism, sources, href };
}

export function isSupportSource(label: string) {
  return (
    label.toLowerCase().startsWith("github") ||
    label === "Super User" ||
    label === "Adobe Community" ||
    label === "Creative COW" ||
    label.endsWith(" Stack Exchange")
  );
}

export function communityScore(
  sources: readonly { label: string; counts: readonly number[] }[],
) {
  let total = 0;
  let points = 0;
  let issues = 0;
  for (const { label, counts } of sources) {
    if (counts.length !== 3)
      throw new Error("Incomplete community counts for " + label);
    const [positive = 0, mixed = 0, negative = 0] = counts;
    const size = positive + mixed + negative;
    total += size;
    if (isSupportSource(label)) {
      issues += size;
      continue;
    }
    points += positive + mixed / 2;
  }
  const score =
    total - issues >= 20 && issues * 2 <= total
      ? Math.round((100 * points) / (total - issues))
      : null;
  return { total, issues, score };
}

// The cross-guide ranking needs enough observations in each individual source.
export function benchmarkSources<
  T extends Parameters<typeof communityScore>[0][number],
>(sources: readonly T[]) {
  return sources.filter(
    ({ label, counts }) =>
      !isSupportSource(label) && counts.reduce((sum, n) => sum + n, 0) >= 40,
  );
}
export function benchmarkFeedback(
  sources: Parameters<typeof communityScore>[0],
) {
  return communityScore(benchmarkSources(sources));
}
