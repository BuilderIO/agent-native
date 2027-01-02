import agentInboxPatch from "../../../mods/t3/agent-inbox/changes.patch?raw";
import agentInboxGuide from "../../../mods/t3/agent-inbox/README.md?raw";
import browserElementPickerPatch from "../../../mods/t3/browser-element-picker/changes.patch?raw";
import browserElementPickerGuide from "../../../mods/t3/browser-element-picker/README.md?raw";
import captainsPatch from "../../../mods/t3/captains/changes.patch?raw";
import captainsGuide from "../../../mods/t3/captains/README.md?raw";
import foyerActivityPatch from "../../../mods/t3/foyer-activity/changes.patch?raw";
import foyerActivityGuide from "../../../mods/t3/foyer-activity/README.md?raw";
import foyerFleetPatch from "../../../mods/t3/foyer-fleet/changes.patch?raw";
import foyerFleetGuide from "../../../mods/t3/foyer-fleet/README.md?raw";
import foyerPatch from "../../../mods/t3/foyer/changes.patch?raw";
import foyerGuide from "../../../mods/t3/foyer/README.md?raw";
import imageSwitcherPatch from "../../../mods/t3/image-switcher/changes.patch?raw";
import imageSwitcherGuide from "../../../mods/t3/image-switcher/README.md?raw";
import j3CodePatch from "../../../mods/t3/j3-code/changes.patch?raw";
import j3CodeGuide from "../../../mods/t3/j3-code/README.md?raw";
import lastProjectPatch from "../../../mods/t3/last-project/changes.patch?raw";
import lastProjectGuide from "../../../mods/t3/last-project/README.md?raw";
import simpleSidebarPatch from "../../../mods/t3/simple-sidebar/changes.patch?raw";
import simpleSidebarGuide from "../../../mods/t3/simple-sidebar/README.md?raw";
import threadCompactionPatch from "../../../mods/t3/thread-compaction/changes.patch?raw";
import threadCompactionGuide from "../../../mods/t3/thread-compaction/README.md?raw";
import threadNotificationsPatch from "../../../mods/t3/thread-notifications/changes.patch?raw";
import threadNotificationsGuide from "../../../mods/t3/thread-notifications/README.md?raw";
import workspacePanelPatch from "../../../mods/t3/workspace-panel/changes.patch?raw";
import workspacePanelGuide from "../../../mods/t3/workspace-panel/README.md?raw";
import { sourcePackages } from "./sourcePackages.ts";

function payload(
  id:
    | "simple-sidebar"
    | "browser-element-picker"
    | "agent-inbox"
    | "last-project"
    | "j3-code"
    | "foyer"
    | "foyer-fleet"
    | "foyer-activity"
    | "workspace-panel"
    | "image-switcher"
    | "captains"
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
export const j3Code = payload("j3-code", j3CodePatch, j3CodeGuide);
export const foyer = payload("foyer", foyerPatch, foyerGuide);
export const foyerFleet = payload(
  "foyer-fleet",
  foyerFleetPatch,
  foyerFleetGuide,
);
export const foyerActivity = payload(
  "foyer-activity",
  foyerActivityPatch,
  foyerActivityGuide,
);
export const workspacePanel = payload(
  "workspace-panel",
  workspacePanelPatch,
  workspacePanelGuide,
);
export const imageSwitcher = payload(
  "image-switcher",
  imageSwitcherPatch,
  imageSwitcherGuide,
);
export const captains = payload("captains", captainsPatch, captainsGuide);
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
  j3Code,
  foyer,
  foyerFleet,
  foyerActivity,
  workspacePanel,
  imageSwitcher,
  captains,
  threadCompaction,
  threadNotifications,
] as const;
