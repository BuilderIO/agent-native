import { useT } from "@agent-native/core/client/i18n";

import type { ModAppId } from "./store-mods-data";

// English defaults for the Mods catalog. Keys live under store.mods.*; the two
// original T3 mods keep their existing store.sidebarMod and store.pickerMod
// summaries so translated locales stay intact.
const names: Record<string, string> = {
  "simple-sidebar": "Simple Sidebar",
  "browser-element-picker": "Browser Element Picker",
  inbox: "Inbox",
  "local-assistant-mentions": "Assistant Mentions",
  "calendar-focus-blocks": "Focus Blocks",
  "calendar-meeting-briefs": "Pre-Meeting Briefs",
  "calendar-conflict-preview": "Conflict Preview",
  "meetings-to-tasks": "Meetings to Tasks",
  "mail-priority-inbox": "Priority Inbox",
  "mail-split-pane": "Split Reading Pane",
  "mail-compose-dock": "Docked Compose",
  "mail-unanswered-questions": "Unanswered Questions",
  "slack-priority-feed": "Priority Feed",
  "slack-new-replies": "Reply Catch-up",
  "tasks-meeting-follow-ups": "Meeting Follow-ups",
  "merge-review-draft-tray": "Review Draft Tray",
  "content-promise-checklist": "Reviewed Promise Checklist",
  "figcraft-classic-tools": "Classic Tools",
  "photocraft-history-wipe": "History Wipe",
  "pdfcraft-compare-ocr": "Compare OCR",
  "hyperframes-linked-narration": "Linked Narration",
  "squoosh-batch-compression": "Batch Compression",
  "excalidraw-code-window": "Code Window",
};

const summaries: Record<string, string> = {
  inbox: "See every paused chat that needs your approval or answer.",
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
  "slack-priority-feed": "Sort unread team activity by importance.",
  "slack-new-replies":
    "Compare new replies with your unsent draft and add a sentence you can undo.",
  "tasks-meeting-follow-ups":
    "Review agent-proposed tasks and edits from meetings before applying them.",
  "merge-review-draft-tray": "Keep your pending review comments in one tray.",
  "content-promise-checklist":
    "Find promises in your own note, jump to each one, and add a checklist.",
  "figcraft-classic-tools":
    "Move labeled tools above the canvas with flyouts that open below.",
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
const legacySummaryKeys: Record<string, string> = {
  "simple-sidebar": "store.sidebarMod",
  "browser-element-picker": "store.pickerMod",
};
const legacySummaries: Record<string, string> = {
  "simple-sidebar": "Pin your chats and spot replies at a glance.",
  "browser-element-picker":
    "Point to a page element to show your agent what to change.",
};

const appNames: Record<Exclude<ModAppId, "t3">, string> = {
  "agent-native": "Agent-Native",
  calendar: "Calendar",
  mail: "Mail",
  meetings: "Meetings",
  chat: "Team Chat",
  tasks: "Tasks",
  merge: "Merge",
  docs: "Docs",
  figcraft: "FigCraft",
  photocraft: "PhotoCraft",
  pdfcraft: "PdfCraft",
  excalidraw: "Excalidraw",
  squoosh: "Squoosh",
  hyperframes: "HyperFrames",
};

export function useModCopy() {
  const t = useT();
  const s = (key: string, defaultValue: string) =>
    t(`store.mods.${key}`, { defaultValue });
  return {
    allApps: s("allApps", "All apps"),
    filterByApp: s("filterByApp", "Filter mods by app"),
    appName: (id: Exclude<ModAppId, "t3">) => s(`app.${id}`, appNames[id]),
    name: (id: string) => s(`${id}.name`, names[id] ?? id),
    summary: (id: string) => {
      const legacy = legacySummaryKeys[id];
      return legacy
        ? t(legacy, { defaultValue: legacySummaries[id] })
        : s(`${id}.summary`, summaries[id] ?? "");
    },
  };
}
