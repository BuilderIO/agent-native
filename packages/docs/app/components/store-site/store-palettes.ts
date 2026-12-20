import { featuredApps } from "./store-content";

export type TileTheme = {
  family: string;
  surface: string;
  action: string;
};

function pastel(family: string, surface: string): TileTheme {
  return { family, surface, action: "bg-white text-inherit" };
}

// The existing illustrated tiles have preferred art direction. Keep their
// gradients and foregrounds together when another card borrows a theme.
const preferred = {
  photocraft: {
    family: "teal",
    surface: "from-[#07303e] to-[#196e7d] text-white",
    action: "bg-white text-[#07303e]",
  },
  figcraft: pastel("aqua", "from-[#c8efeb] to-[#94d9ed] text-[#0e3c56]"),
  hyperframes: pastel("peach", "from-[#ffdfb5] to-[#ffaf94] text-[#4c251f]"),
  calendar: pastel("peach", "from-[#ffe5cb] to-[#ffae9b] text-[#581b21]"),
  mail: pastel("blue", "from-[#dbefff] to-[#8fbcff] text-[#092858]"),
  t3: {
    family: "violet",
    surface: "from-[#43267a] to-[#5255a9] text-white",
    action: "bg-white text-[#43267a]",
  },
  opencode: {
    family: "blue",
    surface: "from-[#173672] to-[#3675b3] text-white",
    action: "bg-white text-[#173672]",
  },
  dbeaver: {
    family: "violet",
    surface: "from-[#28224c] to-[#5255a9] text-white",
    action: "bg-white text-[#28224c]",
  },
  "super-productivity": pastel(
    "teal",
    "from-[#baf5df] to-[#6cd7c7] text-[#073c36]",
  ),
  plannotator: pastel("blue", "from-[#d4f5ff] to-[#7ac5fb] text-[#103354]"),
} satisfies Record<string, TileTheme>;

const byApp: Partial<Record<string, TileTheme>> = preferred;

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

const choices = [
  pastel("violet", "from-[#dedcff] to-[#aca5fa] text-[#242052]"),
  preferred.photocraft,
  preferred.hyperframes,
  pastel("green", `${greenTint} text-[#073c36]`),
  pastel("rose", `${roseTint} text-[#581b21]`),
  preferred.mail,
  preferred.figcraft,
] as const;

// Eight independently scrollable Featured cards can sit above any Creative
// pair. Reserve three more families for when the usual palette is exhausted.
const extraThemes = [
  pastel("butter", "from-[#fff3bf] to-[#ffe088] text-[#513408]"),
  pastel("slate", "from-[#e7edf7] to-[#becddb] text-[#152637]"),
  pastel("orchid", "from-[#f8ddff] to-[#e7b2f3] text-[#461552]"),
];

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
  let blocked = new Set(previous.map((theme) => theme.family));
  const row = new Set<string>();
  const preferredThemes = items.map((item) => byApp[item.app ?? item.id]);
  return items.map((item, index) => {
    if (index && index % columns === 0) {
      blocked = new Set(row);
      row.clear();
    }
    const available = (theme: TileTheme) =>
      !blocked.has(theme.family) && !row.has(theme.family);
    const authored = preferredThemes[index];
    if (authored && available(authored)) {
      row.add(authored.family);
      return { item, theme: authored };
    }

    // A fallback must leave space for authored art later in this row.
    const rest = preferredThemes.slice(
      index + 1,
      index + columns - (index % columns),
    );
    const options = choices.filter(
      (option) =>
        available(option) &&
        !rest.some((other) => other?.family === option.family),
    );
    const hash = hashId(item.id);
    const theme =
      options.find((option) => option === choices[hash % choices.length]) ??
      options.at(hash % Math.max(1, options.length)) ??
      choices.find(available) ??
      extraThemes.find(available) ??
      choices.find((option) => !row.has(option.family)) ??
      choices[0];
    row.add(theme.family);
    return { item, theme };
  });
}

// Featured may be paged or swiped independently of the categories.
export const featuredTiles = themedTiles(featuredApps, [], featuredApps.length);
