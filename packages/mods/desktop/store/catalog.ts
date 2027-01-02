import {
  rankStore,
  relatedStoreMods,
  storeModProfileKey,
} from "./storeSearch.ts";
export interface StoreApp {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly tagline: string;
  readonly mods: readonly string[];
}

export const workspaceMeta: Readonly<
  Record<string, readonly [category: string, tagline: string]>
> = {
  "mail-2": [
    "Communication",
    "Fully customizable email that syncs with Gmail.",
  ],
  "calendar-2": [
    "Productivity",
    "Fully customizable calendar that syncs with Google Calendar.",
  ],
  clips: ["Communication", "Record your screen and share a walkthrough."],
  design: ["Design", "Build apps on an infinite canvas."],
};

export const workspaceMods: Readonly<Record<string, readonly string[]>> = {
  appflowy: [
    "Ask an assistant about selected text: Ask about a selection on a page.",
    "Agent mentions: Get answers beside your notes.",
    "Export Markdown: Keep headings, checklists, tables and code.",
  ],
  dbeaver: [
    "Ask an assistant about SQL: Ask about selected SQL in the editor.",
    "Query studio: See more of your SQL and results with fewer toolbar buttons and compact, striped rows.",
    "Compare results: Find added, removed and changed cells across two open SQL results.",
    "Copy Mermaid: Paste an editable database relationship diagram straight into a README.",
  ],
  "mail-2": [
    "Priority Inbox: See the conversations that need your attention first.",
    "Split Reading Pane: Keep your inbox list open on the left while reading an email.",
    "Docked Compose: Keep your inbox in view while writing a new message.",
    "Unanswered questions: Check every question in a message before you reply.",
  ],
  "calendar-2": [
    "Focus Blocks: Find two-hour openings and review a focus block before saving it.",
    "Pre-Meeting Briefs: Generate a private prep brief directly from a calendar event.",
    "Conflict Preview: See overlapping events and preview a new time before you save.",
  ],
  zed: [
    "Cursor mode: Style Zed in matte Cursor Dark Midnight and Light with VS Code and Cursor keybindings.",
    "Compare syntax: See the one expression that changed inside a file full of formatting edits.",
    "Open workspace: Open a VS Code workspace file in Zed.",
    "Ask from Zed: Save selected code with its file name and line number, so you can ask an assistant about it.",
  ],
  rscode: [
    "Pull Request Map: See every changed file as a treemap tile grouped by folder and zoom straight into its diff.",
    "Peel the Stack: Read a stack of commits or branches as one diff, then peel out any layer by itself.",
  ],
  ghostty: [
    "Suggest commands: natural-language-terminal opens AI chat for shell commands with ⌘I. ⌘K still clears the terminal.",
    "Fix errors: fix-this-error opens help for a selected error with ⇧⌘I.",
    "Toggle tabs: toggle-tabs switches between the two most recent tabs with ⌘B.",
    "Assistant scrollback & screen handoff: assistant-handoff binds Cmd+Shift+A and Cmd+Option+A to export terminal output for an assistant with an isolated handoff helper.",
  ],
  zen: [
    "Agent Split View: Open Zen beside your full Agent-Native chat window with one click.",
    "Ask across tabs: Choose pages and edit exactly what goes to your assistant.",
    "Site reading styles: Save a type size and contrast setting for one site.",
    "Archive idle tabs: Close duplicate and idle tabs in one pass and restore them later.",
    "Find a past visit: Search your history for one site within a date range, from the keyboard.",
    "Snooze tabs: Send a research tab away until tomorrow morning and have it reopen in its workspace.",
    "Link scrolling: Scroll two versions of a document together in split view.",
  ],
  brave: [
    "Compare selected tabs: Put the tabs you choose into one question, and check the sources and wording before you share it.",
  ],
  univer: [
    "Ask about selection: Ask your agent about the cells you selected. You see exactly what is shared before it is sent.",
  ],
  immich: [
    "Library shortcuts: Open Photos, Albums or Favorites with Alt + Shift + 1, 2 or 3.",
    "Selection focus: Dim unselected thumbnails while choosing photos.",
    "Blur thumbnails: Reveal a thumbnail by pointing at it or focusing it with the keyboard.",
  ],
  musescore: [
    "Find parallels: Step through parallel 5ths and octaves between two parts using native selection.",
    "Check page turns: Jump to part page breaks with too little rest to turn the page.",
  ],
  audacity: [
    "Detect plosives: Label the pops and thumps in a voice recording so you can fix each one.",
    "Tame sibilance: Soften harsh S and SH sounds in a voice recording.",
  ],
  kdenlive: [
    "Cut the pauses: Make a tighter copy of your timeline with the silent gaps removed.",
    "Make a vertical copy: Turn a wide project into a 9:16 copy you can still adjust clip by clip.",
  ],
  shotcut: [
    "Cut the pauses: Make a tighter copy of your timeline with the silent gaps removed.",
    "Make a vertical copy: Turn a wide project into a 9:16 copy you can still adjust clip by clip.",
  ],
  helio: [
    "Custom scale: Add a blues scale you can edit. Use this if you haven’t added custom scales yet.",
    "Arpeggio patterns: Try five arpeggio patterns on selected chords.",
  ],
};

export type BaseStoreApp = Omit<StoreApp, "mods">;

const toBaseApps = (
  rows: ReadonlyArray<readonly [string, string, string, string]>,
): readonly BaseStoreApp[] =>
  rows.map(([id, name, category, tagline]) => ({
    id,
    name,
    category,
    tagline,
  }));

// English copy for live non-ArtCraft Store listings. Gated/retired/bookmark-only apps stay excluded.
const curatedExtraApps = (t3Id: string, t3Name: string) =>
  toBaseApps([
    [
      t3Id,
      t3Name,
      "Developer tools",
      "Customize the code editor and agent workspace.",
    ],
    ["excalidraw", "Excalidraw", "Drawing", "Sketch diagrams and whiteboards."],
    [
      "zed",
      "Zed",
      "Developer tools",
      "Edit code in a native GPU-accelerated editor with an isolated profile.",
    ],
    [
      "ghostty",
      "Ghostty",
      "Developer tools",
      "Run a fast, GPU-accelerated macOS terminal with a native interface and an isolated Agent-Native config.",
    ],
    [
      "lapce",
      "Lapce",
      "Developer tools",
      "Write code in a native editor with built-in Vim controls and an isolated profile.",
    ],
    [
      "codeedit",
      "CodeEdit",
      "Developer tools",
      "Edit projects in a native Swift editor with an isolated profile.",
    ],
    [
      "rscode",
      "RSCode",
      "Developer tools",
      "Visual Studio Code, rebuilt in Rust, with your settings, shortcuts and extensions in an isolated profile.",
    ],
    [
      "drawio",
      "draw.io Desktop",
      "Design",
      "Draw flowcharts and diagrams offline. Import Visio (.vsdx) files on an Apple silicon Mac.",
    ],
    [
      "compositor",
      "Compositor",
      "Design",
      "Edit images on a zoomable canvas. Needs macOS 26 or later.",
    ],
    [
      "bruno",
      "Bruno",
      "Developer tools",
      "Test APIs and keep collections in local files alongside your code.",
    ],
    [
      "rustyfiles",
      "RustyFiles",
      "Productivity",
      "Browse and organize files in a native file manager. Needs macOS 26 or later.",
    ],
    [
      "zen",
      "Zen Browser",
      "Productivity",
      "Browse with workspaces and split views in a Firefox-based browser.",
    ],
    [
      "brave",
      "Brave Browser",
      "Productivity",
      "Block ads and trackers for faster, more private browsing.",
    ],
    [
      "openpencil",
      "OpenPencil",
      "Design",
      "Design screens and .fig files on a local canvas, refine components and export React code.",
    ],
    [
      "opendesign",
      "OpenDesign",
      "Design",
      "Explore a prototype, inspect its code and pin questions to individual elements.",
    ],
    [
      "openslide",
      "Open Slide",
      "Presentations",
      "Build interactive decks in React, refine individual slides and present from the same project.",
    ],
    [
      "presenton",
      "Presenton",
      "Presentations",
      "Edit slide content and layouts, then ask for feedback on a specific slide.",
    ],
    [
      "appflowy",
      "AppFlowy",
      "Documents",
      "Write and organize notes and docs on this Mac. No account needed.",
    ],
    [
      "dbeaver",
      "DBeaver",
      "Developer tools",
      "Browse and query databases, and ask an assistant about selected SQL.",
    ],
    [
      "hyperframes",
      "HyperFrames",
      "Video",
      "Edit video on a timeline and play it back on your device.",
    ],
    [
      "affine",
      "AFFiNE",
      "Productivity",
      "Write docs, sketch on whiteboards and keep databases in one local workspace.",
    ],
    [
      "actual-budget",
      "Actual Budget",
      "Finance",
      "Plan a monthly budget and track spending in local envelopes.",
    ],
    [
      "pireel",
      "Pireel",
      "Video",
      "Edit video on a timeline with captions and export an MP4 on your Mac. No hosted AI or transcription.",
    ],
    [
      "opendaw",
      "openDAW",
      "Music",
      "Compose, sequence and mix music in a free open-source multitrack digital audio workstation.",
    ],
    [
      "musescore",
      "MuseScore Studio",
      "Audio",
      "Write sheet music, arrange full scores and audition parts on an Apple silicon Mac.",
    ],
    [
      "anarlog",
      "Anarlog",
      "Audio",
      "Transcribe recordings with Apple Speech and summarize meetings with Apple Intelligence on macOS 26 or later.",
    ],
    [
      "hex",
      "Hex",
      "Audio",
      "Dictate offline on an Apple silicon Mac with macOS 15 or later.",
    ],
    [
      "meetily",
      "Meetily Community",
      "Audio",
      "Transcribe a meeting recording and request a local summary on an Apple silicon Mac.",
    ],
    [
      "openwhispr",
      "OpenWhispr",
      "Audio",
      "Dictate or transcribe audio files locally on an Apple silicon Mac.",
    ],
    [
      "helio",
      "Helio",
      "Audio",
      "Sketch melodies and arrange music in a piano roll sequencer on an Apple silicon Mac.",
    ],
    [
      "handy",
      "Handy",
      "Audio",
      "Dictate into any text field with speech recognition on your Mac.",
    ],
    [
      "audacity",
      "Audacity",
      "Audio",
      "Edit multitrack audio offline in an isolated workspace on an Apple silicon Mac.",
    ],
    [
      "kdenlive",
      "Kdenlive",
      "Video",
      "Edit video on a multitrack timeline on an Apple silicon Mac.",
    ],
    [
      "shotcut",
      "Shotcut",
      "Video",
      "Cut and mix video on a simple timeline on an Apple silicon Mac.",
    ],
    [
      "gimp",
      "GIMP",
      "Photography",
      "Retouch photos, paint with layers and build custom filters on your Mac.",
    ],
    [
      "inkscape",
      "Inkscape",
      "Design",
      "Draw logos, icons and multipage SVG illustrations on your Mac.",
    ],
    [
      "material-maker",
      "Material Maker",
      "3D",
      "Build procedural textures and 3D materials from connected blocks.",
    ],
    [
      "frescobaldi",
      "Frescobaldi",
      "Audio",
      "Write and preview LilyPond sheet music from plain text on your Mac.",
    ],
    [
      "libreoffice",
      "LibreOffice",
      "Documents",
      "Edit spreadsheets, documents and presentations locally on an Apple silicon Mac.",
    ],
    [
      "freecad",
      "FreeCAD",
      "Design",
      "Design parametric 3D mechanical parts, assemblies and technical drawings on an Apple silicon Mac.",
    ],
    [
      "thunderbird",
      "Thunderbird",
      "Communication",
      "Manage email, calendars, contacts and feeds in an isolated profile on your Mac.",
    ],
    [
      "zettlr",
      "Zettlr",
      "Documents",
      "Write Markdown notes, papers and long-form drafts with citations on an Apple silicon Mac.",
    ],
    [
      "mucommander",
      "muCommander",
      "Productivity",
      "Browse, compare and copy files across local folders, archives and servers in two panes.",
    ],
    [
      "firefox",
      "Firefox",
      "Browser",
      "Browse the web privately in a separate Firefox profile.",
    ],
    [
      "chartdb",
      "ChartDB",
      "Diagrams",
      "Design database diagrams from SQL and export schemas locally.",
    ],
    [
      "mazanoke",
      "MAZANOKE",
      "Photography",
      "Shrink and convert images offline right on your Mac.",
    ],
    [
      "jan",
      "Jan",
      "AI chat",
      "Chat with local AI models offline in a separate Jan profile.",
    ],
    [
      "emdash",
      "Emdash",
      "Developer tools",
      "Run coding agents in isolated Git worktrees on an Apple silicon Mac.",
    ],
    [
      "yogurt",
      "Yogurt",
      "Audio",
      "Record, transcribe and summarize meetings locally on Apple silicon.",
    ],
    [
      "opensky",
      "Opensky",
      "Productivity",
      "Control your Mac by voice or text with local or cloud AI models.",
    ],
    [
      "invokeai",
      "InvokeAI",
      "Design",
      "Generate and edit images locally on a layered canvas on Apple silicon.",
    ],
    [
      "cap",
      "Cap",
      "Video",
      "Record and edit screen walkthroughs locally on an Apple silicon Mac.",
    ],
    [
      "plannotator",
      "Plannotator",
      "Developer tools",
      "Review a local Markdown plan and copy your notes.",
    ],
    [
      "chrome-devtools",
      "Chrome DevTools",
      "Developer tools",
      "Inspect local web pages with Chromium DevTools in an isolated session.",
    ],
    [
      "storybook",
      "Storybook",
      "Developer tools",
      "Preview and verify isolated UI components from your running local Storybook.",
    ],
    [
      "posthog",
      "PostHog",
      "Analytics",
      "Explore product analytics and dashboards from your PostHog Cloud project.",
    ],
    [
      "opencode",
      "OpenCode",
      "Developer tools",
      "Connect your own AI provider and let OpenCode work on a local project.",
    ],
    [
      "super-productivity",
      "Super Productivity",
      "Productivity",
      "Plan tasks, block out time and track what you finish.",
    ],
    [
      "squoosh",
      "Squoosh",
      "Photography",
      "Compress images and compare quality side by side.",
    ],
    [
      "drawdb",
      "drawDB",
      "Developer tools",
      "Model database tables and generate SQL from a diagram.",
    ],
    [
      "mermaid",
      "Mermaid Live Editor",
      "Diagrams",
      "Turn text into flowcharts and sequence diagrams.",
    ],
    [
      "jsoncrack",
      "JSON Crack",
      "Data",
      "Explore JSON as an interactive graph.",
    ],
    [
      "stackedit",
      "StackEdit",
      "Writing",
      "Write Markdown with a live preview.",
    ],
    ["svgedit", "SVG-Edit", "Drawing", "Draw vector icons and edit SVG files."],
    [
      "jspaint",
      "JS Paint",
      "Drawing",
      "Paint with pixel brushes and a classic toolbox.",
    ],
    [
      "graphviz",
      "Graphviz Online",
      "Diagrams",
      "Render DOT graphs and export diagrams.",
    ],
  ]);

const localWebApps: readonly BaseStoreApp[] = toBaseApps([
  [
    "dbgate",
    "DbGate",
    "Developer tools",
    "Browse databases and run SQL in a private workspace on this Mac.",
  ],
  [
    "memos",
    "Memos",
    "Productivity",
    "Capture quick notes and thoughts in a private notebook on this Mac.",
  ],
  [
    "code-server",
    "VS Code (OSS)",
    "Developer tools",
    "Open-source VS Code editor powered by code-server, with a built-in terminal, Git and Open VSX extensions.",
  ],
  [
    "syncthing",
    "Syncthing",
    "Productivity",
    "Keep folders in step with your other devices, privately.",
  ],
  [
    "immich",
    "Immich",
    "Photography",
    "Keep a private photo and video library on x64 Linux with a running local Docker Engine and Docker Compose 2.23.1 or later.",
  ],
  [
    "openclaw",
    "OpenClaw",
    "Developer tools",
    "Run a private local OpenClaw agent workspace and Control UI on this Mac.",
  ],
  [
    "open-webui",
    "Open WebUI",
    "Productivity",
    "Chat with AI models you connect, in a private workspace on this Mac.",
  ],
  [
    "comfyui",
    "ComfyUI",
    "Design",
    "Build image workflows from nodes, running on this Mac.",
  ],
]);

const univerStoreApps: readonly BaseStoreApp[] = toBaseApps([
  [
    "univer",
    "Univer Sheets",
    "Spreadsheets",
    "Build spreadsheets that save on this Mac and ask your agent about selected cells.",
  ],
]);

type StoreMod = { id?: string; title: string; summary: string };
type CatalogEntry = BaseStoreApp & { mods: readonly StoreMod[] };

export function createStoreCatalog({
  liveArtcraftApps,
  liveWorkspaceApps,
  modsFor,
  t3Id,
  t3Name,
}: {
  liveArtcraftApps: readonly BaseStoreApp[];
  liveWorkspaceApps: readonly BaseStoreApp[];
  modsFor: (id: string) => StoreMod[];
  t3Id: string;
  t3Name: string;
}) {
  const dedupedBaseApps: BaseStoreApp[] = [];
  const seenIds = new Set<string>();
  for (const app of [
    ...liveArtcraftApps,
    ...curatedExtraApps(t3Id, t3Name),
    ...univerStoreApps,
    ...localWebApps,
    ...liveWorkspaceApps,
  ]) {
    if (seenIds.has(app.id)) continue;
    seenIds.add(app.id);
    dedupedBaseApps.push(app);
  }

  const storeSearchCatalog = dedupedBaseApps.map((app) => ({
    ...app,
    mods: modsFor(app.id),
  }));

  const listings = storeSearchCatalog.map(({ mods, ...app }) => {
    const listing: StoreApp = {
      ...app,
      mods: mods.map(({ title, summary }) => `${title}: ${summary}`),
    };
    return {
      listing,
      id: app.id,
      name: app.name,
      text: [
        app.id,
        app.tagline,
        app.category,
        ...listing.mods,
        ...mods.map((mod) => mod.id),
      ].join(" "),
      mods: mods.map((mod) => mod.title),
    };
  });

  function searchStoreApps(
    query: string | undefined,
    category: string | undefined,
  ) {
    const wanted = category?.trim().toLowerCase();
    const pool = wanted
      ? listings.filter(
          ({ listing }) => listing.category.toLowerCase() === wanted,
        )
      : listings;
    return rankStore(pool, query ?? "", (row) => row).map((row) => row.listing);
  }

  // Only fall back after an empty search. Keep the mod and its actual host together,
  // and show only the matching capability to the agent.
  function suggestStoreMods(
    query: string,
    category: string | undefined,
  ): StoreApp[] {
    const wanted = category?.trim().toLowerCase();
    const candidates = storeSearchCatalog.flatMap((app) =>
      wanted && app.category.toLowerCase() !== wanted
        ? []
        : app.mods.map((mod) => ({ app, mod })),
    );
    const matches = relatedStoreMods(candidates, query, ({ app, mod }) => ({
      name: mod.title,
      modFor: app.id,
      text: app.name + " " + mod.summary,
    }));
    const hosts = new Map<string, StoreApp>();
    for (const { app, mod } of matches) {
      const prior = hosts.get(app.id);
      hosts.set(app.id, {
        ...app,
        mods: [...(prior?.mods ?? []), mod.title + ": " + mod.summary],
      });
    }
    return [...hosts.values()];
  }

  return { storeSearchCatalog, searchStoreApps, suggestStoreMods };
}

export function storeProfileInputs(
  storeSearchCatalog: readonly CatalogEntry[],
) {
  const listings = Object.fromEntries(
    storeSearchCatalog.flatMap((app) => [
      [app.id, app.name + ": " + app.tagline],
      ...app.mods.map(({ title, summary }) => [
        storeModProfileKey(app.id, title),
        title + ": " + summary,
      ]),
    ]),
  );
  // These listings live in the desktop Mods tab without a corresponding chat listing.
  return {
    ...listings,
    "figcraft:Agent mentions for FigCraft": "Tag an agent in a canvas comment.",
    "photocraft:Agent mentions for PhotoCraft":
      "Tag an agent in a layer comment.",
    "t3:Simple Sidebar": "Single-line chats in the sidebar.",
    "t3:Browser Element Picker": "Select an element on a web page.",
    "t3:Inbox": "See pending agent requests.",
    "t3:New Chat in Last Project":
      "Remember your previous project for new chats.",
  };
}
