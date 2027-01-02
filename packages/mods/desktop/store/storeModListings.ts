import { msg } from "gt-i18n";

interface LocalWebModListing {
  readonly id: string;
  readonly appId:
    | "open-webui"
    | "openclaw"
    | "code-server"
    | "chrome-devtools"
    | "storybook"
    | "drawdb"
    | "stackedit"
    | "mermaid"
    | "comfyui"
    | "memos"
    | "plannotator"
    | "syncthing"
    | "immich"
    | "svgedit"
    | "graphviz"
    | "jsoncrack"
    | "dbgate";
  readonly promoId: string;
  readonly name: string;
  readonly summary: string;
}

export const anarlogToolListings = [
  {
    appId: "anarlog",
    id: "check-summary-details",
    name: msg("Check summary details"),
    summary: msg(
      "Compare names, dates and amounts with related lines from the transcript.",
    ),
  },
  {
    appId: "anarlog",
    id: "find-missed-notes",
    name: msg("Find missed notes"),
    summary: msg(
      "See which lines in your memo have little in common with the summary.",
    ),
  },
] as const;

export const hexToolListings = [
  {
    appId: "hex",
    id: "batch-transcription",
    name: msg("Batch transcription"),
    summary: msg(
      "Transcribe several recordings locally and save them together as one text file.",
    ),
  },
  {
    appId: "hex",
    id: "document-vocabulary",
    name: msg("Vocabulary from writing"),
    summary: msg(
      "Find names and acronyms in pasted text, then add the ones you choose to Hex.",
    ),
  },
] as const;

export const handyToolListings = [
  {
    appId: "handy",
    id: "spoken-formatting",
    name: msg("Spoken formatting"),
    summary: msg(
      "Turn spoken line and paragraph commands into breaks in selected Handy transcript text.",
    ),
  },
  {
    appId: "handy",
    id: "voice-snippets",
    name: msg("Voice snippets"),
    summary: msg(
      "Expand a selected phrase from a Handy transcript into reusable text for this session.",
    ),
  },
] as const;

export const meetilyToolListings = [
  {
    appId: "meetily",
    id: "correct-transcript",
    name: msg("Correct transcript"),
    summary: msg(
      "Fix one or all occurrences of a name in a local transcript copy.",
    ),
  },
  {
    appId: "meetily",
    id: "label-speakers",
    name: msg("Label speakers"),
    summary: msg(
      "Select one speaker’s words and add their name to a local transcript copy.",
    ),
  },
] as const;

export const openWhisprToolListings = [
  {
    appId: "openwhispr",
    id: "transcript-corrections",
    name: msg("Fix transcript terms"),
    summary: msg(
      "Correct repeated names and phrases in a TXT transcript and save a new copy.",
    ),
  },
  {
    appId: "openwhispr",
    id: "caption-check",
    name: msg("Check captions"),
    summary: msg(
      "Check captions and save WebVTT. SRT times can be inaccurate. The tool preserves them.",
    ),
  },
] as const;

// Kept for the settings and launch order of existing offline installations only.
export const bloodBrowserLayouts = [
  {
    appId: "blood-browser",
    id: "chrome",
    name: msg("Chrome-style tabs"),
    summary: msg(
      "Testing only. Reorder tabs and import sample Chrome bookmarks offline.",
    ),
  },
  {
    appId: "blood-browser",
    id: "arc-sidebar",
    name: msg("Arc-style sidebar"),
    summary: msg(
      "Testing only. Group tabs into spaces and compare pages offline.",
    ),
  },
] as const;

export const nativeToolListings = [
  ...anarlogToolListings,
  ...hexToolListings,
  ...handyToolListings,
  ...meetilyToolListings,
  ...openWhisprToolListings,
  {
    appId: "bruno",
    id: "check-import",
    name: msg("Check Postman import"),
    summary: msg(
      "Compare folders, methods and query names in Postman and Bruno JSON exports.",
    ),
  },
  {
    appId: "bruno",
    id: "compare-environments",
    name: msg("Compare environments"),
    summary: msg(
      "Find missing variables and changes to enabled or secret flags in two Bruno JSON exports. Values stay hidden.",
    ),
  },
  {
    appId: "lapce",
    id: "review-changes",
    name: msg("Review changes"),
    summary: msg(
      "Step through code changes from the menu bar and mark what you’ve checked.",
    ),
  },
  {
    appId: "codeedit",
    id: "review-changes",
    name: msg("Review changes"),
    summary: msg(
      "Step through code changes from the menu bar and mark what you’ve checked.",
    ),
  },
  {
    appId: "drawio",
    id: "loose-connectors",
    name: msg("Check loose connectors"),
    summary: msg(
      "Find loose ends near shapes in a saved diagram from the menu bar.",
    ),
  },
  {
    appId: "drawio",
    id: "compare-revisions",
    name: msg("Compare revisions"),
    summary: msg(
      "Review label and connection changes between two saved diagrams from the menu bar.",
    ),
  },
  {
    appId: "compositor",
    id: "compare-edits",
    name: msg("Compare edits"),
    summary: msg(
      "Drag a divider across two saved projects or images from the menu bar.",
    ),
  },
  {
    appId: "rustyfiles",
    id: "compare-folders",
    name: msg("Compare folders"),
    summary: msg(
      "Find missing and changed files in two folders from the menu bar.",
    ),
  },
] as const;

export const immichModListings = [
  {
    id: "rank-sharpness",
    appId: "immich",
    promoId: "immich-rank-sharpness",
    name: msg("Rank sharpness"),
    summary: msg(
      "See which near-duplicate has the clearest detail before choosing what to keep.",
    ),
  },
  {
    id: "compare-details",
    appId: "immich",
    promoId: "immich-compare-details",
    name: msg("Compare details"),
    summary: msg(
      "Zoom and pan two photos together to compare the same spot side by side.",
    ),
  },
] as const;

export const staticEditorListings = [
  {
    id: "copy-join",
    appId: "drawdb",
    promoId: "drawdb-copy-join",
    name: msg("Copy join"),
    summary: msg("Copy the shortest SQL join between two tables."),
    search: "sql join query foreign key shortest path related tables",
  },
  {
    id: "find-unindexed-keys",
    appId: "drawdb",
    promoId: "drawdb-find-unindexed-keys",
    name: msg("Find unindexed keys"),
    summary: msg("Find foreign keys without a matching index."),
    search:
      "missing index composite foreign key leading column database performance",
  },
  {
    id: "paste-table",
    appId: "stackedit",
    promoId: "stackedit-paste-table",
    name: msg("Paste table"),
    summary: msg(
      "Paste a range of spreadsheet cells into the editor to make a Markdown table.",
    ),
    search: "excel tsv spreadsheet google sheets rows columns markdown table",
  },
  {
    id: "check-anchors",
    appId: "stackedit",
    promoId: "stackedit-check-anchors",
    name: msg("Check anchors"),
    summary: msg(
      "Right-click a heading link in the preview to find broken links and jump to their Markdown.",
    ),
    search: "broken links markdown headings anchors jump",
  },
  {
    id: "rename-node",
    appId: "mermaid",
    promoId: "mermaid-rename-node",
    name: msg("Preview rename"),
    summary: msg("See every affected line before renaming a node ID."),
    search: "preview rename node id flowchart references keep labels",
  },
  {
    id: "number-edges",
    appId: "mermaid",
    promoId: "mermaid-number-edges",
    name: msg("Number edges"),
    summary: msg(
      "Click the number beside a flowchart arrow to jump to its line of code.",
    ),
    search: "linkStyle edge numbers indices chain jump connector arrows",
  },
] as const;

export const localWebModListings: readonly LocalWebModListing[] = [
  ...immichModListings,
  ...staticEditorListings,
  {
    id: "compare-answers",
    appId: "open-webui",
    promoId: "open-webui-compare-answers",
    name: msg("Compare answers"),
    summary: msg(
      "See which words or lines changed between two replies to the same prompt.",
    ),
  },
  {
    id: "collect-code",
    appId: "open-webui",
    promoId: "open-webui-collect-code",
    name: msg("Collect code"),
    summary: msg(
      "Download every code block in a reply as one Markdown file, in order.",
    ),
  },
  {
    id: "prompt-preflight",
    appId: "openclaw",
    promoId: "openclaw-prompt-preflight",
    name: msg("Check before sending"),
    summary: msg(
      "Review warnings about risky commands in your prompt before you send it.",
    ),
  },
  {
    id: "session-brief-export",
    appId: "openclaw",
    promoId: "openclaw-session-brief-export",
    name: msg("Copy a handoff"),
    summary: msg(
      "Copy excerpts from your first request and latest messages into an editable handoff.",
    ),
  },
  {
    id: "route-comments",
    appId: "code-server",
    promoId: "code-server-route-comments",
    name: msg("Route comments"),
    summary: msg(
      "Turn a // @Claude or // @ChatGPT review note into a targeted edit you can inspect before applying.",
    ),
  },
  {
    id: "ask-selection",
    appId: "code-server",
    promoId: "code-server-ask-selection",
    name: msg("Ask about selected code"),
    summary: msg(
      "Copy selected code and its file name for chat from the context menu or Command Palette.",
    ),
  },
  {
    id: "modern-workbench",
    appId: "code-server",
    promoId: "code-server-modern-workbench",
    name: msg("Modern Workbench"),
    summary: msg(
      "Move the toolbar above the sidebar and press Cmd+K on selected code to ask an agent.",
    ),
  },
  {
    id: "vertical-tabs",
    appId: "code-server",
    promoId: "code-server-vertical-tabs",
    name: msg("Vertical Tabs"),
    summary: msg(
      "Search open files by editor group in a sidebar you can toggle with Option+Shift+V.",
    ),
  },
  {
    id: "check-overlaps",
    appId: "plannotator",
    promoId: "plannotator-check-overlaps",
    name: msg("Check overlaps"),
    summary: msg(
      "Jump between edits that touch the same words before you send feedback.",
    ),
  },
  {
    id: "check-anchors",
    appId: "plannotator",
    promoId: "plannotator-check-anchors",
    name: msg("Check anchors"),
    summary: msg(
      "Jump from a link that goes nowhere to its place in the Markdown.",
    ),
  },
  {
    id: "test-ignores",
    appId: "syncthing",
    promoId: "syncthing-test-ignores",
    name: msg("Test ignores"),
    summary: msg(
      "Paste relative paths in Ignore Patterns to see the first matching rule before saving.",
    ),
  },
  {
    id: "sync-help",
    appId: "syncthing",
    promoId: "syncthing-sync-help",
    name: msg("Copy a sync report"),
    summary: msg(
      "Open Help to check exactly what you’ll copy. Folder names, paths and device IDs stay private.",
    ),
  },
  {
    id: "split-headings",
    appId: "memos",
    promoId: "memos-split-headings",
    name: msg("Split headings"),
    summary: msg("Review and create a linked memo for each Markdown heading."),
  },
  {
    id: "carry-unfinished",
    appId: "memos",
    promoId: "memos-carry-unfinished",
    name: msg("Carry unfinished"),
    summary: msg(
      "Copy unchecked tasks into a new memo linked to the original.",
    ),
  },
  {
    id: "compare-workflows",
    appId: "comfyui",
    promoId: "comfyui-compare-workflows",
    name: msg("Compare workflows"),
    summary: msg(
      "Open Workflow to compare seeds, steps, samplers and links with another JSON file.",
    ),
  },
  {
    id: "trace-inputs",
    appId: "comfyui",
    promoId: "comfyui-trace-inputs",
    name: msg("Trace inputs"),
    summary: msg(
      "Right-click a node to select all the nodes that feed into it.",
    ),
  },
  {
    id: "responsive-bar",
    appId: "chrome-devtools",
    promoId: "chrome-devtools-responsive-bar",
    name: msg("Responsive Viewport Bar"),
    summary: msg(
      "Find elements that push a local page past the edge of the viewport.",
    ),
  },
  {
    id: "quick-ports",
    appId: "chrome-devtools",
    promoId: "chrome-devtools-quick-ports",
    name: msg("Quick Dev Server Presets"),
    summary: msg(
      "Fill in the localhost address for Vite, Next.js, Astro or Storybook in one click. It doesn’t scan your ports.",
    ),
  },
  {
    id: "story-jump",
    appId: "storybook",
    promoId: "storybook-story-jump",
    name: msg("Quick Story Jump"),
    summary: msg(
      "Pick any story from the top bar to open it in your local Storybook.",
    ),
  },
  {
    id: "viewport-bar",
    appId: "storybook",
    promoId: "storybook-viewport-bar",
    name: msg("Responsive Viewport Bar"),
    summary: msg(
      "Check whether a story fits on mobile, tablet and full-width screens.",
    ),
  },
  {
    id: "select-matching-paint",
    appId: "svgedit",
    promoId: "svgedit-select-matching-paint",
    name: msg("Select matching paint"),
    summary: msg(
      "Select visible, unlocked shapes with the same fill or outline color.",
    ),
  },
  {
    id: "merge-shades",
    appId: "svgedit",
    promoId: "svgedit-merge-shades",
    name: msg("Merge shades"),
    summary: msg(
      "Preview similar fills on the canvas, then merge them in one undoable step.",
    ),
  },
  {
    id: "trace-branch",
    appId: "graphviz",
    promoId: "graphviz-trace-branch",
    name: msg("Trace branch"),
    summary: msg(
      "See which nodes a chosen node can never reach, without rewriting your DOT source.",
    ),
  },
  {
    id: "shortest-route",
    appId: "graphviz",
    promoId: "graphviz-shortest-route",
    name: msg("Shortest route"),
    summary: msg("See the route with the fewest edges between two nodes."),
  },
  {
    id: "create-patch",
    appId: "jsoncrack",
    promoId: "jsoncrack-create-patch",
    name: msg("Create patch"),
    summary: msg(
      "Compare two versions of your JSON and copy or download the changes as a patch.",
    ),
  },
  {
    id: "find-outliers",
    appId: "jsoncrack",
    promoId: "jsoncrack-find-outliers",
    name: msg("Find outliers"),
    summary: msg(
      "Right-click an array to jump to objects with missing keys or inconsistent value types. Press Escape to clear.",
    ),
  },
  {
    id: "confirm-writes",
    appId: "dbgate",
    promoId: "dbgate-confirm-writes",
    name: msg("Confirm before writes"),
    summary: msg(
      "Ask before DROP, TRUNCATE, or an UPDATE or DELETE without WHERE runs from a query.",
    ),
  },
  {
    id: "explain-plan",
    appId: "dbgate",
    promoId: "dbgate-explain-plan",
    name: msg("Explain plan"),
    summary: msg(
      "See whether a query scans a table or uses an index before you run it.",
    ),
  },
];

export function hasLocalWebListings(id: string) {
  return localWebModListings.some((mod) => mod.appId === id);
}

export const guestModListings = {
  "clips-copy-chapters": {
    name: msg("Copy chapters"),
    summary: msg("Preview and copy edited chapters as YouTube timestamps."),
  },
  "clips-loop-selection": {
    name: msg("Loop selection"),
    summary: msg(
      "Replay a selected transcript passage until you press Escape.",
    ),
  },
  "design-stress-text": {
    name: msg("Stress text"),
    summary: msg("Expand labels by 35% without changing the design."),
  },
  "design-check-tap-zones": {
    name: msg("Check tap zones"),
    summary: msg("Highlight small or overlapping touch targets."),
  },
} as const;
