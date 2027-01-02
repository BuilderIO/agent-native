import { modDetail } from "./store-mod-details";
import {
  type Mod,
  type ModClip,
  modCardPoster,
  modPoster,
  everydayMods,
  isReleasedMod,
  modCardVideo,
  modImage,
  mods,
} from "./store-mods-data";

// Lead with visually distinct tools on hosts that have many illustrated mods.
const detailPicks = new Set([
  "j3-code",
  "foyer",
  "excalidraw-tidy-diagram",
  "excalidraw-paste-table",
  "excalidraw-export-grid",
  "excalidraw-code-window",
  "openpencil-remap-fonts",
  "openpencil-spacing-guides",
  "openpencil-preview-breakpoints",
  "openpencil-simulate-colorblindness",
  "figcraft-explode-layers",
  "figcraft-classic-tools",
  "figcraft-stress-test-text",
  "figcraft-compare-gaps",
  "figcraft-merge-shades",
  "figcraft-check-tap-zones",
  "photocraft-history-wipe",
  "photocraft-darkroom",
  "photocraft-separate-texture",
  "photocraft-check-fringes",
]);

/** Clips come first, then mods people can get, then the picks above. */
export function rankPromos(
  list: readonly Mod[],
  extraVideos?: ReadonlySet<string>,
) {
  const checks: ((mod: Mod) => boolean)[] = [
    (mod) => !!modCardVideo(mod) || !!extraVideos?.has(mod.id),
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
export const largeModCount = 2;

/** One app's mods as pages and their Markdown list them, the large ones first. */
export function modsInOrder(
  list: readonly Mod[],
  extraVideos?: ReadonlySet<string>,
) {
  if (list.length <= largeModCount) return list;
  const pictured = (mod: Mod) => Number(!!modImage(mod));
  // A guide sends its mods to the browser as copies, so compare them by id.
  const ids = new Set<string>(list.map(({ id }) => id));
  // Start from the catalog's order, so every page picks the same two.
  return rankPromos(
    mods.filter(({ id }) => ids.has(id)),
    extraVideos,
  ).sort((a, b) => pictured(b) - pictured(a));
}

export type GuideExample = { mod: Mod; src: string; clip?: ModClip };

function task(mod: Mod) {
  return mod.id.startsWith(mod.app + "-")
    ? mod.id.slice(mod.app.length + 1)
    : mod.id;
}

function interleave(groups: readonly (readonly Mod[])[]) {
  const list: Mod[] = [];
  for (let i = 0; groups.some((group) => i < group.length); i++) {
    for (const group of groups) {
      const mod = group.at(i);
      if (mod) list.push(mod);
    }
  }
  return list;
}

export function guideModSelection(
  hostIds: readonly string[],
  mods: readonly Mod[],
  used?: ReadonlySet<string>,
  preferredIds?: readonly string[],
) {
  const seen = new Set<string>();
  const groups = hostIds.map((id) =>
    modsInOrder(
      mods.filter((mod) => {
        if (mod.app !== id || !isReleasedMod(mod) || seen.has(mod.id))
          return false;
        seen.add(mod.id);
        return true;
      }),
    ),
  );
  const fresh = (src?: string) => src && !used?.has(src.replace(/\?.*$/, ""));
  const examples = interleave(groups).flatMap<GuideExample>((mod) => {
    const clip = modCardVideo(mod);
    const poster = modPoster(mod);
    if (clip && poster && fresh(clip.src) && fresh(poster))
      return [{ mod, src: modCardPoster(mod) ?? poster, clip }];
    const image = modImage(mod);
    return image && fresh(image) ? [{ mod, src: image }] : [];
  });
  const featured: typeof examples = [];
  if (preferredIds?.length) {
    for (const id of preferredIds) {
      if (featured.length === largeModCount) break;
      const match = examples.find(
        (example) => example.mod.id === id && !featured.includes(example),
      );
      if (match) featured.push(match);
    }
  }
  for (const example of examples) {
    if (featured.length === largeModCount) break;
    const { mod } = example;
    if (
      featured.some(
        (pick) => pick.mod.app === mod.app || task(pick.mod) === task(mod),
      )
    )
      continue;
    featured.push(example);
  }
  for (const example of examples) {
    if (featured.length === largeModCount) break;
    if (!featured.includes(example)) featured.push(example);
  }
  return {
    featured,
    rows: interleave(
      groups.map((group) =>
        group.filter((mod) => !featured.some((pick) => pick.mod.id === mod.id)),
      ),
    ),
  };
}
