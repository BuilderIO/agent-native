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

export const listingDescriptions: Partial<Record<string, string>> = {
  "/store-preview/apps/designcraft.webp":
    "DesignCraft with a two-page spread titled Notes on the Grid, with a sunset image, columns of text and a Properties panel",
  "/store-preview/apps/drawdb.webp":
    "drawDB with a diagram of tables such as snacks, drinks, meals and flights joined by relationship lines",
  "/store-preview/apps/squoosh.webp":
    "Squoosh with a street photo split down the middle, and the Compress panel set to MozJPEG at quality 75",
  "/store-preview/apps/open-webui.webp":
    "Open WebUI with a Llama 3.3 chat in which the reply to a Python question about grouping calendar events by day includes code",
  "/store-preview/apps/code-server.webp":
    "VS Code (OSS) with a TypeScript file called main.ts open in a weather project and the file explorer on the left",
  "/store-preview/apps/stackedit.webp":
    "StackEdit with Markdown for a note called A weekend on the coast on the left and its preview, with a route table and a checklist, on the right",
  "/store-preview/apps/memos.webp":
    "Memos with a calendar and tags on the left, and a timeline of short notes with a sketch attached to one",
  "/store-preview/apps/svgedit.webp":
    "SVG-Edit with a poster titled Tidal, showing a sailboat on a sunset sea, in the canvas",
  "/store-preview/apps/univer.webp":
    "Univer Sheets with a launch budget table listing line items, owners and amounts",
  "/store-preview/apps/musescore.webp":
    "MuseScore Studio with Prelude in C major, BWV 846 on the page and a panel of symbol palettes on the left",
  "/store-preview/apps/appflowy.webp":
    "AppFlowy with a page titled Yosemite trip plan, with an itinerary table and a checklist headed Before we go",
  "/store-preview/apps/filmcraft-2.webp":
    "FilmCraft in its Edit workspace, with desert clips in the source and program monitors and a timeline of clips below",
  "/store-preview/apps/lightcraft-3-nofilmstrip.webp":
    "A before and after view of the Earth rising over the Moon in LightCraft, with the Light sliders in the Edit panel",
  "/store-preview/apps/pdfcraft-2.webp":
    "PDFCraft with a showcase PDF open on an OpenType Features page, with a search for type and the tools list on the left",
  "/store-preview/apps/pdfcraft-3.webp":
    "PDFCraft with a page titled Scripts of the World, showing sample text in Arabic, Hebrew, Japanese and other scripts",
  "/store-preview/apps/wordcraft-2.webp":
    "WordCraft with a handbook document in the Review tab, with comments in the margin and a tracked change",
  "/store-preview/apps/soundcraft-2.webp":
    "SoundCraft’s mixer with channel strips for each track and an EQ plug-in window open",
  "/store-preview/apps/soundcraft-3.webp":
    "SoundCraft’s arrange window, with colored audio clips on drum, bass and keys tracks and a MIDI editor below",
  "/store-preview/apps/opencode-2.webp":
    "OpenCode’s empty start screen, with a search box for sessions, a note that nothing is here yet and a line about connecting to providers",
  "/store-preview/apps/zen-2.webp":
    "Zen Browser with a Google search for sausage dog and a sidebar of tabs",
  "/store-preview/apps/zen-3.webp":
    "Zen Browser with the Wikipedia article on the Isle of Skye open and tabs listed in the sidebar",
  "/store-preview/apps/brave-2.webp":
    "Brave showing a NASA image of the Pillars of Creation",
  "/store-preview/apps/cadcraft-3.webp":
    "CADCraft with a drawing of a mounting bracket in front and section views, with drawing tools and layers on either side",
  "/store-preview/apps/texturecraft-2.webp":
    "TextureCraft with a 3D vintage television covered in painted textures, and a Bake Mesh Maps panel on the left",
  "/store-preview/apps/materialcraft-2.webp":
    "MaterialCraft with a node graph for wood planks, a 3D crate preview and the wood texture beside it",
  "/store-preview/apps/materialcraft-3.webp":
    "MaterialCraft with a lava rock node graph and a cracked cube with glowing seams beside its flat texture",
  "/store-preview/apps/mermaid-2.webp":
    "Mermaid Live Editor with flowchart code for a flight crew on the left and the rendered diagram on the right",
  "/store-preview/apps/graphviz-2.webp":
    "Graphviz editor with a list of airport connections on the left and the rendered network graph titled Where our planes fly",
  "/store-preview/apps/openslide-2.webp":
    "Open Slide’s editor with a slide reading Build decks that ship as fast as your product, and its page list on the left",
  "/store-preview/apps/openslide-3.webp":
    "Open Slide’s presenter view for a deck called The FY27 operating plan, with the next slide and speaker notes beside the current one",
  "/store-preview/apps/openpencil-2.webp":
    "OpenPencil with a Weekend in Lisbon trip card and a Book the trip button on the canvas, and a chat panel where an assistant has just added the card",
  "/store-preview/apps/openpencil-3.webp":
    "OpenPencil with a Buttons spec frame showing a primary button, do and don’t notes and a theme table, beside its Markdown source",
  "/store-preview/apps/t3-2.webp":
    "T3 Code’s setup screen, Set up your agents, listing Claude, Codex and Antigravity as not set up",
  "/store-preview/apps/photocraft-2.webp":
    "Impression, Sunrise open in PhotoCraft, with a Levels histogram in the Properties panel and two adjustment layers",
  "/store-preview/apps/photocraft-3.webp":
    "Girl with a Pearl Earring in PhotoCraft with an oval selection around the head and a Hue/Saturation adjustment open",
  "/store-preview/apps/opendesign-2.webp":
    "OpenDesign editing a slide titled Swiss Grid Modified to Internationalist Style, with a chat panel on the left and slide thumbnails",
  "/store-preview/apps/opendesign-3.webp":
    "OpenDesign’s Community gallery of prototype examples, including landing pages, posters and a social carousel",
  "/store-preview/apps/excalidraw-2.webp":
    "Excalidraw with a hand-drawn flowchart running from Sketch to Prototype to Ready? to Ship!, with a Get feedback loop, and the style panel open",
  "/store-preview/apps/drawio.webp":
    "draw.io with a flowchart called Northstar / Order flow, from New order through In stock?, Pack items and Ship order, beside the shape library",
  "/store-preview/apps/drawio-2.webp":
    "draw.io with a flowchart called Northstar / Returns and the Inspect item and Issue refund steps selected, with the Style panel open",
  "/store-preview/apps/vectorcraft-2.webp":
    "VectorCraft with a layered Live Blends ribbon design and a floating bar with Offset Path, Simplify and Duplicate",
  "/store-preview/apps/vectorcraft-3.webp":
    "VectorCraft with a purple crescent moon and golden stars on a cream background, labelled Pathfinder · exact booleans",
  "/store-preview/apps/solidcraft-2.webp":
    "SolidCraft with a 3D plate topped by a red button, a feature tree on the left and a history timeline below",
  "/store-preview/apps/storybook-2.webp":
    "Storybook with the Button / Primary story on the canvas, and a controls table for label, variant and disabled below it",
  "/store-preview/apps/lapce.webp":
    "Lapce with a TypeScript file called checkout.ts open at a large text size, showing an import and a CartLine interface",
  "/store-preview/apps/codeedit-2.webp":
    "CodeEdit with a Swift project called TrailLog and the same Hike.swift file open in two editors side by side",
  "/store-preview/apps/rscode.webp":
    "RSCode in Dark Modern showing a TypeScript file beside the Explorer tree, breadcrumbs and minimap",
  "/store-preview/apps/rscode-2.webp":
    "RSCode in Light Modern showing the same TypeScript file and Explorer sidebar",
  "/store-preview/apps/plannotator.webp":
    "Plannotator reviewing a code change titled Retry-driven upstream calls with backoff, with the diff on the right",
  "/store-preview/apps/opendaw-2.webp":
    "openDAW with drum, bass and keys tracks on the timeline and a piano roll open below",
  "/store-preview/guides/wispr-flow/hex-settings.webp":
    "Hex settings on the General tab, with the dictation shortcut, language, speech model and agent controls",
  "/store-preview/apps/handy-mac-history.png":
    "Handy’s History tab listing three dictated transcripts with their dates and audio players",
  "/store-preview/apps/handy-mac-settings.png":
    "Handy’s General settings, with the transcribe shortcut, preferred language and microphone choices",
  "/store-preview/guides/granola/yogurt-summary.webp":
    "Yogurt’s notes for a meeting on the Summary tab, with the summary grouped under topic headings and bullet points",
  "/store-preview/guides/granola/yogurt-transcript.webp":
    "Yogurt’s Transcript tab for the same meeting, with the conversation split into speaker bubbles",
  "/store-preview/guides/granola/meetily-summary.webp":
    "Meetily with the live transcript on the left and a summary on the right with key decisions and an action items table",
  "/store-preview/guides/granola/meetily-recording.webp":
    "Meetily during a recording, with the transcript so far and a stop button",
  "/store-preview/guides/wispr-flow/openwhispr-settings.webp":
    "OpenWhispr’s Speech to Text settings, with the Local engine chosen and the Ribbon model marked active",
  "/store-preview/apps/hyperframes-2.webp":
    "HyperFrames with a title frame reading Hyperframes, The Survey Findings in the preview, and layers on a timeline below",
  "/store-preview/apps/pireel-2.webp":
    "Pireel with a transcript on the left where Lake Louise is highlighted for replacing, and a lake photo captioned Morning at Lake Louise",
  "/store-preview/apps/pireel-3.webp":
    "Pireel with a sailboat clip captioned We follow the coast, caption style presets and the transcript along the timeline",
  "/store-preview/guides/premiere-pro/audio-kdenlive.webp":
    "Kdenlive with an Arctic Norway project, a project bin of clips, a frozen waterfall in the monitor and a multitrack timeline",
  "/store-preview/apps/effectcraft-2.webp":
    "EffectCraft with an animated EFFECTCRAFT title in the viewer and an easing curve in the graph editor",
  "/store-preview/apps/effectcraft-3.webp":
    "EffectCraft with a 3D composition of tilted cards labelled Classic 3D, a layer list and a timeline",
  "/store-preview/apps/gridcraft-2.webp":
    "GridCraft with a Quarterly Sales Dashboard sheet, a regional sales table, a bar chart and a pie chart",
  "/store-preview/apps/gridcraft-3.webp":
    "GridCraft with a PivotTable of revenue by region and product, and the PivotTable Fields pane on the right",
  "/store-preview/apps/jsoncrack-2.webp":
    "JSON Crack with a fruits JSON document on the left and its nested objects drawn as a graph of nodes on the right",
  "/store-preview/apps/rustyfiles-2.webp":
    "RustyFiles with a folder called Trip-Photos open as a grid of six thumbnails",
  "/store-preview/apps/syncthing.webp":
    "Syncthing’s web page with a folder marked Up to Date, this computer’s statistics and a remote device",
  "/store-preview/apps/mailcraft-2.webp":
    "MailCraft’s calendar in week view for 11 to 17 October 2026, with a month list on the left and appointments through the week",
  "/store-preview/apps/super-productivity-2.webp":
    "Super Productivity’s Planner with tasks carried over from earlier days and a column for each day ahead",
  "/store-preview/apps/actual-budget.webp":
    "Actual Budget with the November budget by category and a figure of 22,205 left to budget",
};
