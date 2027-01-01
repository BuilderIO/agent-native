import { clipSlide, rustyfilesZip } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finderAlternatives: AlternativesGuide = {
  slug: "finder",
  credits: [
    {
      text: "RustyFiles photos: NASA. Cosmic Cliffs: NASA, ESA, CSA and STScI",
    },
  ],
  lead: "You can keep Finder for everyday Mac tasks and **open a second file manager** when you’re sorting files across folders.",
  quickTake:
    "Use **Finder** for iCloud, AirDrop and older Macs.\nAdd **RustyFiles** on macOS 26 for side-by-side sorting.\nChoose **muCommander** for frequent moves and server connections.",
  overview:
    "Finder, RustyFiles and muCommander all work with your existing folders. **RustyFiles and muCommander also let you browse a ZIP like a folder** without unpacking it first.",
  original: {
    intro:
      "Finder comes with every Mac and ties directly into **iCloud, AirDrop, Quick Look and Smart Folders**.",
    good: "**Finder comes with your Mac.** Apple’s guide shows how to preview a file, save a search as a Smart Folder or send a file with AirDrop.",
    bad: "**Finder has tabs but no split view.** To see two unrelated folders side by side, line up two windows. Double-clicking a ZIP unpacks it.",
    slides: [
      {
        src: "/store-preview/guides/finder/finder-gallery.webp",
        width: 1010,
        height: 700,
        alt: "Finder in gallery view opened on the Pine ridge picture from Print selections, with its information pane and a filmstrip of three selections below",
      },
      {
        src: "/store-preview/guides/finder/finder-sorting.webp",
        width: 1458,
        height: 608,
        alt: "Two Finder windows side by side: Coast Field Guide folders and pictures on the left, and the Print selections gallery view on the right",
      },
    ],
    review: {
      intro:
        "**Finder is still the best-connected file manager on a Mac**, but sorting between two folders means juggling windows.",
      good: [
        "**You can look without opening.** Select any file and press Space to preview it with Quick Look.",
        "**RustyFiles shows your Finder color tags.** You can switch between the two apps without tagging the same files twice.",
      ],
      bad: [
        "**Search can stray outside your folder.** One person looking for a file by name got matches from unrelated emails.",
        "**Simple things hide.** One Mac user is still waiting to right-click a folder and make a new one inside it.",
        "**Moving things around means juggling.** Seeing two folders side by side takes two windows, and you line them up yourself.",
      ],
      quotes: [
        {
          kind: "good",
          text: "On the other hand Finder does have Miller columns, which to me is the best way to manage and explore files.",
          emphasis: "Finder does have Miller columns",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46040004",
        },
        {
          kind: "good",
          text: "Whenever I have to sort through a lot of files on Linux or Windows, I get a better experience by exporting a SMB share and sorting on a Mac.",
          emphasis: "get a better experience by exporting a SMB share",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49602708",
        },
        {
          kind: "bad",
          text: "Until the day when I can right-click on a folder and create a folder inside that folder, I'll consider the Finder inferior to the Windows 98 explorer.",
          emphasis: "the Finder inferior to the Windows 98 explorer",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45260959",
        },
      ],
      questions: [
        {
          q: "How good is Finder for sorting a big batch of photos?",
          a: "**Capable, once you know where its tools are.** Select the photos, choose Rename, then Replace Text to change the part of the name they share. A search you repeat can be saved as a Smart Folder and edited later.",
          sources: [
            [
              "Apple on renaming files",
              "https://support.apple.com/guide/mac-help/mchlp1144/mac",
            ],
            [
              "Apple on Smart Folders",
              "https://support.apple.com/guide/mac-help/mchlp2804/mac",
            ],
          ],
        },
        {
          q: "How does Finder handle ZIP files?",
          a: "**Opening a ZIP unpacks the whole archive.** RustyFiles and muCommander let you browse inside one like a folder and copy out just what you need.",
          sources: [
            [
              "Apple on opening ZIP files",
              "https://support.apple.com/guide/mac-help/zip-and-unzip-files-and-folders-on-mac-mchlp2528/mac",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    rustyfiles: {
      intro:
        "RustyFiles is a free, open-source file manager with **two folders in one window, ZIP browsing and batch rename**.",
      good: "**Jobs that take two Finder windows take one here.** Both folders sit side by side, and you can browse a ZIP without unpacking it. Renaming a batch shows every new name before anything changes. It picks up the color tags you already use in Finder.",
      bad: "**RustyFiles can leave linked files out of a ZIP without warning.** An open bug report says unpacking does the same, and lists other actions that skip a file in silence.",
      slides: [
        {
          src: "/store-preview/guides/finder/rustyfiles-dual.webp",
          alt: "RustyFiles, a folder of photographs beside the whole project",
        },
        {
          src: "/store-preview/guides/finder/rustyfiles-zip.webp",
          alt: "RustyFiles, looking inside a ZIP without unpacking it",
        },
        clipSlide(rustyfilesZip),
        {
          src: "/store-preview/guides/finder/rustyfiles-rename.webp",
          alt: "RustyFiles, checking new names before it changes them",
        },
        {
          src: "/store-preview/guides/finder/rustyfiles-usage.webp",
          alt: "RustyFiles, what takes up the most space in a folder",
        },
        {
          src: "/store-preview/guides/finder/rustyfiles-gallery.webp",
          alt: "RustyFiles showing NASA photos as thumbnails",
        },
      ],
      review: {
        intro:
          "**RustyFiles is the better pick for sorting and renaming lots of files**, but its Mac app is still a beta, so check what it copies.",
        good: [
          "**You can browse a ZIP before unpacking it.** Double-click the archive to see what’s inside. RustyFiles’ source code also shows how it copies out a single file.",
          "**You see every new name before you rename a batch.** If you change your mind afterward, one undo restores all the original names.",
          "**It shows where your space went.** The biggest folders come first, and you can keep opening them until you find the culprit.",
        ],
        bad: [
          "**RustyFiles can leave linked files out of a ZIP without warning.** These links point to other files or folders. Without them, an app or a code project can stop working.",
          "**One Windows 11 user reported that drags sometimes fail to start.** Dragging between panes worked for us. The menu also lets you copy files to the other pane.",
          "**Return does something different.** RustyFiles’ Mac keyboard shortcuts list Return for opening a file. In Finder it starts a rename.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I opened one of my photo folders, and the thumbnails appeared almost instantly as I scrolled through the large collection.",
            emphasis: "thumbnails appeared almost instantly as I scrolled",
            source: "How-To Geek, 2026, on Windows",
            url: "https://www.howtogeek.com/windows-file-explorer-boring-switching-to-free-open-source-file-manager/",
          },
          {
            kind: "bad",
            text: "Initiating a drag operation on files or folders intermittently fails.",
            emphasis: "drag operation on files or folders intermittently fails",
            source: "GitHub, 2026, on Windows 11",
            url: "https://github.com/gelenmedya/rustyfiles/issues/1067",
          },
        ],
        questions: [
          {
            q: "How well does RustyFiles fit alongside Finder?",
            a: "**Well, as a second window rather than a replacement.** It runs beside Finder on macOS 26 or later, and its source code shows it can open your existing Smart Folders.",
            sources: [
              [
                "RustyFiles on the Mac",
                "https://github.com/gelenmedya/rustyfiles#readme",
              ],
              [
                "How RustyFiles opens Smart Folders",
                "https://github.com/gelenmedya/rustyfiles/blob/v1.3.3/macos/Sources/RustyFiles/Finderlike.swift",
              ],
            ],
          },
          {
            q: "Does RustyFiles update itself?",
            a: "**Not the Agent-Native version.** RustyFiles says its Mac download checks for updates, but the Agent-Native version turns off automatic checks, so look in Apps & Mods for a newer version.",
            sources: [
              [
                "RustyFiles’ own guide",
                "https://github.com/gelenmedya/rustyfiles#readme",
              ],
              [
                "Our notes on the Agent-Native version",
                "https://github.com/BuilderIO/agent-native/tree/main/mods/rustyfiles",
              ],
            ],
          },
          {
            q: "Can you trust RustyFiles with a big rename?",
            a: "**Yes, that’s one of its strengths.** You see every new name before anything changes, the rename code checks for duplicate names before it starts, and one undo puts all the old names back.",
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
    mucommander: {
      intro:
        "muCommander is a free, open-source dual-pane file manager with **built-in folder comparison and server connections**.",
      slides: [
        {
          src: "/store-preview/guides/finder/mucommander-panels.webp",
          alt: "muCommander with a folder of photographs on the left, three of them marked in red, and a delivery folder on the right",
          width: 1200,
          height: 720,
        },
        {
          src: "/store-preview/guides/finder/mucommander-zip.webp",
          alt: "muCommander with a folder of photographs on the left and the three photos inside Night Sky.zip on the right",
          width: 1200,
          height: 720,
        },
      ],
      review: {
        intro:
          "**muCommander suits anyone who moves files between folders and servers all day**, as long as they can relearn a few Finder habits.",
        good: [
          "**It flags newer files and files missing from the other folder.** When the dates matched, it missed differences in size and contents.",
          "**It connects to servers in the same window.** Its website lists FTP, SFTP, SMB and NFS beside your own folders.",
          "**You can browse a ZIP before unpacking it.** muCommander opens a ZIP as a folder, and it can also make a ZIP from the files you mark.",
        ],
        bad: [
          "**Check permissions after copying.** File contents stayed intact, but permissions changed in every folder we copied from a read-only disk image. Some document permissions changed even when we copied from writable storage.",
          "**The space bar marks the file instead of previewing it.** muCommander’s shortcut list gives Space to marking a file and F3 to its viewer.",
          "**Tags and comments depend on the source.** Every folder we copied from the read-only disk image lost both. The same folders kept both when copied from writable storage.",
          "**It has a folders tree, not Finder columns.** The tree shows your folder hierarchy beside the list instead.",
        ],
        questions: [
          {
            q: "How much of Finder can muCommander replace?",
            a: "**Not all of it.** It opens in its own window beside Finder, and Finder still runs the desktop. We found no AirDrop or Smart Folder support in its makers’ feature list, so keep Finder for those.",
            sources: [
              ["muCommander’s website", "https://www.mucommander.com/"],
            ],
          },
          {
            q: "Which Finder habits will you have to relearn?",
            a: "**A few keys, mainly.** The space bar marks a file rather than previewing it, so press F3 to open the viewer instead. You still set color tags in Finder. If you copy from a read-only disk image, check the tags afterward.",
            sources: [
              [
                "muCommander’s shortcut for View",
                "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-os-api/src/main/java/com/mucommander/desktop/ActionShortcuts.java#L266",
              ],
              [
                "How muCommander copies tags on macOS",
                "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-os-macos/src/main/java/com/mucommander/desktop/macos/OSXDesktopAdapter.java#L190",
              ],
            ],
          },
          {
            q: "What does muCommander add over Finder?",
            a: "**You can compare two folders side by side.** Compare folders marked files that were newer or present on just one side. Files with matching dates went unmarked even when their contents differed. The website also lists FTP, SFTP, SMB and NFS connections. We haven’t tried those.",
            sources: [
              [
                "The compare action in muCommander’s source",
                "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-core/src/main/java/com/mucommander/ui/action/impl/CompareFoldersAction.java#L35",
              ],
              ["muCommander’s website", "https://www.mucommander.com/"],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "mucommander",
      name: "muCommander",
      icon: "mucommander.png",
      href: "https://www.mucommander.com/",
      action: "Visit muCommander",
    },
  ],
};
