// Real mods, one app each. T3 Code carries the three mods the website
// supports; the rest are the desktop app's starter mods and the reviewed
// editor patches for the apps beside it.
export type ModAppId =
  | "t3"
  | "agent-native"
  | "calendar"
  | "mail"
  | "meetings"
  | "chat"
  | "tasks"
  | "merge"
  | "docs"
  | "figcraft"
  | "photocraft"
  | "pdfcraft"
  | "excalidraw"
  | "squoosh"
  | "hyperframes";

// shot: true when /store-preview/mods/<id>.webp holds a real feature crop.
export const mods = [
  { id: "simple-sidebar", app: "t3", shot: true },
  { id: "mail-priority-inbox", app: "mail", shot: true },
  { id: "figcraft-classic-tools", app: "figcraft", shot: false },
  { id: "calendar-conflict-preview", app: "calendar", shot: true },
  { id: "browser-element-picker", app: "t3", shot: true },
  { id: "mail-split-pane", app: "mail", shot: false },
  { id: "excalidraw-code-window", app: "excalidraw", shot: false },
  { id: "slack-priority-feed", app: "chat", shot: false },
  { id: "inbox", app: "t3", shot: false },
  { id: "photocraft-history-wipe", app: "photocraft", shot: false },
  { id: "calendar-focus-blocks", app: "calendar", shot: false },
  { id: "merge-review-draft-tray", app: "merge", shot: true },
  { id: "mail-compose-dock", app: "mail", shot: true },
  { id: "mail-unanswered-questions", app: "mail", shot: true },
  { id: "calendar-meeting-briefs", app: "calendar", shot: false },
  { id: "meetings-to-tasks", app: "meetings", shot: false },
  { id: "slack-new-replies", app: "chat", shot: false },
  { id: "tasks-meeting-follow-ups", app: "tasks", shot: false },
  { id: "content-promise-checklist", app: "docs", shot: false },
  { id: "local-assistant-mentions", app: "agent-native", shot: false },
  { id: "pdfcraft-compare-ocr", app: "pdfcraft", shot: false },
  { id: "hyperframes-linked-narration", app: "hyperframes", shot: false },
  { id: "squoosh-batch-compression", app: "squoosh", shot: false },
] as const satisfies readonly { id: string; app: ModAppId; shot: boolean }[];

export type Mod = (typeof mods)[number];

// Apps that have at least one mod, in catalog order.
export const modAppIds = [...new Set(mods.map((mod) => mod.app))] as ModAppId[];

export const modsForApp = (app: string) =>
  mods.filter((mod) => mod.app === app);
