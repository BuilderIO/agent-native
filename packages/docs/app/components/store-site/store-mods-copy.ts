import { useT } from "@agent-native/core/client/i18n";

import { firstPartyNames } from "./store-content";
import type { ModAppId } from "./store-mods-data";

// English defaults for the Mods catalog. Keys live under store.mods.*; the two
// original T3 mods keep their existing store.sidebarMod and store.pickerMod
// summaries so translated locales stay intact.
const names: Partial<Record<string, string>> = {
  "photocraft-agent-mentions": "Agent mentions",
  "figcraft-agent-mentions": "Agent mentions",
  "appflowy-assistant": "Ask an assistant",
  "figcraft-original-tabs": "Original tabs",
  "photocraft-comments": "Layer comments",
  "photocraft-darkroom": "Darkroom Layout",
  "opencode-review": "Review progress",
  "posthog-dense": "Dense dashboards",
  "last-project": "New Chat in Last Project",
  inbox: "Inbox",
  "excalidraw-dark": "Fixed Dark Mode",
  "excalidraw-slides": "Slides sidebar",
  "dbeaver-assistant": "Ask an assistant about SQL",
  "super-productivity-focus3": "Daily Focus 3",
  "super-productivity-freshstart": "Overdue Fresh Start",
  "super-productivity-alltasks": "All Tasks",
  "simple-sidebar": "Simple Sidebar",
  "browser-element-picker": "Browser Element Picker",
  "local-assistant-mentions": "Assistant Mentions",
  "calendar-focus-blocks": "Focus Blocks",
  "calendar-meeting-briefs": "Pre-Meeting Briefs",
  "calendar-conflict-preview": "Conflict Preview",
  "meetings-to-tasks": "Meetings to Tasks",
  "mail-priority-inbox": "Priority Inbox",
  "mail-split-pane": "Split Reading Pane",
  "mail-compose-dock": "Docked Compose",
  "mail-unanswered-questions": "Unanswered Questions",
  "merge-review-draft-tray": "Review Draft Tray",
  "content-promise-checklist": "Reviewed Promise Checklist",
  "figcraft-classic-tools": "Classic UI",
  "photocraft-history-wipe": "History Wipe",
  "pdfcraft-compare-ocr": "Compare OCR",
  "hyperframes-linked-narration": "Linked Narration",
  "squoosh-batch-compression": "Batch Compression",
  "excalidraw-code-window": "Code Window",
};

const summaries: Partial<Record<string, string>> = {
  "photocraft-agent-mentions": "Tag Claude or Codex in a comment.",
  "figcraft-agent-mentions": "Tag Claude or Codex in a comment.",
  "appflowy-assistant": "Ask about selected text on a page.",
  "figcraft-original-tabs": "Open each design file in its own tab.",
  "photocraft-comments": "Leave a note on the selected layer.",
  "photocraft-darkroom":
    "Edit photos edge to edge with the controls tucked away.",
  "opencode-review": "Mark a file reviewed and jump to the next diff.",
  "posthog-dense": "Fit more charts on each dashboard.",
  "last-project": "Press ⌘N to start a chat in your current or last project.",
  inbox: "Find chats that need a response.",
  "excalidraw-dark": "Keep ink and photo colors true.",
  "excalidraw-slides": "Sort slides left to right.",
  "dbeaver-assistant": "Ask about selected SQL without running it.",
  "super-productivity-focus3":
    "Pin three tasks for today and fold the rest away.",
  "super-productivity-freshstart":
    "Reschedule overdue tasks without moving deadlines.",
  "super-productivity-alltasks": "Search tasks across all your projects.",
  "local-assistant-mentions":
    "Tag a named desktop assistant in a Docs comment or Team Chat thread.",
  "calendar-focus-blocks":
    "Find two-hour openings and review a focus block before saving it.",
  "calendar-meeting-briefs":
    "Generate a private prep brief directly from a calendar event.",
  "calendar-conflict-preview":
    "See overlapping events and preview a new time before you save.",
  "meetings-to-tasks":
    "Turn saved meeting action items into task proposals for review.",
  "mail-priority-inbox":
    "See the conversations that need your attention first.",
  "mail-split-pane": "Keep your inbox list open on the left while reading.",
  "mail-compose-dock": "Keep your inbox in view while writing a new message.",
  "mail-unanswered-questions":
    "Check every question in a message before you reply.",
  "merge-review-draft-tray": "Keep your pending review comments in one tray.",
  "content-promise-checklist":
    "Find promises in your own note, jump to each one, and add a checklist.",
  "figcraft-classic-tools":
    "Dock tools across the top, with Layers on the left and Design on the right.",
  "photocraft-history-wipe":
    "Drag a divider to compare the canvas with a pinned history state.",
  "pdfcraft-compare-ocr":
    "Compare embedded text with a new scan and choose which regions to replace.",
  "hyperframes-linked-narration":
    "Audition a new take and replace a caption and its audio together.",
  "squoosh-batch-compression":
    "Compare sizes and download JPEGs from a batch of images.",
  "excalidraw-code-window":
    "Add editable code blocks with syntax colors and optional window controls.",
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

const appNames: Record<Exclude<ModAppId, "t3">, string> = {
  "agent-native": "Agent-Native",
  ...firstPartyNames,
  figcraft: "FigCraft",
  photocraft: "PhotoCraft",
  pdfcraft: "PdfCraft",
  excalidraw: "Excalidraw",
  squoosh: "Squoosh",
  hyperframes: "HyperFrames",
  appflowy: "AppFlowy",
  dbeaver: "DBeaver",
  posthog: "PostHog",
  opencode: "OpenCode",
  "super-productivity": "Super Productivity",
};

export function modName(id: string) {
  return names[id] ?? id;
}

export function modSummary(id: string) {
  return legacySummaries[id] ?? summaries[id] ?? "";
}

export function useModCopy() {
  const t = useT();
  const s = (key: string, defaultValue: string) =>
    t(`store.mods.${key}`, { defaultValue });
  return {
    allApps: s("allApps", "All apps"),
    filterByApp: s("filterByApp", "Filter mods by app"),
    appName: (id: Exclude<ModAppId, "t3">) => s(`app.${id}`, appNames[id]),
    name: (id: string) => s(`${id}.name`, modName(id)),
    summary: (id: string) => {
      const legacy = legacySummaryKeys[id];
      return legacy
        ? t(legacy, { defaultValue: modSummary(id) })
        : s(`${id}.summary`, modSummary(id));
    },
  };
}
