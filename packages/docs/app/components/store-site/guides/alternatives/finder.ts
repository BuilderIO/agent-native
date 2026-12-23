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
    review: {
      intro:
        "Finder is the window you get when you click the smiling face in the Dock. It’s calm, it’s everywhere on your Mac, and it does most things once you know the trick. Learning the tricks is the hard part, because some only appear while you hold down the Option key.",
      good: [
        "**You can look without opening.** Press Space on a photo, a PDF or a video, and it appears in front of you. Press it again and it’s gone.",
        "**Columns show you how you got there.** Each folder opens to the right of the last one, so you never lose your place in a deep project.",
        "**It behaves like the rest of your Mac.** The shortcuts you know from other apps work here too, and AirDrop, iCloud and color tags are built in.",
      ],
      bad: [
        "**Search can miss what you know is there.** One Mac user of more than 15 years says finding a file still seems to need magic words.",
        "**Simple things hide.** One longtime Mac user is still waiting to right-click a folder and make a new one inside it. Moving a file by keyboard means copying it, then pressing Option-Command-V.",
        "**Moving things around means juggling.** Seeing two folders side by side takes two windows, and you line them up yourself.",
      ],
      quotes: [
        {
          kind: "good",
          text: "On the other hand Finder does have Miller columns, which to me is the best way to manage and explore files.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46040004",
        },
        {
          kind: "good",
          text: "Whenever I have to sort through a lot of files on Linux or Windows, I get a better experience by exporting a SMB share and sorting on a Mac.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49602708",
        },
        {
          kind: "bad",
          text: "I’ve been a Mac user for more than 15 years, but searching for a file using Finder still is something that seems to require some magic incantations.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/peterfriese.dev/post/3mey6khgzxk2i",
        },
        {
          kind: "bad",
          text: "Until the day when I can right-click on a folder and create a folder inside that folder, I'll consider the Finder inferior to the Windows 98 explorer.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45260959",
        },
      ],
      link: [
        "Read Apple’s Finder guide",
        "https://support.apple.com/guide/mac-help/organize-your-files-in-the-finder-mchlp2605/mac",
      ],
      questions: [
        {
          q: "Can Finder search only the folder you’re in?",
          a: "Yes. Open Finder’s settings, choose Advanced, and change what happens when you search to the current folder. From then on it starts there, not with your whole Mac.",
          sources: [
            [
              "Apple on Finder settings",
              "https://support.apple.com/guide/mac-help/change-finder-settings-on-mac-mchlp2803/mac",
            ],
          ],
        },
        {
          q: "Can Finder show where a file is?",
          a: "Yes. Press Option-Command-P and a path appears along the bottom of the window, from your disk down to the folder you’re in.",
          sources: [
            [
              "Apple’s list of Mac shortcuts",
              "https://support.apple.com/102650",
            ],
          ],
        },
        {
          q: "Can Finder merge two folders with the same name?",
          a: "Yes, but it’s easy to miss. Hold Option while you drag one folder to where the other one is, and choose Merge. If you don’t see Merge, stop, because Replace overwrites the folder that’s already there with the one you dragged.",
          sources: [
            [
              "Apple on organizing files in folders",
              "https://support.apple.com/guide/mac-help/mh26885/mac",
            ],
          ],
        },
      ],
    },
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
      review: {
        intro:
          "RustyFiles is for the days when Finder feels like working through a keyhole. Two folders sit next to each other, files go from one to the other, and a ZIP opens as if it were just another folder. It’s also only weeks old on the Mac, and now and then you can tell.",
        good: [
          "**A big sorting job stays in one window.** Keep the messy folder on one side and the tidy one on the other, and drag across.",
          "**You see new names before they’re real.** Rename a whole batch and you can read the full list first, with any clashes in red.",
          "**It shows where your space went.** The biggest folders come first, and you can keep opening them until you find the culprit.",
        ],
        bad: [
          "**It can leave files out without a word.** On a Mac, the ZIPs it makes skip linked files, and programs inside may not run afterward. Use Finder to zip anything you’re handing over.",
          "**The Mac version is a first beta.** One person couldn’t drag files at all on their Mac, and another couldn’t in the tile view, though dragging worked on ours.",
          "**Your fingers have to relearn a key.** Return opens a file here. In Finder it renames one.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I didn’t expect to get excited about a file manager, but I absolutely love rustyfiles!",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/musicvano.bsky.social/post/3n44fwbylo22h",
          },
          {
            kind: "bad",
            text: "On the light theme with the default glass material I genuinely cannot tell which file is selected.",
            source: "GitHub, 2026",
            url: "https://github.com/gelenmedya/rustyfiles/issues/4830",
          },
          {
            kind: "bad",
            text: "Try to copy(move) a file(bunch of files) to an folder(folder in different tab, folder in finder) via drag'n'drop and it didn't work at all.",
            source: "GitHub, 2026",
            url: "https://github.com/gelenmedya/rustyfiles/issues/4706",
          },
        ],
        questions: [
          {
            q: "Does RustyFiles update itself?",
            a: "It depends on where you got it. The version from its own site does. The one from our Store doesn’t check for updates by itself, so look in the Store for a newer one.",
            sources: [
              [
                "RustyFiles’s own guide",
                "https://github.com/gelenmedya/rustyfiles#readme",
              ],
              [
                "Our notes on the Store version",
                "https://github.com/BuilderIO/agent-native/tree/main/mods/rustyfiles",
              ],
            ],
          },
          {
            q: "Can you undo a batch rename?",
            a: "Yes. One undo puts all the old names back. It works on one folder at a time, and it won’t start while two files would end up with the same name.",
            sources: [
              [
                "The rename code",
                "https://github.com/gelenmedya/rustyfiles/blob/v1.3.3/macos/Sources/RustyFiles/BulkRename.swift",
              ],
            ],
          },
        ],
      },
    },
  },
};
