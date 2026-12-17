export type ModAppId =
  | "t3"
  | "agent-native"
  | "calendar"
  | "mail"
  | "meetings"
  | "super-productivity"
  | "appflowy"
  | "dbeaver"
  | "opencode"
  | "posthog"
  | "merge"
  | "docs"
  | "figcraft"
  | "photocraft"
  | "pdfcraft"
  | "excalidraw"
  | "squoosh"
  | "hyperframes";

export const mods = [
  { id: "simple-sidebar", app: "t3" },
  { id: "mail-priority-inbox", app: "mail" },
  { id: "figcraft-classic-tools", app: "figcraft" },
  { id: "calendar-conflict-preview", app: "calendar" },
  { id: "browser-element-picker", app: "t3" },
  { id: "mail-split-pane", app: "mail" },
  { id: "excalidraw-code-window", app: "excalidraw" },
  { id: "inbox", app: "t3" },
  { id: "photocraft-history-wipe", app: "photocraft" },
  { id: "calendar-focus-blocks", app: "calendar" },
  { id: "merge-review-draft-tray", linkOnly: true, app: "merge" },
  { id: "mail-compose-dock", app: "mail" },
  { id: "mail-unanswered-questions", app: "mail" },
  { id: "calendar-meeting-briefs", app: "calendar" },
  { id: "meetings-to-tasks", app: "meetings" },
  { id: "content-promise-checklist", linkOnly: true, app: "docs" },
  { id: "local-assistant-mentions", app: "agent-native" },
  { id: "pdfcraft-compare-ocr", app: "pdfcraft" },
  { id: "hyperframes-linked-narration", app: "hyperframes" },
  { id: "squoosh-batch-compression", app: "squoosh" },
  { id: "super-productivity-alltasks", app: "super-productivity" },
  { id: "super-productivity-freshstart", app: "super-productivity" },
  { id: "super-productivity-focus3", app: "super-productivity" },
  { id: "dbeaver-assistant", app: "dbeaver" },
  { id: "excalidraw-slides", app: "excalidraw" },
  { id: "excalidraw-dark", app: "excalidraw" },
  { id: "last-project", app: "t3" },
  { id: "posthog-dense", app: "posthog" },
  { id: "opencode-review", app: "opencode" },
  { id: "photocraft-darkroom", app: "photocraft" },
  { id: "photocraft-comments", app: "photocraft" },
  { id: "figcraft-original-tabs", app: "figcraft" },
  { id: "appflowy-assistant", app: "appflowy" },
  { id: "figcraft-agent-mentions", app: "figcraft" },
  { id: "photocraft-agent-mentions", app: "photocraft" },
] as const satisfies readonly {
  id: string;
  app: ModAppId;
  linkOnly?: boolean;
}[];
export type Mod = (typeof mods)[number];

// Direct links and their metadata resolve against the full catalog.
export const listedMods: readonly Mod[] = mods.filter(
  (mod) => !("linkOnly" in mod),
);

export function modImage(mod: Mod) {
  if (mod.id === "meetings-to-tasks" || mod.id === "appflowy-assistant")
    return undefined;
  const extension =
    mod.id === "last-project" || mod.id === "posthog-dense" ? "svg" : "webp";
  return "/store-preview/mods/" + mod.id + "." + extension;
}
export const featuredMods = [
  "photocraft-darkroom",
  "figcraft-classic-tools",
  "excalidraw-dark",
  "excalidraw-code-window",
  "simple-sidebar",
  "browser-element-picker",
  "photocraft-history-wipe",
  "mail-priority-inbox",
  "calendar-conflict-preview",
].flatMap((id) => listedMods.find((mod) => mod.id === id) ?? []);
// Apps that have at least one mod, in catalog order.
export const modAppIds = [
  ...new Set(listedMods.map((mod) => mod.app)),
] as ModAppId[];

export const modsForApp = (app: string) =>
  listedMods.filter((mod) => mod.app === app);

export function modIcon(mod: Mod) {
  const id = mod.id.endsWith("-agent-mentions")
    ? "agent-mentions"
    : mod.id === "figcraft-original-tabs"
      ? "original-tabs"
      : mod.id;
  return "/store-preview/mods/icons/" + id + ".svg";
}
