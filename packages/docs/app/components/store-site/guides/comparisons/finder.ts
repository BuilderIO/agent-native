import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finder: GuideData = {
  slug: "finder",
  gridIntro:
    "Both cover everyday work: tabs, previews, columns, tags and renaming. **RustyFiles is better for handling a lot of files at once. Finder is better connected to iCloud and the rest of your Mac.**",
  grid: {
    apps: ["Finder", "RustyFiles"],
    rows: [
      {
        id: "copy-move-delete",
        name: "Copy, move and delete files",
        values: ["verified", "verified"],
        note: "Both copy, move, rename and delete files, and deleted files go to the Trash.",
        sources: [
          "#scoring",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/FileOps.swift#L62-L97",
        ],
        tested: [0],
      },
      {
        id: "search-files",
        name: "Search for files",
        values: ["verified", "partial"],
        note: "Finder finds files by name and by words inside them. RustyFiles searches file names, not the words inside files.",
        sources: [
          "#scoring",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/crates/rf-mac/src/search.rs#L1-L3",
        ],
        tested: [0],
      },
      {
        id: "columns",
        name: "Columns",
        values: ["verified", "verified"],
        sources: ["", "https://github.com/gelenmedya/rustyfiles#readme"],
        note: "",
        tested: [0],
      },
      {
        id: "preview-with-the-space-bar",
        name: "Preview with the space bar",
        values: ["verified", "verified"],
        sources: [
          "https://support.apple.com/guide/mac-help/mh14119/mac",
          "https://github.com/gelenmedya/rustyfiles#readme",
        ],
        note: "",
      },
      {
        id: "folder-tabs",
        name: "Folder tabs",
        values: ["verified", "verified"],
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp1032/mac",
          "https://github.com/gelenmedya/rustyfiles#readme",
        ],
        note: "",
      },
      {
        id: "make-and-open-zip-files",
        name: "Make and open ZIP files",
        values: ["verified", "partial"],
        note: "RustyFiles: It leaves linked files out of the ZIPs it makes.",
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp2528/mac",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/crates/rf-archive/src/lib.rs#L1828",
        ],
        tested: [1],
      },
      {
        id: "color-tags",
        name: "Color tags",
        values: ["verified", "verified"],
        note: "RustyFiles: It uses the same ones.",
        sources: [
          "https://support.apple.com/guide/mac-help/tag-files-and-folders-mchlp15236/mac",
          "https://github.com/gelenmedya/rustyfiles#readme",
        ],
        tested: [0],
      },
      {
        id: "rename-many-files-at-once",
        name: "Rename many files at once",
        values: ["verified", "verified"],
        note: "RustyFiles: It warns you about clashes.",
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp1144/mac",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/BulkRename.swift",
        ],
      },
      {
        id: "airdrop",
        name: "AirDrop",
        values: ["verified", "partial"],
        note: "RustyFiles: The Agent-Native version has nearby sharing switched off. The maker’s own Mac download has AirDrop.",
        sources: [
          "https://support.apple.com/guide/mac-help/mh35868/mac",
          "https://github.com/BuilderIO/agent-native/blob/main/mods/rustyfiles/README.md",
        ],
      },
      {
        id: "two-folders-side-by-side-in-one-window",
        name: "Two folders side by side in one window",
        values: ["missing", "verified"],
        sources: ["", "https://github.com/gelenmedya/rustyfiles#readme"],
        tested: [1],
        note: "",
      },
      {
        id: "smart-folders",
        name: "Smart Folders",
        values: ["verified", "partial"],
        note: "RustyFiles: It opens Smart Folders you create in Finder.",
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp2804/mac",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/Finderlike.swift",
        ],
      },
      {
        id: "connect-to-a-server",
        name: "Connect to a server",
        values: ["verified", "verified"],
        sources: [
          "#scoring",
          "https://github.com/gelenmedya/rustyfiles#readme",
        ],
        note: "In Finder, Connect to Server in the Go menu takes a server’s address. We didn’t connect to one. RustyFiles’ yes comes from its documentation. We didn’t try it there either.",
        tested: [0],
      },
      {
        id: "look-inside-a-zip-without-unpacking-it",
        name: "Look inside a ZIP without unpacking it",
        values: ["missing", "verified"],
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp2528/mac",
          "https://github.com/gelenmedya/rustyfiles#readme",
        ],
        tested: [1],
        note: "",
      },
      {
        id: "run-the-desktop-and-its-icons",
        name: "Run the desktop and its icons",
        values: ["verified", "missing"],
        note: "RustyFiles: Only its Windows version can.",
        sources: ["", "https://github.com/gelenmedya/rustyfiles#readme"],
        tested: [0],
      },
      {
        id: "see-whats-filling-your-disk",
        name: "See what’s filling your disk",
        values: ["partial", "verified"],
        note: "Finder: It can show folder sizes and sort by them once you turn on Calculate all sizes.",
        sources: [
          "",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/DiskUsage.swift",
        ],
        tested: [0, 1],
      },
      {
        id: "compare-two-folders",
        name: "Compare two folders",
        values: ["missing", "mod"],
        note: "RustyFiles needs the Compare folders mod for this.",
        sources: [
          "",
          "https://www.agent-native.com/apps/?tab=mods&mod=rustyfiles-compare-folders",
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
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46040004",
        },
        {
          text: "it's consistent, and works the way macOS works",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49657058",
        },
        {
          text: "Search in Finder sucks",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48382281",
        },
        {
          text: "Until the day when I can right-click on a folder and create a folder inside that folder, I'll consider the Finder inferior to the Windows 98 explorer.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45260959",
        },
      ],
    },
    {
      name: "RustyFiles",
      love: "",
      miss: "",
      takeaway: "It’s too early to say.",
      quotes: [
        {
          text: "I opened one of my photo folders, and the thumbnails appeared almost instantly as I scrolled through the large collection.",
          source: "How-To Geek, 2026, on Windows",
          href: "https://www.howtogeek.com/windows-file-explorer-boring-switching-to-free-open-source-file-manager/",
        },
        {
          text: "Initiating a drag operation on files or folders intermittently fails.",
          source: "GitHub, 2026, on Windows 11",
          href: "https://github.com/gelenmedya/rustyfiles/issues/1067",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I trust it with my files?",
      "Finder has decades behind it.\n\nRustyFiles deserves more care. **Use it to look, sort and rename, and check the result after a big copy or a ZIP.** Keep a backup, as you should with any file manager. When you move something important, count the files at the other end before you delete the first copy.\n\nDownload it only from Apps & Mods (called Store in older versions), rustyfiles.com, its GitHub page or another source its GitHub page lists. Its maker warns that a lookalike site, rustyfiles.org, hands out a copy with a hidden cryptocurrency miner.",
      "RustyFiles’ source and releases",
      "https://github.com/gelenmedya/rustyfiles",
    ],
    [
      "Is RustyFiles safe?",
      "Its source is public and it doesn’t need an account. Its Mac version is a beta, so keep a backup. Download it only from Apps & Mods, rustyfiles.com, its GitHub page or another source its GitHub page lists. Its maker warns that rustyfiles.org hands out a copy with a hidden cryptocurrency miner.",
      "The maker’s warning about the lookalike site",
      "https://github.com/gelenmedya/rustyfiles/issues/1204",
    ],
    [
      "Will RustyFiles replace Finder?",
      "Not completely. RustyFiles opens in its own window beside Finder, and its version of the desktop is only on Windows for now.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
    [
      "Will my tags and folders stay the same?",
      "Yes. Both apps show the same files and the same tags. Nothing is imported or moved.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
    [
      "Can I look inside a ZIP before unpacking it?",
      "Yes, in RustyFiles. Double-click the ZIP and browse it like a folder, then copy out only what you need.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
    [
      "Can I use AirDrop from RustyFiles?",
      "Not from the copy in Apps & Mods, which has nearby sharing switched off. In the maker’s own Mac download, we saw AirDrop under Send with Ferry when you right-click a file. We didn’t send a file with it.",
      "How the Agent-Native version is set up",
      "https://github.com/BuilderIO/agent-native/blob/main/mods/rustyfiles/README.md",
    ],
    [
      "Does RustyFiles work on older Macs?",
      "It needs macOS 26 or later.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
  ],
  takeaway:
    "In our grades, Finder and RustyFiles share first place, each with a B. What you need decides between them.\n\nStay with Finder if it does what you need, you live in iCloud, or your Mac runs anything older than macOS 26.\n\nAdd RustyFiles if you sort photos, deliver projects or often work between two folders. **Add it, don’t switch to it.** Keep a backup and check copies before deleting originals.\n\nLook at ForkLift if you want two panes from a longer-established Mac app and don’t mind paying. It isn’t in Apps & Mods and we haven’t graded it.",
  method:
    "We removed Finder’s Development grade because Apple’s security updates date macOS releases without saying when Finder changed.\n\nLast updated December 2026. We used Apple’s guide and support pages for Finder’s features. We also tried four things ourselves in Finder 26.3 on macOS 26.3.1. We turned on Calculate all sizes and sorted folders by size, and we opened nested folders in columns. We also gave a file a green tag. The Green tag in the sidebar showed nothing at first, and listed the file after we had copied it to the desktop. On the desktop, we previewed a file and moved it into a new folder, but we didn’t rearrange icons. On December 24, 2026, in Finder 27.3, we moved a file to the Trash and found another by its name and by a word inside it. We also typed a server’s address into Connect to Server, but didn’t connect. The comments about column view come from Mac users. RustyFiles answers come from its documentation, public source and open bug reports, and from using version 1.3.3 on a Mac. Agent-Native installs 1.3.0. We checked its code and documentation for the features in the table. RustyFiles 1.3.3 skips linked files when it makes a ZIP, as its public code shows. The Agent-Native version, 1.3.0, has the same code. The open bug report about ZIPs and skipped files is issue 4021 on RustyFiles’ GitHub page. A grade needs at least 40 reports in total, and bug reports don’t count. Reports include older versions. Finder’s picture comes from an earlier folder copy test in Finder 26.4. The photographs in RustyFiles’ pictures are NASA’s.",
};
