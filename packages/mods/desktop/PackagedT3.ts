import agentInboxPatch from "../../../mods/t3/agent-inbox/changes.patch?raw";
import agentInboxGuide from "../../../mods/t3/agent-inbox/README.md?raw";
import browserElementPickerPatch from "../../../mods/t3/browser-element-picker/changes.patch?raw";
import browserElementPickerGuide from "../../../mods/t3/browser-element-picker/README.md?raw";
import lastProjectPatch from "../../../mods/t3/last-project/changes.patch?raw";
import lastProjectGuide from "../../../mods/t3/last-project/README.md?raw";
import simpleSidebarPatch from "../../../mods/t3/simple-sidebar/changes.patch?raw";
import simpleSidebarGuide from "../../../mods/t3/simple-sidebar/README.md?raw";
import threadCompactionPatch from "../../../mods/t3/thread-compaction/changes.patch?raw";
import threadCompactionGuide from "../../../mods/t3/thread-compaction/README.md?raw";
import threadNotificationsPatch from "../../../mods/t3/thread-notifications/changes.patch?raw";
import threadNotificationsGuide from "../../../mods/t3/thread-notifications/README.md?raw";
import { sourcePackages } from "./sourcePackages.ts";

function payload(
  id:
    | "simple-sidebar"
    | "browser-element-picker"
    | "agent-inbox"
    | "last-project"
    | "thread-compaction"
    | "thread-notifications",
  patch: string,
  context: string,
) {
  const { manifest } = sourcePackages[id];
  return {
    version: 1,
    app: "t3",
    base: manifest.base,
    name: manifest.title,
    instructions: manifest.metadata.intent,
    patch,
    context,
  } as const;
}
export const simpleSidebar = payload(
  "simple-sidebar",
  simpleSidebarPatch,
  simpleSidebarGuide,
);
export const browserElementPicker = payload(
  "browser-element-picker",
  browserElementPickerPatch,
  browserElementPickerGuide,
);
export const agentInbox = payload(
  "agent-inbox",
  agentInboxPatch,
  agentInboxGuide,
);
export const lastProject = payload(
  "last-project",
  lastProjectPatch,
  lastProjectGuide,
);
export const threadCompaction = payload(
  "thread-compaction",
  threadCompactionPatch,
  threadCompactionGuide,
);
export const threadNotifications = payload(
  "thread-notifications",
  threadNotificationsPatch,
  threadNotificationsGuide,
);

export const t3StarterMods = [
  lastProject,
  threadCompaction,
  threadNotifications,
] as const;
