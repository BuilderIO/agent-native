export type App = {
  id: string;
  name: string;
  category: string;
  source: string;
  url: string;
  version?: string;
  /** Available by direct link, without a public catalog listing. */
  linkOnly?: boolean;
  icon: string;
};
export const firstPartyNames = {
  mail: "Agent-Native Mail",
  calendar: "Agent-Native Calendar",
  chat: "Agent-Native Team Chat",
  meetings: "Agent-Native Meetings",
  tasks: "Agent-Native Tasks",
  merge: "Agent-Native Merge",
  docs: "Agent-Native Docs",
  content: "Agent-Native Content",
  design: "Agent-Native Design",
  clips: "Agent-Native Clips",
} as const;

export const apps: App[] = [
  // Shared workspace links remain openable without listing these apps.
  {
    id: "docs",
    name: firstPartyNames.docs,
    category: "Productivity",
    source: "",
    url: "",
    icon: "app-docs.png",
    linkOnly: true,
  },
  {
    id: "merge",
    name: firstPartyNames.merge,
    category: "Development",
    source: "",
    url: "",
    icon: "app-merge.png",
    linkOnly: true,
  },
  {
    id: "design",
    name: firstPartyNames.design,
    source:
      "https://github.com/BuilderIO/agent-native/tree/main/templates/design",
    category: "Design",
    url: "/apps/design",
    icon: "design.png",
  },
  {
    id: "clips",
    name: firstPartyNames.clips,
    source:
      "https://github.com/BuilderIO/agent-native/tree/main/templates/clips",
    category: "Communication",
    url: "/apps/clips",
    icon: "clips.png",
  },
  {
    id: "plannotator",
    name: "Plannotator",
    source: "https://github.com/backnotprop/plannotator",
    category: "Development",
    url: "",
    icon: "plannotator.png",
  },
  {
    id: "posthog",
    name: "PostHog",
    source: "https://github.com/PostHog/posthog",
    category: "Data",
    url: "",
    icon: "posthog.svg",
  },
  {
    id: "dbeaver",
    name: "DBeaver",
    source: "https://github.com/dbeaver/dbeaver",
    category: "Data",
    url: "",
    icon: "dbeaver.png",
  },
  {
    id: "appflowy",
    name: "AppFlowy",
    source: "https://github.com/AppFlowy-IO/AppFlowy",
    category: "Productivity",
    url: "",
    icon: "appflowy.png",
  },
  {
    id: "hyperframes",
    name: "HyperFrames",
    source: "https://github.com/heygen-com/hyperframes",
    category: "Video",
    url: "",
    icon: "hyperframes.svg",
  },
  {
    id: "t3",
    name: "T3 Code", // i18n-ignore: upstream product name
    category: "Development",
    source: "https://github.com/pingdotgg/t3code",
    url: "",
    icon: "t3.png",
  },
  {
    id: "opencode",
    name: "OpenCode", // i18n-ignore: upstream product name
    category: "Development",
    source: "https://github.com/anomalyco/opencode",
    url: "",
    icon: "opencode.png",
  },
  {
    id: "mail",
    name: firstPartyNames.mail,
    category: "Communication",
    source:
      "https://github.com/BuilderIO/agent-native/tree/main/templates/mail",
    url: "/apps/mail",
    icon: "app-mail.png",
  },
  {
    id: "calendar",
    name: firstPartyNames.calendar,
    category: "Communication",
    source:
      "https://github.com/BuilderIO/agent-native/tree/main/templates/calendar",
    url: "/apps/calendar",
    icon: "app-calendar.png",
  },
  {
    id: "chat",
    name: firstPartyNames.chat,
    category: "Communication",
    source:
      "https://github.com/BuilderIO/agent-native/tree/main/templates/chat",
    url: "/apps/chat",
    icon: "app-team-chat.png",
  },
  {
    id: "super-productivity",
    name: "Super Productivity", // i18n-ignore: upstream product name
    category: "Productivity",
    source: "https://github.com/super-productivity/super-productivity",
    url: "https://app.super-productivity.com/",
    icon: "super-productivity.png",
  },
  {
    id: "readest",
    name: "Readest",
    category: "Reading",
    source: "https://github.com/readest/readest",
    url: "https://web.readest.com/",
    icon: "readest.png",
  },
  {
    id: "marimo",
    name: "marimo",
    category: "Data",
    source: "https://github.com/marimo-team/marimo",
    url: "https://marimo.app/",
    icon: "marimo.png",
  },
  {
    id: "drawdb",
    name: "drawDB",
    category: "Development",
    source: "https://github.com/drawdb-io/drawdb",
    url: "https://www.drawdb.app/editor",
    icon: "drawdb.png",
  },
  {
    id: "figcraft",
    name: "FigCraft",
    category: "Design",
    source: "https://github.com/storytold/figcraft",
    url: "",
    version: "0.20.0",
    icon: "figcraft.png",
  },
  {
    id: "photocraft",
    name: "PhotoCraft",
    category: "Photography",
    source: "https://github.com/storytold/photocraft",
    url: "",
    version: "0.24.6",
    icon: "photocraft.png",
  },
  {
    id: "vectorcraft",
    name: "VectorCraft",
    category: "Design",
    source: "https://github.com/storytold/vectorcraft",
    url: "",
    version: "0.25.3",
    icon: "vectorcraft.png",
  },
  {
    id: "filmcraft",
    name: "FilmCraft",
    category: "Video",
    source: "https://github.com/storytold/filmcraft",
    url: "",
    version: "0.21.1",
    icon: "filmcraft.png",
  },
  {
    id: "lightcraft",
    name: "LightCraft",
    category: "Photography",
    source: "https://github.com/storytold/lightcraft",
    url: "",
    version: "0.22.0",
    icon: "lightcraft.png",
  },
  {
    id: "pdfcraft",
    name: "PdfCraft",
    category: "Productivity",
    source: "https://github.com/storytold/pdfcraft",
    url: "",
    version: "0.23.2",
    icon: "pdfcraft.png",
  },
  {
    id: "effectcraft",
    name: "EffectCraft",
    category: "Video",
    source: "https://github.com/storytold/effectcraft",
    url: "",
    version: "0.26.0",
    icon: "effectcraft.png",
  },
  {
    id: "designcraft",
    name: "DesignCraft",
    category: "Design",
    source: "https://github.com/storytold/designcraft",
    url: "",
    version: "0.22.0",
    icon: "designcraft.png",
  },
  {
    id: "wordcraft",
    name: "WordCraft",
    category: "Productivity",
    source: "https://github.com/storytold/wordcraft",
    url: "",
    version: "0.21.0",
    icon: "wordcraft.png",
  },
  {
    id: "soundcraft",
    name: "SoundCraft",
    category: "Audio",
    source: "https://github.com/storytold/soundcraft",
    url: "",
    version: "0.21.0",
    icon: "soundcraft.png",
  },
  {
    id: "deckcraft",
    name: "DeckCraft",
    category: "Productivity",
    source: "https://github.com/storytold/deckcraft",
    url: "",
    version: "0.20.0",
    icon: "deckcraft.png",
  },
  {
    id: "cadcraft",
    name: "CADCraft",
    category: "Design",
    source: "https://github.com/storytold/cadcraft",
    url: "",
    version: "0.21.0",
    icon: "cadcraft.png",
  },
  {
    id: "gridcraft",
    name: "GridCraft",
    category: "Data",
    source: "https://github.com/storytold/gridcraft",
    url: "",
    version: "0.20.0",
    icon: "gridcraft.png",
  },
  {
    id: "texturecraft",
    name: "TextureCraft",
    category: "3D",
    source: "https://github.com/storytold/texturecraft",
    url: "",
    version: "0.7.3",
    icon: "texturecraft.png",
  },
  {
    id: "materialcraft",
    name: "MaterialCraft",
    category: "3D",
    source: "https://github.com/storytold/materialcraft",
    url: "",
    version: "0.5.0",
    icon: "materialcraft.png",
  },
  {
    id: "solidcraft",
    name: "SolidCraft",
    category: "3D",
    source: "https://github.com/tangency-labs/solidcraft",
    url: "https://app.solidcraft.io/",
    version: "0.62.0",
    icon: "solidcraft.svg",
  },
  {
    id: "notecraft",
    name: "NoteCraft",
    category: "Productivity",
    source: "https://github.com/AlienTechSoftware/notecraft",
    url: "",
    version: "0.0.34",
    icon: "notecraft.svg",
  },
  {
    id: "mailcraft",
    name: "MailCraft",
    category: "Communication",
    source: "https://github.com/UCSLabs/mailcraft",
    url: "",
    version: "0.17.1",
    icon: "mailcraft.png",
  },
  {
    id: "anicraft",
    name: "AniCraft",
    category: "Video",
    source: "https://github.com/storytold/anicraft",
    url: "",
    icon: "anicraft.png",
  },
  {
    id: "fontcraft",
    name: "FontCraft",
    category: "Design",
    source: "https://github.com/storytold/fontcraft",
    url: "",
    icon: "fontcraft.png",
  },
  {
    id: "loopcraft",
    name: "LoopCraft",
    category: "Audio",
    source: "https://github.com/storytold/loopcraft",
    url: "",
    icon: "loopcraft.png",
  },
  {
    id: "stencilcraft",
    name: "StencilCraft",
    category: "Design",
    source: "https://github.com/storytold/stencilcraft",
    url: "",
    icon: "stencilcraft.png",
  },
  {
    id: "excalidraw",
    name: "Excalidraw",
    category: "Drawing",
    source: "https://github.com/excalidraw/excalidraw",
    url: "https://excalidraw.com/",
    icon: "excalidraw.svg",
  },
  {
    id: "mermaid",
    name: "Mermaid Live Editor", // i18n-ignore: upstream product name
    category: "Diagrams",
    source: "https://github.com/mermaid-js/mermaid-live-editor",
    url: "https://mermaid.live/edit",
    icon: "mermaid.svg",
  },
  {
    id: "squoosh",
    name: "Squoosh",
    category: "Photography",
    source: "https://github.com/GoogleChromeLabs/squoosh",
    url: "https://squoosh.app/",
    icon: "squoosh.svg",
  },
  {
    id: "jsoncrack",
    name: "JSON Crack", // i18n-ignore: upstream product name
    category: "Data",
    source: "https://github.com/AykutSarac/jsoncrack.com",
    url: "https://jsoncrack.com/editor",
    icon: "jsoncrack.svg",
  },
  {
    id: "stackedit",
    name: "StackEdit",
    category: "Writing",
    source: "https://github.com/benweet/stackedit",
    url: "https://stackedit.io/app#",
    icon: "stackedit.svg",
  },
  {
    id: "svgedit",
    name: "SVG-Edit", // i18n-ignore: upstream product name
    category: "Drawing",
    source: "https://github.com/SVG-Edit/svgedit",
    url: "https://svgedit.netlify.app/",
    icon: "svgedit.svg",
  },
  {
    id: "jspaint",
    name: "JS Paint", // i18n-ignore: upstream product name
    category: "Drawing",
    source: "https://github.com/1j01/jspaint",
    url: "https://jspaint.app/",
    icon: "jspaint.svg",
  },
  {
    id: "graphviz",
    name: "Graphviz Online", // i18n-ignore: upstream product name
    category: "Diagrams",
    source: "https://github.com/dreampuf/GraphvizOnline",
    url: "https://dreampuf.github.io/GraphvizOnline/",
    icon: "graphviz.svg",
  },
];

// Pixel size of each app's screenshots under /store-preview/apps, so every
// image can reserve its space before it loads. Apps without an entry have no
// screenshot. Apps listed in `extraShots` also ship an `{id}-2.webp`.
const shotSizes: Partial<Record<string, readonly [number, number]>> = {
  solidcraft: [1600, 1000],
  squoosh: [1240, 820],
  hyperframes: [2880, 1800],
  appflowy: [1248, 756],
  clips: [544, 340],
  design: [960, 600],
  plannotator: [1996, 1252],
  posthog: [1644, 1164],
  dbeaver: [1600, 1034],
  mail: [960, 600],
  calendar: [960, 600],
  chat: [720, 450],
  "super-productivity": [2880, 1800],
  readest: [1440, 930],
  marimo: [1440, 930],
  drawdb: [1918, 911],
  figcraft: [1440, 900],
  photocraft: [2400, 1500],
  vectorcraft: [2240, 1400],
  filmcraft: [2400, 1285],
  lightcraft: [3200, 2000],
  pdfcraft: [1600, 1000],
  effectcraft: [2400, 1457],
  designcraft: [1600, 1000],
  wordcraft: [2880, 1800],
  soundcraft: [2400, 1500],
  deckcraft: [1600, 1000],
  cadcraft: [1600, 1000],
  gridcraft: [2000, 1250],
  texturecraft: [1600, 1000],
  materialcraft: [1600, 960],
  notecraft: [1440, 900],
  mailcraft: [2880, 1800],
  anicraft: [1600, 940],
  fontcraft: [2360, 1584],
  loopcraft: [1920, 1080],
  stencilcraft: [1120, 760],
  opencode: [2880, 1800],
  t3: [2200, 1708],
  excalidraw: [2040, 1275],
  mermaid: [2880, 1800],
  jsoncrack: [2880, 1800],
  stackedit: [2880, 1800],
  svgedit: [2560, 1600],
  jspaint: [888, 555],
  graphviz: [2880, 1800],
};
const extraShots = new Set([
  "t3",
  "opencode",
  "excalidraw",
  "photocraft",
  "figcraft",
]);

export type Screenshot = { src: string; width: number; height: number };

export function appScreenshots(app: App): Screenshot[] {
  const size = shotSizes[app.id];
  if (!size) return [];
  const [width, height] = size;
  const suffixes = extraShots.has(app.id) ? ["", "-2"] : [""];
  return suffixes.map((suffix) => ({
    src: `/store-preview/apps/${app.id}${suffix}.webp`,
    width,
    height,
  }));
}

// Keep old detail links working without offering retired apps in browse or search.
export const appGroups = [
  {
    id: "productivity",
    ids: [
      "appflowy",
      "calendar",
      "super-productivity",
      "stackedit",
      "pdfcraft",
      "notecraft",
      "wordcraft",
      "gridcraft",
      "deckcraft",
    ],
  },
  { id: "communication", ids: ["mail", "clips", "mailcraft"] },
  // The web catalog also links to the T3 host for visitors without Desktop.
  {
    id: "develop",
    ids: ["t3", "opencode", "drawdb", "plannotator", "jsoncrack"],
  },
  { id: "data", ids: ["dbeaver", "posthog", "mermaid", "graphviz"] },
  {
    id: "creative",
    ids: [
      "excalidraw",
      "figcraft",
      "design",
      "photocraft",
      "squoosh",
      "svgedit",
      "jspaint",
      "vectorcraft",
      "lightcraft",
      "designcraft",
      "cadcraft",
      "texturecraft",
      "materialcraft",
      "solidcraft",
    ],
  },
  {
    id: "media",
    ids: ["hyperframes", "filmcraft", "soundcraft", "effectcraft"],
  },
] as const;
export type AppGroupId = (typeof appGroups)[number]["id"];
function appsById(ids: readonly string[]) {
  return ids.flatMap((id) => apps.find((app) => app.id === id) ?? []);
}
export function appsInGroup(id: AppGroupId) {
  return appsById(appGroups.find((g) => g.id === id)?.ids ?? []);
}
export const storeApps = appGroups.flatMap((g) => appsInGroup(g.id));
const unlistedGroups: Partial<Record<string, AppGroupId>> = {
  docs: "productivity",
  merge: "develop",
  chat: "communication",
  readest: "productivity",
  marimo: "data",
  anicraft: "media",
  loopcraft: "media",
};
export function groupForApp(app: App) {
  return (
    appGroups.find((group) => group.ids.some((id) => id === app.id))?.id ??
    unlistedGroups[app.id] ??
    "creative"
  );
}
export const featuredApps = appsById([
  "excalidraw",
  "photocraft",
  "hyperframes",
  "figcraft",
  "mail",
  "calendar",
  "clips",
  "design",
]);
export const appsTabPicks = appsById([
  "calendar",
  "excalidraw",
  "mail",
  "photocraft",
  "hyperframes",
  "figcraft",
  "clips",
  "design",
]);
export const homeRows = appsById([
  "super-productivity",
  "t3",
  "dbeaver",
  "appflowy",
  "opencode",
  "squoosh",
]);

const craft = (app: App) => app.id.endsWith("craft");
export function mixApps(list: App[]) {
  const others = list.filter((app) => !craft(app));
  if (
    !others.length ||
    !list.some((app, i) => craft(app) && list[i + 1]?.id.endsWith("craft"))
  )
    return list;
  const mixed = list.filter(craft);
  const interval = Math.max(2, list.length / (others.length + 1));
  others.forEach((app, i) =>
    mixed.splice(1 + Math.floor(i * interval), 0, app),
  );
  return mixed;
}
export function highlights(list: App[], group = list) {
  let crafts = 0;
  const cards = list.filter(
    (app) =>
      !featuredApps.includes(app) &&
      appScreenshots(app).length &&
      (!craft(app) || ++crafts <= 2),
  );
  if (cards.length >= 2 && cards.every(craft)) {
    const alternate = group.find(
      (app) => !craft(app) && appScreenshots(app).length,
    );
    if (alternate) cards.push(alternate);
  }
  return mixApps(cards).slice(0, 4);
}
export function relatedApps(app: App) {
  const group = groupForApp(app);
  const picks = [...featuredApps, ...homeRows];
  const sibling = [...picks, ...storeApps].find(
    (candidate) =>
      candidate.id !== app.id &&
      groupForApp(candidate) === group &&
      appScreenshots(candidate).length > 0,
  );
  const related = sibling ? [sibling] : [];
  const seen = new Set([group]);
  for (const pick of picks) {
    const category = groupForApp(pick);
    if (seen.has(category)) continue;
    seen.add(category);
    related.push(pick);
    if (related.length === 3) break;
  }
  return related;
}
