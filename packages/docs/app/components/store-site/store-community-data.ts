import counts from "../../../scripts/store-evidence/community/december/counts.json";
import recounts from "../../../scripts/store-evidence/community/december/feedback-counts.json";
import type { Feedback, Fieldwork } from "./store-fieldwork";
import { display, letterGrade } from "./store-grade";
import { evidenceUrl } from "./store-photo-report-data";
import { countText, notGraded } from "./store-scoring";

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
    "",
    "Resizing a few letters could change the whole layer. Some shortcuts failed on non-English keyboards.",
  ],
  openpencil: [
    "OpenPencil",
    "icons/openpencil.svg",
    "One person found it **a good fit for everyday Figma work**.",
    "Another noticed **lag while sketching**.",
  ],
  photocraft: [
    "PhotoCraft",
    "icons/photocraft.png",
    "Photoshop users felt at home with **PhotoCraft’s controls**. Several praised its speed.",
    "People wanted **smoother brush strokes**. Some reported lag, and one saw sharp corners on curves. Another found subject selection too clumsy to make the switch.",
  ],
  photoshop: [
    "Photoshop",
    "brands/photoshop.png",
    "Tools for professional work. Several people rate Photoshop well above GIMP. One likes **generative fill** for “routine things like adding an extra row of bricks to a wall”.",
    "A **simpler interface** and a lower price. One person describes “Menus nested in menus nested in dialogue boxes”. Another is “really tired of shelling out $90/month for Photoshop, Illustrator and Acrobat”.",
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
    "Designers struggled with branching and prototyping. Others complained about **billing and support**.",
  ],
  miro: [
    "Miro",
    "brands/miro.png",
    "**Live collaboration** helped more people join workshops.",
    "One user found a growing board **hard to manage**.",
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
    "VS Code (OSS)",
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

type Source = Feedback["sources"][number] & { href?: string };
export type Reports = Omit<Feedback, "period" | "sources" | "href"> & {
  sources: Source[];
  href?: string | undefined;
};

function isRecounted(name: string): name is keyof typeof recounts {
  return name in recounts;
}
const isTriple = (counts: number[]): counts is [number, number, number] =>
  counts.length === 3;
function triple(counts: number[], name: string) {
  if (!isTriple(counts))
    throw new Error("Incomplete community counts for " + name);
  return counts;
}

export const feedbackMeaning =
  "This shows how positive people’s posts about the app are. People post more often when something annoys them, so scores tend to run low.";

// Tables shorten "Brave Browser" to "Brave". The counts keep the full name.
const countedName = (name: string) =>
  isRecounted(name + " Browser") ? name + " Browser" : name;

export function currentReports<T extends Reports>(
  item: T,
  name = countedName(item.name),
) {
  if (isRecounted(name)) {
    const { sources, ...rest } = recounts[name];
    return {
      ...item,
      ...rest,
      sources: sources.map(
        (source): Source => ({
          ...source,
          counts: triple(source.counts, name),
          ...("rechecked" in rest && { rechecked: rest.rechecked }),
          ...("finalCheck" in rest && { finalCheck: rest.finalCheck === true }),
        }),
      ),
      href: undefined,
    };
  }
  const bugReports: Record<string, number> = { ...item.bugReports };
  for (const { label, counts } of item.sources)
    if (isSupportSource(label))
      bugReports[label] =
        (bugReports[label] ?? 0) + counts.reduce((a, b) => a + b, 0);
  return {
    ...item,
    bugReports,
    sources: item.sources.filter(({ label }) => !isSupportSource(label)),
  };
}

export function communitySample(id: Id) {
  const href = directory + id + ".md";
  const sources = Object.entries(counts[id]).map(([key, values]): Source => {
    const label = sourceNames[key] ?? key;
    return {
      label,
      counts: triple(values, id),
      href: href + "#" + label.toLowerCase().replaceAll(" ", "-"),
    };
  });
  const [name, icon, love, miss] = apps[id];
  const product = Object.keys(pilotIds).find((key) => pilotIds[key] === id);
  return {
    icon,
    ...currentReports<Reports>({ name, love, miss, sources, href }, product),
  };
}

export const minimumVisibleReports = 20;
export function feedbackSummary({ sources, bugReports }: Reports) {
  const counts = [0, 1, 2].map((i) =>
    sources.reduce((sum, source) => sum + (source.counts[i] ?? 0), 0),
  );
  const total = counts.reduce((a, b) => a + b, 0);
  if (total < minimumVisibleReports)
    return {
      counts: undefined,
      text: "Still collecting reports", // i18n-ignore: English editorial edition only.
      plus: undefined,
      phoneNote: undefined,
    };
  const mobile = sources
    .find(({ label }) => label === "Apple App Store (iPhone and iPad)")
    ?.counts.reduce((sum, n) => sum + n, 0);
  const phoneNote =
    mobile && mobile * 5 >= total
      ? `${mobile} of these ${total} reports are about its iPhone and iPad app.`
      : undefined;
  const left = Object.entries(bugReports ?? {})
    .filter(([, n]) => n > 0)
    .map(([label, n]) => {
      const s = n === 1 ? "" : "s";
      if (label === "Reddit")
        return `${n} report${s} from app makers’ own communities on Reddit`;
      if (label.startsWith("Apple App Store"))
        return `${n} App Store review${s} of the iPhone and iPad app`;
      return label.startsWith("GitHub")
        ? `${n} bug report${s} on GitHub`
        : `${n} support post${s} on ${label}`;
    });
  const plus =
    left.length > 0
      ? "plus " +
        [left.slice(0, -1).join(", "), left.at(-1)]
          .filter(Boolean)
          .join(" and ") +
        ", which we don’t score"
      : undefined;
  return {
    counts,
    text: total + " reports",
    plus,
    phoneNote,
  };
}

export const feedbackLabels = { love: "Users love", miss: "Users miss" };

export function feedbackMarkdown({
  love,
  miss,
  takeaway,
  quotes = [],
  ...reports
}: Reports) {
  const topics = [
    [feedbackLabels.love, love],
    [feedbackLabels.miss, miss],
  ].flatMap(([label, body]) => (body ? [`**${label}**\n\n${body}`] : []));
  const { counts, text, plus, phoneNote } = feedbackSummary(reports);
  const { score, count, gap } = benchmarkFeedback(reports.sources);
  const names = reports.sources.map(({ label }) => label).join(", ");
  return [
    [
      score !== null
        ? letterGrade(score) + " (" + display(score) + ")"
        : count
          ? countText(count)
          : notGraded,
      text + (plus ? ", " + plus : ""),
      ...(counts && names ? ["Sources: " + names] : []),
    ].join(" · "),
    ...(count && gap !== "split" ? [count.reason] : []),
    ...(phoneNote ? [phoneNote] : []),
    ...(topics.length ? topics : takeaway ? [takeaway] : []),
    ...quotes.map(
      ({ text, source, href }) => `> “${text}” [${source}](${href})`,
    ),
  ].join("\n\n");
}

export function feedbackFor(
  fieldwork: Pick<Fieldwork, "feedback"> | undefined,
  ...names: string[]
): Reports | undefined {
  const own = fieldwork?.feedback?.find(({ name }) => names.includes(name));
  if (own) return currentReports<Reports>(own);
  const name = names.find((entry) => pilotIds[entry]);
  const id = name && pilotIds[name];
  if (!id) return;
  return { ...communitySample(id), name };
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

type Counted = Pick<
  Source,
  "label" | "counts" | "graded" | "rechecked" | "finalCheck"
>;
/**
 * Why there’s no letter: too few reports in a full search, no full search yet,
 * a recheck underway, or sources that disagree.
 */
export type FeedbackGap = "few" | "unsearched" | "checking" | "split";

const reportsNeeded = 40;
/** What a page shows for enough checked reports that didn’t earn a letter. */
export type FeedbackCount = { positive: number; total: number; reason: string };
export const countReasons = {
  few: `A grade needs ${reportsNeeded} reports.`,
  split:
    "The grade changes too much when we leave out one source, so we show only the count.",
};
// Turn this on to take the letter away from every app that hasn’t been rechecked.
export const lettersNeedRecheck: boolean = false;

function pool(sources: readonly Counted[]) {
  const [positive, mixed, negative] = [0, 1, 2].map((i) =>
    sources.reduce((sum, { counts }) => sum + (counts[i] ?? 0), 0),
  ) as [number, number, number];
  const total = positive + mixed + negative;
  return { positive, total, score: (100 * (positive + mixed / 2)) / total };
}
const letterRank = (score: number) => "ABCD".indexOf(letterGrade(score));

/**
 * The User feedback grade. A rechecked app needs 40 reports across its sources,
 * and we test its letter without each source if 20 reports remain. Before
 * rechecking, an app needed 40 reports from one source.
 */
export function benchmarkFeedback(sources: readonly Counted[]): {
  total: number;
  score: number | null;
  gap?: FeedbackGap;
  count?: FeedbackCount;
  singleSource?: { label: string; total: number };
  majoritySource?: string;
} {
  const all = pool(sources);
  if (sources.some(({ rechecked }) => rechecked)) {
    const { total, positive, score } = all;
    const ungraded = (gap: "few" | "split") => ({
      total,
      score: null,
      gap,
      ...(total >= minimumVisibleReports &&
        sources.every(({ finalCheck }) => finalCheck) && {
          count: { positive, total, reason: countReasons[gap] },
        }),
    });
    if (total < reportsNeeded) return ungraded("few");
    const contributing = sources.filter(({ counts }) =>
      counts.some((n) => n > 0),
    );
    const only = contributing.at(0);
    if (only && contributing.length === 1)
      return { total, score, singleSource: { label: only.label, total } };
    let majoritySource: string | undefined;
    for (const left of contributing) {
      const rest = pool(contributing.filter((source) => source !== left));
      if (Math.abs(letterRank(rest.score) - letterRank(all.score)) <= 1)
        continue;
      if (rest.total >= minimumVisibleReports) return ungraded("split");
      // Only disclose a majority when the smaller sample would have changed the decision.
      majoritySource = left.label;
    }
    return majoritySource ? { total, score, majoritySource } : { total, score };
  }
  const counted = lettersNeedRecheck
    ? []
    : sources.filter(
        (source) =>
          source.graded !== false && pool([source]).total >= reportsNeeded,
      );
  const { total, score } = pool(counted);
  if (total) return { total, score: Math.round(score) };
  return {
    total,
    score: null,
    gap: all.total >= reportsNeeded ? "checking" : "unsearched",
  };
}
