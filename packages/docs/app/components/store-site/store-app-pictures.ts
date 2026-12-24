import { clipSlide, figcraftResize, lightcraftNightfall } from "./guides/clips";
import type { GuideSlide, StudyClip } from "./guides/types";
import type { App } from "./store-content";

// i18n-raw-literal-disable-file: English pages only. Other languages name the picture by app and number.

export type AppPicture = Omit<GuideSlide, "caption" | "clip"> & {
  clip?: Omit<StudyClip, "caption">;
  /** What the page has to say so the picture doesn’t mislead: it shows our own build with mods, or the Mac app when Get installs the web edition. */
  note?: "ownBuild" | "macApp";
};

/**
 * Pictures from our reviews and guides that an app’s own page adds to its
 * listing ones. Leave out failures, older versions, single mods and anything
 * that repeats a listing picture. A credit written into a guide’s caption goes
 * in `credit` here, because the app page shows no captions.
 */
const pictures: Record<string, AppPicture[]> = {
  figcraft: [{ ...clipSlide(figcraftResize), note: "ownBuild" }],
  compositor: [
    {
      src: "/store-preview/samples/riviera-compositor.webp",
      width: 1300,
      height: 816,
      alt: "A Riviera travel poster in Compositor with five layers",
    },
    {
      src: "/store-preview/samples/compositor-portrait.webp",
      width: 2000,
      height: 1191,
      alt: "A dark studio portrait in Compositor with Levels and Curves above the photo in the layer list",
    },
    {
      src: "/store-preview/samples/lake-compositor.webp",
      width: 1300,
      height: 816,
      alt: "An alpine lake photo open in Compositor with one layer listed on the right",
    },
  ],
  rustyfiles: [
    {
      src: "/store-preview/guides/finder/rustyfiles-rename.webp",
      width: 2560,
      height: 1600,
      alt: "RustyFiles, checking new names before it changes them",
    },
    {
      src: "/store-preview/guides/finder/rustyfiles-usage.webp",
      width: 2560,
      height: 1600,
      alt: "RustyFiles, what takes up the most space in a folder",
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
    },
    {
      src: "/store-preview/guides/datagrip/query-dbeaver.webp",
      width: 2880,
      height: 1800,
      alt: "An airline revenue query and its results in DBeaver",
    },
    {
      src: "/store-preview/guides/datagrip/edit-dbeaver.webp",
      width: 2880,
      height: 1800,
      alt: "A changed flight status highlighted in DBeaver’s table editor",
    },
  ],
  appflowy: [
    {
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
    {
      src: "/store-preview/guides/notion/calendar-appflowy.webp",
      width: 1920,
      height: 1200,
      alt: "AppFlowy with exhibition tasks on a calendar for March 2027",
    },
  ],
  filmcraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/capcut/color-filmcraft.webp",
      width: 3200,
      height: 2000,
      alt: "FilmCraft with its color tools beside a frozen waterfall",
      credit: {
        text: "Footage by anotherview, CC BY 3.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
    },
    {
      note: "macApp",
      src: "/store-preview/guides/capcut/captions-filmcraft.webp",
      width: 3200,
      height: 2000,
      alt: "FilmCraft with captions on a scene from Tears of Steel",
      credit: {
        text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
        href: "https://mango.blender.org/",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
    },
    {
      note: "macApp",
      src: "/store-preview/guides/premiere-pro/audio-filmcraft.webp",
      width: 3200,
      height: 2000,
      alt: "FilmCraft with its audio mixer open",
      credit: {
        text: "Footage by anotherview, CC BY 3.0. Music from Frost Waltz by Kevin MacLeod, CC BY 4.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
    },
  ],
  photocraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/photocraft/photocraft-brush.webp",
      width: 2000,
      height: 1250,
      alt: "Loops drawn with a hard brush above a smooth wave drawn with a soft one in PhotoCraft",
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
    },
    {
      note: "macApp",
      src: "/store-preview/guides/acrobat/edit-pdfcraft.webp",
      width: 2000,
      height: 1250,
      alt: "PdfCraft in editing mode with boxes around each block of text on a page about Mount Etna.",
    },
  ],
  wordcraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/word/contract-wordcraft.webp",
      width: 2000,
      height: 1289,
      alt: "A photography contract with tracked changes and comments in WordCraft",
    },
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
      credit: {
        text: "Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod, CC BY 4.0",
        href: "https://incompetech.com/",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
  ],
  deckcraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/powerpoint/sorter-deckcraft.webp",
      width: 2000,
      height: 1250,
      alt: "A NASA slideshow as a grid of thumbnails in DeckCraft",
    },
    {
      note: "macApp",
      src: "/store-preview/guides/powerpoint/edit-deckcraft.webp",
      width: 2000,
      height: 1250,
      alt: "A text box selected on a NASA slide in DeckCraft",
    },
  ],
  cadcraft: [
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
      credit: {
        text: "Camera 01 by Rajil Jose Macatangay, Poly Haven, CC0",
        href: "https://polyhaven.com/a/Camera_01",
        license: "https://creativecommons.org/publicdomain/zero/1.0/",
      },
    },
    {
      note: "macApp",
      src: "/store-preview/guides/substance-3d-painter/camera-baking-texturecraft.webp",
      width: 2400,
      height: 1500,
      alt: "A vintage camera in gray in TextureCraft’s baking mode, with a list of maps to bake on the left",
      credit: {
        text: "Camera 01 by Rajil Jose Macatangay, Poly Haven, CC0",
        href: "https://polyhaven.com/a/Camera_01",
        license: "https://creativecommons.org/publicdomain/zero/1.0/",
      },
    },
  ],
  materialcraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp",
      width: 2400,
      height: 1500,
      alt: "A glazed green tile in MaterialCraft, with its connected blocks at the top, the tile on a rounded cube and one of its images below",
    },
  ],
  notecraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/onenote/checklist-notecraft.webp",
      width: 1920,
      height: 1200,
      alt: "NoteCraft with a checklist, Hokusai’s Great Wave and a table of prints",
    },
    {
      note: "macApp",
      src: "/store-preview/guides/onenote/page-notecraft.webp",
      width: 1920,
      height: 1200,
      alt: "NoteCraft with two Hokusai prints, typed notes and “hang higher” written in red pen on one page",
    },
  ],
  mermaid: [
    {
      src: "/store-preview/guides/lucidchart-alternatives/database-mermaid.webp",
      width: 2880,
      height: 1800,
      alt: "The tables of an airline database and their links in Mermaid Live Editor",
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
      src: "/store-preview/guides/omnigraffle-alternatives/network-graphviz.webp",
      width: 2880,
      height: 1800,
      alt: "Eighteen airports in Graphviz Online as a loose network, with linked airports close together",
    },
    {
      src: "/store-preview/guides/omnigraffle-alternatives/circle-graphviz.webp",
      width: 2880,
      height: 1800,
      alt: "Eighteen airports placed in a circle in Graphviz Online, with lines for the airline routes between them",
    },
  ],
  openslide: [
    {
      src: "/store-preview/guides/openslide-review/coast-walk-comment.png",
      width: 1440,
      height: 900,
      alt: "A comment saying Add the meeting point pinned to the title of our Coast walk slide in Open Slide",
      credit: {
        text: "Photo: Carol M. Highsmith Archive, Library of Congress. Cropped and tinted blue.",
        href: "https://www.loc.gov/item/2013632217/",
      },
    },
  ],
  zed: [
    {
      src: "/store-preview/guides/cursor/d-zed-main.webp",
      width: 1600,
      height: 1000,
      alt: "Zed with a code file open and the project’s files listed on the right",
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
      src: "/store-preview/guides/warp/ghostty-search.webp",
      width: 2236,
      height: 1584,
      alt: "Ghostty with a search box for reftable, one of four matches picked out in orange and the rest in yellow",
    },
    {
      src: "/store-preview/guides/warp/ghostty-splits.webp",
      width: 2600,
      height: 1600,
      alt: "One Ghostty window with a Git log on the left, a list of changed files at the top right and git status below it",
    },
  ],
  openpencil: [
    {
      note: "ownBuild",
      src: "/store-preview/guides/figma-alternatives/mountain-weather-openpencil.webp",
      width: 2880,
      height: 1800,
      alt: "OpenPencil with three designs side by side on the canvas: an exhibition programme, a poster and a ticket, all showing Hokusai's print of Mount Fuji. Pages and layers are on the left, design settings on the right.",
      credit: {
        text: "Designs made by us for an invented museum. Art: Katsushika Hokusai, Rain Below the Mountain, early 1830s, The Cleveland Museum of Art, Bequest of James Parmelee, 1940.1002, CC0.",
        license: "https://creativecommons.org/publicdomain/zero/1.0/",
      },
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
