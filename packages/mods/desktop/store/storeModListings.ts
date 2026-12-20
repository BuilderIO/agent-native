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
    | "jsoncrack";
  readonly promoId: string;
  readonly name: string;
  readonly summary: string;
}

export function createStoreModListings(msg: (text: string) => string) {
  const nativeToolListings = [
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

  const immichModListings = [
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
        "Zoom into the same face in two photos at once and pick the better expression.",
      ),
    },
  ] as const;

  const staticEditorListings = [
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
      summary: msg("See linkStyle numbers and jump from an edge to its code."),
      search: "linkStyle edge numbers indices chain jump connector arrows",
    },
  ] as const;

  const localWebModListings: readonly LocalWebModListing[] = [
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
      summary: msg("Spot a risky action in your prompt before it runs."),
    },
    {
      id: "session-brief-export",
      appId: "openclaw",
      promoId: "openclaw-session-brief-export",
      name: msg("Copy a handoff"),
      summary: msg(
        "Take a clean summary of this session into another workspace.",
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
      summary: msg(
        "Review and create a linked memo for each Markdown heading.",
      ),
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
        "Fill common localhost ports (Vite, Next.js, Astro, Storybook) in one click without scanning.",
      ),
    },
    {
      id: "story-jump",
      appId: "storybook",
      promoId: "storybook-story-jump",
      name: msg("Quick Story Jump"),
      summary: msg(
        "Jump straight to any story from your local Storybook index directly from the top bar.",
      ),
    },
    {
      id: "viewport-bar",
      appId: "storybook",
      promoId: "storybook-viewport-bar",
      name: msg("Responsive Viewport Bar"),
      summary: msg("Check whether a story spills past the selected width."),
    },
    {
      id: "select-matching-paint",
      appId: "svgedit",
      promoId: "svgedit-select-matching-paint",
      name: msg("Select matching paint"),
      summary: msg(
        "Select unlocked visible shapes with the same solid fill or stroke without touching gradients or inherited styles.",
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
        "Right-click any rendered node to dim unreachable nodes without rewriting your DOT source. Press Escape to clear.",
      ),
    },
    {
      id: "shortest-route",
      appId: "graphviz",
      promoId: "graphviz-shortest-route",
      name: msg("Shortest route"),
      summary: msg(
        "Right-click a start node and pick a destination to highlight the fewest directed edges between them. Press Escape to clear.",
      ),
    },
    {
      id: "create-patch",
      appId: "jsoncrack",
      promoId: "jsoncrack-create-patch",
      name: msg("Create patch"),
      summary: msg(
        "Open Tools to generate and an RFC 6902 JSON Patch edit list against pasted JSON.",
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
  ];

  function hasLocalWebListings(id: string) {
    return localWebModListings.some((mod) => mod.appId === id);
  }

  const guestModListings = {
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

  return {
    nativeToolListings,
    immichModListings,
    staticEditorListings,
    localWebModListings,
    hasLocalWebListings,
    guestModListings,
  };
}
