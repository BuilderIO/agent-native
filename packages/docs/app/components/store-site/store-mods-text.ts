import enUS from "../../i18n/en-US";
import type { Mod } from "./store-mods-data";

// Keep the original T3 summary keys so translated locales stay intact.
const names: Record<Mod["id"], string> = {
  ...enUS.store.modNames,
  "lapce-review-changes": "Review changes",
  "codeedit-review-changes": "Review changes",
  "mailspring-split-inbox": "Split inbox",
  "chrome-devtools-quick-ports": "Quick Dev Server Presets",
  "chrome-devtools-responsive-bar": "Responsive Viewport Bar",
  "mailspring-check-recipients": "Check recipients",
  "mailspring-palette": "Mail commands",
  "mailspring-smart-followups": "Follow-up nudges",
  "storybook-story-jump": "Quick Story Jump",
  "storybook-viewport-bar": "Responsive Viewport Bar",
};
const summaries: Partial<Record<Mod["id"], string>> = {
  "excalidraw-dark":
    "Work on a true black canvas in dark mode while your photos keep their colors.",
  "chrome-devtools-quick-ports":
    "Fill in the localhost address for Vite, Next.js, Astro or Storybook in one click. It doesn’t scan your ports.",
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
