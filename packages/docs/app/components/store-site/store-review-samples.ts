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
  t3: ["windows-linux", "comment-lines", "shared-chat"],
  "code-server": ["terminal", "extensions", "containers"],
  zed: ["git", "debugging", "notebooks"],
  ghostty: ["split-panes", "search-output", "windows"],
  opencode: ["skills", "helper-agents", "scheduled-cloud"],
  openclaw: ["skills", "mcp", "schedules"],
  musescore: ["midi-entry", "pdf-parts", "sib-files"],
  audacity: ["recording", "wav-mix", "macros"],
  hyperframes: ["titles", "mattes", "mp4"],
  kdenlive: ["trims", "multicam", "captions"],
  filmcraft: ["trims", "multicam", "captions"],
  soundcraft: ["fades", "wav-mix", "mp3"],
  effectcraft: ["open-aep", "mattes", "mp4"],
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
    "photos in a mixed batch on a 16 GB Mac",
    7,
    7,
    "Opened at full size from the ZIP",
    "Didn’t open at full size",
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
// Short paraphrases of the reports in each review. The full review links to the sources.
const feedback: Partial<Record<string, string>> = {
  figcraft:
    "Designers like turning brand guidelines into reusable layouts with AI. Sharing those designs online can fail.",
  photocraft:
    "Photoshop users find the controls familiar, but report lag and uneven curves when drawing with a brush.",
  vectorcraft:
    "Early users like the familiar Illustrator controls. Some report missed pen strokes.",
  immich:
    "The appeal is backing up photos at home. Sharing them by public link and keeping the server up to date can be tricky.",
  openpencil:
    "OpenPencil covers everyday Figma work for some designers, but sketching can feel sluggish.",
  lightcraft:
    "Lightroom users say the color controls feel familiar. Masking draws criticism.",
  comfyui:
    "Users like reusing workflows. Some find it hard to choose a model their computer can run.",
  squoosh:
    "Smaller JPEGs with little visible change are a draw. Some worry about ongoing maintenance.",
  solidcraft:
    "Users like turning sketches into printable parts. Bugs and slowdowns can interrupt the work.",
  svgedit:
    "Older reviews describe a handy tool for occasional drawings with awkward controls.",
  compositor:
    "Early reviews praise quick responses to feature requests. Compatibility reports flag trouble launching on macOS 15.",
  "code-server":
    "Users like coding in a browser on a modest tablet. Some proprietary extensions are hard to use there.",
  zed: "Users like searching and replacing text across files, though TypeScript checks can be slow.",
  ghostty:
    "Users like the uncluttered terminal. Linux reports include crashes.",
  opencode:
    "Local models are a draw, but starting OpenCode can overwhelm a small server.",
  openclaw:
    "People use it for daily planning, but model costs can add up quickly. The Agent-Native edition disables WhatsApp.",
  musescore:
    "Composers like hearing notes as they write. Having to fill each bar exactly can get in the way of trying ideas.",
  hyperframes:
    "Users like getting a first draft of a demo quickly. Editing the timeline can feel slow on Linux.",
  kdenlive:
    "Editors like having more tools than iMovie offers. Some report choppy previews after adding effects.",
  filmcraft:
    "Premiere users say the layout feels familiar. Some editors had trouble reconnecting missing footage.",
  effectcraft:
    "Support for older Macs is a draw. Video memory use can climb as each frame renders.",
  appflowy:
    "Users like planning projects in lists. Some people couldn't open the app after an update. Keep copies of anything important.",
  wordcraft:
    "Reports on stability are mixed. Changing a heading on a Mac has triggered a crash.",
  gridcraft:
    "Users say everyday sheets feel responsive, though selecting cells in a large workbook can lag.",
  stackedit:
    "Writers like the simple Markdown editor and live preview. Editing on a phone can be unreliable.",
  dbeaver:
    "Users like connecting to different databases and local files. Finding data in the crowded sidebar can take too many clicks.",
  posthog:
    "Users like building dashboards by asking questions. Queries can be slow.",
  zen: "The sidebar and workspaces appeal to people switching from Arc. High memory use and slowdowns also come up.",
  brave:
    "People like blocking ads without extra setup. Some sites ask for more checks to prove you’re human.",
  syncthing:
    "Users like syncing folders directly between computers. Conflicting edits can leave extra copies to sort out.",
  "open-webui":
    "Running your own chat server gets praise for easy upkeep. Large Docker downloads make setup heavier.",
  "super-productivity":
    "People like planning their day and tracking time in one app. Minimizing the app in focus mode has triggered a crash.",
};
const advice: Partial<Record<string, string>> = {
  t3: "You can reply from your phone, but the computer running your agents has to stay awake.",
  excalidraw:
    "Turn a Mermaid flowchart into shapes your team can edit together. The free editor keeps one drawing in the browser at a time.",
  graphviz:
    "Compare several layouts from the same list of connections. You can’t drag a label away from a crowded line.",
  mermaid:
    "Write the steps in order and Mermaid draws the arrows. A shared link shows a snapshot, so later edits need a new link.",
  rustyfiles:
    "Browse a ZIP in one pane and its destination in the other. A ZIP we created in RustyFiles left out a linked file.",
  mail: "Switch between Gmail accounts and reply beside the thread. Opening your mail needs an internet connection.",
  opendaw:
    "Build a beat with the included instruments. Microphone recording works on the website, but the installed edition couldn’t hear our mic.",
  helio:
    "Write a melody over a bass line and hear the two together. Recording a voice or guitar takes a separate app.",
  designcraft:
    "Try reopening old InDesign layouts. Check headings carefully if the original fonts are missing.",
  cadcraft:
    "The web editor kept hatches editable in our DXF. It couldn’t open our DWG files.",
  texturecraft:
    "Paint directly on a 3D model, though pen pressure needs the separate desktop app. Don’t count on importing SBSAR materials.",
  audacity:
    "Reduce steady fan noise in a recording. Version 4 lacks macros for processing files in batches.",
  soundcraft:
    "Mix voices separately. On Mac, a sample rate mismatch cut a long recording short.",
  memos:
    "Keep recipes and checklists together. Check that others can tick off items before relying on a shared list.",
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
  t3: "People like seeing which chats need attention and checking in from a phone. Some find the workflow awkward or miss Claude Code Desktop features.",
  designcraft:
    "Fillable PDF forms are a draw. Adding pictures and text can make the editor freeze.",
  cadcraft:
    "Drawing with an AI assistant gets praise. Switching layouts in AutoCAD can be difficult after moving a drawing over.",
  texturecraft:
    "Early reports flag trouble starting on Windows and controlling the brush with a pen.",
  audacity:
    "People like how quickly they can trim a recording, but some have lost recordings.",
  univer:
    "Users say the spreadsheet engine is powerful, but the documentation can be hard to follow.",
  deckcraft:
    "Users say DeckCraft runs well on modest laptops. A concern for presenters is that private notes can appear on the shared screen.",
  openslide:
    "Users like how exported slides look, but tables can be hard to edit in PowerPoint.",
  pdfcraft:
    "Users like replacing an Acrobat subscription. Complaints include blurry text and trouble printing.",
  drawdb:
    "SQLite imports can bring over tables but leave out views. Large diagrams can also be hard to navigate.",
  mailcraft:
    "Workplace policies can block Microsoft 365 sign-in. Most reports come from people who ran into problems, so they don’t tell us how often this happens.",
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
  const note = reviewNote(review);
  if (!chart && !note) return;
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
    text &&
    note &&
    (review.reports?.some((item) => item.name === review.name) ||
      feedbackFor(undefined, review.name))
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
  users: "Read more from users",
  readMore: "Read more",
  feedback: "What users say",
  results: "See file results",
};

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
  { apps, features, count, chart, note, userNote, editionNote }: ReviewSample,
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
  ];
}
