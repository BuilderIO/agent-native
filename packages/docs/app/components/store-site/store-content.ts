export type App = {
  id: string;
  name: string;
  category: string;
  source?: string;
  url: string;
  version?: string;
  availability?: "web-only" | "source";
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
  design: "Agent-Native Studio",
  clips: "Agent-Native Clips",
} as const;

export const apps: App[] = [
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
    availability: "web-only",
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
    availability: "source",
    name: "AniCraft",
    category: "Video",
    source: "https://github.com/storytold/anicraft",
    url: "",
    icon: "anicraft.png",
  },
  {
    id: "fontcraft",
    availability: "source",
    name: "FontCraft",
    category: "Design",
    source: "https://github.com/storytold/fontcraft",
    url: "",
    icon: "fontcraft.png",
  },
  {
    id: "loopcraft",
    availability: "source",
    name: "LoopCraft",
    category: "Audio",
    source: "https://github.com/storytold/loopcraft",
    url: "",
    icon: "loopcraft.png",
  },
  {
    id: "stencilcraft",
    availability: "source",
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
  {
    id: "hyperframes",
    name: "HyperFrames", // i18n-ignore: upstream product name
    category: "Video",
    source: "https://github.com/heygen-com/hyperframes",
    url: "",
    icon: "app-hyperframes.png",
  },
  {
    id: "posthog",
    name: "PostHog", // i18n-ignore: upstream product name
    category: "Data",
    source: "https://github.com/PostHog/posthog",
    url: "",
    icon: "posthog.svg",
  },
  {
    id: "plannotator",
    name: "Plannotator", // i18n-ignore: upstream product name
    category: "Development",
    source: "https://github.com/backnotprop/plannotator",
    url: "",
    icon: "plannotator.png",
  },
  {
    id: "appflowy",
    name: "AppFlowy", // i18n-ignore: upstream product name
    category: "Writing",
    source: "https://github.com/AppFlowy-IO/AppFlowy",
    url: "",
    icon: "appflowy.png",
  },
  {
    id: "dbeaver",
    name: "DBeaver", // i18n-ignore: upstream product name
    category: "Data",
    source: "https://github.com/dbeaver/dbeaver",
    url: "",
    icon: "dbeaver.png",
  },
  {
    id: "docs",
    name: firstPartyNames.docs,
    category: "Writing",
    source:
      "https://github.com/BuilderIO/agent-native/tree/main/templates/content",
    url: "/apps/content",
    icon: "app-docs.png",
  },
  {
    id: "clips",
    name: firstPartyNames.clips,
    category: "Video",
    source:
      "https://github.com/BuilderIO/agent-native/tree/main/templates/clips",
    url: "/apps/clips",
    icon: "app-clips.png",
  },
  {
    id: "design",
    name: firstPartyNames.design,
    category: "Design",
    source:
      "https://github.com/BuilderIO/agent-native/tree/main/templates/design",
    url: "/apps/design",
    icon: "app-design.png",
  },
  {
    id: "merge",
    name: firstPartyNames.merge,
    category: "Development",
    url: "",
    icon: "app-merge.png",
  },
];

// Pixel size of each app's screenshots under /store-preview/apps, so every
// image can reserve its space before it loads. Apps without an entry have no
// screenshot. Apps listed in `extraShots` also ship an `{id}-2.webp`.
const shotSizes: Partial<Record<string, readonly [number, number]>> = {
  mail: [960, 600],
  calendar: [960, 600],
  chat: [720, 450],
  "super-productivity": [1440, 930],
  readest: [1440, 930],
  marimo: [1440, 930],
  drawdb: [1918, 911],
  figcraft: [1280, 800],
  photocraft: [2400, 1500],
  vectorcraft: [2240, 1400],
  filmcraft: [1280, 800],
  lightcraft: [1280, 800],
  pdfcraft: [1600, 1000],
  effectcraft: [1280, 800],
  designcraft: [1280, 800],
  wordcraft: [1280, 800],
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

// Store sections, grouped by the categories above. Every app lands in one.
export const appGroups = [
  { id: "communication", categories: ["Communication"] },
  { id: "productivity", categories: ["Productivity", "Writing", "Reading"] },
  { id: "develop", categories: ["Development", "Diagrams"] },
  { id: "data", categories: ["Data"] },
  {
    id: "creative",
    categories: ["Design", "Photography", "Video", "Audio", "3D", "Drawing"],
  },
] as const;

export type AppGroupId = (typeof appGroups)[number]["id"];

export function appsInGroup(id: AppGroupId, list: readonly App[] = apps) {
  return mixApps(list.filter((app) => groupForApp(app) === id));
}

export function mixApps(matching: readonly App[]) {
  const craft = matching.filter((app) => app.id.endsWith("craft"));
  const others = matching.filter((app) => !app.id.endsWith("craft"));
  const mixed: App[] = [];
  for (let i = 0; i < Math.max(craft.length, others.length); i++) {
    const first = craft.at(i);
    const second = others.at(i);
    if (first) mixed.push(first);
    if (second) mixed.push(second);
  }
  return mixed;
}

function appsById(ids: readonly string[]) {
  return ids.flatMap((id) => apps.find((app) => app.id === id) ?? []);
}

export const featuredApps = appsById(["excalidraw", "t3", "figcraft"]);
export const morePicks = appsById(["super-productivity", "drawdb", "marimo"]);
export const categoryPromos = {
  develop: appsById(["t3", "opencode", "drawdb"]),
  creative: appsById(["figcraft", "excalidraw", "photocraft"]),
};
export const homeRows = appsById([
  "calendar",
  "mail",
  "readest",
  "chat",
  "stackedit",
  "photocraft",
]);

export function groupForApp(app: App) {
  return appGroups.find((group) =>
    group.categories.some((category) => category === app.category),
  )?.id;
}

export function relatedApps(app: App) {
  const group = groupForApp(app);
  const picks = [...featuredApps, ...morePicks, ...homeRows];
  const sibling = [...picks, ...apps].find(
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
