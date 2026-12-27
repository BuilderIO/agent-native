import { reviewOriginal } from "./guides";
import type { AppGuide } from "./guides/types";
import {
  feedbackFor,
  feedbackSummary,
  reportKinds,
  type Reports,
} from "./store-community-data";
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
  releases: DatedReleases | undefined;
  editionNote?: string;
  userNote?: ReviewNote | undefined;
  note: ReviewNote | undefined;
};
type ReviewNote = {
  heading: string;
  text: string;
  reports?: Reports | undefined;
  anchor?: string;
};
type DatedReleases = {
  since: string;
  /** Every dated release, without previews and nightly builds. */
  dates: readonly string[];
};

// Pick jobs by stable row ID. Names and both answers come from the review.
const selections: Partial<Record<string, readonly [string, string, string]>> = {
  excalidraw: ["freehand", "together", "comments"],
  graphviz: ["from-text", "arrange", "place-shapes"],
  mermaid: ["sequence", "svg", "together"],
  rustyfiles: [
    "two-folders-side-by-side-in-one-window",
    "look-inside-a-zip-without-unpacking-it",
    "rename-many-files-at-once",
  ],
  mail: ["search-mail", "send-later", "offline"],
  opendaw: ["loops", "microphone", "vst"],
  helio: ["midi-keyboard", "notes", "microphone"],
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
const editionNotes: Partial<Record<string, string>> = {
  mailcraft:
    "These features are for MailCraft’s desktop app. The browser edition here can’t connect to a live inbox, and real accounts in the Mac edition are untested.",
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
    "designs saved in OpenPencil and reopened in Figma",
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
    "batches that each included a 42 MP photo",
    8,
    2,
    "Didn’t crash",
    "Crashed",
  ),
  designcraft: results(
    "InDesign layouts",
    "IDML layouts edited in DesignCraft and sent back to InDesign",
    16,
    5,
    "Passed",
    "Failed",
  ),
  cadcraft: results(
    "AutoCAD drawings",
    "drawings we tried to edit and return to AutoCAD",
    20,
    0,
    "Passed",
    "Failed",
  ),
  materialcraft: results(
    "Back in Designer",
    "projects edited in MaterialCraft and checked by two AI reviewers",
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
    "timelines exported from Premiere Pro",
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
    "video projects we made in After Effects",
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
    "GOV.UK documents edited in WordCraft and checked back in Word",
    12,
    9,
    "Looked right",
    "Looked different",
  ),
  gridcraft: results(
    "Excel workbooks",
    "workbooks checked in GridCraft and back in Excel",
    20,
    6,
    "Kept the edit and looked right",
    "Didn’t pass",
  ),
  deckcraft: results(
    "PowerPoint decks",
    "decks checked in DeckCraft, five slides each",
    19,
    12,
    "Looked right",
    "Looked different",
  ),
  pdfcraft: results(
    "PDF edits",
    "PDFs checked after rotating the first page and removing the second",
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
// Short paraphrases of the reports in each review. The full review links to the sources.
const feedback: Partial<Record<string, string>> = {
  vectorcraft:
    "Early users like the familiar Illustrator controls. Some report missed pen strokes.",
  immich:
    "One user liked backing up to home storage. Another struggled to share public links.",
  openpencil:
    "One user replaced Figma with OpenPencil. Another found it sluggish for sketching.",
  lightcraft:
    "One user liked the familiar Lightroom layout. Another was disappointed by the masking.",
  comfyui:
    "Users like reusing workflows. Some find it hard to choose a model their computer can run.",
  squoosh:
    "One user more than halved a JPEG’s size with no visible loss. Another worried Squoosh was neglected.",
  solidcraft:
    "One user turned a sketch into a 3D model in minutes. Another ran into slowdowns and bugs.",
  svgedit:
    "In older reviews, one user liked it for occasional drawings. Another found the controls awkward.",
  compositor:
    "One user got a requested filter tool in a day. Another couldn’t run it on macOS 15.",
  t3: "One user liked seeing chats only when they needed attention. Another missed features from Claude Code Desktop.",
  "code-server":
    "One user coded on a low-powered tablet. Another had trouble with proprietary extensions.",
  zed: "One user liked searching and replacing across files. Another found TypeScript checks slow.",
  ghostty:
    "One user liked the uncluttered terminal. Another reported frequent crashes on Linux.",
  opencode:
    "One user liked coding with local models. Another said their small server froze at startup.",
  openclaw:
    "One user shared daily trip plans in WhatsApp, which is disabled in the Store edition. Another reported a costly first day with Opus.",
  musescore:
    "One user liked hearing notes played back. Another found the strict bar lengths frustrating.",
  hyperframes:
    "One developer got a useful first cut of a demo. Another found editing slow on Linux.",
  filmcraft:
    "One user edited video without trouble. Another couldn’t reconnect the footage.",
  effectcraft:
    "One user kept working on an older Mac. Another saw video memory use climb with each frame.",
  appflowy:
    "One user liked planning projects in lists. Another said an update broke the app for them.",
  wordcraft:
    "One user reported no crashes. Another saw a crash when making a heading on an M4 MacBook.",
  gridcraft:
    "One user found the app responsive. Another noticed lag selecting cells in large sheets.",
  stackedit:
    "One user liked the simple Markdown editor. Another ran into bugs editing on a phone.",
  dbeaver:
    "One user joined local files with DuckDB. Another found data buried deep in the sidebar.",
  posthog:
    "One user liked building dashboards by asking questions. Another reported slow queries.",
  zen: "One user recommended Zen as a close substitute for Arc. Another reported occasional spikes in memory use.",
  brave:
    "One user stopped seeing ads. Another saw more checks asking them to prove they were human.",
  syncthing:
    "One user replaced Dropbox for folder syncing. Another saw more conflicts than with iCloud Drive.",
  "open-webui":
    "One user found it easy to set up and maintain. Another disliked the large Docker images.",
  "super-productivity":
    "One user liked planning and tracking time. Another reported a crash when minimizing in focus mode.",
};
const advice: Partial<Record<string, string>> = {
  excalidraw:
    "Turn a Mermaid flowchart into shapes your team can edit together. The free editor keeps one drawing in the browser at a time.",
  graphviz:
    "Compare several layouts from the same list of connections. You can’t drag a label away from a crowded line.",
  mermaid:
    "Write the steps in order and Mermaid draws the arrows. A shared link shows a snapshot, so later edits need a new link.",
  rustyfiles:
    "Browse a ZIP in one pane and its destination in the other. A ZIP we created in RustyFiles left out a linked file.",
  mail: "Move through Gmail conversations with the keyboard and reply beside the thread. We haven’t verified offline access.",
  opendaw:
    "Build a beat with the included instruments. Microphone recording works on the website, but the installed edition couldn’t hear our mic.",
  helio:
    "Write a melody over a bass line and hear the two together. Recording a voice or guitar takes a separate app.",
  designcraft:
    "Try reopening old InDesign layouts. Check headings carefully if the original fonts are missing.",
  cadcraft:
    "We could still edit hatches in our DXF. The version here couldn’t open our DWG files.",
  texturecraft:
    "Paint directly on a 3D model, though pen pressure needs the separate desktop app. Don’t count on importing SBSAR materials.",
  audacity:
    "Reduce steady fan noise in a recording. Version 4 lacks macros for processing files in batches.",
  soundcraft:
    "Mix voices separately. On Mac, a sample rate mismatch cut a long recording short.",
  memos:
    "Keep recipes and checklists together. One user said others couldn’t tick off shared items.",
  univer:
    "Embed a spreadsheet in a web page. Excel import and export in a finished product cost extra.",
  deckcraft:
    "Rearrange slides in the slide sorter. The version here can’t use fonts installed on your computer.",
  openslide:
    "Write a new talk by hand, or use the separate terminal edition for batch edits with a coding agent. You can’t bring in an existing PowerPoint deck.",
  pdfcraft:
    "Browse long PDFs by thumbnail on Mac. Don’t rely on it to hide sensitive text.",
  notecraft:
    "Convert OneNote notebooks with the separate Mac app. Some imported highlights can shift two lines too high.",
  drawdb:
    "Start a diagram from SQL or DBML. Editing together in real time costs extra.",
  mailcraft:
    "Browse exported mail in a familiar Outlook layout. On a Mac, Get builds the Mac edition; connecting a live inbox there is untested, and the browser edition can’t connect at all.",
  clips:
    "Adjust a cut after making it. New recordings are public by default unless an admin changes that.",
};

const userNotes: Partial<Record<string, string>> = {
  designcraft:
    "One user liked making fillable PDF forms. Another reported freezes when adding pictures and text.",
  cadcraft:
    "One user draws with an AI assistant. Another struggled to switch layouts after opening a drawing in AutoCAD.",
  texturecraft:
    "One Windows user couldn’t launch the app. A pen user found it hard to drag in a straight line.",
  audacity:
    "People like how quickly they can trim a recording, but some have lost recordings.",
  univer:
    "One developer liked the spreadsheet engine’s power but wanted clearer documentation.",
  deckcraft:
    "One user liked how well it ran on a modest laptop. Another saw private presenter notes appear on the shared screen.",
  openslide:
    "One user liked how exported slides looked but found the tables hard to edit in PowerPoint.",
  pdfcraft:
    "One user cancelled Acrobat after switching. Others reported blurry text or trouble printing.",
  drawdb:
    "One user imported every table from a SQLite database, but the views were missing.",
  mailcraft:
    "One user connected a test account to the desktop app. Another couldn’t sign in because their employer blocked third-party apps.",
};

function reviewNote({ id, name }: AppGuide): ReviewSample["note"] {
  const reports = feedback[id];
  if (reports) {
    const item = feedbackFor(undefined, name);
    return {
      heading: reviewSampleCopy.feedback,
      text: reports,
      ...(item ? { reports: item, anchor: "#reports-" + id } : {}),
    };
  }
  const verdict = advice[id];
  if (verdict) return { heading: "Best for / Watch for", text: verdict };
}

/** Reuse the review already chosen by listingGuides. Resolve only this listing. */
export function reviewSample(review: AppGuide): ReviewSample | undefined {
  const ids = selections[review.id];
  if (!ids) return;
  const chart = charts[review.id];
  const releases = datesByApp[review.id];
  const note = releases ? undefined : reviewNote(review);
  if (!chart && !releases && !note) return;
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
  const editionNote = editionNotes[review.id];
  const text = userNotes[review.id];
  const userNote =
    text && note && review.reports?.some((item) => item.name === review.name)
      ? {
          heading: reviewSampleCopy.feedback,
          text,
          anchor: "#reports-" + review.id,
          reports: feedbackFor(undefined, review.name),
        }
      : undefined;
  return {
    apps,
    features,
    chart,
    releases,
    note,
    userNote,
    ...(editionNote && { editionNote }),
    count: table.rows.length,
  };
}
export const reviewSampleCopy = {
  heading: (name: string) => `Inside our full ${name} review`,
  more: (name: string) => `Read the full ${name} review`,
  all: (count: number) => `See all ${count} features`,
  features: "Features",
  development: "Active development",
  users: "Read more from users",
  readMore: "Read more",
  feedback: "What users say",
  results: "See file results",
  count: (record: DatedReleases) =>
    `${record.dates.length} releases since ${record.since}`,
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

export function sampleNotes({
  userNote,
  note,
}: Pick<ReviewSample, "userNote" | "note">) {
  return [userNote, note].flatMap((item) => {
    if (!item) return [];
    const action = item.anchor
      ? { label: reviewSampleCopy.users, anchor: item.anchor }
      : item.heading !== reviewSampleCopy.feedback
        ? { label: reviewSampleCopy.readMore, anchor: "#recommendation" }
        : undefined;
    return [{ ...item, action }];
  });
}

/** The same sample for the page's Markdown edition. */
export function reviewSampleMarkdown(
  {
    apps,
    features,
    count,
    chart,
    releases,
    note,
    userNote,
    editionNote,
  }: ReviewSample,
  labels: Record<Status, string>,
  path: string,
) {
  const copy = reviewSampleCopy;

  return [
    "## " + copy.heading(apps[0]),
    "",
    ...(editionNote ? [editionNote, ""] : []),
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
    ...sampleNotes({ userNote, note }).flatMap(
      ({ heading, text, reports, action }) => {
        const counts = reports && feedbackSummary(reports).counts;
        return [
          "### " + heading,
          "",
          text,
          "",
          ...(counts
            ? [counts.map((n, i) => n + " " + reportKinds[i]).join(", "), ""]
            : []),
          ...(action ? [`[${action.label}](${path}${action.anchor})`, ""] : []),
        ];
      },
    ),
    ...(releases
      ? ["### " + copy.development, "", copy.count(releases), ""]
      : []),
  ];
}
