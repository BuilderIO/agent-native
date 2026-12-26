import releaseRecords from "../../../scripts/store-evidence/activity/releases.json";
import { reviewOriginal } from "./guides";
import type { AppGuide } from "./guides/types";
import {
  assembleFeatureRows,
  featureReport,
  type Status,
} from "./store-photo-report-data";

// i18n-raw-literal-disable-file: Only English pages link to the reviews.
type Bar = {
  label: string;
  value: number;
  tone: "good" | "fair" | "poor";
};

/** A small part of an app's review, shown on its Store page. */
export type ReviewSample = {
  /** The app first, then the one it stands in for. */
  apps: readonly [string, string];
  /** Rows of the review's feature table, by ID. A test compares them. */
  features: readonly {
    id: string;
    name: string;
    values: readonly [Status, Status];
  }[];
  /** Rows in the complete table, including any additional checklist. */
  count: number;
  chart:
    | undefined
    | {
        title: string;
        label: string;
        /** Parts of one whole, best result first. */
        bars: readonly Bar[];
      };
  releases: undefined | { counted: number; released: number } | DatedReleases;
};
type DatedReleases = {
  since: string;
  /** Every dated release, without previews and nightly builds. */
  dates: readonly string[];
};

// Pick jobs by stable row ID. Names and both answers come from the review.
const selections: Partial<Record<string, readonly [string, string, string]>> = {
  figcraft: ["components", "open-figma", "libraries"],
  photocraft: ["curves", "psd-handoff", "plugins"],
  immich: ["locked-folder", "group-photos-by-face", "editing"],
  openpencil: ["auto-layout", "open-figma", "prototypes"],
  vectorcraft: ["edit-svg-files", "open-ai-files", "share-a-link-for-comments"],
  lightcraft: ["light-and-color", "open-raw-photos", "remove-objects"],
  designcraft: ["parent-pages", "open-indd-files", "save-indd-files"],
  comfyui: [
    "pictures-from-a-description",
    "follow-a-reference-picture",
    "works-without-setting-up-a-model",
  ],
  squoosh: ["shrink-jpeg-photos", "convert-to-webp", "shrink-svg-files"],
  cadcraft: ["hatches", "dwg-files", "3d-modeling"],
  solidcraft: ["step-files", "exploded-views", "machining"],
  texturecraft: ["layer-masks", "pen-pressure", "painter-projects"],
  materialcraft: ["blur", "outside-fonts", "publish-sbsar"],
  svgedit: ["edit-svg-files", "gradients", "open-ai-files"],
  compositor: ["masks", "open-psd", "smart-filters"],
  t3: ["terminal", "comment-lines", "shared-chat"],
  "code-server": ["terminal", "extensions", "containers"],
  zed: ["git", "debugging", "notebooks"],
  ghostty: ["split-panes", "search-output", "windows"],
  opencode: ["skills", "helper-agents", "scheduled-cloud"],
  openclaw: ["skills", "mcp", "schedules"],
  musescore: ["midi-entry", "pdf-parts", "sib-files"],
  audacity: ["recording", "wav-mix", "macros"],
  hyperframes: ["titles", "mattes", "mp4"],
  filmcraft: ["trims", "multicam", "captions"],
  soundcraft: ["fades", "wav-mix", "mp3"],
  effectcraft: ["titles", "mattes", "mp4"],
  appflowy: ["boards", "comments", "publish"],
  memos: ["search", "checklists", "lock-note"],
  wordcraft: ["tables", "comments", "dictation"],
  gridcraft: ["cell-formulas", "pivottables", "excel-macros"],
  univer: ["cell-formulas", "print-sheet", "pivottables"],
  deckcraft: ["editable-pptx-files", "presenter-view", "macro-decks"],
  openslide: ["presenter-view", "pdf-export", "editable-pptx-files"],
  pdfcraft: ["fill-forms", "combine-pdfs", "word-export"],
  notecraft: ["handwriting", "open-onenote", "edit-together"],
  stackedit: ["footnotes", "math", "export-pdf"],
  dbeaver: ["import-csv", "diagrams", "query-plans"],
  posthog: ["dashboards", "session-replay", "user-paths"],
  drawdb: ["relationships", "export-sql", "sample-data"],
  zen: ["folders-for-tabs", "two-pages-side-by-side", "chrome-extensions"],
  brave: [
    "chrome-web-store-extensions",
    "import-your-bookmarks",
    "google-account-passwords-bookmarks-and-tabs",
  ],
  syncthing: [
    "work-offline",
    "choose-what-each-computer-keeps",
    "a-download-link-for-anyone",
  ],
  "open-webui": ["ask-about-picture", "ask-documents", "web-search"],
  mailcraft: ["all-inboxes", "rules", "invites"],
  clips: ["record", "transcripts", "phone"],
  calendar: ["google-events", "booking", "focus"],
  "super-productivity": ["repeating", "subtasks", "share-project"],
};
type Chart = NonNullable<ReviewSample["chart"]>;

function results(
  title: string,
  label: string,
  total: number,
  passed: number,
  good: string,
  poor: string,
  uncertain = 0,
): Chart {
  return {
    title,
    label: total + " " + label,
    bars: [
      { label: good, value: passed, tone: "good" },
      ...(uncertain
        ? [{ label: "Inconclusive", value: uncertain, tone: "fair" as const }]
        : []),
      { label: poor, value: total - passed - uncertain, tone: "poor" },
    ],
  };
}

// The first outcome and the total refer to one test in the review, never a grade.
const charts: Partial<Record<string, Chart>> = {
  openpencil: results(
    "Back in Figma",
    "designs saved in OpenPencil on Mac and reopened in Figma",
    20,
    19,
    "Matched apart from our edit",
    "Looked different",
  ),
  vectorcraft: results(
    "Illustrator drawings",
    "SVG drawings tested with Illustrator",
    20,
    11,
    "Passed",
    "Failed",
    1,
  ),
  lightcraft: results(
    "RAW photo exports",
    "web batches that included a 42 MP photo",
    8,
    2,
    "Didn’t crash",
    "Crashed",
  ),
  designcraft: results(
    "InDesign layouts",
    "IDML layouts sent back from the web edition",
    16,
    5,
    "Passed",
    "Failed",
  ),
  cadcraft: results(
    "AutoCAD drawings",
    "drawings tested in the web edition",
    20,
    0,
    "Passed",
    "Failed",
  ),
  materialcraft: results(
    "Back in Designer",
    "projects edited in the web edition and checked by two AI reviewers",
    12,
    4,
    "Kept the edit and looked right to both",
    "Didn’t meet both conditions",
  ),
  svgedit: results(
    "Illustrator drawings",
    "SVG drawings tested with Illustrator",
    20,
    13,
    "Passed",
    "Failed",
  ),
  compositor: results(
    "Photoshop templates",
    "templates checked in Compositor and back in Photoshop",
    19,
    10,
    "Kept the edit and looked right",
    "Looked different",
  ),
  "code-server": results(
    "Extension catalog",
    "popular VS Code extensions checked on Open VSX",
    50,
    36,
    "Listed",
    "Not listed",
  ),
  audacity: results(
    "Back in Audition",
    "short mono WAV files edited in Audacity",
    20,
    20,
    "Edit intact",
    "Edit lost",
  ),
  filmcraft: results(
    "Timeline imports",
    "OpenTimelineIO timelines opened in the web edition",
    12,
    0,
    "Footage linked",
    "Footage missing",
  ),
  soundcraft: results(
    "Back in Audition",
    "short mono WAV files edited in SoundCraft",
    20,
    20,
    "Edit intact",
    "Edit lost",
  ),
  effectcraft: results(
    "After Effects projects",
    "projects we made and opened in the web edition",
    20,
    0,
    "Opened intact",
    "Missing footage",
  ),
  appflowy: results(
    "Back in Notion",
    "pages we edited and returned as Markdown",
    12,
    0,
    "Looked right",
    "Formatting changed",
  ),
  wordcraft: results(
    "Back in Word",
    "GOV.UK documents edited in the web edition",
    12,
    9,
    "Looked right",
    "Looked different",
  ),
  gridcraft: results(
    "Excel workbooks",
    "workbooks checked in the web edition and back in Excel",
    20,
    6,
    "Kept the edit and looked right",
    "Didn’t pass",
  ),
  deckcraft: results(
    "PowerPoint decks",
    "decks checked in the web edition, five slides each",
    19,
    12,
    "Looked right",
    "Looked different",
  ),
  pdfcraft: results(
    "PDF edits",
    "PDFs checked after page edits in the web edition",
    23,
    10,
    "Looked right",
    "Looked different",
    7,
  ),
  notecraft: results(
    "OneNote imports",
    "notebooks converted with the Mac tool",
    5,
    3,
    "No missing items flagged",
    "Missing pictures or files flagged",
  ),
  stackedit: results(
    "Markdown edits",
    "files edited, exported and checked in Typora",
    20,
    11,
    "Passed",
    "Failed",
  ),
  drawdb: results(
    "Database diagrams",
    "published DBML designs tested in drawDB",
    16,
    2,
    "Came back complete",
    "Didn’t open or came back incomplete",
  ),
  calendar: results(
    "Calendar imports",
    "sample files with repeating events",
    4,
    0,
    "Imported",
    "Rejected",
  ),
  figcraft: {
    title: "Working with Figma files",
    label: "How 21 Figma designs came through FigCraft",
    bars: [
      { label: "Matched", value: 5, tone: "good" },
      { label: "Looked different", value: 14, tone: "fair" },
      { label: "Crashed on import", value: 2, tone: "poor" },
    ],
  },
  photocraft: {
    title: "PSD compatibility",
    label: "How 22 small PSDs looked in PhotoCraft compared with Photoshop",
    bars: [
      { label: "Looked identical", value: 12, tone: "good" },
      { label: "Small differences", value: 5, tone: "fair" },
      { label: "Larger differences", value: 5, tone: "poor" },
    ],
  },
};
const datesByApp: Partial<Record<string, DatedReleases>> = {
  figcraft: {
    since: "October 2026",
    dates: [
      "2026-10-10",
      "2026-10-11",
      "2026-10-12",
      "2026-10-12",
      "2026-10-12",
      "2026-10-14",
      "2026-10-18",
      "2026-10-20",
      "2026-10-21",
      "2026-10-22",
      "2026-10-25",
      "2026-10-28",
      "2026-10-31",
      "2026-11-01",
      "2026-11-03",
      "2026-11-05",
      "2026-11-06",
      "2026-11-09",
      "2026-11-11",
      "2026-11-12",
      "2026-11-30",
      "2026-12-06",
      "2026-12-16",
    ],
  },
  photocraft: {
    since: "October 2026",
    dates: [
      "2026-10-02",
      "2026-10-03",
      "2026-10-05",
      "2026-10-07",
      "2026-10-08",
      "2026-10-10",
      "2026-10-11",
      "2026-10-12",
      "2026-10-14",
      "2026-10-18",
      "2026-10-20",
      "2026-10-21",
      "2026-10-22",
      "2026-10-23",
      "2026-10-23",
      "2026-10-25",
      "2026-10-28",
      "2026-10-31",
      "2026-11-01",
      "2026-11-03",
      "2026-11-05",
      "2026-11-06",
      "2026-11-09",
      "2026-11-11",
      "2026-11-12",
      "2026-12-06",
      "2026-12-06",
      "2026-12-07",
      "2026-12-09",
      "2026-12-10",
      "2026-12-10",
    ],
  },
};
type ReleaseRecord = {
  counted: number;
  released: number;
  unknown?: number;
  unversioned?: boolean;
  discontinued?: boolean;
};
// The review window ends in November 2026. A count cannot tell us which months had releases.
const records: Readonly<Record<string, ReleaseRecord | undefined>> =
  releaseRecords;

function releaseHistory({ id, name }: AppGuide): ReviewSample["releases"] {
  const dated = datesByApp[id];
  if (dated) return dated;
  const record = records[name];
  if (
    !record?.counted ||
    record.unknown ||
    record.unversioned ||
    record.discontinued
  )
    return;
  return { counted: record.counted, released: record.released };
}

/** Reuse the review already chosen by listingGuides. Resolve only this listing. */
export function reviewSample(review: AppGuide): ReviewSample | undefined {
  const ids = selections[review.id];
  if (!ids) return;
  const chart = charts[review.id];
  const releases = releaseHistory(review);
  if (!chart && !releases) return;
  const apps = [review.name, reviewOriginal(review).name] as const;
  const grid = review.table ?? featureReport(review.original, review.id);
  if (!grid) throw new Error("Missing feature table: " + review.id);
  const left = grid.apps.indexOf(apps[0]);
  const right = grid.apps.indexOf(apps[1]);
  const features = ids.map((id) => {
    const row = grid.rows.find((entry) => entry.id === id);
    const app = review.features?.[id]?.value ?? row?.values[left];
    const original = row?.values[right];
    if (!row || !app || !original)
      throw new Error("Missing review feature: " + review.id + "/" + id);
    return { id, name: row.name, values: [app, original] as const };
  });
  const table = assembleFeatureRows(review.original, {
    ...grid,
    apps: [...apps],
  });
  if (!table) throw new Error("Missing review rows: " + review.id);
  return { apps, features, chart, releases, count: table.rows.length };
}
export const reviewSampleCopy = {
  heading: (name: string) => `Inside our full ${name} review`,
  more: (name: string) => `Read the full ${name} review`,
  all: (count: number) => `See all ${count} features`,
  features: "Features",
  development: "Active development",
  count: (record: NonNullable<ReviewSample["releases"]>) =>
    "dates" in record
      ? `${record.dates.length} releases since ${record.since}`
      : record.counted === 1
        ? record.released
          ? "A dated release in November 2026, the only full month on record"
          : "No dated release in November 2026, the only full month on record"
        : `A dated release in ${record.released} of ${record.counted} full months through November 2026`,
};

/** How many releases came out in each month, oldest first. */
export function releasesByMonth({ dates }: DatedReleases) {
  const months = new Map<string, number>();
  for (const date of dates) {
    const month = new Date(date + "T00:00:00Z").toLocaleDateString("en-US", {
      month: "short",
      timeZone: "UTC",
    });
    months.set(month, (months.get(month) ?? 0) + 1);
  }
  return [...months].map(([month, count]) => ({ month, count }));
}

/** Opens the review with every row of its table showing. */
export const allFeaturesPath = (review: string) => review + "#feature-table";

/** The same sample for the page's Markdown edition. */
export function reviewSampleMarkdown(
  { apps, features, count, chart, releases }: ReviewSample,
  labels: Record<Status, string>,
  path: string,
) {
  const copy = reviewSampleCopy;
  return [
    "## " + copy.heading(apps[0]),
    "",
    `| ${[copy.features, ...apps].join(" | ")} |`,
    "| --- | --- | --- |",
    ...features.map(
      ({ name, values }) =>
        `| ${[name, ...values.map((value) => labels[value])].join(" | ")} |`,
    ),
    "",
    `[${copy.all(count)}](${allFeaturesPath(path)})`,
    "",
    ...(chart
      ? [
          "### " + chart.title,
          "",
          `${chart.label}: ${chart.bars.map((bar) => `${bar.label} ${bar.value}`).join(", ")}`,
          "",
        ]
      : []),
    ...(releases
      ? ["### " + copy.development, "", copy.count(releases), ""]
      : []),
  ];
}
