import {
  clipSlide,
  figcraftCards,
  figcraftResize,
  lightcraftNightfall,
} from "./guides/clips";
import type { GuideSlide, StudyClip } from "./guides/types";
import type { App } from "./store-content";

// i18n-raw-literal-disable-file: English pages only. Other languages name the picture by app and number.

export type AppPicture = Omit<GuideSlide, "caption" | "clip"> & {
  clip?: Omit<StudyClip, "caption">;
  /** Said with the credits: our own build with mods (ownBuildPointer also says the clip pointer was drawn in), the Mac app when Get installs the web edition, or a full server. */
  note?: "ownBuild" | "ownBuildPointer" | "macApp" | "testServer";
  /** Opens the gallery, ahead of the listing pictures. */
  lead?: boolean;
};

/**
 * Pictures from our reviews and guides that an app’s own page adds to its
 * listing ones. Leave out failures, older versions, single mods and anything
 * that repeats a listing picture. An entry with a listing picture’s own address
 * gives that picture its description and credit. A credit written into a guide’s caption goes
 * in `credit` here. The page lists it at the bottom.
 */
const pictures: Record<string, AppPicture[]> = {
  figcraft: [
    { ...clipSlide(figcraftCards), note: "ownBuild" },
    { ...clipSlide(figcraftResize), note: "ownBuildPointer" },
  ],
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
  ],
  musescore: [
    {
      src: "/store-preview/guides/sibelius-alternatives/musescore-main.webp",
      width: 3456,
      height: 2168,
      alt: "The first page of Beethoven’s Grosse Fuge for string quartet open in MuseScore Studio, with palettes of symbols on the left",
      credit: {
        text: "Beethoven, Grosse Fuge, Op. 133, from OpenScore String Quartets, CC0",
        href: "https://musescore.com/user/37221589/scores/10502527",
      },
    },
    {
      src: "/store-preview/guides/sibelius-alternatives/musescore-parts.webp",
      width: 3456,
      height: 2168,
      alt: "The cello part of the Grosse Fuge in MuseScore Studio, with a tab for each of the four players",
      credit: {
        text: "Beethoven, Grosse Fuge, Op. 133, from OpenScore String Quartets, CC0",
        href: "https://musescore.com/user/37221589/scores/10502527",
      },
    },
  ],
  dbeaver: [
    {
      src: "/store-preview/guides/datagrip/diagram-dbeaver.webp",
      width: 2880,
      height: 1800,
      alt: "An airline database drawn as a diagram in DBeaver",
      credit: {
        text: "Airlines demo database by Postgres Professional, with invented passengers",
        href: "https://postgrespro.com/community/demodb",
        license: "MIT",
      },
    },
    {
      lead: true,
      src: "/store-preview/apps/dbeaver.webp?v=0d06dbc19cd9",
      width: 2880,
      height: 1800,
      alt: "An airline revenue query and its results in DBeaver",
      credit: {
        text: "Airlines demo database by Postgres Professional, with invented passengers",
        href: "https://postgrespro.com/community/demodb",
        license: "MIT",
      },
    },
    {
      src: "/store-preview/guides/datagrip/edit-dbeaver.webp",
      width: 2880,
      height: 1800,
      alt: "A changed flight status highlighted in DBeaver’s table editor",
      credit: {
        text: "Airlines demo database by Postgres Professional, with invented passengers",
        href: "https://postgrespro.com/community/demodb",
        license: "MIT",
      },
    },
  ],
  appflowy: [
    {
      lead: true,
      src: "/store-preview/guides/notion/plan-appflowy.webp",
      width: 1920,
      height: 1200,
      alt: "AppFlowy with part of Hokusai’s Great Wave, a checklist and a table of prints on one page",
      credit: {
        text: "A sample exhibition plan with made-up rooms, dates and amounts",
      },
    },
    {
      src: "/store-preview/guides/notion/grid-appflowy.webp",
      width: 1920,
      height: 1200,
      alt: "AppFlowy with eight Hokusai prints in a table, with colored tags for room and status",
      credit: {
        text: "A sample exhibition plan with made-up rooms, dates and amounts",
      },
    },
    {
      src: "/store-preview/guides/notion/board-appflowy.webp",
      width: 1920,
      height: 1200,
      alt: "AppFlowy with Hokusai prints as cards, grouped by framed, at conservation and to frame",
      credit: {
        text: "A sample exhibition plan with made-up rooms, dates and amounts",
      },
    },
  ],
  immich: [
    {
      note: "testServer",
      src: "/store-preview/apps/immich.webp?v=fa76fa589052",
      width: 2880,
      height: 1800,
      alt: "Immich with landscape photos grouped by day, and albums, favorites and the archive in the sidebar",
    },
    {
      note: "testServer",
      src: "/store-preview/apps/immich-2.webp?v=4cdb1fadf4fc",
      width: 2880,
      height: 1800,
      alt: "A Travel highlights album in Immich with lighthouse and desert photos grouped by day",
    },
    {
      note: "testServer",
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
  lightcraft: [clipSlide(lightcraftNightfall)],
  pdfcraft: [
    {
      note: "macApp",
      src: "/store-preview/guides/acrobat/document-pdfcraft.webp",
      width: 2000,
      height: 1250,
      alt: "Two spreads of NASA’s Earth at Night in PdfCraft, with tools on the left and bookmarks on the right.",
      credit: {
        text: "“Earth at Night”, NASA",
        href: "https://www.nasa.gov/ebooks/earth-at-night/",
      },
    },
    {
      note: "macApp",
      src: "/store-preview/guides/acrobat/edit-pdfcraft.webp",
      width: 2000,
      height: 1250,
      alt: "PdfCraft in editing mode with boxes around each block of text on a page about Mount Etna.",
      credit: {
        text: "“Earth at Night”, NASA",
        href: "https://www.nasa.gov/ebooks/earth-at-night/",
      },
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
      src: "/store-preview/guides/powerpoint/edit-deckcraft.webp?v=1f86b9dfa22e",
      width: 2000,
      height: 1250,
      alt: "A text box selected on a NASA slide in DeckCraft",
      credit: {
        text: "“Expanding Our View”, NASA and STScI",
        href: "https://svs.gsfc.nasa.gov/14175",
      },
    },
    {
      note: "macApp",
      src: "/store-preview/guides/powerpoint/sorter-deckcraft.webp?v=d5dace78210d",
      width: 2000,
      height: 1250,
      alt: "A NASA slideshow as a grid of thumbnails in DeckCraft",
      credit: {
        text: "“Expanding Our View”, NASA and STScI",
        href: "https://svs.gsfc.nasa.gov/14175",
      },
    },
  ],
  audacity: [
    {
      src: "/store-preview/guides/audacity/main-audacity.webp?v=f310e5045c90",
      width: 2200,
      height: 1380,
      alt: "A narrated episode in Audacity 4, with a colored track each for the narrator, theme, underscore and closing music",
      credit: {
        text: "Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0",
        href: "https://incompetech.com/",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
  ],
  notecraft: [
    {
      src: "/store-preview/guides/onenote/page-notecraft.webp?v=2414b1994c24",
      width: 1920,
      height: 1200,
      alt: "NoteCraft with two Hokusai prints, typed notes and “hang higher” written in red pen on one page",
      credit: {
        text: "Prints by Katsushika Hokusai, from The Met’s Open Access collection",
        href: "https://www.metmuseum.org/art/collection/search/45434",
      },
    },
    {
      src: "/store-preview/guides/onenote/checklist-notecraft.webp?v=26984aea91b4",
      width: 1920,
      height: 1200,
      alt: "NoteCraft with a checklist, Hokusai’s Great Wave and a table of prints",
      credit: {
        text: "Prints by Katsushika Hokusai, from The Met’s Open Access collection",
        href: "https://www.metmuseum.org/art/collection/search/45434",
      },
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
      credit: {
        text: "Airlines demo database by Postgres Professional, with invented passengers",
        href: "https://postgrespro.com/community/demodb",
        license: "MIT",
      },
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
      credit: {
        text: "Routes from the Airlines demo by Postgres Professional",
        href: "https://postgrespro.com/community/demodb",
        license: "MIT",
      },
    },
    {
      src: "/store-preview/guides/omnigraffle-alternatives/circle-graphviz.webp",
      width: 2880,
      height: 1800,
      alt: "Eighteen airports placed in a circle in Graphviz Online, with lines for the airline routes between them",
      credit: {
        text: "Routes from the Airlines demo by Postgres Professional",
        href: "https://postgrespro.com/community/demodb",
        license: "MIT",
      },
    },
  ],
  openslide: [
    {
      lead: true,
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
      note: "ownBuild",
      src: "/store-preview/guides/figma-alternatives/mountain-weather-openpencil.webp?v=695a910b36",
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
