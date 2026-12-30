import {
  clipSlide,
  codeServerFold,
  designcraftPrintPdf,
  drawdbExport,
  memosShareList,
  squooshQuality,
  stackeditMath,
  svgeditRecolorIcon,
  univerFilterRegion,
  figcraftLayout,
  figcraftButton,
  lightcraftNightfall,
} from "./guides/clips";
import type { GuideSlide, StudyClip } from "./guides/types";
import { libraryOfCongress, works } from "./guides/works";
import type { App } from "./store-content";
import { workflowImage, cadcraftGroupCircles } from "./workflow-clips";

// i18n-raw-literal-disable-file: English pages only. Other languages name the picture by app and number.

export type AppPicture = Omit<GuideSlide, "caption" | "clip"> & {
  clip?: Omit<StudyClip, "caption">;
  note?: "macApp";
  optionalMod?: string;
  /** Opens the gallery, ahead of the listing pictures. */
  lead?: boolean;
};

/**
 * Pictures from our reviews and guides that an app’s own page adds to its
 * listing ones. Leave out failures, older versions, single mods and anything
 * that repeats a listing picture. An entry with a listing picture’s own address
 * gives that picture its description and credit. The page lists
 * credits at the bottom.
 */
const pictures: Record<string, AppPicture[]> = {
  designcraft: [clipSlide(designcraftPrintPdf)],
  drawdb: [clipSlide(drawdbExport)],
  squoosh: [clipSlide(squooshQuality)],
  "open-webui": [
    {
      src: "/store-preview/guides/open-webui/open-webui-versions.webp",
      width: 1860,
      height: 830,
      alt: "A rewritten answer in Open WebUI with controls for switching between the two versions.",
    },
  ],
  "code-server": [clipSlide(codeServerFold)],
  affine: [
    {
      src: "/store-preview/guides/notion/page-affine.webp",
      width: 1300,
      height: 959,
      alt: "A spring catalogue plan with a checklist, table and photo in AFFiNE.",
    },
  ],
  stackedit: [
    clipSlide(stackeditMath),
    {
      src: "/store-preview/guides/stackedit/mermaid-stackedit.webp",
      width: 2560,
      height: 1600,
      alt: "A seedling care diagram beside its Markdown source in StackEdit.",
    },
  ],
  memos: [
    clipSlide(memosShareList),
    {
      src: "/store-preview/guides/memos/memos-search.webp",
      width: 1572,
      height: 1012,
      alt: "Matching notes for a notebook search in Memos.",
    },
  ],
  svgedit: [
    clipSlide(svgeditRecolorIcon),
    {
      src: "/store-preview/guides/illustrator/campground-selection-svgedit.webp?v=1f28f24529",
      width: 2048,
      height: 1280,
      alt: "Selecting the green tent in a campground icon in SVG-Edit.",
    },
  ],
  univer: [
    clipSlide(univerFilterRegion),
    {
      src: "/store-preview/guides/univer/univer-sales.webp",
      width: 1600,
      height: 1000,
      alt: "Orange data bars comparing sales totals in Univer Sheets.",
    },
  ],
  figcraft: [
    clipSlide(figcraftLayout),
    clipSlide(figcraftButton),
    {
      src: "/store-preview/guides/figma-alternatives/mountain-weather-figcraft.webp",
      width: 2880,
      height: 1800,
      alt: "Three Mountain Weather designs side by side on the FigCraft canvas, each using the same print of Mount Fuji.",
    },
  ],
  anarlog: [
    {
      src: "/store-preview/apps/anarlog-memo.webp?v=9c09a139ba",
      width: 538,
      height: 490,
      alt: "Harbor Night Market meeting notes with Friday’s schedule and a checklist for the parking map, delivery entrance and stage",
    },
    {
      src: "/store-preview/apps/anarlog-playback.webp?v=44b5aca7e3",
      width: 538,
      height: 490,
      alt: "Anarlog highlights “Live music starts at seven” in the transcript as the recording plays",
    },
  ],
  compositor: [
    {
      src: "/store-preview/samples/riviera-compositor.webp",
      width: 1440,
      height: 960,
      alt: "A Riviera travel poster in Compositor with five layers",
    },
    {
      src: "/store-preview/samples/lake-compositor.webp",
      width: 1300,
      height: 816,
      alt: "The alpine lake photograph open in Compositor with the toolbar and Layers panel visible",
    },
  ],
  musescore: [
    {
      src: "/store-preview/guides/sibelius-alternatives/musescore-main.webp",
      width: 3456,
      height: 2168,
      alt: "The first page of Beethoven’s Grosse Fuge for string quartet open in MuseScore Studio, with palettes of symbols on the left",
    },
    {
      src: "/store-preview/guides/sibelius-alternatives/musescore-parts.webp",
      width: 3456,
      height: 2168,
      alt: "The cello part of the Grosse Fuge in MuseScore Studio, with a tab for each of the four players",
    },
  ],
  dbeaver: [
    {
      src: "/store-preview/guides/datagrip/diagram-dbeaver.webp",
      width: 2880,
      height: 1800,
      alt: "An airline database drawn as a diagram in DBeaver",
      credit: works.airlines,
    },
    {
      lead: true,
      src: "/store-preview/apps/dbeaver.webp?v=0d06dbc19cd9",
      width: 2880,
      height: 1800,
      alt: "An airline revenue query and its results in DBeaver",
      credit: works.airlines,
    },
    {
      src: "/store-preview/guides/datagrip/edit-dbeaver.webp",
      width: 2880,
      height: 1800,
      alt: "A changed flight status highlighted in DBeaver’s table editor",
      credit: works.airlines,
    },
  ],
  appflowy: [
    {
      lead: true,
      src: "/store-preview/guides/notion/plan-appflowy.webp",
      width: 1920,
      height: 1200,
      alt: "AppFlowy with part of Hokusai’s Great Wave, a checklist and a table of prints on one page",
    },
    {
      src: "/store-preview/guides/notion/grid-appflowy.webp",
      width: 1920,
      height: 1200,
      alt: "AppFlowy with eight Hokusai prints in a table, with colored tags for room and status",
    },
    {
      src: "/store-preview/guides/notion/board-appflowy.webp",
      width: 1920,
      height: 1200,
      alt: "AppFlowy with Hokusai prints as cards, grouped by framed, at conservation and to frame",
    },
  ],
  immich: [
    {
      src: "/store-preview/apps/immich.webp?v=fa76fa589052",
      width: 2880,
      height: 1800,
      alt: "Immich with landscape photos grouped by day, and albums, favorites and the archive in the sidebar",
    },
    {
      src: "/store-preview/apps/immich-3.webp?v=ceb7399d2be9",
      width: 2880,
      height: 1800,
      alt: "A lighthouse on a wooded headland open in Immich’s photo viewer",
    },
  ],
  filmcraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/capcut/color-filmcraft.webp",
      width: 3200,
      height: 2000,
      alt: "FilmCraft with its color tools beside a frozen waterfall",
      credit: works.fjords,
    },
    {
      note: "macApp",
      src: "/store-preview/guides/capcut/captions-filmcraft.webp",
      width: 3200,
      height: 2000,
      alt: "FilmCraft with captions on a scene from Tears of Steel",
      credit: works.tearsOfSteel,
    },
    {
      note: "macApp",
      src: "/store-preview/guides/premiere-pro/audio-filmcraft.webp",
      width: 3200,
      height: 2000,
      alt: "FilmCraft with its audio mixer open",
      credit: [works.fjords, works.macleod],
    },
  ],
  lightcraft: [clipSlide(lightcraftNightfall)],
  pdfcraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/acrobat/document-pdfcraft.webp",
      width: 2000,
      height: 1250,
      alt: "Two spreads of NASA’s Earth at Night in PdfCraft, with tools on the left and bookmarks on the right.",
      credit: works.earthAtNight,
    },
    {
      note: "macApp",
      src: "/store-preview/guides/acrobat/edit-pdfcraft.webp",
      width: 2000,
      height: 1250,
      alt: "PdfCraft in editing mode with boxes around each block of text on a page about Mount Etna.",
      credit: works.earthAtNight,
    },
  ],
  wordcraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/word/contents-wordcraft.webp",
      width: 2000,
      height: 1289,
      alt: "The contents list and visitor chart of a report about Yosemite in WordCraft",
    },
  ],
  soundcraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/audition/soundcraft-main.webp",
      width: 3200,
      height: 2000,
      alt: "A narrated episode in SoundCraft on a Mac, with voice clips and music on separate tracks",
      credit: works.macleod,
    },
  ],
  deckcraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/powerpoint/edit-deckcraft.webp?v=1f86b9dfa22e",
      width: 2000,
      height: 1250,
      alt: "A text box selected on a NASA slide in DeckCraft",
      credit: works.expandingOurView,
    },
    {
      note: "macApp",
      src: "/store-preview/guides/powerpoint/sorter-deckcraft.webp?v=d5dace78210d",
      width: 2000,
      height: 1250,
      alt: "A NASA slideshow as a grid of thumbnails in DeckCraft",
      credit: works.expandingOurView,
    },
  ],
  audacity: [
    {
      src: "/store-preview/guides/audacity/main-audacity.webp?v=f310e5045c90",
      width: 2200,
      height: 1380,
      alt: "A narrated episode in Audacity 4, with a colored track each for the narrator, theme, underscore and closing music",
      credit: works.macleod,
    },
  ],
  notecraft: [
    {
      src: "/store-preview/guides/onenote/page-notecraft.webp?v=2414b1994c24",
      width: 1920,
      height: 1200,
      alt: "NoteCraft with two Hokusai prints, typed notes and “hang higher” written in red pen on one page",
    },
    {
      src: "/store-preview/guides/onenote/checklist-notecraft.webp?v=26984aea91b4",
      width: 1920,
      height: 1200,
      alt: "NoteCraft with a checklist, Hokusai’s Great Wave and a table of prints",
    },
  ],
  opencode: [
    {
      lead: true,
      src: "/store-preview/guides/claude-code/opencode-desktop.webp",
      width: 1280,
      height: 800,
      alt: "OpenCode reports four passing tests on the left and shows the change from kilometers to miles on the right",
    },
  ],
  zen: [
    {
      lead: true,
      src: "/store-preview/apps/zen.webp",
      width: 1280,
      height: 800,
      credit: [works.zionPark, works.yellowstonePark],
      alt: "Zen Split View shows the Zion and Yellowstone national park guides side by side.",
    },
  ],
  brave: [
    {
      src: "/store-preview/apps/brave.webp?v=bf563f894285",
      width: 1280,
      height: 800,
      alt: "Brave displaying Wikipedia’s article on photosynthesis.",
    },
    {
      lead: true,
      src: "/store-preview/guides/google-chrome/brave-shields-options.webp",
      width: 1440,
      height: 900,
      credit: libraryOfCongress("https://www.loc.gov/item/2011630340/"),
      alt: "Brave’s Shields panel showing the controls for ads, trackers and third-party cookies on one site",
    },
  ],
  cadcraft: [
    {
      ...workflowImage(cadcraftGroupCircles),
      optionalMod: "cadcraft-group-circles",
    },
    {
      src: "/store-preview/guides/cadcraft/twin-vent.png",
      width: 1440,
      height: 900,
      alt: "Our sample plate in CADCraft with the left circle selected and its radius of 49 shown on the right",
    },
  ],
  texturecraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/substance-3d-painter/camera-texturecraft.webp",
      width: 2400,
      height: 1500,
      alt: "A vintage camera with a tan strap in TextureCraft, with materials on the left, its flat layout beside it, and layers on the right",
    },
    {
      note: "macApp",
      src: "/store-preview/guides/substance-3d-painter/camera-baking-texturecraft.webp",
      width: 2400,
      height: 1500,
      alt: "A vintage camera in gray in TextureCraft’s baking mode, with a list of maps to bake on the left",
    },
  ],
  materialcraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp?v=273cd3dbfc",
      width: 1628,
      height: 1350,
      alt: "A glazed green tile in MaterialCraft, with its connected blocks at the top, the tile on a rounded cube and one of its images below",
    },
  ],
  mermaid: [
    {
      lead: true,
      src: "/store-preview/guides/lucidchart-alternatives/database-mermaid.webp",
      width: 2880,
      height: 1800,
      alt: "The tables of an airline database and their links in Mermaid Live Editor",
      credit: works.airlines,
    },
    {
      src: "/store-preview/guides/lucidchart-alternatives/sequence-mermaid.webp",
      width: 2880,
      height: 1800,
      alt: "A Mermaid Live Editor diagram of who tells whom when a flight is late, in order",
    },
  ],
  graphviz: [
    {
      lead: true,
      src: "/store-preview/guides/omnigraffle-alternatives/network-graphviz.webp",
      width: 2880,
      height: 1800,
      alt: "Eighteen airports in Graphviz Online as a loose network, with linked airports close together",
      credit: works.airlines,
    },
    {
      src: "/store-preview/guides/omnigraffle-alternatives/circle-graphviz.webp",
      width: 2880,
      height: 1800,
      alt: "Eighteen airports placed in a circle in Graphviz Online, with lines for the airline routes between them",
      credit: works.airlines,
    },
  ],
  openslide: [
    {
      lead: true,
      src: "/store-preview/guides/openslide-review/coast-walk-comment.png",
      width: 1440,
      height: 900,
      alt: "A comment saying Add the meeting point pinned to the title of our Coast walk slide in Open Slide",
      credit: libraryOfCongress("https://www.loc.gov/item/2013632217/"),
    },
  ],
  zed: [
    {
      src: "/store-preview/guides/cursor/d-zed-main.webp",
      width: 1280,
      height: 800,
      alt: "Zed with the trail-log project on the left and TypeScript code for hikes in index.ts",
    },
    {
      src: "/store-preview/guides/cursor/d-zed-git.webp",
      width: 1600,
      height: 1000,
      alt: "Zed showing changed lines in two files, with removed lines in red and added lines in green",
    },
    {
      src: "/store-preview/guides/cursor/c-zed-agent.webp",
      width: 1920,
      height: 1199,
      alt: "Zed with several agents, a chat and a code file",
    },
  ],
  ghostty: [
    {
      src: "/store-preview/guides/warp/ghostty-splits.webp",
      width: 2600,
      height: 1600,
      alt: "One Ghostty window with a Git log on the left, a list of changed files at the top right and git status below it",
    },
    {
      src: "/store-preview/guides/warp/ghostty-search.webp",
      width: 2236,
      height: 1584,
      alt: "Ghostty with a search box for reftable, one of four matches picked out in orange and the rest in yellow",
    },
  ],
  openpencil: [
    {
      src: "/store-preview/guides/figma-alternatives/mountain-weather-openpencil.webp?v=695a910b36",
      width: 2880,
      height: 1800,
      alt: "OpenPencil with three designs side by side on the canvas: an exhibition programme, a poster and a ticket, all showing Hokusai's print of Mount Fuji. The optional Export sets mod adds the PNG 1×, 2×, 3× and SVG button on the right.",
    },
  ],
  "chrome-devtools": [
    {
      src: "/store-preview/apps/chrome-devtools.webp",
      width: 1440,
      height: 1080,
      alt: "Inspecting the agent-native.com headline in Chrome DevTools, with its element and styles beside the page.",
    },
    {
      src: "/store-preview/apps/chrome-devtools-2.webp",
      width: 1440,
      height: 1200,
      alt: "Chrome DevTools docked at the bottom, showing a button’s box model.",
    },
  ],
  comfyui: [
    {
      src: "/store-preview/apps/comfyui-butterfly.webp",
      width: 2880,
      height: 1800,
      alt: "A ComfyUI workflow with Load Image, Upscale Image set to lanczos at 960 by 640 with center crop, and Preview Image nodes showing an orange and black butterfly on a leaf, with a Job completed message",
    },
    {
      src: "/store-preview/apps/comfyui-butterfly-2.webp",
      width: 2880,
      height: 1800,
      alt: "A zoomed ComfyUI view of the Upscale Image node beside a large preview of an orange and black butterfly on a leaf",
    },
  ],
  design: [
    {
      src: "/store-preview/apps/design.webp",
      width: 1200,
      height: 750,
      alt: "A design editor in light mode showing a fitness homepage headed Train like it's personal, with a layers panel on the left and the selected Start free trial button settings on the right",
    },
    {
      src: "/store-preview/apps/design-2.webp",
      width: 1200,
      height: 750,
      alt: "The same design editor fitness homepage in dark mode, with the layers panel on the left and the selected button settings on the right",
    },
  ],
  clips: [
    {
      lead: true,
      src: "/store-preview/guides/clips/clips-cut.webp",
      width: 2880,
      height: 1800,
      alt: "A screen recording in Clips with the beginning and end trimmed on the timeline below the video",
    },
  ],
  helio: [
    {
      src: "/store-preview/apps/helio.webp",
      width: 1600,
      height: 1000,
      alt: "Helio with a dropdown list of musical modes open over the piano roll, naming scales from Phrygian Dominant to Studio Blues, with colored note blocks behind",
    },
    {
      src: "/store-preview/apps/helio-2.webp",
      width: 1600,
      height: 1000,
      alt: "The Helio editor with colored note blocks across rows A1 to A4 and section labels A Studio Blues and A Ionian",
    },
  ],
  jspaint: [
    {
      src: "/store-preview/apps/jspaint.webp?v=f687df342a9e",
      width: 2880,
      height: 1800,
      alt: "JS Paint in its classic window with toolbox and color palette, showing a woodblock print of Mount Fuji under a blue sky with horizontal clouds",
    },
    {
      src: "/store-preview/apps/jspaint-2.webp",
      width: 1280,
      height: 800,
      alt: "A house and sun drawn with simple shapes in JS Paint.",
    },
  ],
  presenton: [
    {
      src: "/store-preview/apps/presenton.webp",
      width: 1600,
      height: 772,
      alt: "Presenton editing a slide titled Data Analytics vs Data Science with the two fields in numbered columns, slide thumbnails on the left and an AI Assistant panel on the right",
    },
    {
      src: "/store-preview/apps/presenton-2.webp",
      width: 1133,
      height: 686,
      alt: "Presenton's Generate start screen with a prompt box, Standard and Auto slides options, and an attachments drop area for documents",
    },
    {
      src: "/store-preview/apps/presenton-3.webp",
      width: 1450,
      height: 900,
      alt: "Presenton's Outline and Content view with three editable slide outlines about global warming and climate change",
    },
  ],
  mail: [
    {
      src: "/store-preview/apps/mail.webp?v=priority",
      optionalMod: "mail-priority-inbox",
      width: 992,
      height: 620,
      alt: "A mail list grouped by priority High, Medium and Low under All, Important, Other and Studio tabs, showing senders and subject lines",
    },
    {
      src: "/store-preview/apps/mail-2.webp?v=questions",
      optionalMod: "mail-unanswered-questions",
      width: 1440,
      height: 900,
      alt: "An open mail thread titled Notes from the studio visit Update 2 with a reply, an Unanswered questions panel showing one question still open, and a draft reply below",
    },
  ],
  calendar: [
    {
      src: "/store-preview/apps/calendar.webp?v=ceffec48c080",
      width: 1860,
      height: 1215,
      alt: "A week calendar for March 2027 with colored event blocks such as Studio standup, Design review and Gallery walkthrough, and an Offline badge",
    },
    {
      src: "/store-preview/guides/calendar/studio-booking.webp",
      width: 636,
      height: 318,
      alt: "A guest booking form with a 10:30 a.m. appointment selected.",
    },
  ],
  openclaw: [
    {
      src: "/store-preview/apps/openclaw.webp?v=8bd6b863db1b",
      width: 2176,
      height: 1360,
      alt: "A dark chat interface with a Sessions list on the left and a Trail guide launch conversation where the assistant lists photos and access as the two things left",
    },
    {
      src: "/store-preview/guides/manus/openclaw-trip.webp",
      width: 1728,
      height: 980,
      alt: "OpenClaw comparing the costs of trips to Victoria and Vancouver.",
    },
  ],
  posthog: [
    {
      src: "/store-preview/apps/posthog.webp",
      width: 1644,
      height: 1164,
      alt: "A PostHog dashboard named HogFlix with an Active Viewers count of 39,727, trend and hours watched charts, and a free trial conversion funnel by device",
    },
  ],
  t3: [
    {
      src: "/store-preview/guides/conductor/t3-thread.webp",
      width: 2880,
      height: 1800,
      alt: "T3 Code with a list of threads on the left and a request being worked on by four agents",
    },
    {
      lead: true,
      src: "/store-preview/guides/conductor/t3-phone.webp",
      width: 2000,
      height: 1367,
      alt: "T3 Code on a desktop with a finished request, and a phone in front of it showing Allow and Decline buttons",
    },
  ],
};

export function appPictures(app: Pick<App, "id">): AppPicture[] {
  return pictures[app.id] ?? [];
}
