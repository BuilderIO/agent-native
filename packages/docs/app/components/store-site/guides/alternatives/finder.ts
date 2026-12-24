import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finderAlternatives: AlternativesGuide = {
  slug: "finder",
  lead: "When you’re sorting photos in Finder, you can switch tabs or line up two windows to see what’s already in the other folder. **RustyFiles and muCommander both put two folders in one window.** Which one fits your work?",
  overview:
    "Finder, RustyFiles and muCommander all work with your existing folders. **RustyFiles and muCommander also let you browse a ZIP like a folder** without unpacking it first.",
  original: {
    intro:
      "The file manager built into every Mac, connected to AirDrop, iCloud and your other Apple devices.",
    good: "**Finder comes with your Mac.** Apple’s guide shows how to preview a file, save a search as a Smart Folder or send a file with AirDrop.",
    bad: "**Finder has tabs but no split view.** To see two unrelated folders side by side, line up two windows. Double-clicking a ZIP unpacks it.",
    slides: [
      {
        src: "/store-preview/workflows/finder-finder.webp",
        alt: "Finder in list view with Sample1 and Sample1 copy in the Run1 folder",
        width: 1620,
        height: 800,
        caption: "Finder lists the copy below the original folder.",
        credit: {
          text: "Our screenshot of Finder 26.4 on a Mac.",
        },
      },
    ],
    review: {
      intro:
        "When you’re picking photos for a project, Finder lets you preview a shot, tag the ones you like and rename the whole batch.",
      good: [
        "**You can look without opening.** Apple’s Quick Look guide says to select the file and press Space for a preview.",
        "**You can keep your color tags.** The tags from Finder showed up in RustyFiles too, so you can use both apps on the same project.",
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
          text: "Until the day when I can right-click on a folder and create a folder inside that folder, I'll consider the Finder inferior to the Windows 98 explorer.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45260959",
        },
      ],
      questions: [
        {
          q: "How do I rename a batch of photos in Finder?",
          a: "Select the photos, choose Rename, then choose Replace Text to change the part of the name they share.",
          sources: [
            [
              "Apple on renaming files",
              "https://support.apple.com/guide/mac-help/mchlp1144/mac",
            ],
          ],
        },
        {
          q: "Can I save a search in Finder?",
          a: "Yes. Save it as a Smart Folder. You can edit the search in Finder later.",
          sources: [
            [
              "Apple on Smart Folders",
              "https://support.apple.com/guide/mac-help/mchlp2804/mac",
            ],
          ],
        },
        {
          q: "Can I browse a ZIP without unpacking it?",
          a: "Finder unpacks the whole ZIP when you open it. We could browse inside the ZIP in RustyFiles.",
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
        "RustyFiles is a free, open-source file manager that lets you browse two folders at once.",
      good: "**Jobs that take two Finder windows take one here.** Both folders sit side by side, and you can browse a ZIP without unpacking it. Renaming a batch shows every new name before anything changes. It picks up the color tags you already use in Finder.",
      bad: "**Its ZIPs leave out linked files, and we saw no message.** An open bug report says unpacking does the same, and lists other actions that skip a file in silence.",
      slides: [
        {
          src: "/store-preview/guides/finder/rustyfiles-dual.webp",
          alt: "RustyFiles, a folder of photographs beside the whole project",
          caption:
            "RustyFiles shows the photographs on the left and the project folders on the right. Photos by NASA.",
        },
        {
          src: "/store-preview/guides/finder/rustyfiles-zip.webp",
          alt: "RustyFiles, looking inside a ZIP without unpacking it",
          caption: "In RustyFiles, select the one photo you want from the ZIP.",
        },
        {
          src: "/store-preview/guides/finder/rustyfiles-rename.webp",
          alt: "RustyFiles, checking new names before it changes them",
          caption: "RustyFiles shows each old name beside its replacement.",
        },
        {
          src: "/store-preview/guides/finder/rustyfiles-usage.webp",
          alt: "RustyFiles, what takes up the most space in a folder",
          caption: "In RustyFiles, larger blocks mean more disk space.",
        },
        {
          src: "/store-preview/guides/finder/rustyfiles-gallery.webp",
          alt: "RustyFiles showing NASA photos as thumbnails",
          caption: "RustyFiles shows the NASA photos as a grid of thumbnails.",
        },
      ],
      review: {
        intro:
          "Keep your photos on one side and the folder you’re sending to a client on the other. You can see what’s already there before you drag anything across. The Mac app is still in beta.",
        good: [
          "**You can browse a ZIP before unpacking it.** Double-click the archive to see what’s inside. RustyFiles’ source code also shows how it copies out a single file.",
          "**You see every new name before you rename a batch.** If you change your mind afterward, one undo restores all the original names.",
          "**It shows where your space went.** The biggest folders come first, and you can keep opening them until you find the culprit.",
        ],
        bad: [
          "**Its ZIPs leave out linked files, and we saw no message.** These links point to other files or folders. Without them, an app or a code project can stop working.",
          "**Check the destination after a move.** Dragging worked on our Mac. You can also copy files to the other pane from the menu.",
          "**Return does something different.** RustyFiles’ Mac keyboard shortcuts list Return for opening a file. In Finder it starts a rename.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I opened one of my photo folders, and the thumbnails appeared almost instantly as I scrolled through the large collection.",
            source: "How-To Geek, 2026, on Windows",
            url: "https://www.howtogeek.com/windows-file-explorer-boring-switching-to-free-open-source-file-manager/",
          },
          {
            kind: "bad",
            text: "Initiating a drag operation on files or folders intermittently fails.",
            source: "GitHub, 2026, on Windows 11",
            url: "https://github.com/gelenmedya/rustyfiles/issues/1067",
          },
        ],
        questions: [
          {
            q: "Can RustyFiles replace Finder on my Mac?",
            a: "It runs alongside Finder on macOS 26 or later. RustyFiles’ source code shows it can open existing Smart Folders.",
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
            a: "RustyFiles’ guide says the Mac download checks for updates. The Agent-Native version turns off automatic checks, so look in Apps & Mods (called Store in older versions) for a newer version.",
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
            q: "Can you undo a batch rename?",
            a: "Yes. One undo puts all the old names back. RustyFiles’ rename code also checks for duplicate names before it starts.",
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
        "muCommander is a free, open-source file manager whose two panels and server connections set it apart from Finder.",
      slides: [
        {
          src: "/store-preview/guides/finder/mucommander-panels.webp",
          alt: "muCommander with a folder of photographs on the left, three of them marked in red, and a delivery folder on the right",
          caption:
            "muCommander marks the files you pick in red. Copy [F5] sends them to the folder on the other side.",
          width: 1200,
          height: 720,
        },
        {
          src: "/store-preview/guides/finder/mucommander-zip.webp",
          alt: "muCommander with a folder of photographs on the left and the three photos inside Night Sky.zip on the right",
          caption:
            "On the right, muCommander shows the photos inside a ZIP before you unpack it.",
          width: 1200,
          height: 720,
        },
      ],
      review: {
        intro:
          "muCommander puts two folders side by side, each with its own tabs. It also connects to file servers. The app is free and open source.",
        good: [
          "**It compares two folders for you.** Its makers say the compare action marks the files that differ between the two panels.",
          "**It connects to servers in the same window.** Its website lists FTP, SFTP, SMB and NFS beside your own folders.",
          "**You can browse a ZIP before unpacking it.** muCommander opens a ZIP as a folder, and it can also make a ZIP from the files you mark.",
        ],
        bad: [
          "**The space bar marks the file instead of previewing it.** muCommander’s shortcut list gives Space to marking a file and F3 to its viewer.",
          "**You set color tags in Finder.** muCommander keeps your tags when it copies a file on this Mac, but its code only copies tags it finds.",
          "**It has a folders tree, not Finder columns.** The tree shows your folder hierarchy beside the list instead.",
        ],
        questions: [
          {
            q: "Can muCommander replace Finder on my Mac?",
            a: "Not completely. It opens in its own window beside Finder, and Finder still runs the desktop. We found no AirDrop or Smart Folder support in its makers’ feature list, which lists two panels and multiple tabs.",
            sources: [
              ["muCommander’s website", "https://www.mucommander.com/"],
            ],
          },
          {
            q: "How do I preview a file in muCommander?",
            a: "Press F3 to open its viewer. The space bar marks the file instead.",
            sources: [
              [
                "muCommander’s shortcut for View",
                "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-os-api/src/main/java/com/mucommander/desktop/ActionShortcuts.java#L266",
              ],
            ],
          },
          {
            q: "Can muCommander compare two folders?",
            a: "Yes. Its compare action marks the files that differ between the two panels.",
            sources: [
              [
                "The compare action in muCommander’s source",
                "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-core/src/main/java/com/mucommander/ui/action/impl/CompareFoldersAction.java#L35",
              ],
            ],
          },
          {
            q: "Does muCommander keep my color tags?",
            a: "When it copies a file on this Mac, it copies the Finder tags with the file. You set tags in Finder.",
            sources: [
              [
                "How muCommander copies tags on macOS",
                "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-os-macos/src/main/java/com/mucommander/desktop/macos/OSXDesktopAdapter.java#L190",
              ],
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
