import { featuredApps } from "./store-content";

const finishes = ["aurora", "ribbon", "silk", "sorbet"] as const;
type Finish = (typeof finishes)[number];
const illustrations: Partial<Record<string, Finish>> = {
  excalidraw: "sorbet",
  openpencil: "ribbon",
  immich: "silk",
  photocraft: "aurora",
  figcraft: "ribbon",
  hyperframes: "silk",
  ghostty: "aurora",
};
function colors(
  family: string,
  tone: string,
  color: string,
  day: readonly [string, string, string, string],
  night: readonly [string, string, string, string],
) {
  return {
    family,
    tone,
    style: {
      color,
      // Keeps the dark text readable until the gradient's stylesheet arrives.
      backgroundColor: day[0],
      "--day-a": day[0],
      "--day-b": day[1],
      "--day-c": day[2],
      "--day-d": day[3],
      "--night-a": night[0],
      "--night-b": night[1],
      "--night-c": night[2],
      "--night-d": night[3],
    },
  };
}
type Swatch = ReturnType<typeof colors>;
export type TileTheme = Swatch & { finish: Finish };

const palette = {
  blue: colors(
    "blue",
    "blue",
    "#102046",
    ["#dbf6ff", "#93e7ff", "#958bff", "#e4ceff"],
    ["#9ad8ff", "#69e2ff", "#998cff", "#ca94ff"],
  ),
  rose: colors(
    "rose",
    "coral",
    "#370f27",
    ["#ffdfcd", "#ffed9d", "#ff83ab", "#9d9aff"],
    ["#ffc7ca", "#ffe789", "#ff7398", "#af94ff"],
  ),
  teal: colors(
    "teal",
    "blue",
    "#082c36",
    ["#bdfce6", "#74eff7", "#8bbaff", "#c9ffe8"],
    ["#88eccb", "#5be7e0", "#87aaff", "#9ef4eb"],
  ),
  purple: colors(
    "purple",
    "purple",
    "#21133b",
    ["#e4dbff", "#c9dbff", "#aaa3ff", "#fbb7fa"],
    ["#c0b5ff", "#98baff", "#9486ff", "#f19bff"],
  ),
  coral: colors(
    "coral",
    "coral",
    "#3c1428",
    ["#ffddd1", "#ffd484", "#ff939f", "#fee7b9"],
    ["#ffd5be", "#ffb880", "#ff809e", "#ffc4a9"],
  ),
  green: colors(
    "green",
    "green",
    "#102d2c",
    ["#d5fabf", "#9bfaff", "#44e0c3", "#d2ff80"],
    ["#b7f9c5", "#58eadd", "#39cdbb", "#dfff74"],
  ),
  gold: colors(
    "gold",
    "gold",
    "#3b1c10",
    ["#ffe6aa", "#fff3c2", "#ffb95e", "#ff9981"],
    ["#ffd196", "#ffec86", "#ffab50", "#ff8871"],
  ),
  neutral: colors(
    "neutral",
    "blue",
    "#14263e",
    ["#eaf2ff", "#c0effe", "#bcb5fb", "#d0eefe"],
    ["#becee9", "#96deef", "#a49ae9", "#a4def4"],
  ),
  lime: colors(
    "lime",
    "green",
    "#153220",
    ["#efffaf", "#f5fca5", "#37d5a3", "#79d7ff"],
    ["#cafa9b", "#f3ff73", "#28c195", "#60bdff"],
  ),
  peach: colors(
    "peach",
    "coral",
    "#3b101c",
    ["#ffedd1", "#ffd2a5", "#ff8a94", "#ffa2c5"],
    ["#ffdbb8", "#ffc686", "#ff7d91", "#ff94c0"],
  ),
  iris: colors(
    "iris",
    "purple",
    "#240d3a",
    ["#e1caff", "#ffebff", "#a780ff", "#ff94c9"],
    ["#d8baff", "#fee2ff", "#9c75fa", "#ff74c3"],
  ),
};
export const byApp: Partial<Record<string, Swatch>> = {
  excalidraw: palette.rose,
  immich: palette.lime,
  mail: palette.blue,
  calendar: palette.coral,
  "zen-agent-split-view": palette.coral,
  "zen-tab-cleanup": palette.coral,
  t3: palette.purple,
  hyperframes: palette.coral,
  drawdb: palette.teal,
  lightcraft: palette.teal,
  gridcraft: palette.teal,
  figcraft: palette.teal,
  "super-productivity": palette.green,
  mermaid: palette.green,
  soundcraft: palette.green,
  memos: palette.green,
  comfyui: palette.purple,
  univer: palette.green,
  opencode: palette.blue,
  svgedit: palette.blue,
  pdfcraft: palette.blue,
  "code-server": palette.blue,
  jsoncrack: palette.coral,
  vectorcraft: palette.coral,
  wordcraft: palette.coral,
  openclaw: palette.coral,
  dbeaver: palette.purple,
  filmcraft: palette.purple,
  notecraft: palette.purple,
  "zed-test-screenshot": palette.blue,
  "ghostty-tag-agent": palette.green,
  ghostty: palette.purple,
  plannotator: palette.blue,
  markmap: palette.blue,
  syncthing: palette.blue,
  stackedit: palette.gold,
  "actual-budget": palette.purple,
  jspaint: palette.gold,
  effectcraft: palette.gold,
  "open-webui": palette.gold,
  zen: palette.coral,
  brave: palette.purple,
  zed: palette.blue,
  openpencil: palette.iris,
  opendesign: palette.neutral,
  presenton: palette.purple,
  openslide: palette.coral,
  opendaw: palette.neutral,
  pireel: palette.purple,
  "chrome-devtools": palette.blue,
  storybook: palette.rose,
  musescore: palette.blue,
  helio: palette.purple,
  audacity: palette.purple,
  photocraft: palette.teal,
  "vscode-canvas": palette.blue,
  "photocraft-darkroom": palette.teal,
  "vscode-live-component": palette.teal,
  "vscode-agent-workbench": palette.iris,
  "vscode-pr-map": palette.blue,
  "vscode-peel-stack": palette.coral,
  "simple-sidebar": palette.blue,
  "figcraft-explode-layers": palette.rose,
  "figcraft-classic-tools": palette.blue,
  "browser-element-picker": palette.green,
  "photocraft-history-wipe": palette.green,
  "opendesign-comments": palette.neutral,
  "presenton-comments": palette.purple,
  "openpencil-agent-mentions": palette.green,
  "zen-ask-my-tabs": palette.green,
  "zen-link-scrolling": palette.green,
  "zen-smart-history": palette.green,
  "zen-snooze-tabs": palette.purple,
  "zen-website-redesign": palette.purple,
  "brave-ask-my-tabs": palette.purple,
};
const greenTint = "from-[#eaf6d6] to-[#c5e39b]";
const roseTint = "from-[#ffe1ef] to-[#f2b4d2]";

// Pastel tile tints from the desktop Store. Cycled by position in a row.
const tints = [
  "from-[#ece9ff] to-[#c9c2ff]",
  "from-[#d9f6ee] to-[#a8dfe9]",
  "from-[#ffeed8] to-[#fbc9ad]",
  roseTint,
  "from-[#e3f1ff] to-[#b7d6f7]",
  greenTint,
];
export const tint = (index: number) => tints.at(index % tints.length) ?? "";

function finishAt(index: number): Finish {
  return finishes.at(index % finishes.length) ?? finishes[0];
}

function hashId(id: string) {
  let hash = 0;
  for (const char of id)
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return hash;
}

export function themedTiles<T extends { id: string; app?: string }>(
  items: readonly T[],
  previous: readonly TileTheme[] = [],
  columns = 2,
) {
  const tiles: { item: T; theme: TileTheme }[] = [];
  const width = Math.max(1, columns);
  let above = previous;
  for (let start = 0; start < items.length; start += width) {
    const row = items.slice(start, start + width);
    const used = new Set(above.map((theme) => theme.family));
    const tones = new Set(above.map((theme) => theme.tone));
    // Give a later illustrated card first claim on its color, even when
    // an earlier card needs a fallback. Never rearrange the catalog.
    const reserved: (Swatch | undefined)[] = [];
    for (const item of row) {
      const swatch = byApp[item.id] ?? byApp[item.app ?? item.id];
      if (
        !swatch ||
        used.has(swatch.family) ||
        swatch.tone === reserved.at(-1)?.tone ||
        (above.length <= 2 && tones.has(swatch.tone))
      )
        reserved.push(undefined);
      else {
        used.add(swatch.family);
        reserved.push(swatch);
      }
    }
    const current: TileTheme[] = [];
    for (const [index, item] of row.entries()) {
      const hash = hashId(item.id);
      const last = current.at(-1);
      const available = Object.values(palette).filter(
        (swatch) => !used.has(swatch.family),
      );
      const different = available.filter(
        (swatch) =>
          swatch.tone !== last?.tone &&
          swatch.tone !== reserved[index + 1]?.tone,
      );
      const distinct = different.filter((swatch) => !tones.has(swatch.tone));
      const pool = distinct.length
        ? distinct
        : different.length
          ? different
          : available;
      const regular = pool.filter(
        (swatch) => swatch !== palette.iris && swatch !== palette.lime,
      );
      const choices = regular.length ? regular : pool;
      const swatch =
        reserved[index] ?? choices.at(hash % choices.length) ?? palette.blue;
      used.add(swatch.family);
      const candidate = finishAt(hash);
      const finish =
        illustrations[item.id] ??
        (candidate === last?.finish ? finishAt(hash + 1) : candidate);
      const theme = { ...swatch, finish };
      tiles.push({ item, theme });
      current.push(theme);
    }
    above = current;
  }
  return tiles;
}

// Featured may be paged or swiped independently of the categories.
export const featuredTiles = themedTiles(featuredApps, [], featuredApps.length);
