import counts from "../../../scripts/store-evidence/community/december/counts.json";
import type { Feedback, Fieldwork } from "./store-fieldwork";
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

/** Where a sample leans on one community. */
export const communityNotes: Partial<Record<Id, string>> = {
  photocraft:
    "66 of the 77 reports come from r/ArtCraftAI. ArtCraft is the project behind PhotoCraft.",
};

const apps: Record<Id, [string, string, string, string]> = {
  compositor: [
    "Compositor",
    "icons/compositor.svg",
    "All eight reports came from GitHub issues. That’s too little evidence to say what people love about Compositor.",
    "Users missed **precise text selection**. Resizing a few letters could change the whole layer. Some shortcuts failed on non-English keyboards.",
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
    "Photoshop users felt at home with **layers and masks**. Several praised its speed.",
    "Artists wanted **smoother brush strokes**. They reported lag and jagged edges. Others struggled to get a clean cutout with Select Subject.",
  ],
  photoshop: [
    "Photoshop",
    "brands/photoshop.png",
    "People valued **precise brushes and selections** for retouching fine details.",
    "Some longtime users missed **buying Photoshop outright**. Subscription costs and cancellation fees were recurring complaints.",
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
  return { name, icon, love: praise, miss: criticism, sources, href };
}

export const feedbackLabels = { love: "Users love", miss: "Users miss" };

export function feedbackMarkdown({
  love,
  miss,
  takeaway,
  quotes = [],
}: Pick<Feedback, "love" | "miss" | "takeaway" | "quotes">) {
  const topics = [
    [feedbackLabels.love, love],
    [feedbackLabels.miss, miss],
  ].flatMap(([label, body]) => (body ? [`**${label}**\n\n${body}`] : []));
  return [
    ...(topics.length ? topics : takeaway ? [takeaway] : []),
    ...quotes.map(
      ({ text, source, href }) => `> “${text}” [${source}](${href})`,
    ),
  ].join("\n\n");
}

export type Reports = Omit<Feedback, "period" | "sources" | "href"> & {
  sources: (Feedback["sources"][number] & { href?: string })[];
  href?: string;
  note?: string | undefined;
};

export function feedbackFor(
  fieldwork: Pick<Fieldwork, "feedback"> | undefined,
  ...names: string[]
): Reports | undefined {
  const own = fieldwork?.feedback?.find(({ name }) => names.includes(name));
  if (own) return own;
  const name = names.find((entry) => pilotIds[entry]);
  const id = name && pilotIds[name];
  if (!id) return;
  const { sources, love, miss } = communitySample(id);
  return { name, sources, love, miss, note: communityNotes[id] };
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
