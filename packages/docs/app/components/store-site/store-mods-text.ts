import enUS from "../../i18n/en-US";
import type { Mod } from "./store-mods-data";

// Keep the original T3 summary keys so translated locales stay intact.
const names: Record<Mod["id"], string> = {
  ...enUS.store.modNames,
  "clips-copy-chapters": "Copy chapters",
  "clips-loop-selection": "Loop selection",
  "design-check-tap-zones": "Check tap zones",
  "design-stress-text": "Stress text",
  "immich-compare-details": "Compare details",
  "immich-rank-sharpness": "Rank sharpness",
  "posthog-pin-baseline": "Pin baseline",
  "univer-keep-latest": "Keep latest",
  "appflowy-agent-mentions": "Mention agents",
  "comfyui-compare-workflows": "Compare workflows",
  "comfyui-trace-inputs": "Trace inputs",
  "excalidraw-select-branch": "Select branch",
  "excalidraw-tidy-diagram": "Tidy diagram",
  "gridcraft-compare-sheets": "Compare sheets",
  "gridcraft-unpivot-columns": "Unpivot columns",
  "hyperframes-copy-chapters": "Copy chapters",
  "mailspring-split-inbox": "Split inbox",
  "memos-carry-unfinished": "Carry unfinished",
  "memos-split-headings": "Split headings",
  "openpencil-export-sets": "Export sets",
  "super-productivity-quick-capture": "Quick capture",
  "univer-highlight-duplicates": "Highlight duplicates",
  "univer-quick-pivot": "Quick pivot",
  "zed-cursor-mode": "Cursor mode",
  "syncthing-test-ignores": "Test ignores",
  "code-server-route-comments": "Route comments",
  "simple-sidebar": "Simple Sidebar",
  "mail-priority-inbox": "Priority Inbox",
  "figcraft-classic-tools": "Classic UI",
  "calendar-conflict-preview": "Conflict Preview",
  "browser-element-picker": "Browser Element Picker",
  "mail-split-pane": "Split Reading Pane",
  "excalidraw-code-window": "Code window",
  inbox: "Inbox",
  "photocraft-history-wipe": "History wipe",
  "calendar-focus-blocks": "Focus Blocks",
  "mail-compose-dock": "Docked Compose",
  "mail-unanswered-questions": "Unanswered questions",
  "calendar-meeting-briefs": "Pre-Meeting Briefs",
  "pdfcraft-compare-ocr": "Compare scanned text",
  "hyperframes-linked-narration": "Replace narration",
  "squoosh-batch-compression": "Compress multiple images",
  "super-productivity-freshstart": "Reschedule overdue tasks",
  "super-productivity-focus3": "Today three",
  "dbeaver-assistant": "Ask an assistant about SQL",
  "excalidraw-slides": "Present frames",
  "excalidraw-dark": "Fixed Dark Mode",
  "last-project": "New Chat in Last Project",
  "opencode-review": "Review progress",
  "photocraft-darkroom": "Darkroom Layout",
  "figcraft-original-tabs": "Original tabs",
  "appflowy-assistant": "Ask an assistant about selected text",
  "figcraft-agent-mentions": "Agent mentions",
  "photocraft-agent-mentions": "Agent mentions",
  "appflowy-export-markdown": "Export Markdown",
  "brave-ask-my-tabs": "Compare selected tabs",
  "brave-clean-toolbar": "Quiet toolbar and new tab",
  "brave-compact-chrome": "Compact tabs and bookmarks",
  "brave-vertical-tabs": "Vertical tabs",
  "chrome-devtools-quick-ports": "Quick Dev Server Presets",
  "chrome-devtools-responsive-bar": "Responsive Viewport Bar",
  "codeedit-focused-defaults": "Focused editor defaults",
  "codeedit-minimal-chrome": "Quiet workspace",
  "codeedit-terminal-comfort": "Option as Meta",
  "compositor-follow-system": "Match Mac appearance",
  "compositor-navigator": "Show Navigator",
  "dbeaver-copy-mermaid": "Copy Mermaid",
  "excalidraw-agent-mentions": "Agent mentions",
  "excalidraw-export-grid": "Export grid",
  "excalidraw-highlight-words": "Highlight words",
  "excalidraw-insert-equation": "Insert equation",
  "excalidraw-paste-table": "Paste table",
  "figcraft-compare-gaps": "Compare gaps",
  "figcraft-export-presets": "Export sets",
  "figcraft-merge-shades": "Merge shades",
  "figcraft-simulate-colorblindness": "Simulate colorblindness",
  "figcraft-stress-test-text": "Stress test text",
  "figcraft-swatch-pinning": "Pinned Swatches",
  "ghostty-assistant-handoff": "Assistant scrollback & screen handoff",
  "ghostty-fix-this-error": "Fix errors",
  "ghostty-macos-comfort": "macOS comfort & quick terminal",
  "ghostty-natural-language-terminal": "Suggest commands",
  "ghostty-toggle-tabs": "Toggle tabs",
  "helio-custom-scale": "Custom scale",
  "lapce-focused-defaults": "Focused editor defaults",
  "lapce-minimal-chrome": "Quiet workspace",
  "lapce-modal-editing": "Vim controls",
  "mailspring-check-recipients": "Check recipients",
  "mailspring-palette": "Mail commands",
  "mailspring-smart-followups": "Follow-up nudges",
  "openclaw-prompt-preflight": "Check before sending",
  "openclaw-session-brief-export": "Copy a handoff",
  "opencode-diff-bookmarks": "Diff bookmarks",
  "opendaw-select-alternates": "Select alternates",
  "opendaw-strip-silence": "Strip silence",
  "openpencil-agent-mentions": "Agent mentions",
  "openpencil-merge-shades": "Merge shades",
  "openpencil-remap-fonts": "Remap fonts",
  "openpencil-simulate-colorblindness": "Simulate colorblindness",
  "openpencil-spacing-guides": "Compare gaps",
  "openpencil-stress-test-text": "Stress test text",
  "openslide-agent-mentions": "Agent mentions",
  "openslide-loop-slides": "Loop slides",
  "openslide-print-handouts": "Print handouts",
  "openslide-skip-slides": "Skip slides",
  "openslide-speaker-notes": "Rehearse slide timing",
  "pdfcraft-agent-mentions": "Agent mentions",
  "pdfcraft-find-blanks": "Find blank pages",
  "photocraft-separate-texture": "Separate texture",
  "rustyfiles-adaptive-layout": "Media folders as tiles",
  "rustyfiles-solid-surface": "Solid windows",
  "squoosh-choose-background": "Choose background",
  "squoosh-crop-freely": "Crop freely",
  "squoosh-limit-size": "Limit size",
  "squoosh-presets": "Compression recipes",
  "storybook-story-jump": "Quick Story Jump",
  "storybook-viewport-bar": "Responsive Viewport Bar",
  "univer-agent-mentions": "Agent mentions",
  "univer-compare-sheets": "Compare sheets",
  "univer-formula-auditor": "Audit formulas",
  "univer-match-names": "Match names",
  "univer-split-rows": "Split rows",
  "univer-unpivot-columns": "Unpivot columns",
  "zed-agent-tasks": "Ask from Zed",
  "zed-compare-syntax": "Compare syntax",
  "zed-minimal-focus": "Minimal focus workspace",
  "zed-open-workspace": "Open workspace",
  "zed-quiet-defaults": "Focused editor defaults",
  "zen-agent-split-view": "Agent Split View",
  "zen-arc-command-chrome": "Arc-style command bar",
  "zen-ask-my-tabs": "Ask across tabs",
  "zen-compact-sidebar": "Compact sidebar",
  "zen-dual-toolbar": "Separate address bar",
  "zen-link-scrolling": "Link scrolling",
  "zen-right-sidebar": "Right-hand tabs",
  "zen-smart-history": "Find a past visit",
  "zen-snooze-tabs": "Snooze tabs",
  "zen-tab-cleanup": "Archive idle tabs",
  "zen-website-redesign": "Site reading styles",
  "code-server-ask-selection": "Ask about selected code",
  "code-server-modern-workbench": "Modern Workbench",
  "code-server-vertical-tabs": "Vertical Tabs",
  "immich-library-shortcuts": "Library shortcuts",
  "immich-selection-focus": "Selection focus",
  "immich-thumbnail-privacy": "Blur thumbnails",
  "dbeaver-query-studio": "Query studio",
  "syncthing-sync-help": "Copy a sync report",
};
const summaries: Partial<Record<Mod["id"], string>> = {
  "clips-copy-chapters":
    "Preview and copy edited chapters as YouTube timestamps.",
  "clips-loop-selection":
    "Replay a selected transcript passage until you press Escape.",
  "design-check-tap-zones": "Highlight small or overlapping touch targets.",
  "design-stress-text": "Expand labels by 35% without changing the design.",
  "immich-compare-details":
    "Zoom into the same face in two photos at once and pick the better expression.",
  "immich-rank-sharpness":
    "See which near-duplicate has the clearest detail before choosing what to keep.",
  "posthog-pin-baseline":
    "Pin the numbers on a dashboard and see how much each one changes after a refresh.",
  "univer-keep-latest":
    "Keep the newest row for each ID and save older rows for reference.",
  "appflowy-agent-mentions":
    "Ask @Claude or @ChatGPT about a note or selected text in a comment.",
  "comfyui-compare-workflows":
    "Open Workflow to compare seeds, steps, samplers and links with another JSON file.",
  "comfyui-trace-inputs":
    "Right-click a node to select everything that feeds it. Press Esc to clear.",
  "excalidraw-select-branch":
    "Move an entire decision branch in one drag without disturbing the rest of the flowchart.",
  "excalidraw-tidy-diagram":
    "Turn a tangled flowchart into readable rows while keeping its arrows attached.",
  "gridcraft-compare-sheets":
    "Highlight changed, added and removed values across two sheets.",
  "gridcraft-unpivot-columns":
    "Turn monthly columns into rows on a new sheet and keep the original intact.",
  "hyperframes-copy-chapters":
    "Paste a finished list of chapter titles and timestamps straight into a video description.",
  "mailspring-split-inbox":
    "Switch from a crowded inbox to conversations with people while newsletters wait in their own view.",
  "memos-carry-unfinished":
    "Start a linked draft with only the unchecked tasks from a memo.",
  "memos-split-headings":
    "Review and create a linked memo for each Markdown heading.",
  "openpencil-export-sets":
    "Add 1x, 2x and 3x PNGs plus SVG in one click. Export them together as a ZIP.",
  "super-productivity-quick-capture":
    "Type a task, date, #project and duration in one line. Press Enter to save.",
  "univer-highlight-duplicates":
    "Spot repeated values or rows and copy clean data to a new sheet.",
  "univer-quick-pivot":
    "Turn a sales sheet into totals by region and month in one click.",
  "zed-cursor-mode":
    "Use Cursor light and dark themes with familiar VS Code and Cursor shortcuts.",
  "syncthing-test-ignores":
    "Paste relative paths in Ignore Patterns to see the first matching rule before saving.",
  "code-server-route-comments":
    "Turn a // @Claude or // @ChatGPT review note into a targeted edit you can inspect before applying.",
  "mail-priority-inbox": "Show important conversations first.",
  "calendar-conflict-preview": "Check overlaps and try a different time.",
  "mail-split-pane": "Read mail beside your inbox.",
  inbox: "Find chats that need a response.",
  "calendar-focus-blocks": "Block focus time",
  "mail-compose-dock": "Write a draft while browsing your inbox.",
  "mail-unanswered-questions": "Spot questions your draft hasn’t answered.",
  "calendar-meeting-briefs": "Prepare a private brief from an event.",
  "super-productivity-freshstart":
    "Move missed plans together without changing deadlines.",
  "dbeaver-assistant": "Ask about selected SQL without running it.",
  "excalidraw-slides":
    "Use the arrow keys to move between frames and Esc to return to your canvas.",
  "excalidraw-dark": "Keep ink and photo colors true.",
  "last-project":
    "Press ⌘N to start a chat in your current or last project. If no project is available, choose one.",
  "photocraft-darkroom": "Edit edge to edge in PhotoCraft.",
  "figcraft-original-tabs": "Open each design file in its own tab.",
  "appflowy-assistant": "Ask about selected text on a page.",
  "figcraft-agent-mentions": "Tag Claude or Codex in a design comment.",
  "photocraft-agent-mentions": "Tag Claude or Codex in a photo comment.",
  "appflowy-export-markdown":
    "Export an AppFlowy page or space to Markdown with headings, checklists, tables and code intact.",
  "brave-ask-my-tabs":
    "Check the sources and wording before sharing a question.",
  "brave-clean-toolbar":
    "Hide promotional cards and the Rewards, Wallet, VPN and Leo shortcuts. Keep Shields visible.",
  "brave-compact-chrome":
    "Use smaller horizontal tabs and keep bookmarks in view.",
  "brave-vertical-tabs":
    "Move tabs to the left and show a button to switch layouts.",
  "chrome-devtools-quick-ports":
    "Fill common localhost ports (Vite, Next.js, Astro, Storybook) in one click without scanning.",
  "chrome-devtools-responsive-bar":
    "Switch the inspected page between 390px mobile, 768px tablet and full width in one click.",
  "codeedit-focused-defaults":
    "Hide the minimap, dim inactive splits and show an 80-column guide.",
  "codeedit-minimal-chrome":
    "Hide the jump bar and use compact navigation with monochrome icons.",
  "codeedit-terminal-comfort":
    "Use Option as Meta in the terminal and keep autosave on.",
  "compositor-follow-system":
    "Switch the editor between light and dark with macOS.",
  "compositor-navigator":
    "Show a map of the whole canvas when you zoom in past 300%.",
  "dbeaver-copy-mermaid":
    "Paste an editable database relationship diagram straight into a README.",
  "excalidraw-agent-mentions": "Tag @Claude or @ChatGPT on a diagram.",
  "excalidraw-export-grid":
    "Keep the graph paper behind a floor plan when saving it as a PNG.",
  "excalidraw-highlight-words":
    "Mark just the deadline in yellow without breaking a paragraph into separate boxes.",
  "excalidraw-insert-equation":
    "Type a LaTeX fraction and get a sharp equation you can reopen and edit on the board.",
  "excalidraw-paste-table":
    "Turn copied spreadsheet cells into an editable whiteboard table in one paste.",
  "figcraft-compare-gaps": "Spot the one uneven gap in a row of cards.",
  "figcraft-export-presets": "Three PNG sizes in one step",
  "figcraft-merge-shades":
    "Turn six nearly identical grays into one consistent fill across the selection.",
  "figcraft-simulate-colorblindness": "Compare four color vision modes.",
  "figcraft-stress-test-text":
    "Stretch labels by 35% to see which buttons break when the design gets translated.",
  "figcraft-swatch-pinning":
    "Pin favorite color swatches in the color picker and reuse them across files.",
  "ghostty-assistant-handoff":
    "Capture terminal scrollback or screen output for an assistant with Cmd+Shift+A.",
  "ghostty-fix-this-error":
    "Select an error and press ⇧⌘I to ask Agent-Native how to fix it.",
  "ghostty-macos-comfort":
    "Use Option as Alt, copy-on-select, balanced padding and the Ctrl+` quick terminal.",
  "ghostty-natural-language-terminal":
    "Press ⌘I to describe what you want and ask Agent-Native for a shell command.",
  "ghostty-toggle-tabs":
    "Jump straight between logs and a shell even when six other tabs sit between them.",
  "helio-custom-scale":
    "Add a blues scale you can edit. Use this if you haven’t added custom scales yet.",
  "lapce-focused-defaults":
    "Enable autosave, format on save, colored bracket pairs and whitespace guides.",
  "lapce-minimal-chrome":
    "Hide breadcrumbs, sticky headers and the open editors list.",
  "lapce-modal-editing":
    "Edit with Vim keybindings and a visible mode indicator.",
  "mailspring-check-recipients":
    "For existing Mailspring installs. Catch a reply headed to the whole group and switch to the sender before sending.",
  "mailspring-palette":
    "For existing Mailspring installs. Type an action and apply it to the selected message.",
  "mailspring-smart-followups":
    "For existing Mailspring installs. Flag sent threads still awaiting a reply with one-click snooze or follow-up draft.",
  "openclaw-prompt-preflight":
    "Spot a risky action in your prompt before it runs.",
  "openclaw-session-brief-export":
    "Take a clean summary of this session into another workspace.",
  "opencode-diff-bookmarks":
    "Pin diff hunks to revisit and track reviewed files across your workspace.",
  "opendaw-select-alternates":
    "Select every second hi-hat in one move and soften the offbeats together.",
  "opendaw-strip-silence":
    "Cut the dead air between vocal takes while keeping every phrase on the beat.",
  "openpencil-agent-mentions":
    "Tag @Claude or @ChatGPT to edit text or layout in a design comment.",
  "openpencil-merge-shades":
    "Match similar fills and strokes across a set of icons using the most common shade in each group.",
  "openpencil-remap-fonts":
    "Switch a page to a new typeface and map missing Semibold to Medium in one pass.",
  "openpencil-simulate-colorblindness":
    "See which red and green chart lines become indistinguishable without changing a single fill.",
  "openpencil-spacing-guides":
    "Measure the space between pricing cards in pixels before moving anything.",
  "openpencil-stress-test-text":
    "Preview longer, accented labels on a copy of your frame to catch clipped text before translation.",
  "openslide-agent-mentions":
    "Tag @Claude or @ChatGPT in a slide comment for suggestions about the selected text or region.",
  "openslide-loop-slides":
    "Let a product demo repeat on a booth screen while the opening slides play only once.",
  "openslide-print-handouts":
    "Put three slides beside ruled note space on each PDF page.",
  "openslide-skip-slides":
    "Give the short version of a talk without deleting the technical slides from your deck.",
  "openslide-speaker-notes": "See which slides run long before you present.",
  "pdfcraft-agent-mentions":
    "Ask @Claude or @ChatGPT about a clause in a PDF comment.",
  "pdfcraft-find-blanks":
    "Review likely blank pages in a double-sided scan and delete only the pages you select.",
  "photocraft-separate-texture": "Retouch skin texture and tone separately.",
  "rustyfiles-adaptive-layout":
    "Open photo and video folders as tiles and keep lists elsewhere.",
  "rustyfiles-solid-surface":
    "Use an opaque window background for better contrast.",
  "squoosh-choose-background":
    "Put a transparent logo on the exact brand color before exporting a JPEG.",
  "squoosh-crop-freely":
    "Drag a crop around the face you want to keep and compare both encoders on that exact image.",
  "squoosh-limit-size":
    "Fit a JPEG under 200 KB without guessing at the quality slider.",
  "squoosh-presets":
    "Pick a recipe for web images, avatars or social posts, then fine-tune the quality.",
  "storybook-story-jump":
    "Jump straight to any story from your local Storybook index directly from the top bar.",
  "storybook-viewport-bar":
    "Preview stories at 390px mobile, 768px tablet or full width right from the Storybook toolbar.",
  "univer-agent-mentions":
    "Tag @Claude or @ChatGPT in a cell comment and reply in the same thread.",
  "univer-compare-sheets":
    "See exactly which prices changed between two versions of a quote.",
  "univer-formula-auditor":
    "Trace a formula step by step and highlight the cells it uses and affects.",
  "univer-match-names":
    "Pair 'Acme, Inc.' with 'ACME Incorporated' across two lists and leave ambiguous matches for review.",
  "univer-split-rows":
    "Turn a comma-separated guest list into one row per person with the event details copied down.",
  "univer-unpivot-columns":
    "Turn twelve monthly columns into a clean list of dates and sales with each customer still attached.",
  "zed-agent-tasks":
    "Save selected code with its file name and line number from Zed’s task runner.",
  "zed-compare-syntax":
    "See the one expression that changed inside a file full of formatting edits.",
  "zed-minimal-focus": "Hide tabs, breadcrumbs, scrollbars and gutter icons.",
  "zed-open-workspace":
    "Open a VS Code workspace file and watch every local project folder appear together in Zed.",
  "zed-quiet-defaults":
    "Hide the minimap, disable telemetry and enable autosave, format on save and Git tabs.",
  "zen-agent-split-view": "Tile Zen beside your full Agent-Native chat window.",
  "zen-arc-command-chrome":
    "Float the address bar over a full-bleed page, Arc style.",
  "zen-ask-my-tabs":
    "Choose pages and edit exactly what goes to your assistant.",
  "zen-compact-sidebar":
    "Hide the sidebar until you hover over it. Keep the address bar visible.",
  "zen-dual-toolbar": "Give the full address its own toolbar above the page.",
  "zen-link-scrolling":
    "Scroll two versions of a document together in split view.",
  "zen-right-sidebar": "Move the tab sidebar to the right edge of the window.",
  "zen-smart-history": "Search a site within a date range from your keyboard.",
  "zen-snooze-tabs":
    "Send a research tab away until tomorrow morning and have it reopen in its workspace.",
  "zen-tab-cleanup":
    "Close duplicate and idle tabs in one pass and restore them later.",
  "zen-website-redesign": "Save a type size and contrast setting for one site.",
  "code-server-ask-selection": "Copy selected code and its file name for chat.",
  "code-server-modern-workbench":
    "Move the toolbar above the sidebar and press Cmd+K to ask an agent about selected code.",
  "code-server-vertical-tabs":
    "Search open files by editor group in a vertical sidebar.",
  "immich-library-shortcuts":
    "Press Alt + Shift + 1, 2 or 3 to open Photos, Albums or Favorites.",
  "immich-selection-focus":
    "Dim unselected thumbnails while you choose photos.",
  "immich-thumbnail-privacy": "Reveal each photo on hover or keyboard focus.",
  "dbeaver-query-studio":
    "See more SQL and results with a smaller toolbar and compact, striped rows.",
  "syncthing-sync-help":
    "Review a report that omits folder names, paths and device IDs.",
  ...enUS.store.modSummaries,
};

// The existing localized summaries.
export const legacySummaryKeys: Partial<Record<string, string>> = {
  "simple-sidebar": "store.sidebarMod",
  "browser-element-picker": "store.pickerMod",
};
const legacySummaries: Partial<Record<string, string>> = {
  "simple-sidebar": "Pin your chats and spot replies at a glance.",
  "browser-element-picker":
    "Point to a page element to show your agent what to change.",
};

export function modName(id: string) {
  return Object.hasOwn(names, id) ? names[id as Mod["id"]] : id;
}

export function modSummary(id: string) {
  return legacySummaries[id] ?? summaries[id as Mod["id"]] ?? "";
}
