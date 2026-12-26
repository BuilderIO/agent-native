import { modDetail } from "./store-mod-details";
import {
  type Mod,
  everydayMods,
  isReleasedMod,
  modCardVideo,
  modImage,
  mods,
} from "./store-mods-data";

// Lead with visually distinct tools on hosts that have many illustrated mods.
const detailPicks = new Set([
  "excalidraw-tidy-diagram",
  "excalidraw-paste-table",
  "excalidraw-export-grid",
  "excalidraw-code-window",
  "openpencil-remap-fonts",
  "openpencil-spacing-guides",
  "openpencil-preview-breakpoints",
  "openpencil-simulate-colorblindness",
  "figcraft-explode-layers",
  "figcraft-merge-shades",
  "figcraft-classic-tools",
  "figcraft-check-tap-zones",
  "figcraft-stress-test-text",
  "photocraft-history-wipe",
  "photocraft-darkroom",
  "photocraft-separate-texture",
  "photocraft-check-fringes",
]);

/** Clips come first, then mods people can get, then the picks above. */
export function rankPromos(list: readonly Mod[]) {
  const checks: ((mod: Mod) => boolean)[] = [
    (mod) => !!modCardVideo(mod),
    isReleasedMod,
    (mod) => everydayMods.includes(mod),
    (mod) => detailPicks.has(mod.id),
    (mod) => !!modDetail(mod),
  ];
  return [...list].sort((a, b) => {
    const decisive = checks.find((check) => check(a) !== check(b));
    return decisive ? Number(decisive(b)) - Number(decisive(a)) : 0;
  });
}

/** How many of an app's mods a page shows large. */
export const largeModCount = 4;

/** One app's mods as pages and their Markdown list them, the large ones first. */
export function modsInOrder(list: readonly Mod[]) {
  if (list.length <= largeModCount) return list;
  const pictured = (mod: Mod) => Number(!!modImage(mod));
  // A guide sends its mods to the browser as copies, so compare them by id.
  const ids = new Set<string>(list.map(({ id }) => id));
  // Start from the catalog's order, so every page picks the same four.
  return rankPromos(mods.filter(({ id }) => ids.has(id))).sort(
    (a, b) => pictured(b) - pictured(a),
  );
}
