import { meetilyName } from "./store-content";

/**
 * English titles for search results and shared links that differ from the
 * page’s usual title, by path. The page itself doesn’t show them.
 */
export const searchTitles: Partial<Record<string, string>> = {
  "/apps/alternatives/finder/": "Free Finder alternatives for Mac in 2027",
  "/apps/store/actual-budget/":
    "Actual Budget - Monthly budgeting on your own computer",
  "/apps/store/appflowy/": "AppFlowy - Notes, databases and project plans",
  "/apps/store/anarlog/": "Anarlog - Take meeting notes",
  "/apps/store/kdenlive/": "Kdenlive - Edit video on multiple tracks",
  "/apps/store/audacity/": "Audacity - Clean up and edit audio",
  "/apps/store/brave/": "Brave Browser - Block ads and trackers",
  "/apps/store/calendar/":
    "Agent-Native Calendar - Works with your Google Calendar",
  "/apps/store/chrome-devtools/": "Chrome DevTools - Inspect local web pages",
  "/apps/store/clips/": "Agent-Native Clips - Record and share your screen",
  "/apps/store/code-server/": "VS Code (OSS) - Customize your code editor",
  "/apps/store/rscode/": "RSCode - Visual Studio Code, rebuilt in Rust",
  "/apps/store/codeedit/": "CodeEdit - Native code editor",
  "/apps/store/comfyui/": "ComfyUI - Build image workflows from nodes",
  "/apps/store/compositor/": "Compositor - Free image editor with layers",
  "/apps/store/dbeaver/": "DBeaver - SQL tool for hundreds of databases",
  "/apps/store/design/":
    "Agent-Native Design - Build apps on an infinite canvas",
  "/apps/store/drawdb/": "drawDB - Design database tables and generate SQL",
  "/apps/store/ghostty/": "Ghostty - GPU-accelerated terminal",
  "/apps/store/graphviz/": "Graphviz Online - Turn DOT code into diagrams",
  "/apps/store/helio/": "Helio - Open-source music sequencer",
  "/apps/store/hex/": "Hex - Dictate text offline",
  "/apps/store/hyperframes/":
    "HyperFrames - Preview motion graphics built with HTML",
  "/apps/store/immich/": "Immich - Organize photos and videos locally",
  "/apps/store/jsoncrack/": "JSON Crack - See JSON as an interactive graph",
  "/apps/store/jspaint/": "JS Paint - Classic painting with pixel brushes",
  "/apps/store/lapce/": "Lapce - Code editor written in Rust",
  "/apps/store/mail/": "Agent-Native Mail - Read and answer your Gmail",
  "/apps/store/yogurt/": "Yogurt - Record and summarize meetings",
  "/apps/store/meetily/": meetilyName + " - Transcribe and summarize meetings",
  "/apps/store/memos/": "Memos - Quick notes in a personal timeline",
  "/apps/store/mermaid/": "Mermaid Live Editor - Turn text into flowcharts",
  "/apps/store/musescore/": "MuseScore Studio - Free sheet music software",
  "/apps/store/open-webui/": "Open WebUI - Chat with the AI models you connect",
  "/apps/store/openclaw/": "OpenClaw - AI assistant on your own computer",
  "/apps/store/opencode/": "OpenCode - Code with the AI model you choose",
  "/apps/store/opendaw/": "openDAW - Free music studio with no sign-up",
  "/apps/store/opendesign/": "OpenDesign - Pin feedback to a prototype",
  "/apps/store/openpencil/": "OpenPencil - Design screens and edit .fig files",
  "/apps/store/openslide/": "Open Slide - Build and present decks in React",
  "/apps/store/pireel/": "Pireel - Edit video and captions",
  "/apps/store/plannotator/":
    "Plannotator - Comment on plans and review changes",
  "/apps/store/posthog/": "PostHog - Explore your project dashboards",
  "/apps/store/handy/": "Handy - Offline dictation for any app",
  "/apps/store/openwhispr/": "OpenWhispr - Dictate text and export captions",
  "/apps/store/presenton/": "Presenton - Build and edit slide decks",
  "/apps/store/drawio/": "draw.io Desktop - Offline diagram editor",
  "/apps/store/rustyfiles/": "RustyFiles - File manager written in Rust",
  "/apps/store/squoosh/": "Squoosh - Compress images and compare quality",
  "/apps/store/stackedit/": "StackEdit - Write Markdown with a live preview",
  "/apps/store/storybook/": "Storybook - Preview local UI components",
  "/apps/store/super-productivity/":
    "Super Productivity - Tasks and time tracking, no account needed",
  "/apps/store/svgedit/": "SVG-Edit - Draw vector icons and edit SVG files",
  "/apps/store/syncthing/": "Syncthing - Keep folders in sync between devices",
  "/apps/store/t3/": "T3 Code - Manage your coding agents in one place",
  "/apps/store/univer/":
    "Univer Sheets - Edit spreadsheets with an open-source engine",
  "/apps/store/zed/": "Zed - Open-source multiplayer code editor",
  "/apps/store/zen/": "Zen Browser - Workspaces and split views",
  "/apps/reviews/appflowy/":
    "AppFlowy review 2027: Can you have Notion without the cloud?",
  "/apps/reviews/cadcraft/":
    "CADCraft review: A free 2D AutoCAD alternative in 2027",
  "/apps/reviews/compositor/":
    "Compositor review 2027: Can it replace Photoshop?",
  "/apps/reviews/dbeaver/":
    "DBeaver review: Can it replace DataGrip or TablePlus in 2027?",
  "/apps/reviews/drawdb/":
    "drawDB review: Can it replace dbdiagram.io in 2027?",
  "/apps/reviews/figcraft/":
    "FigCraft review 2027 - Is the free Figma alternative worth it?",
  "/apps/reviews/freecad/":
    "FreeCAD review: Can it replace SOLIDWORKS in 2027?",
  "/apps/reviews/graphviz/":
    "Graphviz Online review 2027: A free OmniGraffle alternative for network diagrams",
  "/apps/reviews/librecad/": "LibreCAD review 2027: Can it replace AutoCAD?",
  "/apps/reviews/materialcraft/":
    "MaterialCraft review 2027: A free Substance 3D Designer alternative",
  "/apps/reviews/mermaid/":
    "Mermaid Live Editor review 2027: A free Lucidchart alternative for diagrams you type",
  "/apps/reviews/notecraft/": "NoteCraft review 2027: Can it replace OneNote?",
  "/apps/reviews/posthog/": "PostHog review: Can it replace Amplitude in 2027?",
  "/apps/reviews/qcad/": "QCAD Community review 2027: Can it replace AutoCAD?",
  "/apps/reviews/solidcraft/":
    "SolidCraft review 2027: A free 3D design app vs SOLIDWORKS",
  "/apps/reviews/super-productivity/":
    "Super Productivity review: A free Todoist alternative in 2027",
  "/apps/reviews/texturecraft/":
    "TextureCraft review: A free Substance 3D Painter alternative in 2027",
  "/apps/reviews/univer/":
    "Univer Sheets review 2027: A free spreadsheet for your own app",
};
