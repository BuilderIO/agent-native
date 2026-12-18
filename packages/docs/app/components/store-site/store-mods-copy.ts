import { useT } from "@agent-native/core/client/i18n";

import enUS from "../../i18n/en-US";
import { apps } from "./store-content";
import type { Mod, ModAppId } from "./store-mods-data";

// Keep the original T3 summary keys so translated locales stay intact.
const names: Record<Mod["id"], string> = {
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
  "appflowy-export-markdown": "Keep headings, checklists, tables and code.",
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
    "Turn six nearly identical grays into one consistent fill across the selection.",
  "openpencil-remap-fonts":
    "Switch a page to a new typeface and map missing Semibold to Medium in one pass.",
  "openpencil-simulate-colorblindness":
    "See which red and green chart lines become indistinguishable without changing a single fill.",
  "openpencil-spacing-guides": "Spot the one uneven gap in a row of cards.",
  "openpencil-stress-test-text":
    "Stretch labels by 35% to see which buttons break when the design gets translated.",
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
    "Give code more room with a compact toolbar and softer tabs.",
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
const legacySummaryKeys: Partial<Record<string, string>> = {
  "simple-sidebar": "store.sidebarMod",
  "browser-element-picker": "store.pickerMod",
};
const legacySummaries: Partial<Record<string, string>> = {
  "simple-sidebar": "Pin your chats and spot replies at a glance.",
  "browser-element-picker":
    "Point to a page element to show your agent what to change.",
};

const appNames = new Map(apps.map((app) => [app.id, app.name]));

export function modName(id: string) {
  return Object.hasOwn(names, id) ? names[id as Mod["id"]] : id;
}

export function modSummary(id: string) {
  return legacySummaries[id] ?? summaries[id as Mod["id"]] ?? "";
}

export function useModCopy() {
  const t = useT();
  const s = (key: string, defaultValue: string) =>
    t(`store.mods.${key}`, { defaultValue });
  return {
    allApps: s("allApps", "All apps"),
    filterByApp: s("filterByApp", "Filter mods by app"),
    appName: (id: Exclude<ModAppId, "t3">) =>
      s(`app.${id}`, appNames.get(id) ?? id),
    name: (id: string) => s(`${id}.name`, modName(id)),
    summary: (id: string) => {
      const legacy = legacySummaryKeys[id];
      return legacy
        ? t(legacy, { defaultValue: modSummary(id) })
        : t(`store.modSummaries.${id}`, { defaultValue: modSummary(id) });
    },
  };
}
