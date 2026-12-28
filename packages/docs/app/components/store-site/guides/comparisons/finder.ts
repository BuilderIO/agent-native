import { finderNotes, finderTrial } from "../finder-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finder: GuideData = {
  slug: "finder",
  trial: finderTrial,
  gridIntro:
    "All three cover everyday copying, moving and renaming. **RustyFiles and muCommander put two folders side by side and open ZIPs without unpacking**, while Finder stays best connected to iCloud, AirDrop and the rest of your Mac.",
  grid: {
    apps: ["Finder", "RustyFiles", "muCommander"],
    rows: [
      {
        id: "copy-move-delete",
        name: "Copy, move and delete files",
        values: ["verified", "verified", "verified"],
        note: "All three copy, move, rename and delete files, and deleted files go to the Trash. In muCommander you do this between its two panels.",
        sources: [
          "#scoring",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/FileOps.swift#L62-L97",
          "https://www.mucommander.com/",
        ],
        tested: [0],
      },
      {
        id: "search-files",
        name: "Search for files",
        values: ["verified", "partial", "verified"],
        note: "Finder finds files by name and by words inside them. RustyFiles searches file names, not the words inside files. muCommander searches by name and can look for words inside files.",
        sources: [
          "#scoring",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/crates/rf-mac/src/search.rs#L1-L3",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-core/src/main/java/com/mucommander/search/SearchProperty.java#L43",
        ],
        tested: [0],
      },
      {
        id: "columns",
        name: "Columns",
        values: ["verified", "verified", "partial"],
        sources: [
          "",
          "https://github.com/gelenmedya/rustyfiles#readme",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-core/src/main/java/com/mucommander/ui/action/impl/ToggleTreeAction.java#L33",
        ],
        note: "muCommander: It has a folders tree, but no Finder columns.",
        tested: [0],
      },
      {
        id: "preview-with-the-space-bar",
        name: "Preview with the space bar",
        values: ["verified", "verified", "missing"],
        sources: [
          "https://support.apple.com/guide/mac-help/mh14119/mac",
          "https://github.com/gelenmedya/rustyfiles#readme",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-os-api/src/main/java/com/mucommander/desktop/ActionShortcuts.java#L266",
        ],
        note: "muCommander: Space marks the file instead. F3 opens its viewer.",
      },
      {
        id: "folder-tabs",
        name: "Folder tabs",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp1032/mac",
          "https://github.com/gelenmedya/rustyfiles#readme",
          "https://www.mucommander.com/",
        ],
        note: "muCommander: It has multiple tabs.",
      },
      {
        id: "make-and-open-zip-files",
        name: "Make and open ZIP files",
        values: ["verified", "partial", "verified"],
        note: "RustyFiles: It leaves linked files out of the ZIPs it makes. muCommander: It makes a ZIP from the files you mark.",
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp2528/mac",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/crates/rf-archive/src/lib.rs#L1828",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-archiver/src/main/java/com/mucommander/commons/file/archiver/ZipArchiver.java#L38",
        ],
        tested: [1],
      },
      {
        id: "color-tags",
        name: "Color tags",
        values: ["verified", "verified", "partial"],
        note: "RustyFiles shows Finder’s color tags. muCommander kept those tags when copying from writable storage but lost them when copying from our read-only disk image.",
        sources: [
          "https://support.apple.com/guide/mac-help/tag-files-and-folders-mchlp15236/mac",
          "https://github.com/gelenmedya/rustyfiles#readme",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-os-macos/src/main/java/com/mucommander/desktop/macos/OSXDesktopAdapter.java#L115",
        ],
        tested: [0],
      },
      {
        id: "rename-many-files-at-once",
        name: "Rename many files at once",
        values: ["verified", "verified", "verified"],
        note: "RustyFiles: It warns you about clashes. muCommander: Its batch rename dialog renames the files you select.",
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp1144/mac",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/BulkRename.swift",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-core/src/main/java/com/mucommander/ui/action/impl/BatchRenameAction.java#L37",
        ],
      },
      {
        id: "airdrop",
        name: "AirDrop",
        values: ["verified", "partial", "missing"],
        note: "RustyFiles: The Agent-Native version has nearby sharing switched off. The maker’s own Mac download has AirDrop. muCommander’s release README lists no AirDrop.",
        sources: [
          "https://support.apple.com/guide/mac-help/mh35868/mac",
          "https://github.com/BuilderIO/agent-native/blob/main/mods/rustyfiles/README.md",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/README.md",
        ],
      },
      {
        id: "two-folders-side-by-side-in-one-window",
        name: "Two folders side by side in one window",
        values: ["missing", "verified", "verified"],
        sources: [
          "",
          "https://github.com/gelenmedya/rustyfiles#readme",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/README.md",
        ],
        tested: [1],
        note: "muCommander: Two folders sit side by side in its two panels.",
      },
      {
        id: "smart-folders",
        name: "Smart Folders",
        values: ["verified", "partial", "missing"],
        note: "RustyFiles: It opens Smart Folders you create in Finder. muCommander: We found no Smart Folder support in its feature list.",
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp2804/mac",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/Finderlike.swift",
          "https://www.mucommander.com/",
        ],
      },
      {
        id: "connect-to-a-server",
        name: "Connect to a server",
        values: ["verified", "verified", "verified"],
        sources: [
          "#scoring",
          "https://github.com/gelenmedya/rustyfiles#readme",
          "https://www.mucommander.com/",
        ],
        note: "In Finder, Connect to Server in the Go menu takes a server’s address, with no connection made for this guide. RustyFiles’ yes comes from its documentation, also untested here. muCommander’s makers say it connects to FTP, SFTP, SMB and NFS servers.",
      },
      {
        id: "look-inside-a-zip-without-unpacking-it",
        name: "Look inside a ZIP without unpacking it",
        values: ["missing", "verified", "verified"],
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp2528/mac",
          "https://github.com/gelenmedya/rustyfiles#readme",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-format-zip/src/main/java/com/mucommander/commons/file/archive/zip/ZipArchiveFile.java#L55",
        ],
        tested: [1],
        note: "muCommander: A ZIP opens like a folder.",
      },
      {
        id: "run-the-desktop-and-its-icons",
        name: "Run the desktop and its icons",
        values: ["verified", "missing", "missing"],
        note: "RustyFiles: Only its Windows version can. muCommander: We found no way to run the Mac desktop or arrange its icons in its desktop code; that code covers the trash, notices, badges and shortcuts.",
        sources: [
          "",
          "https://github.com/gelenmedya/rustyfiles#readme",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-os-api/src/main/java/com/mucommander/desktop/DesktopAdapter.java#L170",
        ],
        tested: [0],
      },
      {
        id: "see-whats-filling-your-disk",
        name: "See what’s filling your disk",
        values: ["partial", "verified", "partial"],
        note: "Finder: It can show folder sizes and sort by them once you turn on Calculate all sizes. muCommander: It adds up a folder’s size when you ask.",
        sources: [
          "",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/DiskUsage.swift",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-core/src/main/java/com/mucommander/ui/main/table/CalculateDirectorySizeWorker.java#L32",
        ],
        tested: [0, 1],
      },
      {
        id: "compare-two-folders",
        name: "Compare two folders",
        values: ["missing", "mod", "verified"],
        note: "RustyFiles needs the Compare folders mod for this. muCommander has it built in, but it missed changes to files with matching dates.",
        sources: [
          "",
          "https://www.agent-native.com/apps/mods/rustyfiles-compare-folders/",
          "https://github.com/mucommander/mucommander/blob/1.6.2-1/mucommander-core/src/main/java/com/mucommander/ui/action/impl/CompareFoldersAction.java#L35",
        ],
        mod: "Compare folders",
      },
    ],
  },
  feedback: [
    {
      name: "Finder",
      love: "**Columns, and an app that behaves like the rest of the Mac.**",
      miss: "**A search they can trust, and simple things kept simple.**",
      quotes: [
        {
          text: "Finder does have Miller columns, which to me is the best way to manage and explore files.",
          emphasis: "the best way to manage and explore files",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46040004",
        },
        {
          text: "it's consistent, and works the way macOS works",
          emphasis: "it's consistent, and works the way macOS works",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49657058",
        },
        {
          text: "Search in Finder sucks",
          emphasis: "Search in Finder sucks",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48382281",
        },
        {
          text: "Until the day when I can right-click on a folder and create a folder inside that folder, I'll consider the Finder inferior to the Windows 98 explorer.",
          emphasis: "consider the Finder inferior to the Windows 98 explorer",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45260959",
        },
      ],
    },
    {
      name: "RustyFiles",
      love: "**Fast photo thumbnails.** One reviewer on Windows said thumbnails appeared almost instantly while scrolling a large photo folder.",
      miss: "**Reliable drag-and-drop.** One Windows 11 user reported that starting a drag on files or folders intermittently fails.",
      quotes: [
        {
          text: "I opened one of my photo folders, and the thumbnails appeared almost instantly as I scrolled through the large collection.",
          emphasis: "the thumbnails appeared almost instantly as I scrolled",
          source: "How-To Geek, 2026, on Windows",
          href: "https://www.howtogeek.com/windows-file-explorer-boring-switching-to-free-open-source-file-manager/",
        },
        {
          text: "Initiating a drag operation on files or folders intermittently fails.",
          emphasis: "drag operation on files or folders intermittently fails",
          source: "GitHub, 2026, on Windows 11",
          href: "https://github.com/gelenmedya/rustyfiles/issues/1067",
        },
      ],
    },
    { name: "muCommander" },
  ],
  questions: [
    [
      "Can I trust RustyFiles with my files?",
      "Finder has decades behind it.\n\n**RustyFiles can leave out linked files and lose executable marks in its ZIPs.** Use it to look, sort and rename; for apps and code projects, Finder is safer.",
      "RustyFiles’ source and releases",
      "https://github.com/gelenmedya/rustyfiles",
    ],
    [
      "Is RustyFiles safe?",
      "**Yes, if you download it from an official source.** Its source is public and it doesn’t need an account. Download it only from Apps & Mods, rustyfiles.com or its GitHub page, because its maker warns that rustyfiles.org hands out a copy with a hidden cryptocurrency miner.",
      "The maker’s warning about the lookalike site",
      "https://github.com/gelenmedya/rustyfiles/issues/1204",
    ],
    [
      "Will RustyFiles replace Finder?",
      "**Not completely.** RustyFiles opens in its own window beside Finder, and its version of the desktop is only on Windows for now.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
    [
      "Will my tags and folders stay the same?",
      "**Finder and RustyFiles kept the same tags in all 10 folders.** muCommander kept the folder structure but lost the tags and comments when it copied from our read-only disk image. It kept both when we repeated the test from writable storage.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
    [
      "Can I look inside a ZIP before unpacking it?",
      "**Yes, in RustyFiles and muCommander.** Double-click the ZIP to browse it like a folder.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
    [
      "Can I use AirDrop from RustyFiles?",
      "**Not from the copy in Apps & Mods**, which has nearby sharing switched off. In the maker’s own Mac download, AirDrop shows under Send with Ferry when you right-click a file. We didn’t send a file with it.",
      "How the Agent-Native version is set up",
      "https://github.com/BuilderIO/agent-native/blob/main/mods/rustyfiles/README.md",
    ],
    [
      "Does RustyFiles work on older Macs?",
      "**No, it needs macOS 26 or later.**",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
  ],
  takeaway:
    "**Stay with Finder** if it does what you need, you live in iCloud, or your Mac runs anything older than macOS 26.\n\n**Add RustyFiles alongside Finder** if you sort photos, deliver projects or often work between two folders. Its Mac app is still in beta, and its ZIPs can lose linked files and executable marks.\n\n**Add muCommander** if you move files between folders all day, compare folders or connect to servers. It isn’t in Apps & Mods.\n\nLook at ForkLift if you want two panes from a longer-established Mac app and don’t mind paying. It isn’t in Apps & Mods and we haven’t graded it.",
  method:
    "Last updated December 2026. We used Apple’s guide and support pages for Finder’s features. We also tried four things ourselves in Finder 26.3 on macOS 26.3.1. We turned on Calculate all sizes and sorted folders by size, and we opened nested folders in columns. We also gave a file a green tag. The Green tag in the sidebar showed nothing at first, and listed the file after we had copied it to the desktop. On the desktop, we previewed a file and moved it into a new folder, but we didn’t rearrange icons. On December 24, 2026, in Finder 27.3, we moved a file to the Trash and found another by its name and by a word inside it. We also typed a server’s address into Connect to Server, but didn’t connect. The comments about column view come from Mac users. RustyFiles answers come from its documentation, public source and open bug reports, and from using version 1.3.3 on a Mac. Agent-Native installs 1.3.0. We checked its code and documentation for the features in the table. RustyFiles 1.3.3 skips linked files when it makes a ZIP, as its public code shows. The Agent-Native version, 1.3.0, has the same code. The open bug report about ZIPs and skipped files is issue 4021 on RustyFiles’ GitHub page. A grade needs at least 3 reports in total, and bug reports don’t count. Reports include older versions. Finder’s picture comes from an earlier folder copy test in Finder 26.4. The photographs in RustyFiles’ pictures are NASA’s. For muCommander we read its website and the source code for version 1.6.2. We opened version 1.6.2 on December 24, 2026, only to take its two pictures. In them we marked files and opened a ZIP. Some of the dates in its file lists are made up. We later ran Compare folders twice in muCommander 1.6.2 on a Mac with two local folders. It marked the newer copy and files present on only one side. With matching modification dates, it left both a 6-byte file and its 39-byte counterpart unmarked. It also missed different contents in files of the same size and date. We didn’t check subfolders.\n\nCompatibility. We copied the same 10 folders from a read-only disk image and compared each copy with Finder’s. RustyFiles matched all 10. muCommander finished all 10 copies and preserved the file contents, names, folders, link targets, Finder aliases and app bundles. None matched Finder on every check. Each lost a tag and a comment, changed file permissions and changed the symbolic link’s modification date.\n\nIn a separate check from writable storage, muCommander kept all 10 tags and comments. The link’s modification date changed in all 10 folders and the main document’s permissions changed in 8. This check didn’t affect the grade." +
    "\n\n" +
    finderNotes.join("\n\n"),
};
