import enUS from "../../i18n/en-US";
import type { Listing } from "./store-listing-copy";

export const listings: Readonly<Record<string, Listing | undefined>> = {
  hex: {
    alternative: "Wispr Flow",
    overview: enUS.store.listing.hex.overview,
    features: Object.values(enUS.store.listing.hex.features),
  },
  handy: {
    alternative: "Wispr Flow",
    overview: enUS.store.listing.handy.overview,
    features: Object.values(enUS.store.listing.handy.features),
  },
  anarlog: {
    alternative: "Granola",
    overview:
      "Record without an account on an Apple silicon Mac with macOS 26 or later. Get installs Anarlog 2.0.23.\n\nTo finish setup, allow microphone access for your voice, system audio for other speakers and Accessibility for meeting controls and visible chat. If setup stalls, quit Anarlog and reopen it.\n\nOn our Mac, Apple Speech required a download. We couldn’t verify transcription.\n\nAnarlog 2.0.23 installed through Get blocks connections to local model servers such as Ollama and LM Studio. We couldn’t generate a local summary. The developer’s version offers summaries with Pro or your own API key. Dictation in other apps requires Pro.",
    features: [
      "Type notes as you record",
      "Reopen a saved recording",
      "Import a transcript",
    ],
  },
  yogurt: {
    alternative: "Granola",
    overview: enUS.store.listing.yogurt.overview,
    features: Object.values(enUS.store.listing.yogurt.features),
  },
  meetily: {
    alternative: "Granola",
    overview: enUS.store.listing.meetily.overview,
    features: Object.values(enUS.store.listing.meetily.features),
  },
  openwhispr: {
    alternative: "Wispr Flow",
    overview: enUS.store.listing.openwhispr.overview,
    features: Object.values(enUS.store.listing.openwhispr.features),
  },
  opendesign: {
    overview: enUS.store.listing.opendesign.overview,
    features: Object.values(enUS.store.listing.opendesign.features),
  },
  pireel: {
    overview: enUS.store.listing.pireel.overview,
    features: Object.values(enUS.store.listing.pireel.features),
  },
  presenton: {
    overview: enUS.store.listing.presenton.overview,
    features: Object.values(enUS.store.listing.presenton.features),
  },
  kdenlive: {
    alternative: "Premiere Pro",
    overview: "Edit video on a multitrack timeline on an Apple silicon Mac.",
    features: [
      "Cut video across tracks",
      "Mix dialogue and music",
      "Add subtitles",
    ],
  },
  audacity: {
    alternative: "Adobe Audition",
    overview:
      "Record and edit multitrack audio offline on an Apple silicon Mac. This edition keeps external plug-ins and cloud sharing off.",
    features: [
      "Record several tracks",
      "Trim clips in the waveform",
      "Apply built-in effects",
    ],
  },
  "chrome-devtools": {
    overview:
      "Inspect a local page beside Chromium DevTools in a separate session. Your personal browser profile stays separate.",
    features: [
      "Inspect elements and computed styles",
      "Read console messages and network requests",
      "Check responsive layouts at preset widths",
    ],
  },
  codeedit: {
    alternative: "Visual Studio Code",
    overview:
      "Edit a project in a native Swift editor on an Apple silicon Mac. Other copies of CodeEdit can share recent projects and some macOS preferences.",
    features: [
      "Navigate a project tree",
      "Compare files in split editors",
      "Run commands in the integrated terminal",
    ],
  },
  rscode: {
    overview:
      "Use your VS Code settings, shortcuts and extensions in a native Rust editor on an Apple silicon Mac with macOS 13 or later, inside an isolated Agent-Native profile.",
    features: [
      "Run unmodified VS Code extensions from Open VSX",
      "Edit settings and keybindings live with an isolated profile",
      "Install Pull Request Map and Peel the Stack directly from Apps & Mods",
    ],
  },
  compositor: {
    alternative: "Adobe Photoshop",
    overview:
      "Make layered posters and covers on a zoomable canvas on an Apple silicon Mac with macOS 26 or later. Recent files can appear in other copies of Compositor.",
    features: [
      "Hide part of a layer with a mask",
      "Zoom in close and find your place with the Navigator",
      "Export a PNG to share",
    ],
  },
  helio: {
    alternative: "Ableton Live",
    overview:
      "Sketch melodies and arrange MIDI parts in a piano roll on an Apple silicon Mac. Follow scale highlights as you write.",
    features: [
      "Arrange multiple MIDI tracks",
      "Choose a scale for your melody",
      "Revisit earlier versions of a composition",
    ],
  },
  immich: {
    alternative: "Google Photos",
    overview:
      "Organize photos and videos on one Linux computer with Docker and a 64-bit Intel or AMD processor. Choose the full server version for phone backups.",
    features: [
      "Browse photos on a timeline",
      "Group photos into albums",
      "Mark favorites for easy access",
    ],
  },
  lapce: {
    alternative: "Visual Studio Code",
    overview:
      "Write code in a Rust editor with language server support on an Apple silicon Mac. Turn on Vim controls to navigate without leaving the keyboard.",
    features: [
      "Navigate files in a workspace",
      "Edit with Vim keybindings",
      "Highlight matching brackets",
    ],
  },
  musescore: {
    alternative: "Sibelius",
    overview:
      "Write sheet music and listen to the result on an Apple silicon Mac. Start a score for a single instrument or arrange parts for an ensemble.",
    features: [
      "Choose instruments for a score",
      "Write lead sheets and guitar tablature",
      "Play back parts while editing",
    ],
  },
  opendaw: {
    alternative: "Ableton Live",
    overview:
      "Arrange audio and MIDI in a multitrack studio. This first build is for developers who already have Node.js and a nightly Rust toolchain set up to build it.",
    features: [
      "Edit melodies in the piano roll",
      "Mix tracks with synthesizers and samplers",
      "Trim quiet passages with Strip silence",
    ],
  },
  drawio: {
    alternative: "Lucidchart",
    leadWithSummary: true,
    overview:
      "Draw flowcharts and network diagrams offline on an Apple silicon Mac running macOS 13 or later. Diagrams stay in files on your Mac.",
    features: Object.values(enUS.store.listing.drawio.features),
  },
  rustyfiles: {
    alternative: "Finder",
    overview:
      "Browse files in tiles or lists on an Apple silicon Mac running macOS 26 or later. Nearby sharing and automatic organization are off.",
    features: [
      "Jump between folders using the path bar",
      "Browse photos and videos as tiles",
      "Use a solid window for higher contrast",
    ],
  },
  storybook: {
    overview:
      "Open a running local Storybook beside your coding agent. Enter the local address to inspect your component stories in an isolated tab.",
    features: [
      "Browse stories for individual components",
      "Change props using interactive controls",
      "Check components at different viewport widths",
    ],
  },
  design: {
    alternative: "Figma",
    overview:
      "Agent-Native Design is an open-source alternative to Figma for building apps on an infinite canvas. Start from a prompt, a visual reference or an HTML page, then compare ideas side by side before you commit to one.",
    features: [
      "Build apps on an infinite canvas",
      "Start from a prompt, a reference or an HTML page",
      "Compare design ideas side by side",
      "Refine your app on the canvas or in chat",
      "Ask your agent to change any part of the editor",
    ],
  },
  clips: {
    alternative: "Loom",
    overview:
      "Agent-Native Clips is an open-source alternative to Loom for recording walkthroughs, demos and feedback. Explain something on screen once, then send teammates a link they can watch whenever it suits them.",
    features: [
      "Record your screen while you explain",
      "Share a clip as a link teammates can watch",
      "Search the transcript to find a moment",
      "Skip to the part you need without replaying",
      "Ask your agent to customize how Clips works",
    ],
  },
  mail: {
    alternative: "Superhuman",
    overview:
      "Agent-Native Mail is a free alternative to Superhuman for reading conversations, replying and following up. Messages that need attention come to the front, so a busy inbox gets easier to clear.",
    features: [
      "Read conversations with replies kept beside their history",
      "Bring messages that need attention to the front",
      "Work through a queue using the keyboard",
      "Jump straight to a particular conversation",
      "Reply with the full history in view",
    ],
  },
  calendar: {
    alternative: "Google Calendar",
    overview:
      "Agent-Native Calendar is a free alternative to Google Calendar for planning your week and sharing your availability. See how meetings fit together, then let guests pick a slot from your bookable hours.",
    features: [
      "See your schedule and invitations in one place",
      "Find time that works with colleagues",
      "Let guests choose from your bookable hours",
      "Connect Google Calendar to keep changes in sync",
      "Review how your week fits together",
    ],
  },
  appflowy: {
    alternative: "Notion",
    overview:
      "AppFlowy is a free, open-source workspace for people who want Notion-style pages and project boards on their own computer. You can start without an account or a server.",
    features: [
      "Write notes and documents on your Mac",
      "Organize information in databases",
      "Work without an account or server",
      "Keep your content private on your computer",
      "Build a private edition from open-source code",
    ],
  },
  memos: {
    alternative: "Apple Notes",
    overview:
      "Memos is a free, open-source notebook for quick notes, checklists and photos. Tags and search suit personal collections, while Apple Notes is a better fit for shared lists.",
    features: [
      "Capture a note in a line or two",
      "Tag notes with #topics",
      "Attach images and files to a note",
      "Find any note again with search",
      "Keep notes in a private local database",
    ],
  },
  "open-webui": {
    alternative: "ChatGPT",
    overview:
      "Open WebUI lets you chat with a model on your Mac or connect to a provider. If you use a remote model, your messages go to that provider. Its code is public, but a group of more than 50 people in any 30-day period has to keep its name and logo unless it gets written permission or buys a license.",
    features: [
      "Chat with a model you run yourself",
      "Connect a provider you already use",
      "Keep conversations in a private local database",
      "Save prompts and notes for later",
    ],
  },
  zen: {
    alternative: "Arc",
    overview:
      "Zen Browser is a free, open-source alternative to Arc built on Firefox. Keep a separate workspace for each project, and open a reference beside your draft without losing your place.",
    features: [
      "Keep a workspace for each project",
      "Open a reference beside your draft in Split View",
      "Peek at a link with Glance",
      "Browse with a Firefox-based engine",
      "Move between projects in one browser",
    ],
  },
  syncthing: {
    alternative: "Dropbox",
    overview:
      "Syncthing is a free, open-source alternative to Dropbox that keeps folders in step between your own devices. There is no cloud in the middle, and nothing is shared until you add a folder and a device yourself.",
    features: [
      "Sync folders directly between your own devices",
      "Share nothing until you add a device",
      "Skip the cloud and keep files on your machines",
      "Choose exactly which folders to sync",
      "Keep each Mac’s settings in its own app folder",
    ],
  },
  openslide: {
    alternative: "Pitch",
    overview:
      "Open Slide is a free, open-source presentation editor for new talks. Edit on the canvas here, or use the terminal edition to draft slides with a coding agent.",
    features: [
      "Arrange text and shapes on a slide",
      "Edit slides directly on the canvas",
      "Rearrange the story of your deck",
      "Add speaker notes to any slide",
      "Step through your deck in presentation mode",
    ],
  },
  "super-productivity": {
    alternative: "Todoist",
    overview:
      "Super Productivity is a free, open-source alternative to Todoist that combines a to-do list, time tracker and daily planner. Your tasks stay in local browser storage, and no account is required.",
    features: [
      "Organize tasks across projects",
      "Track the time you spend on each task",
      "Block out your day with a planner",
      "Keep tasks in local storage with no account",
      "Pin three priorities or reschedule overdue tasks",
    ],
  },
  "actual-budget": {
    overview:
      "Plan each month in a budget that stays on your computer. Import a YNAB file or start fresh. This edition works without an account and blocks bank connections and sync.",
    features: [
      "Plan each month with envelope budgeting",
      "Import a budget from YNAB",
      "See where your money goes in reports",
      "Schedule bills and other regular payments",
    ],
  },
  stackedit: {
    alternative: "Typora",
    overview:
      "StackEdit is a free, open-source alternative to Typora for writing in Markdown in your browser. Draft an article, README or set of notes while the formatted page appears right beside your text.",
    features: [
      "Write in Markdown with headings, links and lists",
      "Preview the formatted page beside your draft",
      "Draft articles, READMEs and notes in the browser",
    ],
  },
  brave: {
    alternative: "Google Chrome",
    overview:
      "Brave Browser is a free, open-source alternative to Google Chrome that blocks ads and trackers by default. Pages load without the clutter, and you can adjust protection for any individual site.",
    features: [
      "Import bookmarks from Chrome",
      "Choose which sites can use third-party cookies",
      "Ask Leo to summarize a long article",
      "Browse the web with a Chromium-based engine",
    ],
  },
  readest: {
    alternative: "Kindle",
    overview:
      "Readest is a free, open-source alternative to Kindle for reading books from your own device. Adjust the reading view to suit you, then follow the table of contents and keep notes as you go.",
    features: [
      "Open a book from your device",
      "Adjust the reading view to suit you",
      "Follow the table of contents",
      "Mark a passage as you read",
      "Revisit your notes and highlights",
    ],
  },
  pdfcraft: {
    alternative: "Adobe Acrobat",
    overview:
      "PdfCraft is a free, open-source PDF editor for reviewing drafts and combining files. Use another tool to remove sensitive information because text can remain hidden in the file.",
    features: [
      "Read and review PDF documents",
      "Mark up a draft with comments",
      "Collect feedback beside the relevant passages",
      "Combine several documents into one packet",
      "Rotate sideways pages and delete blanks",
    ],
  },
  notecraft: {
    alternative: "Microsoft OneNote",
    overview:
      "NoteCraft is a free, open-source notebook for combining typed notes and sketches. Its movable text boxes feel familiar after OneNote, but keep a backup because notebook export can fail.",
    features: [
      "Keep notes, sketches and references on one page",
      "Place a diagram beside meeting notes",
      "Tag a paragraph or add a to-do",
    ],
  },
  wordcraft: {
    alternative: "Microsoft Word",
    overview:
      "WordCraft is a free, open-source word processor for solo writers who want Word’s familiar ribbon and tracked changes. You’ll need to exchange drafts to work with someone else.",
    features: [
      "Write letters, essays and reports",
      "Organize a draft into sections",
      "Work through revisions with tracked changes",
      "Use familiar ribbon controls",
      "Open and continue Word documents",
    ],
  },
  gridcraft: {
    alternative: "Microsoft Excel",
    overview:
      "GridCraft is a free, open-source spreadsheet editor for personal budgets and sales reports. It opens Excel workbooks with familiar tools for formulas and charts, but it can’t run Excel macros.",
    features: [
      "Organize data in a spreadsheet",
      "Calculate results with formulas",
      "Build charts connected to your cells",
      "Compare numbers across months or categories",
      "Turn a table into a dashboard",
    ],
  },
  univer: {
    alternative: "Google Sheets",
    overview:
      "Univer Sheets is a free, open-source spreadsheet for lists and calculations you keep on one Mac. Formulas and filters are included, but Excel files and charts require paid tools.",
    features: [
      "Calculate with formulas",
      "Format cells to organize your data",
      "Filter and sort rows",
      "Compare amounts with color bars",
      "Save each finished edit on your Mac",
    ],
  },
  deckcraft: {
    alternative: "Microsoft PowerPoint",
    overview:
      "DeckCraft is a free, open-source slide editor for talks and lessons. It opens PowerPoint decks, but check the layout before presenting if you use custom fonts.",
    features: [
      "Build slide decks for pitches and lessons",
      "Combine text, images and data in slides",
      "Keep slides consistent with themes",
      "Reuse layouts across a deck",
      "Deliver your presentation from the app",
    ],
  },
  mailcraft: {
    alternative: "Microsoft Outlook",
    overview:
      "On a Mac, Get builds the Mac edition of MailCraft on your computer. Elsewhere, Get opens the browser edition with sample mail, appointments, contacts and tasks, and mail saved as .eml or .mbox files to import. The browser edition can’t connect to a live Gmail or Outlook account.",
    features: [
      "Browse messages in a familiar folder and reading pane",
      "Keep appointments, contacts and tasks in one window",
      "Move through a busy inbox with a message list",
      "Keep the current conversation in view",
      "Try the layout with sample mail, or import saved .eml and .mbox files",
    ],
  },
  mailspring: {
    alternative: "Spark",
    overview:
      "Mailspring is a free, open-source alternative to Spark for reading and sending email on your Mac. It keeps your mail on your own computer, syncs several accounts over IMAP and shows conversations as threads.",
    features: [
      "Sync several email accounts over IMAP",
      "Read messages grouped as conversation threads",
      "Work through your inbox with keyboard shortcuts",
      "Keep your mail stored on your own computer",
    ],
  },
  "code-server": {
    alternative: "Visual Studio Code",
    overview:
      "VS Code (OSS) opens inside Agent-Native with its own settings and extensions. Customize the open-source editor with mods, from vertical tabs to a new layout. Open a local folder, run commands and review Git changes in one window.",
    features: [
      "Browse project files in a familiar file tree",
      "Run commands in the built-in terminal",
      "Review and commit changes with Git tools",
      "Install extensions from Open VSX",
      "Review proposed edits from @Claude or @ChatGPT with Route comments",
    ],
  },
  zed: {
    alternative: "Cursor",
    overview:
      "Zed is a free, open-source alternative to Cursor, now called Grok Build, for writing code in a fast, native editor. Built in Rust with GPU-accelerated rendering, it opens in its own window without touching your personal Zed settings.",
    features: [
      "Edit code across files in multi-buffer views",
      "Use integrated Git and terminal support",
      "Run on Apple silicon with GPU-accelerated rendering",
      "Keep your personal Zed install and settings untouched",
      "Customize your isolated profile with reversible mods",
    ],
  },
  ghostty: {
    alternative: "Warp",
    overview:
      "Ghostty is a free, open-source alternative to Warp for working in a fast, native macOS terminal. It supports splits and tabs, and runs in its own window with an isolated config.",
    features: [
      "Split a window into several terminal panes",
      "Open multiple tabs in one window",
      "Render text smoothly with GPU acceleration",
      "Keep your personal Ghostty settings untouched",
      "Customize the isolated config with reversible mods",
    ],
  },
  opencode: {
    alternative: "Claude Code",
    overview:
      "OpenCode is a free, open-source alternative to Claude Code for working with an AI coding agent. Connect your own AI provider, point it at a project and review its work in sessions.",
    features: [
      "Connect your own AI provider",
      "Point the agent at a project folder",
      "Follow the agent’s work in sessions",
      "Review what the agent did in each session",
      "Run the published OpenCode web app on your Mac",
    ],
  },
  openclaw: {
    alternative: "Manus",
    overview:
      "OpenClaw is a free, open-source alternative to Manus for chatting with AI agents. It runs on your Mac in a private folder, with messaging channels and scheduled jobs disabled.",
    features: [
      "Chat with agents in the Control UI",
      "Inspect tool runs as agents work",
      "Manage local sessions on your Mac",
      "Keep your data in a private folder",
    ],
  },
  t3: {
    alternative: "Conductor",
    leadWithSummary: true,
    overview:
      "T3 Code is a free, open-source workspace for Claude Code and Codex. Review changes to your files beside the conversation.",
    features: [
      "Describe a change and let an agent make it",
      "Follow the agent’s work as it happens",
      "Review results beside the conversation",
      "Browse project files in the same workspace",
      "Work with Git in the same workspace",
    ],
  },
  drawdb: {
    alternative: "dbdiagram.io",
    overview:
      "drawDB is a free, open-source alternative to dbdiagram.io for designing a database on a canvas. You can inspect the SQL it produces, and your diagrams stay in this Desktop profile without an account.",
    features: [
      "Design tables and relationships on a canvas",
      "Inspect the SQL your diagram produces",
      "Edit diagrams locally without signing in",
      "Keep diagrams in your Desktop profile",
    ],
  },
  plannotator: {
    overview:
      "Plannotator helps you review a plan before work begins. Read through a proposal, revise the wording and attach questions to the passages that need a decision.",
    features: [
      "Review a plan before work begins",
      "Revise a proposal in a Markdown editor",
      "Attach questions to specific passages",
      "Mark the passages that need a decision",
      "Work on one local plan at a time",
    ],
  },
  jsoncrack: {
    overview:
      "JSON Crack helps you visualize JSON responses. It turns a long, nested file into a diagram, so you can see how records fit together.",
    features: [
      "Turn nested data into a visual diagram",
      "See how records fit together at a glance",
      "Understand responses from web services",
      "Debug configuration files visually",
      "Explain data structures to teammates",
    ],
  },
  marimo: {
    alternative: "Hex",
    overview:
      "marimo is a free, open-source alternative to Hex for writing Python in a browser notebook. Change one cell and the cells that depend on it update, so results stay in step with your code.",
    features: [
      "Write Python in a browser playground",
      "Update dependent cells when one changes",
      "Run WebAssembly-compatible packages in the tab",
      "Download your notebook before closing it",
    ],
  },
  dbeaver: {
    alternative: "TablePlus",
    overview:
      "DBeaver is a free, open-source alternative to TablePlus for browsing tables, writing SQL and moving data. One window works with PostgreSQL, MySQL, SQLite and many other databases. It opens with its own workspace, so your existing DBeaver connections are not touched.",
    features: [
      "Browse tables in PostgreSQL, MySQL and SQLite",
      "Write and run SQL queries",
      "Move data between database systems",
      "Keep existing DBeaver connections untouched",
      "Send selected SQL to an assistant you choose",
    ],
  },
  posthog: {
    alternative: "Amplitude",
    overview:
      "PostHog is a free alternative to Amplitude for seeing how people use your product through dashboards and funnels. It connects to your own PostHog Cloud project, so you need a PostHog account. Most of PostHog is open source. The enterprise features in Cloud aren’t.",
    features: [
      "Track active users over time",
      "Compare trial signups by device",
      "See which signup step loses the most people",
      "Connect to your own PostHog Cloud project",
      "Customize this window without changing your PostHog project",
    ],
  },
  mermaid: {
    alternative: "Lucidchart",
    overview:
      "Mermaid Live Editor is a free, open-source alternative to Lucidchart for turning short text into diagrams. Describe how the parts relate and Mermaid handles the layout as the diagram changes.",
    features: [
      "Describe a diagram in short text",
      "Let Mermaid lay out shapes automatically",
      "Update the diagram as you edit",
      "Explain software, processes and schedules",
    ],
  },
  graphviz: {
    alternative: "OmniGraffle",
    overview:
      "Graphviz Online is a free, open-source alternative to OmniGraffle for drawing diagrams from a list of connections. Describe what links to what in DOT and Graphviz positions the shapes and draws the lines.",
    features: [
      "Describe connections in the DOT graph language",
      "Let Graphviz position shapes and lines",
      "Explore dependencies between parts of a system",
      "Chart organizations and networks",
      "Skip arranging large graphs by hand",
    ],
  },
  markmap: {
    alternative: "MindMeister",
    overview:
      "Markmap is a free, open-source alternative to MindMeister for turning a Markdown outline into a mind map. Headings become branches, so you can see how ideas fit together without positioning every label by hand.",
    features: [
      "Turn a Markdown outline into a mind map",
      "Grow branches from your headings",
      "Keep notes connected to the right topic",
      "Explore the map interactively",
      "Skip drawing and positioning labels by hand",
    ],
  },
  worldmonitor: {
    overview:
      "World Monitor helps you follow global news and events on a live map. It brings reporting, weather and economic data into one dashboard, so you can see where events happen.",
    features: [
      "Follow global news on a live map",
      "See weather alongside world events",
      "Check economic data in one dashboard",
      "Relate events to the surrounding region",
      "Expect settings to reset when you close it",
    ],
  },
  excalidraw: {
    alternative: "Miro",
    overview:
      "Excalidraw is a free, open-source alternative to Miro for sketching ideas together on a whiteboard. Its hand-drawn style keeps early plans looking like drafts, so people focus on the idea while it is still easy to change.",
    features: [
      "Sketch ideas on an open whiteboard",
      "Draw in a hand-drawn style",
      "Plan a workshop with a group",
      "Mock up a quick wireframe",
      "Map out how a system works",
    ],
  },
  figcraft: {
    alternative: "Figma",
    overview:
      "FigCraft is a free, open-source alternative to Figma for people designing websites and apps on their own. You can work offline and link screens into a clickable prototype, but a team that edits together live will need Figma.",
    features: [
      "Design websites and app screens",
      "Lay out screens side by side",
      "Turn screens into a clickable prototype",
      "Try journeys like signing up or checking out",
    ],
  },
  photocraft: {
    alternative: "Adobe Photoshop",
    overview:
      "PhotoCraft is a free, open-source alternative to Photoshop for people who retouch photos or make posters. Layers keep text and artwork editable, but you’ll need Photoshop if you rely on its plug-ins.",
    features: [
      "Edit photos and touch up portraits",
      "Replace the sky in a landscape",
      "Combine several photos into a poster",
      "Work in layers to change one part",
      "Create graphics from scratch",
    ],
  },
  openpencil: {
    alternative: "Figma",
    overview:
      "OpenPencil is a free, open-source editor for quick changes to a local Figma file. You can try layouts with reusable components and design tokens, but you’ll need Figma for shared team libraries.",
    features: [
      "Open a Figma file on a local canvas",
      "Build with frames and reusable components",
      "Define and apply design tokens",
      "Pull a component apart to try layouts",
      "Ask @Claude about a detail in comments",
    ],
  },
  sculta: {
    alternative: "Autodesk Fusion",
    overview:
      "Sculta is a free, open-source alternative to Autodesk Fusion for describing or scripting a part and watching it take shape in 3D. It builds watertight solids in your browser, so you can check dimensions and views before exporting.",
    features: [
      "Describe or script a part and see it in 3D",
      "Build watertight solids right in your browser",
      "Check dimensions and views as you work",
      "Export .glb files for the web",
      "Export .stl, .3mf and .step files for printing and CAD",
    ],
  },
  comfyui: {
    alternative: "Midjourney",
    overview:
      "ComfyUI is an open-source tool for generating images and repeating edits across a series. Connect the steps on a canvas and supply your own models to work locally.",
    features: [
      "Build image workflows by joining nodes on a canvas",
      "Press Run on the starter workflow that needs no model",
      "Generate images from text with your own model files",
      "Edit photos with workflows you design",
      "See the result of each run on your Mac",
    ],
  },
  squoosh: {
    alternative: "TinyPNG",
    overview:
      "Squoosh is a free, open-source browser tool for people who want smaller images without losing fine detail. Compare both copies before saving, one picture at a time.",
    features: [
      "Compress images while keeping control of quality",
      "Compare the original and compressed result side by side",
      "Drop several images in and compare their sizes",
      "Save each result as a separate JPEG",
      "Prepare photos and graphics for faster websites",
    ],
  },
  pixelorama: {
    alternative: "Aseprite",
    overview:
      "Pixelorama is a free, open-source alternative to Aseprite for drawing pixel art and animating it frame by frame. Build a tiny character or a whole landscape, then test the motion in the timeline.",
    features: [
      "Draw characters and landscapes with a pixel brush",
      "Separate backgrounds from moving objects on layers",
      "Test your animation in the timeline",
      "Make sprites and pixel art for games",
      "Save a copy of your work before closing the tab",
    ],
  },
  svgedit: {
    alternative: "Adobe Illustrator",
    overview:
      "SVG-Edit is a free, open-source browser editor for quick changes to SVG icons and diagrams. You can edit individual shapes or the code behind them and keep edges sharp at any size.",
    features: [
      "Draw icons, diagrams and illustrations in the browser",
      "Open an existing SVG graphic and keep editing",
      "Create new artwork without writing any code",
      "Keep artwork sharp at any size",
    ],
  },
  jspaint: {
    overview:
      "JS Paint brings the familiar feel of classic Microsoft Paint to the browser. Start a quick sketch or simple image edit right away with a small toolbox and a visible palette.",
    features: [
      "Sketch quickly with a small, familiar toolbox",
      "Draw pixel art with a mouse or touchscreen",
      "Pick colors from a visible palette",
      "Make simple edits to existing images",
      "Start drawing in the browser with nothing to set up",
    ],
  },
  vectorcraft: {
    alternative: "Adobe Illustrator",
    overview:
      "VectorCraft is a free, open-source drawing app for designers making logos, icons and lettering. Its editable curves stay sharp at any size, but check layered Illustrator files before handing them back.",
    features: [
      "Draw logos, icons and lettering from editable shapes",
      "Edit lines and shapes after you draw them",
      "Scale a design from business card to storefront",
      "Create artwork that stays sharp at any size",
    ],
  },
  lightcraft: {
    alternative: "Adobe Lightroom",
    overview: enUS.store.listing.lightcraft.overview,
    features: [
      "Import a whole shoot into one collection",
      "Choose the strongest frames from a series",
      "Give a series a consistent look",
      "Fine-tune individual photos after applying a look",
    ],
  },
  designcraft: {
    alternative: "Adobe InDesign",
    overview:
      "DesignCraft is a free, open-source alternative to InDesign for laying out books, magazines and reports. It works best when you can send a PDF and keep editing in DesignCraft.",
    features: [
      "Lay out books, magazines and reports",
      "Place text and images in precise page layouts",
      "Flow text through columns and onto the next page",
      "Revise a story as its length changes",
      "Design publications with many pages",
    ],
  },
  cadcraft: {
    alternative: "AutoCAD",
    overview:
      "CADCraft is a free, open-source alternative to AutoCAD for drafting precise 2D drawings such as floor plans and technical details. Geometry is defined by dimensions and coordinates, so a drawing shows exactly how something should be built.",
    features: [
      "Place walls and holes by their coordinates",
      "Snap lines to endpoints and intersections",
      "Keep furniture on a separate layer",
      "Communicate how something should be built",
    ],
  },
  texturecraft: {
    alternative: "Substance 3D Painter",
    overview:
      "TextureCraft is a free, open-source alternative to Substance 3D Painter for painting directly on 3D models. Make game props, characters and sets look real, from a polished edge to a scuffed panel.",
    features: [
      "Drop a material on a model to create a fill layer",
      "Paint on the flat texture and see the stroke on the model",
      "Adjust roughness to change how a surface catches light",
      "Export color and roughness maps",
    ],
  },
  materialcraft: {
    alternative: "Substance 3D Designer",
    overview:
      "MaterialCraft is a free, open-source alternative to Substance 3D Designer for making digital materials such as wood, stone, fabric and metal. Change the recipe to get new variations without repainting the texture.",
    features: [
      "Build wood, stone, fabric and metal materials",
      "Connect patterns and effects into a surface",
      "Change the recipe to create variations",
      "Make clean floor tiles or worn pavement",
      "Avoid repainting the texture for each variation",
    ],
  },
  solidcraft: {
    alternative: "SOLIDWORKS",
    overview:
      "SolidCraft is a free, open-source alternative to SOLIDWORKS for designing mechanical parts and objects you plan to build. The model remembers its design steps, so changing a dimension updates every feature that depends on it.",
    features: [
      "Give a flat sketch thickness to make a solid",
      "Round the corners of a mounting plate",
      "Keep several sizes of one part in a single design",
      "Inspect the inside of a part in a section view",
      "Model the spiral of a screw thread",
    ],
  },
  fontcraft: {
    alternative: "Typeface",
    overview:
      "FontCraft helps you manage the fonts you choose for brands, publications and digital products. Bring your font folders into one visual library and compare how families set the same words.",
    features: [
      "Bring your font folders into one visual library",
      "Compare how different families set the same words",
      "Save a shortlist of fonts for each project",
      "Browse type for brands and publications",
    ],
  },
  stencilcraft: {
    alternative: "Cricut Design Space",
    overview:
      "StencilCraft is a free, open-source alternative to Cricut Design Space for turning lettering, logos and illustrations into stencils that hold together when cut. Prepare each design for a laser, vinyl or blade cutter.",
    features: [
      "Turn lettering, logos and art into stencils",
      "Check that a stencil holds together when cut",
      "Plan designs for physical sheets",
      "Prepare files for a laser, vinyl or blade cutter",
    ],
  },
  hyperframes: {
    alternative: "Adobe After Effects",
    overview:
      "HyperFrames is a free, open-source alternative to Adobe After Effects for videos built with web technology. Combine footage, sound and captions with graphics made in HTML, CSS and JavaScript for product demos and animated explainers.",
    features: [
      "Combine footage, sound and captions in one video",
      "Make graphics with HTML, CSS and JavaScript",
      "Build product demos and animated explainers",
      "Drive videos with changing data",
    ],
  },
  filmcraft: {
    alternative: "Final Cut Pro",
    overview:
      "FilmCraft is a free, open-source alternative to Final Cut Pro for turning raw footage into a finished story. Its multitrack timeline gives you room to combine an interview with supporting footage, music and captions.",
    features: [
      "Arrange shots on a multitrack timeline",
      "Cut between scenes in a single project",
      "Mix sound alongside your footage",
      "Add titles and captions",
      "Combine interviews with supporting footage and music",
    ],
  },
  soundcraft: {
    alternative: "Adobe Audition",
    overview:
      "SoundCraft is a free, open-source alternative to Adobe Audition for mixing multitrack audio. Record your voice in another app, then import the take and balance it against the music on a separate track.",
    features: [
      "Automate track volume as the mix plays",
      "Arrange recordings alongside software instruments",
      "Mix everything into a finished track",
      "Revise one part without re-recording the rest",
      "Keep each voice and instrument separate",
    ],
  },
  opencut: {
    alternative: "CapCut",
    overview:
      "OpenCut Classic is a free, open-source alternative to CapCut for making short videos from clips, images and audio in your browser. Assemble a rough cut right on the timeline and match the picture to a soundtrack.",
    features: [
      "Make short videos from clips, images and audio",
      "Assemble a rough cut on a timeline",
      "Add titles to your video",
      "Match the picture to a soundtrack",
      "Edit in the browser with nothing to install",
    ],
  },
  effectcraft: {
    alternative: "Adobe After Effects",
    overview:
      "EffectCraft is a free, open-source alternative to Adobe After Effects for animated titles, explainers and shots built from multiple images. Compositions bring video, artwork and type together in layers that you control over time.",
    features: [
      "Build animated titles and explainers",
      "Combine video, artwork, type and effects in layers",
      "Control how each layer moves over time",
      "Set how each layer blends with the others",
      "Composite shots from multiple images",
    ],
  },
  loopcraft: {
    alternative: "Ableton Live",
    overview:
      "LoopCraft is a free, open-source alternative to Ableton Live for building songs from beats, melodies and loops. Start with a short pattern, layer instruments over it and change the rhythm or harmony while the rest keeps playing.",
    features: [
      "Start a song from a short beat or loop",
      "Layer instruments over your pattern",
      "Arrange the parts into a complete track",
      "Change the rhythm or harmony while listening",
      "Build songs from beats and melodies",
    ],
  },
  anicraft: {
    alternative: "Adobe Animate",
    overview:
      "AniCraft is a free, open-source alternative to Adobe Animate for making 2D cartoons, characters and motion graphics. Draw with vector tools and bring artwork to life on a timeline, frame by frame or between key poses.",
    features: [
      "Draw characters and scenes with vector tools",
      "Arrange artwork on a stage",
      "Animate on a timeline, frame by frame",
      "Create movement between key poses automatically",
    ],
  },
};
