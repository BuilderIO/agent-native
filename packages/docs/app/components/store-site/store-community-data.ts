import counts from "../../../scripts/store-evidence/community/december/counts.json";
import recounts from "../../../scripts/store-evidence/community/december/feedback-counts.json";
import enUS from "../../i18n/en-US";
import { photoshopReports } from "./guides/review-quotes";
import type { Feedback, Fieldwork } from "./store-fieldwork";
import { display, letterGrade } from "./store-grade";
import { evidenceUrl } from "./store-photo-report-data";
import { notGraded } from "./store-scoring";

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
    photoshopReports.love,
    photoshopReports.miss,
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

type Source = Feedback["sources"][number] & {
  href?: string;
  /** Left on our own video or tracker, so it can’t grade our own app. */
  own?: boolean;
};
export type Reports = Omit<Feedback, "period" | "sources" | "href"> & {
  sources: Source[];
  href?: string | undefined;
  /** We looked for reports, so none means that we found none. */
  searched?: boolean;
  /** A caveat about where or how these reports were written. */
  note?: string;
};

export function isRecounted(name: string): name is keyof typeof recounts {
  return name in recounts;
}
const isTriple = (counts: number[]): counts is [number, number, number] =>
  counts.length === 3;
function triple(counts: number[], name: string) {
  if (!isTriple(counts))
    throw new Error("Incomplete community counts for " + name);
  return counts;
}

// English for the guides. The interface translates the same keys.
export const reportNotes = {
  newerOnComputer:
    "The iPhone and iPad reports are the earlier ones. The newer ones are mostly about using it on a computer or the web.",
  macLaunch:
    "Both negative reports are from people whose Mac couldn’t open it (macOS Sequoia).",
  alternativeToSince2023: "Its AlternativeTo reports are from 2023 on.",
  ownVideo: "Counted from comments on our own video.",
  unknownPlatform:
    "We can’t tell which system most of these reports came from, and we found no verified Mac reports.",
  trackerVerdicts:
    "Most of these reports come from the project’s own GitHub tracker, where people mostly go with problems. Crash and bug reports with no overall verdict aren’t counted.",
  trackerEarly:
    "Most of these reports come from the project’s own GitHub tracker, where people mostly go with problems. Crash and bug reports with no overall verdict aren’t counted. They’re about early versions, mostly 0.1 to 0.4, from November and December 2026.",
};
export const reportNote = (note: string | undefined) =>
  note && note in reportNotes ? (note as keyof typeof reportNotes) : undefined;

export const feedbackMeaning =
  "These reports describe individual experiences. They don’t represent everyone who uses the app.";

// Their reports mostly come from one form that asks every reviewer for a
// dislike, so the counts show without a letter.
const countsOnly = new Set(["ChartDB"]);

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
          ...("finalCheck" in rest && { finalCheck: rest.finalCheck === true }),
          ...(countsOnly.has(name) && { countsOnly: true }),
        }),
      ),
      searched: true,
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

/** Search findings apply only while the sample still matches the search. */
export function feedbackFinding(
  name: string | undefined,
  total: number,
): "twoRecent" | "noneFound" | "designSearch" | undefined {
  if (
    total === 2 &&
    (name === "muCommander" ||
      name === "SVG-Edit" ||
      name === "Concat" ||
      name === "TextureCraft")
  )
    return "twoRecent";

  if (total === 0 && name === "MaterialCraft") return "noneFound";
  if (
    total === 0 &&
    (name === "Agent-Native Design" || name === "Agent-Native Clips")
  )
    return "designSearch";
  return undefined;
}

/** The counts show from the first report on. A letter needs more. */
export function feedbackSummary({
  name,
  sources,
  bugReports,
  searched,
  note,
}: Reports) {
  const counts = [0, 1, 2].map((i) =>
    sources.reduce((sum, source) => sum + (source.counts[i] ?? 0), 0),
  );
  const total = counts.reduce((a, b) => a + b, 0);
  const finding =
    searched && !isOwnApp(name) ? feedbackFinding(name, total) : undefined;
  if (!total)
    return {
      finding,
      counts: undefined,
      text: finding
        ? enUS.feedback[finding]
        : isOwnApp(name)
          ? notEnoughReviews + "."
          : searched
            ? noReports
            : fewReports,
      unscored: undefined,
      phoneNote: undefined,
      mobile: undefined,
      note: undefined,
    } as const;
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
  const unscored =
    [left.slice(0, -1).join(", "), left.at(-1)].filter(Boolean).join(" and ") ||
    undefined;
  return {
    finding,
    counts,
    text:
      total +
      (total === 1 ? " report" : " reports") +
      (total >= reportsNeeded && total < 10 ? " · small sample" : ""),
    unscored,
    phoneNote,
    mobile,
    note: reportNote(note),
  } as const;
}

export const feedbackLabels = { love: "Users love", miss: "Users miss" };

export function quoteMarkdown(text: string, source: string, href: string) {
  return `> “${text}” [source](${href} ${JSON.stringify(source)})`;
}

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
  const { counts, text, unscored, phoneNote, finding, note } =
    feedbackSummary(reports);
  const { score, count } = benchmarkFeedback(reports.sources);
  const names = reports.sources
    .map(({ label, href }) =>
      evidenceLink(href) ? `[${label}](${href})` : label,
    )
    .join(", ");
  return [
    [
      score !== null
        ? letterGrade(score) + " (" + display(score) + ")"
        : notGraded,
      text + (unscored ? `, plus ${unscored}, which we don’t score` : ""),
      ...(counts
        ? [counts.map((n, i) => n + " " + reportKinds[i]).join(", ")]
        : []),
      ...(counts && names ? ["Sources: " + names] : []),
    ].join(" · "),
    ...(count
      ? [finding ? enUS.feedback[finding] : countedReports(count)]
      : []),
    ...(phoneNote ? [phoneNote] : []),
    ...(note ? [reportNotes[note]] : []),
    ...(topics.length ? topics : takeaway ? [takeaway] : []),
    ...quotes.map(({ text, source, href }) =>
      quoteMarkdown(text, source, href),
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
  if (id) return { ...communitySample(id), name };
  // An app can have counted reports without a text of its own.
  const counted = names.find((entry) => isRecounted(countedName(entry)));
  if (!counted) return;
  return currentReports<Reports>({ name: counted, sources: [] });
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
  "label" | "counts" | "finalCheck" | "own" | "countsOnly"
>;
/** Why there’s no letter: a search found too few reports, or none. */
export type FeedbackGap = "few";

export const reportsNeeded = 3;
// Only reports from outside our own channels grade these.
const ownApps = new Set([
  "Agent-Native Calendar",
  "Agent-Native Clips",
  "Agent-Native Design",
  "Agent-Native Mail",
]);
export const isOwnApp = (name: string | undefined) => ownApps.has(name ?? "");
export const notEnoughReviews = "Not enough reviews yet";
export const fewReports = `A grade needs ${reportsNeeded} reports.`;
export const noReports = "No reports counted in this sample.";
export const reportKinds = ["positive", "mixed", "negative"];
/** A source without a full address shows as plain text. */
export const evidenceLink = (href?: string) =>
  href?.startsWith("https://") ? href : undefined;
/** The details behind a missing grade, once we’ve counted anyone. */
export const countedReports = (n: number) =>
  `${n === 1 ? "One person’s report" : n + " firsthand reports"}. A grade needs ${reportsNeeded}.`;

function pool(sources: readonly Counted[]) {
  const [positive, mixed, negative] = [0, 1, 2].map((i) =>
    sources.reduce((sum, { counts }) => sum + (counts[i] ?? 0), 0),
  ) as [number, number, number];
  const total = positive + mixed + negative;
  return { total, score: (100 * (positive + mixed / 2)) / total };
}
const letterRank = (score: number) =>
  Math.min(3, "ABCDF".indexOf(letterGrade(score)));

/**
 * The User feedback grade. An app needs 3 reports across its sources, and we
 * name a source whose absence would move the letter by more than one grade.
 */
export function benchmarkFeedback(sources: readonly Counted[]): {
  total: number;
  score: number | null;
  gap?: FeedbackGap;
  /** How many checked reports there are when they’re too few for a grade. */
  count?: number;
  singleSource?: { label: string; total: number };
  swayingSource?: string;
} {
  const outside = sources.filter(({ own }) => !own);
  const { total, score } = pool(outside);
  if (outside.some(({ countsOnly }) => countsOnly))
    return { total, score: null };
  if (total < reportsNeeded)
    return {
      total,
      score: null,
      gap: "few",
      ...(total > 0 &&
        outside.every(({ finalCheck }) => finalCheck) && { count: total }),
    };
  const contributing = outside.filter(({ counts }) =>
    counts.some((n) => n > 0),
  );
  const only = contributing.at(0);
  if (only && contributing.length === 1)
    return { total, score, singleSource: { label: only.label, total } };
  const swaying = contributing.find((left) => {
    const rest = pool(contributing.filter((source) => source !== left));
    return Math.abs(letterRank(rest.score) - letterRank(score)) > 1;
  });
  return swaying
    ? { total, score, swayingSource: swaying.label }
    : { total, score };
}
