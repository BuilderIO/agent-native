import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finderAlternatives: AlternativesGuide = {
  slug: "finder",
  lead: "Finder is on every Mac, and most people never think about replacing it. Then one day you’re moving files between two windows for the tenth time. Is there something better, and can you trust it with your files?",
  overview:
    "RustyFiles puts two folders side by side, opens ZIP files like folders and shows what’s filling your disk. **It’s young, though, and your files are a serious thing to hand to a young app.** The good news is that you don’t have to choose. It runs beside Finder.",
  original: {
    intro:
      "The file manager built into every Mac, connected to AirDrop, iCloud and your other Apple devices.",
    good: "**It’s already there, and it’s part of the Mac.** Press Space to preview nearly anything, follow a project through columns, save a search as a Smart Folder, or send a file to a phone with AirDrop.",
    bad: "**One window shows one folder at a time.** Comparing or moving between two folders means juggling windows. You also have to unpack a ZIP before you can see inside, and search often reaches well beyond the folder you’re in.",
    slides: [
      {
        src: "/store-preview/guides/finder/finder-browse.webp",
        alt: "Finder, a folder of documents as icons, with color tags in the sidebar",
        caption:
          "Finder, a folder of documents as icons, with color tags in the sidebar. Picture by Apple",
        source:
          "https://support.apple.com/guide/mac-help/organize-your-files-in-the-finder-mchlp2605/mac",
        width: 1224,
        height: 806,
      },
      {
        src: "/store-preview/guides/finder/finder-preview.webp",
        alt: "Finder, a list of files with a preview of the selected one",
        caption:
          "Finder, a list of files with a preview of the selected one. Picture by Apple",
        source:
          "https://support.apple.com/guide/mac-help/use-the-preview-pane-in-the-finder-on-mac-mchl1e4644c2/mac",
        width: 1224,
        height: 976,
      },
      {
        src: "/store-preview/guides/finder/finder-gallery-view.webp",
        alt: "Finder, gallery view with one large photograph and its details",
        caption:
          "Finder, gallery view with one large photograph and its details. Picture by Apple",
        source:
          "https://support.apple.com/guide/mac-help/change-folders-displayed-finder-mac-mchldaafb302/mac",
        width: 1224,
        height: 1030,
      },
      {
        src: "/store-preview/guides/finder/finder-search.webp",
        alt: "Finder, choosing where to search and what kind of file to find",
        caption:
          "Finder, choosing where to search and what kind of file to find. Picture by Apple",
        source:
          "https://support.apple.com/guide/mac-help/narrow-search-results-in-finder-mh15155/mac",
        width: 1224,
        height: 344,
      },
    ],
  },
  apps: {
    rustyfiles: {
      intro:
        "A free, open source file manager with two panes, tabs and a look inside ZIP files. Its Mac version is a first beta.",
      good: "**Jobs that take two Finder windows take one here.** Both folders sit side by side, and you can pull a single file out of a ZIP. Renaming a batch shows every new name before anything changes. It picks up the color tags you already use in Finder.",
      bad: "**It can fail without telling you.** ZIPs it makes on a Mac leave out linked files, and programs inside them may not run afterward. Nothing on screen says so. An open bug report says unpacking has the same fault, so use Finder for software. It lists other actions that skip a file in silence, too.",
      slides: [
        {
          src: "/store-preview/guides/finder/rustyfiles-dual.webp",
          alt: "RustyFiles, a folder of photographs beside the whole project",
          caption:
            "RustyFiles, a folder of photographs beside the whole project",
        },
        {
          src: "/store-preview/guides/finder/rustyfiles-zip.webp",
          alt: "RustyFiles, looking inside a ZIP without unpacking it",
          caption: "RustyFiles, looking inside a ZIP without unpacking it",
        },
        {
          src: "/store-preview/guides/finder/rustyfiles-rename.webp",
          alt: "RustyFiles, checking new names before it changes them",
          caption: "RustyFiles, checking new names before it changes them",
        },
        {
          src: "/store-preview/guides/finder/rustyfiles-usage.webp",
          alt: "RustyFiles, what takes up the most space in a folder",
          caption: "RustyFiles, what takes up the most space in a folder",
        },
        {
          src: "/store-preview/guides/finder/rustyfiles-gallery.webp",
          alt: "RustyFiles, the same NASA photographs",
          caption: "RustyFiles, the same NASA photographs",
        },
      ],
    },
  },
};
