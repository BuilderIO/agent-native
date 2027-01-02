import {
  featuredAppIds,
  secondaryFeaturedAppIds,
} from "../../../../mods/desktop/store/storeTiers";
export type App = {
  id: string;
  name: string;
  category: string;
  aliases?: string[];
  source: string;
  url: string;
  publisherDownload?: string;
  /** The URL opens the usable browser app, not an information page. */
  browserApp?: true;
  /** Web edition used for walkthroughs when Store offers a separate installer. */
  guideEdition?: { name: string; url: string };
  version?: string;
  icon: string;
};
export function isLinuxOnly(appId: string | undefined) {
  return appId === "immich";
}

export function isAppleSiliconOnly(appId: string | undefined) {
  return (
    appId === "kdenlive" ||
    appId === "anarlog" ||
    appId === "yogurt" ||
    appId === "rscode"
  );
}

export function supportsInstaller(appId: string | undefined, kind: string) {
  if (isAppleSiliconOnly(appId)) return kind === "mac-arm64";
  return !isLinuxOnly(appId) || kind === "linux-appimage-x64";
}

export const firstPartyNames = {
  mail: "Agent-Native Mail",
  calendar: "Agent-Native Calendar",
  design: "Agent-Native Design",
  clips: "Agent-Native Clips",
} as const;

export const meetilyName = "Meetily Community";

export const apps: App[] = [
  {
    id: "opendesign",
    publisherDownload: "https://github.com/nexu-io/open-design/releases/latest",
    name: "OpenDesign",
    category: "Design",
    source: "https://github.com/nexu-io/open-design",
    url: "",
    version: "0.27.4",
    icon: "opendesign.png",
  },
  {
    id: "pireel",
    name: "Pireel",
    category: "Video",
    source: "https://github.com/pireel/pireel",
    publisherDownload: "https://www.pireel.com/en/download",
    url: "",
    version: "0.1.0",
    icon: "pireel.svg",
  },
  {
    id: "presenton",
    publisherDownload: "https://github.com/presenton/presenton/releases/latest",
    name: "Presenton",
    category: "Presentations",
    source: "https://github.com/presenton/presenton",
    url: "",
    version: "0.9.13-beta",
    icon: "presenton.png",
  },
  {
    id: "hex",
    name: "Hex",
    category: "Audio",
    aliases: ["dictation", "speech to text"],
    source: "https://github.com/anomalyco/hex",
    publisherDownload: "https://github.com/anomalyco/hex/releases/latest",
    url: "",
    version: "3.9.1",
    icon: "hex.svg",
  },
  {
    id: "handy",
    name: "Handy",
    category: "Audio",
    aliases: ["dictation", "speech to text"],
    source: "https://github.com/cjpais/Handy",
    publisherDownload: "https://github.com/cjpais/Handy/releases/latest",
    url: "",
    version: "0.10.3",
    icon: "handy.png",
  },
  {
    id: "anarlog",
    name: "Anarlog",
    category: "Audio",
    source: "https://github.com/fastrepl/anarlog",
    url: "https://github.com/fastrepl/anarlog",
    publisherDownload: "https://github.com/fastrepl/anarlog/releases/latest",
    version: "2.0.23",
    icon: "anarlog.png",
  },
  {
    id: "yogurt",
    name: "Yogurt",
    category: "Audio",
    aliases: ["Granola", "meeting notes", "transcription"],
    source: "https://github.com/FrigadeHQ/yogurt",
    publisherDownload: "https://github.com/FrigadeHQ/yogurt/releases/latest",
    url: "",
    version: "0.3.127",
    icon: "yogurt.png",
  },
  {
    id: "meetily",
    name: meetilyName,
    category: "Audio",
    source: "https://github.com/Zackriya-Solutions/meetily",
    publisherDownload:
      "https://github.com/Zackriya-Solutions/meetily/releases/latest",
    url: "",
    version: "0.5.1",
    icon: "meetily.png",
  },
  {
    id: "openwhispr",
    name: "OpenWhispr",
    category: "Audio",
    source: "https://github.com/OpenWhispr/openwhispr",
    publisherDownload:
      "https://github.com/OpenWhispr/openwhispr/releases/latest",
    url: "",
    version: "1.12.8",
    icon: "openwhispr.svg",
  },
  {
    id: "kdenlive",
    publisherDownload: "https://kdenlive.org/download/",
    name: "Kdenlive",
    category: "Video",
    source: "https://github.com/KDE/kdenlive",
    url: "https://kdenlive.org/",
    version: "26.12.0",
    icon: "kdenlive.png",
  },
  {
    id: "audacity",
    publisherDownload: "https://www.audacityteam.org/download/",
    name: "Audacity",
    category: "Audio",
    source: "https://github.com/audacity/audacity",
    url: "https://www.audacityteam.org/",
    version: "4.0.2",
    icon: "audacity.png",
  },
  {
    id: "chrome-devtools",
    name: "Chrome DevTools", // i18n-ignore: upstream product name
    category: "Developer tools",
    source: "https://github.com/ChromeDevTools/devtools-frontend",
    url: "",
    icon: "chrome-devtools.svg",
  },
  {
    id: "codeedit",
    publisherDownload: "https://www.codeedit.app/download",
    name: "CodeEdit",
    category: "Developer tools",
    source: "https://github.com/CodeEditApp/CodeEdit",
    url: "https://www.codeedit.app/",
    version: "0.3.6",
    icon: "codeedit.svg",
  },
  {
    id: "compositor",
    publisherDownload:
      "https://github.com/robbietilton/Compositor/releases/latest",
    name: "Compositor",
    category: "Design",
    source: "https://github.com/robbietilton/Compositor",
    url: "https://github.com/robbietilton/Compositor",
    version: "2.2.1",
    icon: "compositor.svg",
  },
  {
    id: "helio",
    publisherDownload: "https://helio.fm/",
    name: "Helio",
    category: "Audio",
    source: "https://github.com/helio-fm/helio-sequencer",
    url: "https://helio.fm/",
    version: "3.18",
    icon: "helio.png",
  },
  {
    id: "immich",
    name: "Immich",
    category: "Photography",
    source: "https://github.com/immich-app/immich",
    url: "",
    icon: "immich.jpg",
  },
  {
    id: "lapce",
    name: "Lapce",
    category: "Developer tools",
    source: "https://github.com/lapce/lapce",
    publisherDownload: "https://github.com/lapce/lapce/releases/latest",
    url: "https://lap.dev/lapce/",
    version: "0.4.6",
    icon: "lapce.svg",
  },
  {
    id: "musescore",
    publisherDownload: "https://musescore.org/en/download",
    name: "MuseScore Studio", // i18n-ignore: upstream product name
    category: "Audio",
    source: "https://github.com/musescore/MuseScore",
    url: "https://musescore.org/",
    version: "4.7.8",
    icon: "musescore.png",
  },
  {
    id: "opendaw",
    name: "openDAW",
    category: "Music",
    source: "https://github.com/andremichelle/openDAW",
    browserApp: true,
    url: "https://opendaw.studio/",
    version: "0.5.2",
    icon: "opendaw.svg",
  },
  {
    id: "rustyfiles",
    publisherDownload:
      "https://github.com/gelenmedya/rustyfiles/releases/latest",
    name: "RustyFiles",
    category: "Productivity",
    source: "https://github.com/gelenmedya/rustyfiles",
    url: "https://github.com/gelenmedya/rustyfiles",
    version: "1.3.0",
    icon: "rustyfiles.svg",
  },
  {
    id: "drawio",
    guideEdition: { name: "draw.io", url: "https://app.diagrams.net/" },
    publisherDownload:
      "https://github.com/jgraph/drawio-desktop/releases/latest",
    name: "draw.io Desktop", // i18n-ignore: upstream product name
    category: "Design",
    source: "https://github.com/jgraph/drawio-desktop",
    url: "https://www.drawio.com/",
    version: "32.8.8",
    icon: "drawio.svg",
  },
  {
    id: "storybook",
    name: "Storybook",
    category: "Developer tools",
    source: "https://github.com/storybookjs/storybook",
    url: "",
    icon: "storybook.svg",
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
    publisherDownload:
      "https://github.com/backnotprop/plannotator/releases/latest",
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
    publisherDownload: "https://dbeaver.io/download/",
    name: "DBeaver",
    source: "https://github.com/dbeaver/dbeaver",
    category: "Data",
    url: "",
    icon: "dbeaver.png",
  },
  {
    id: "appflowy",
    publisherDownload: "https://appflowy.com/download",
    name: "AppFlowy",
    source: "https://github.com/AppFlowy-IO/AppFlowy",
    category: "Productivity",
    url: "",
    icon: "appflowy.png",
  },
  {
    id: "hyperframes",
    publisherDownload: "https://hyperframes.studio/download",
    name: "HyperFrames",
    source: "https://github.com/heygen-com/hyperframes",
    category: "Video",
    url: "",
    icon: "hyperframes.svg",
  },
  {
    id: "t3",
    publisherDownload: "https://t3.codes/",
    name: "T3 Code", // i18n-ignore: upstream product name
    category: "Development",
    source: "https://github.com/pingdotgg/t3code",
    url: "",
    icon: "t3.png",
  },
  {
    id: "opencode",
    publisherDownload: "https://opencode.ai/product",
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
    source: "",
    url: "",
    icon: "app-mail.png",
  },
  {
    id: "calendar",
    name: firstPartyNames.calendar,
    category: "Communication",
    source: "",
    url: "",
    icon: "app-calendar.png",
  },
  {
    id: "super-productivity",
    publisherDownload: "https://super-productivity.com/download/",
    name: "Super Productivity", // i18n-ignore: upstream product name
    category: "Productivity",
    source: "https://github.com/super-productivity/super-productivity",
    url: "https://app.super-productivity.com/",
    icon: "super-productivity.png",
  },
  {
    id: "actual-budget",
    name: "Actual Budget", // i18n-ignore: upstream product name
    category: "Finance",
    source: "https://github.com/actualbudget/actual",
    publisherDownload: "https://github.com/actualbudget/actual/releases/latest",
    url: "https://actualbudget.org/",
    icon: "actual-budget.png",
  },
  {
    id: "readest",
    browserApp: true,
    name: "Readest",
    category: "Reading",
    source: "https://github.com/readest/readest",
    url: "https://web.readest.com/",
    icon: "readest.png",
  },
  {
    id: "marimo",
    browserApp: true,
    name: "marimo",
    category: "Data",
    source: "https://github.com/marimo-team/marimo",
    url: "https://marimo.app/",
    icon: "marimo.png",
  },
  {
    id: "drawdb",
    browserApp: true,
    name: "drawDB",
    category: "Development",
    source: "https://github.com/drawdb-io/drawdb",
    url: "https://www.drawdb.app/editor",
    icon: "drawdb.png",
  },
  {
    id: "figcraft",
    publisherDownload: "https://github.com/storytold/figcraft/releases/latest",
    name: "FigCraft",
    category: "Design",
    source: "https://github.com/storytold/figcraft",
    url: "",
    version: "0.20.0",
    icon: "figcraft.png",
  },
  {
    id: "photocraft",
    publisherDownload:
      "https://github.com/storytold/photocraft/releases/latest",
    name: "PhotoCraft",
    category: "Photography",
    source: "https://github.com/storytold/photocraft",
    url: "",
    version: "0.24.6",
    icon: "photocraft.png",
  },
  {
    id: "vectorcraft",
    publisherDownload:
      "https://github.com/storytold/vectorcraft/releases/latest",
    name: "VectorCraft",
    category: "Design",
    source: "https://github.com/storytold/vectorcraft",
    url: "",
    version: "0.25.3",
    icon: "vectorcraft.png",
  },
  {
    id: "filmcraft",
    publisherDownload: "https://github.com/storytold/filmcraft/releases/latest",
    name: "FilmCraft",
    category: "Video",
    source: "https://github.com/storytold/filmcraft",
    url: "",
    version: "0.21.1",
    icon: "filmcraft.png",
  },
  {
    id: "lightcraft",
    publisherDownload:
      "https://github.com/storytold/lightcraft/releases/latest",
    name: "LightCraft",
    category: "Photography",
    source: "https://github.com/storytold/lightcraft",
    url: "",
    version: "0.22.0",
    icon: "lightcraft.png",
  },
  {
    id: "pdfcraft",
    publisherDownload: "https://github.com/storytold/pdfcraft/releases/latest",
    name: "PdfCraft",
    category: "Productivity",
    source: "https://github.com/storytold/pdfcraft",
    url: "",
    version: "0.23.2",
    icon: "pdfcraft.png",
  },
  {
    id: "effectcraft",
    publisherDownload:
      "https://github.com/storytold/effectcraft/releases/latest",
    name: "EffectCraft",
    category: "Video",
    source: "https://github.com/storytold/effectcraft",
    url: "",
    version: "0.26.0",
    icon: "effectcraft.png",
  },
  {
    id: "designcraft",
    publisherDownload:
      "https://github.com/storytold/designcraft/releases/latest",
    name: "DesignCraft",
    category: "Design",
    source: "https://github.com/storytold/designcraft",
    url: "",
    version: "0.22.0",
    icon: "designcraft.png",
  },
  {
    id: "wordcraft",
    publisherDownload: "https://github.com/storytold/wordcraft/releases/latest",
    name: "WordCraft",
    category: "Productivity",
    source: "https://github.com/storytold/wordcraft",
    url: "",
    version: "0.21.0",
    icon: "wordcraft.png",
  },
  {
    id: "soundcraft",
    publisherDownload:
      "https://github.com/storytold/soundcraft/releases/latest",
    name: "SoundCraft",
    category: "Audio",
    source: "https://github.com/storytold/soundcraft",
    url: "",
    version: "0.21.0",
    icon: "soundcraft.png",
  },
  {
    id: "deckcraft",
    publisherDownload: "https://github.com/storytold/deckcraft/releases/latest",
    name: "DeckCraft",
    category: "Productivity",
    source: "https://github.com/storytold/deckcraft",
    url: "",
    version: "0.20.0",
    icon: "deckcraft.png",
  },
  {
    id: "cadcraft",
    publisherDownload: "https://github.com/storytold/cadcraft/releases/latest",
    name: "CADCraft",
    category: "Design",
    source: "https://github.com/storytold/cadcraft",
    url: "",
    version: "0.21.0",
    icon: "cadcraft.png",
  },
  {
    id: "gridcraft",
    publisherDownload: "https://github.com/storytold/gridcraft/releases/latest",
    name: "GridCraft",
    category: "Data",
    source: "https://github.com/storytold/gridcraft",
    url: "",
    version: "0.20.0",
    icon: "gridcraft.png",
  },
  {
    id: "texturecraft",
    publisherDownload:
      "https://github.com/storytold/texturecraft/releases/latest",
    name: "TextureCraft",
    category: "3D",
    source: "https://github.com/storytold/texturecraft",
    url: "",
    version: "0.7.3",
    icon: "texturecraft.png",
  },
  {
    id: "materialcraft",
    publisherDownload:
      "https://github.com/storytold/materialcraft/releases/latest",
    name: "MaterialCraft",
    category: "3D",
    source: "https://github.com/storytold/materialcraft",
    url: "",
    version: "0.5.0",
    icon: "materialcraft.png",
  },
  {
    id: "solidcraft",
    browserApp: true,
    name: "SolidCraft",
    category: "3D",
    source: "https://github.com/tangency-labs/solidcraft",
    url: "https://app.solidcraft.io/",
    version: "0.62.0",
    icon: "solidcraft.svg",
  },
  {
    id: "notecraft",
    publisherDownload:
      "https://github.com/AlienTechSoftware/notecraft/releases/latest",
    name: "NoteCraft",
    category: "Productivity",
    source: "https://github.com/AlienTechSoftware/notecraft",
    url: "",
    version: "0.0.42",
    icon: "notecraft.svg",
  },
  {
    id: "mailcraft",
    publisherDownload: "https://github.com/UCSLabs/mailcraft/releases/latest",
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
    browserApp: true,
    name: "Excalidraw",
    category: "Drawing",
    source: "https://github.com/excalidraw/excalidraw",
    url: "https://excalidraw.com/",
    icon: "excalidraw.svg",
  },
  {
    id: "mermaid",
    browserApp: true,
    name: "Mermaid Live Editor", // i18n-ignore: upstream product name
    category: "Diagrams",
    source: "https://github.com/mermaid-js/mermaid-live-editor",
    url: "https://mermaid.live/edit",
    icon: "mermaid.svg",
  },
  {
    id: "squoosh",
    browserApp: true,
    name: "Squoosh",
    category: "Photography",
    source: "https://github.com/GoogleChromeLabs/squoosh",
    url: "https://squoosh.app/",
    icon: "squoosh.svg",
  },
  {
    id: "jsoncrack",
    browserApp: true,
    name: "JSON Crack", // i18n-ignore: upstream product name
    category: "Data",
    source: "https://github.com/AykutSarac/jsoncrack.com",
    url: "https://jsoncrack.com/editor",
    icon: "jsoncrack.svg",
  },
  {
    id: "stackedit",
    browserApp: true,
    name: "StackEdit",
    category: "Writing",
    source: "https://github.com/benweet/stackedit",
    url: "https://stackedit.io/app#",
    icon: "stackedit.svg",
  },
  {
    id: "svgedit",
    browserApp: true,
    name: "SVG-Edit", // i18n-ignore: upstream product name
    category: "Drawing",
    source: "https://github.com/SVG-Edit/svgedit",
    url: "https://svgedit.netlify.app/",
    icon: "svgedit.svg",
  },
  {
    id: "jspaint",
    browserApp: true,
    name: "JS Paint", // i18n-ignore: upstream product name
    category: "Drawing",
    source: "https://github.com/1j01/jspaint",
    url: "https://jspaint.app/",
    icon: "jspaint.svg",
  },
  {
    id: "graphviz",
    browserApp: true,
    name: "Graphviz Online", // i18n-ignore: upstream product name
    category: "Diagrams",
    source: "https://github.com/dreampuf/GraphvizOnline",
    url: "https://dreampuf.github.io/GraphvizOnline/",
    icon: "graphviz.svg",
  },
  {
    id: "memos",
    name: "Memos",
    category: "Productivity",
    source: "https://github.com/usememos/memos",
    publisherDownload: "https://github.com/usememos/memos/releases/latest",
    url: "",
    icon: "memos.png",
  },
  {
    id: "open-webui",
    name: "Open WebUI", // i18n-ignore: upstream product name
    category: "Productivity",
    source: "https://github.com/open-webui/open-webui",
    publisherDownload: "https://github.com/open-webui/desktop/releases/latest",
    url: "",
    icon: "open-webui.png",
  },
  {
    id: "zen",
    publisherDownload: "https://zen-browser.app/download/",
    name: "Zen Browser", // i18n-ignore: upstream product name
    category: "Productivity",
    source: "https://github.com/zen-browser/desktop",
    url: "",
    icon: "zen.png",
  },
  {
    id: "affine",
    name: "AFFiNE", // i18n-ignore: upstream product name
    category: "Productivity",
    source: "https://github.com/toeverything/AFFiNE",
    url: "",
    icon: "affine.png",
  },
  {
    id: "syncthing",
    publisherDownload: "https://syncthing.net/downloads/",
    name: "Syncthing",
    category: "Productivity",
    source: "https://github.com/syncthing/syncthing",
    url: "",
    icon: "syncthing.png",
  },
  {
    id: "openslide",
    name: "Open Slide", // i18n-ignore: upstream product name
    category: "Productivity",
    source: "https://github.com/open-slide/open-slide",
    url: "",
    icon: "openslide.svg",
  },
  {
    id: "brave",
    publisherDownload: "https://brave.com/download/",
    name: "Brave Browser", // i18n-ignore: upstream product name
    category: "Productivity",
    source: "https://github.com/brave/brave-browser",
    url: "",
    icon: "brave.png",
  },
  {
    id: "univer",
    name: "Univer Sheets", // i18n-ignore: upstream product name
    category: "Productivity",
    source: "https://github.com/dream-num/univer",
    url: "",
    icon: "univer.svg",
  },
  {
    id: "mailspring",
    name: "Mailspring",
    category: "Communication",
    source: "https://github.com/Foundry376/Mailspring",
    url: "",
    icon: "mailspring.svg",
  },
  {
    id: "code-server",
    name: "VS Code (OSS)", // i18n-ignore: upstream product name
    category: "Development",
    source: "https://github.com/coder/code-server",
    publisherDownload: "https://github.com/coder/code-server/releases/latest",
    url: "",
    icon: "code-server.svg",
    aliases: ["VS Code", "vscode", "Visual Studio Code", "Code OSS"],
  },
  {
    id: "rscode",
    name: "RSCode", // i18n-ignore: upstream product name
    category: "Development",
    source: "https://github.com/rokartur/rscode",
    publisherDownload:
      "https://github.com/rokartur/rscode/releases/tag/v1.151.0.6",
    url: "https://rscode.app",
    version: "1.151.0.6",
    icon: "rscode.png",
    aliases: ["RSCode", "rs code", "Visual Studio Code Rust", "VS Code Rust"],
  },
  {
    id: "zed",
    publisherDownload: "https://zed.dev/download",
    name: "Zed",
    category: "Development",
    source: "https://github.com/zed-industries/zed",
    url: "",
    icon: "zed.png",
  },
  {
    id: "ghostty",
    publisherDownload: "https://ghostty.org/download",
    name: "Ghostty",
    category: "Development",
    source: "https://github.com/ghostty-org/ghostty",
    url: "",
    icon: "ghostty.png",
  },
  {
    id: "openclaw",
    name: "OpenClaw",
    category: "Development",
    source: "https://github.com/openclaw/openclaw",
    publisherDownload: "https://github.com/openclaw/openclaw/releases/latest",
    url: "",
    icon: "openclaw.png",
  },
  {
    id: "markmap",
    browserApp: true,
    name: "Markmap",
    category: "Diagrams",
    source: "https://github.com/markmap/markmap",
    url: "https://markmap.js.org/editor",
    icon: "markmap.png",
  },
  {
    id: "worldmonitor",
    browserApp: true,
    name: "World Monitor", // i18n-ignore: upstream product name
    category: "Data",
    source: "https://github.com/koala73/worldmonitor",
    url: "https://www.worldmonitor.app/dashboard",
    icon: "worldmonitor.svg",
  },
  {
    id: "openpencil",
    publisherDownload:
      "https://github.com/open-pencil/open-pencil/releases/latest",
    name: "OpenPencil",
    category: "Design",
    source: "https://github.com/open-pencil/open-pencil",
    url: "",
    icon: "openpencil.svg",
  },
  {
    id: "sculta",
    browserApp: true,
    name: "Sculta",
    category: "3D",
    source: "https://github.com/wrong-nebula/sculta",
    url: "https://sculta.org/",
    icon: "sculta.png",
  },
  {
    id: "comfyui",
    publisherDownload: "https://comfy.org/download",
    name: "ComfyUI",
    category: "Design",
    source: "https://github.com/Comfy-Org/ComfyUI",
    url: "",
    icon: "comfyui.svg",
  },
  {
    id: "pixelorama",
    browserApp: true,
    name: "Pixelorama",
    category: "Drawing",
    source: "https://github.com/Orama-Interactive/Pixelorama",
    url: "https://www.oramainteractive.com/Pixelorama/",
    icon: "pixelorama.png",
  },
  {
    id: "opencut",
    browserApp: true,
    name: "OpenCut Classic", // i18n-ignore: upstream product name
    category: "Video",
    source: "https://github.com/OpenCut-app/OpenCut",
    url: "https://opencut.app/projects",
    icon: "opencut.png",
  },
];

// Pixel size of each screenshot under /store-preview/apps, in order: the first
// is {id}.webp, the rest {id}-2.webp and so on, so every image can reserve its
// space before it loads. Apps without an entry here or in guideShots have no
// screenshot.
// Replaced images keep their public paths. A content revision refreshes CDN and browser caches.
type Shot = readonly [width: number, height: number, revision?: string];
const shotSizes: Partial<Record<string, readonly Shot[]>> = {
  "actual-budget": [[2880, 1800]],
  anicraft: [
    [1600, 940],
    [1600, 940],
    [1600, 940],
  ],
  appflowy: [[1920, 960, "bffc6d60f579"]],
  brave: [
    [1280, 800, "bf563f894285"],
    [1600, 999],
  ],
  calendar: [[1860, 1215, "ceffec48c080"]],
  "chrome-devtools": [
    [1440, 1080],
    [1440, 1200],
  ],
  "code-server": [[2880, 1800]],
  rscode: [
    [1600, 1200],
    [1600, 1200],
  ],
  codeedit: [
    [1280, 800],
    [1440, 900],
  ],
  comfyui: [
    [2880, 1800],
    [2880, 1800],
  ],
  dbeaver: [[2880, 1800, "0d06dbc19cd9"]],
  design: [
    [1200, 750],
    [1200, 750],
  ],
  designcraft: [[1600, 1000]],
  drawdb: [[1280, 800, "3bfd96082e6c"]],
  effectcraft: [
    [2400, 1457],
    [2400, 1457],
    [2400, 1457],
  ],
  excalidraw: [
    [2040, 1275],
    [2040, 1275],
  ],
  filmcraft: [
    [1280, 800, "41d38dbc9d42"],
    [1280, 800, "f922d8e2f76d"],
  ],
  fontcraft: [
    [2360, 1584],
    [2360, 1584],
    [2360, 1584],
  ],
  graphviz: [
    [2880, 1800, "8cbc800a2598"],
    [2880, 1800, "75b6077aa065"],
  ],
  gridcraft: [
    [2000, 1250],
    [2000, 1250],
    [2000, 1250],
  ],
  helio: [
    [1600, 1000],
    [1600, 1000],
  ],
  hyperframes: [
    [2880, 1800],
    [1280, 800],
  ],
  jsoncrack: [
    [2880, 1800],
    [2560, 1600],
  ],
  jspaint: [
    [2880, 1800, "f687df342a9e"],
    [1280, 800, "944935cce0ab"],
  ],
  lapce: [[1280, 800, "c5c60e2f2f0d"]],
  loopcraft: [
    [1920, 1080],
    [1920, 1080],
    [1920, 1080],
  ],
  mail: [
    [992, 620, "priority"],
    [1440, 900, "questions"],
  ],
  mailcraft: [
    [2880, 1800],
    [2880, 1800],
  ],
  mailspring: [
    [1728, 1080],
    [1728, 1080],
  ],
  marimo: [[1440, 930]],
  markmap: [[2880, 1800]],
  materialcraft: [
    [1600, 960],
    [1600, 960],
    [1600, 960],
  ],
  memos: [[1448, 1086]],
  mermaid: [
    [2880, 1800, "45436e167cdf"],
    [2880, 1800, "f7006a73aa4a"],
  ],
  musescore: [[1920, 960, "eb82334ccf3a"]],
  "open-webui": [[2176, 1360]],
  openclaw: [[2176, 1360, "8bd6b863db1b"]],
  opencode: [
    [2880, 1800],
    [2880, 1800],
  ],
  opendaw: [
    [2176, 1360],
    [2176, 1360],
  ],
  opendesign: [
    [1600, 900],
    [1600, 900],
    [2880, 1800],
  ],
  openpencil: [
    [1600, 1039],
    [1600, 891],
    [1600, 1000],
  ],
  openslide: [
    [1600, 1067],
    [1600, 1000],
    [1600, 1022],
  ],
  pdfcraft: [
    [1600, 1000],
    [1600, 1000],
    [1600, 1000],
  ],
  photocraft: [
    [2400, 1500],
    [2400, 1500],
    [2400, 1500],
  ],
  pixelorama: [[1440, 930]],
  pireel: [
    [2560, 1600],
    [1850, 1070],
    [1280, 800, "24b189d4ee01"],
  ],
  plannotator: [[2000, 1250, "bf6f88170dfa"]],
  posthog: [[1644, 1164]],
  readest: [[1440, 930]],
  presenton: [
    [1600, 772],
    [1133, 686],
    [1450, 900],
  ],
  drawio: [
    [2440, 1436],
    [2440, 1436],
  ],
  rustyfiles: [
    [2176, 1360],
    [2176, 1360],
  ],
  sculta: [
    [1272, 644],
    [1272, 644],
  ],
  solidcraft: [
    [1600, 1000],
    [1600, 900],
  ],
  soundcraft: [
    [2400, 1500],
    [2400, 1500],
    [2400, 1500],
  ],
  squoosh: [[1280, 800, "d9e20f7d7ad1"]],
  stackedit: [[2880, 1800]],
  stencilcraft: [
    [1120, 760],
    [1120, 760],
    [1120, 760],
  ],
  storybook: [
    [1280, 800],
    [1440, 900],
  ],
  "super-productivity": [
    [2880, 1800],
    [2880, 1800],
  ],
  svgedit: [[2560, 1600]],
  syncthing: [[995, 901]],
  t3: [
    [2200, 1708],
    [2200, 1708],
  ],
  texturecraft: [
    [1600, 1000],
    [1600, 1000],
  ],
  univer: [[2560, 1394]],
  vectorcraft: [
    [2240, 1400],
    [2240, 1400],
    [2240, 1400],
  ],
  wordcraft: [
    [2880, 1800],
    [2880, 1800],
  ],
  worldmonitor: [[2880, 1800]],
  zen: [
    [1280, 800, "0e9328477efa"],
    [1280, 859],
    [1280, 800],
  ],
};

export type Screenshot = { src: string; width: number; height: number };

// Listing pictures kept with our guides and samples instead of under
// /store-preview/apps. A version sets apart one whose credit is filed for the
// Store, because our guides credit the same file themselves.
const guideShots: Partial<Record<string, readonly Screenshot[]>> = {
  immich: [
    {
      src: "/store-preview/apps/immich.webp?v=fa76fa589052",
      width: 2880,
      height: 1800,
    },
    {
      src: "/store-preview/apps/immich-3.webp?v=ceb7399d2be9",
      width: 2880,
      height: 1800,
    },
  ],
  cadcraft: [
    { src: "/store-preview/apps/cadcraft.webp", width: 1600, height: 1000 },
    { src: "/store-preview/apps/cadcraft-3.webp", width: 1600, height: 1000 },
  ],
  figcraft: [
    {
      src: "/store-preview/apps/figcraft-clip.webp",
      width: 1280,
      height: 800,
    },
  ],
  hex: [
    {
      src: "/store-preview/guides/wispr-flow/hex-dictation-clip.webp?v=56232c1315",
      width: 800,
      height: 500,
    },
    {
      src: "/store-preview/guides/wispr-flow/hex-settings.webp",
      width: 1960,
      height: 1472,
    },
  ],
  handy: [
    {
      src: "/store-preview/apps/handy-mac-history.png",
      width: 720,
      height: 632,
    },
    {
      src: "/store-preview/apps/handy-mac-settings.png",
      width: 720,
      height: 632,
    },
  ],
  anarlog: [
    {
      src: "/store-preview/apps/anarlog-clip.webp?v=d50e0a40c3",
      width: 538,
      height: 582,
    },
  ],
  yogurt: [
    {
      src: "/store-preview/guides/granola/yogurt-summary.webp",
      width: 2000,
      height: 1250,
    },
    {
      src: "/store-preview/guides/granola/yogurt-transcript.webp",
      width: 2000,
      height: 1250,
    },
  ],
  meetily: [
    {
      src: "/store-preview/guides/granola/meetily-summary.webp",
      width: 2000,
      height: 1250,
    },
    {
      src: "/store-preview/guides/granola/meetily-recording.webp",
      width: 2000,
      height: 1250,
    },
  ],
  openwhispr: [
    {
      src: "/store-preview/guides/wispr-flow/openwhispr-dictation-clip.webp?v=5db42d3536",
      width: 1280,
      height: 800,
    },
    {
      src: "/store-preview/guides/wispr-flow/openwhispr-settings.webp",
      width: 2560,
      height: 1600,
    },
  ],
  kdenlive: [
    {
      src: "/store-preview/guides/kdenlive/main-kdenlive.webp",
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/premiere-pro/audio-kdenlive.webp",
      width: 3200,
      height: 2000,
    },
  ],
  audacity: [
    {
      src: "/store-preview/guides/audacity/main-audacity.webp?v=f310e5045c90",
      width: 2200,
      height: 1380,
    },
  ],
  compositor: [
    {
      src: "/store-preview/samples/riviera-compositor.webp",
      width: 1440,
      height: 960,
    },
    {
      src: "/store-preview/samples/lake-compositor.webp",
      width: 1300,
      height: 816,
    },
  ],
  deckcraft: [
    {
      src: "/store-preview/guides/powerpoint/edit-deckcraft.webp?v=1f86b9dfa22e",
      width: 2000,
      height: 1250,
    },
    {
      src: "/store-preview/guides/powerpoint/sorter-deckcraft.webp?v=d5dace78210d",
      width: 2000,
      height: 1250,
    },
  ],
  ghostty: [
    {
      src: "/store-preview/guides/warp/ghostty-splits.webp",
      width: 2600,
      height: 1600,
    },
    {
      src: "/store-preview/guides/warp/ghostty-search.webp",
      width: 2236,
      height: 1584,
    },
  ],
  lightcraft: [
    {
      src: "/store-preview/apps/lightcraft-nofilmstrip.webp?v=2d2c24b5d90b",
      width: 1280,
      height: 800,
    },
    {
      src: "/store-preview/apps/lightcraft-3-nofilmstrip.webp",
      width: 3200,
      height: 1610,
    },
  ],
  notecraft: [
    {
      src: "/store-preview/guides/onenote/page-notecraft.webp?v=2414b1994c24",
      width: 1920,
      height: 1200,
    },
    {
      src: "/store-preview/guides/onenote/checklist-notecraft.webp?v=26984aea91b4",
      width: 1920,
      height: 1200,
    },
  ],
  zed: [
    {
      src: "/store-preview/guides/cursor/d-zed-main.webp",
      width: 1280,
      height: 800,
    },
    {
      src: "/store-preview/guides/cursor/d-zed-git.webp",
      width: 1600,
      height: 1000,
    },
    {
      src: "/store-preview/guides/cursor/c-zed-agent.webp",
      width: 1920,
      height: 1199,
    },
  ],
};

export const clipsPreviews = [
  {
    src: "/store-preview/mods/clips-copy-chapters.webp",
    width: 1184,
    height: 740,
  },
  {
    src: "/store-preview/mods/clips-loop-selection.webp",
    width: 1216,
    height: 760,
  },
] as const;

// Files that aren't named after their app.
const shotNames: Partial<Record<string, string>> = {
  comfyui: "comfyui-butterfly",
};

/** Listing pictures copied from a guide, by the guide file’s name, so no gallery shows both. */
export const listingCopies: Partial<Record<string, string>> = {
  audacity: "main-audacity.webp",
  dbeaver: "query-dbeaver.webp",
  deckcraft: "edit-deckcraft.webp",
  notecraft: "page-notecraft.webp",
};
export function appScreenshots(app: App): Screenshot[] {
  if (app.id === "clips") return [...clipsPreviews];
  const fromGuides = guideShots[app.id];
  if (fromGuides) return [...fromGuides];
  return (shotSizes[app.id] ?? []).map(([width, height, revision], index) => ({
    src: `/store-preview/apps/${shotNames[app.id] ?? app.id}${index ? "-" + (index + 1) : ""}.webp${revision ? "?v=" + revision : ""}`,
    width,
    height,
  }));
}

// Keep old detail links working without offering retired apps in browse or search.
export const appGroups = [
  {
    id: "creative",
    ids: [
      "figcraft",
      "design",
      "photocraft",
      "immich",
      "openpencil",
      "opendesign",
      "excalidraw",
      "drawio",
      "vectorcraft",
      "lightcraft",
      "designcraft",
      "comfyui",
      "squoosh",
      "cadcraft",
      "solidcraft",
      "texturecraft",
      "materialcraft",
      "svgedit",
      "jspaint",
      "compositor",
    ],
  },
  {
    id: "develop",
    ids: [
      "t3",
      "code-server",
      "chrome-devtools",
      "storybook",
      "zed",
      "rscode",
      "lapce",
      "codeedit",
      "ghostty",
      "opencode",
      "openclaw",
      "plannotator",
    ],
  },
  {
    id: "media",
    ids: [
      "opendaw",
      "musescore",
      "hex",
      "handy",
      "anarlog",
      "yogurt",
      "meetily",
      "openwhispr",
      "helio",
      "audacity",
      "hyperframes",
      "pireel",
      "kdenlive",
      "filmcraft",
      "soundcraft",
      "effectcraft",
    ],
  },
  {
    id: "documents",
    ids: [
      "appflowy",
      "memos",
      "wordcraft",
      "gridcraft",
      "univer",
      "deckcraft",
      "openslide",
      "presenton",
      "pdfcraft",
      "notecraft",
      "stackedit",
    ],
  },
  {
    id: "data",
    ids: ["dbeaver", "posthog", "drawdb", "mermaid", "graphviz", "jsoncrack"],
  },
  {
    id: "utilities",
    ids: ["zen", "brave", "rustyfiles", "syncthing", "open-webui"],
  },
  { id: "communication", ids: ["mail", "mailcraft", "clips"] },
  {
    id: "productivity",
    ids: ["calendar", "super-productivity", "actual-budget"],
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
export function groupForApp(app: App): AppGroupId {
  const listed = appGroups.find((group) =>
    group.ids.some((id) => id === app.id),
  );
  if (listed) return listed.id;
  return app.category === "Communication" ? "communication" : "creative";
}
const compactOnly = new Set([
  "musescore",
  "syncthing",
  "helio",
  "clips",
  "storybook",
]);
export function supportsLargeCards(appId: string) {
  return !compactOnly.has(appId);
}

// Restore each offer once a fresh Desktop install actually enables the
// browser feature. Keep the mod pages and both browser downloads available.
export const withdrawnMods = new Set<string>([
  "brave-ask-my-tabs",
  "zen-agent-split-view",
  "zen-ask-my-tabs",
  "zen-link-scrolling",
  "zen-smart-history",
  "zen-snooze-tabs",
  "zen-tab-cleanup",
  "zen-website-redesign",
]);

// Terminal-only offers stay in the catalog until their Desktop flow ships.
export const withheldFromDesktop = new Set<string>();
export const isWithheldFromDesktop = (id: string) =>
  withheldFromDesktop.has(id);

export const isListed = (id: string) =>
  !withdrawnMods.has(id) && !withheldFromDesktop.has(id);
export const isReleased = isListed;

// Never drawn for a large or featured card. Its own page keeps its pictures.
const rowOnly = new Set(["jspaint"]);

// A branded app can show artwork on its own page, but stays a row in discovery.
export function canPromote(appId: string) {
  return (
    !Object.hasOwn(firstPartyNames, appId) &&
    !rowOnly.has(appId) &&
    supportsLargeCards(appId)
  );
}
export function eligibleApp(app: App) {
  return (
    isListed(app.id) && canPromote(app.id) && appScreenshots(app).length > 0
  );
}

// Keep compact rows and related links in editorial order, independent of
// which eight apps lead the prerendered carousel.
export const homeCatalog = appsById([
  ...featuredAppIds,
  ...secondaryFeaturedAppIds,
]).filter(eligibleApp);

export const featuredApps = appsById([...featuredAppIds]).filter((app) =>
  homeCatalog.includes(app),
);

export const secondaryFeaturedApps = appsById([
  ...secondaryFeaturedAppIds,
]).filter((app) => homeCatalog.includes(app));

export const homeRows = homeCatalog.filter(
  (app) => !featuredApps.includes(app),
);

const craft = (app: App) => app.id.endsWith("craft");
export function mixApps(list: App[]) {
  const others = list.filter((app) => !craft(app));
  if (
    !others.length ||
    !list.some((app, i) => craft(app) && list[i + 1]?.id.endsWith("craft"))
  )
    return list;
  const mixed = list.filter(craft);
  if (mixed.length <= others.length + 1) {
    // Leave a slot between later Craft editors without moving earlier apps unnecessarily.
    let next = 0;
    mixed.forEach((app, i) => {
      const last = list.length - 1 - 2 * (mixed.length - i - 1);
      const index = Math.min(last, Math.max(next, list.indexOf(app)));
      others.splice(index, 0, app);
      next = index + 2;
    });
    return others;
  }
  const interval = 1 + (mixed.length - 1) / others.length;
  others.forEach((app, i) =>
    mixed.splice(1 + Math.floor(i * interval), 0, app),
  );
  return mixed;
}
export function relatedApps(app: App) {
  const group = groupForApp(app);
  const sibling = [...homeCatalog, ...storeApps].find(
    (candidate) =>
      candidate.id !== app.id &&
      groupForApp(candidate) === group &&
      eligibleApp(candidate),
  );
  const related = sibling ? [sibling] : [];
  const seen = new Set([group]);
  for (const pick of homeCatalog) {
    const category = groupForApp(pick);
    if (!eligibleApp(pick) || seen.has(category)) continue;
    seen.add(category);
    related.push(pick);
    if (related.length === 3) break;
  }
  return related;
}
