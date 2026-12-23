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
        id: "two-folders-side-by-side-in-one-window",
        name: "Two folders side by side in one window",
        values: ["missing", "verified"],
        sources: ["", "https://github.com/gelenmedya/rustyfiles#readme"],
        tested: [1],
        note: "",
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
        id: "make-and-open-zip-files",
        name: "Make and open ZIP files",
        values: ["verified", "partial"],
        note: "RustyFiles: It leaves linked files out of the ZIPs it makes.",
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp2528/mac",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.3/crates/rf-archive/src/lib.rs#L1835",
        ],
        tested: [1],
      },
      {
        id: "smart-folders",
        name: "Smart Folders",
        values: ["verified", "partial"],
        note: "RustyFiles: It opens them but can’t make them.",
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp2804/mac",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.3/macos/Sources/RustyFiles/Finderlike.swift",
        ],
      },
      {
        id: "see-whats-filling-your-disk",
        name: "See what’s filling your disk",
        values: ["partial", "verified"],
        note: "Finder: It can show folder sizes.",
        sources: [
          "https://support.apple.com/guide/mac-help/get-file-folder-and-disk-information-on-mac-mchlp1774/mac",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.3/macos/Sources/RustyFiles/DiskUsage.swift",
        ],
        tested: [1],
      },
      {
        id: "compare-two-folders",
        name: "Compare two folders",
        values: ["missing", "mod"],
        note: "RustyFiles: Compare folders.",
        sources: [
          "",
          "https://www.agent-native.com/apps/mods/rustyfiles-compare-folders/",
        ],
        mod: "Compare folders",
      },
      {
        id: "run-the-desktop-and-its-icons",
        name: "Run the desktop and its icons",
        values: ["verified", "missing"],
        note: "RustyFiles: Finder keeps doing that.",
        sources: [
          "https://support.apple.com/guide/mac-help/ways-to-organize-files-on-your-mac-desktop-mh35951/mac",
          "https://github.com/gelenmedya/rustyfiles#readme",
        ],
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
        id: "airdrop",
        name: "AirDrop",
        values: ["verified", "verified"],
        note: "RustyFiles: Right-click, then Send with Ferry. This works in the Mac download. The Store copy turns nearby sharing off.",
        sources: [
          "https://support.apple.com/guide/mac-help/mh35868/mac",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.3/macos/Sources/RustyFiles/StatusCenter.swift",
        ],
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
        id: "columns",
        name: "Columns",
        values: ["verified", "verified"],
        sources: [
          "https://support.apple.com/guide/mac-help/mchldaafb302/mac",
          "https://github.com/gelenmedya/rustyfiles#readme",
        ],
        note: "",
      },
      {
        id: "rename-many-files-at-once",
        name: "Rename many files at once",
        values: ["verified", "verified"],
        note: "RustyFiles: and it warns you about clashes.",
        sources: [
          "https://support.apple.com/guide/mac-help/mchlp1144/mac",
          "https://github.com/gelenmedya/rustyfiles/blob/v1.3.3/macos/Sources/RustyFiles/BulkRename.swift",
        ],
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
      },
      {
        id: "connect-to-a-server",
        name: "Connect to a server",
        values: ["verified", "verified"],
        sources: [
          "https://support.apple.com/guide/mac-help/connect-mac-shared-computers-servers-mchlp1140/mac",
          "https://github.com/gelenmedya/rustyfiles#readme",
        ],
        note: "",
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
          text: "the best way to manage and explore files",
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
          text: "can right-click on a folder and create a folder inside that folder",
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
          text: "incredibly fast",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/musicvano.bsky.social/post/3n44fwbylo22h",
        },
        {
          text: "didn’t work at all",
          source: "GitHub, 2026",
          href: "https://github.com/gelenmedya/rustyfiles/issues/4706",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I trust it with my files?",
      "Finder has decades behind it, and it’s the safe choice for anything you can’t replace.\n\nRustyFiles deserves more care. **Use it to look, sort and rename, and check the result after a big copy or a ZIP.** Keep a backup, as you should with any file manager. When you move something important, count the files at the other end before you delete the first copy.\n\nDownload it only from the Store, from rustyfiles.com or from its GitHub page. Its maker warns that a lookalike site, rustyfiles.org, hands out a copy with a hidden cryptocurrency miner.",
      "RustyFiles’ source and releases",
      "https://github.com/gelenmedya/rustyfiles",
    ],
    [
      "Is RustyFiles safe?",
      "Its source is public and it doesn’t need an account. Its Mac version is a beta, so keep a backup. Download it only from the Store, rustyfiles.com or its GitHub page. Its maker warns that rustyfiles.org hands out a copy with a hidden cryptocurrency miner.",
      "The maker’s warning about the lookalike site",
      "https://github.com/gelenmedya/rustyfiles/issues/1204",
    ],
    [
      "Will RustyFiles replace Finder?",
      "Not completely. Finder keeps running your desktop. RustyFiles opens in its own window beside it.",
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
      "Can I cut and paste files?",
      "Yes, but Finder does it its own way. Copy with Command-C, then press Option-Command-V to move the file. In RustyFiles it’s Command-X, then Command-V. Return renames a file in Finder and opens it in RustyFiles. Finder opens with Command-O. In both, Command-Delete moves a file to the Trash, and Shift-Command-Period shows hidden files. A keyboard’s separate forward Delete key also works by itself in RustyFiles.",
      "Apple’s list of Mac keyboard shortcuts",
      "https://support.apple.com/102650",
    ],
    [
      "Can I look inside a ZIP before unpacking it?",
      "Yes, in RustyFiles. Double-click the ZIP and browse it like a folder, then copy out only what you need.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
    [
      "Can I use AirDrop from RustyFiles?",
      "Yes, in the Mac download from RustyFiles’ makers. Right-click the file, choose Send with Ferry, then AirDrop. The copy from our Store turns nearby sharing off.",
      "RustyFiles’ source",
      "https://github.com/gelenmedya/rustyfiles/blob/v1.3.3/macos/Sources/RustyFiles/StatusCenter.swift",
    ],
    [
      "Does RustyFiles work on older Macs?",
      "It needs macOS 26 or later.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
  ],
  takeaway:
    "Stay with Finder if it does what you need, you live in iCloud, or your Mac runs anything older than macOS 26.\n\nAdd RustyFiles if you sort photos, deliver projects or often work between two folders. **Add it, don’t switch to it.** Keep a backup and check copies before deleting originals.\n\nLook at ForkLift if you want two panes from a longer-established Mac app and don’t mind paying. It isn’t in our Store and we haven’t graded it.",
  method:
    "Last updated December 2026. What we say about Finder comes from Apple’s own guide and support pages, well-known Finder behavior and people’s posts. RustyFiles answers come from using version 1.3.3 on a Mac (the Store installs 1.3.0), and from its documentation, public source and open bug reports. RustyFiles 1.3.3 skips linked files when it makes a ZIP, as its public code shows. The Store’s 1.3.0 has the same code. The open bug report about ZIPs and skipped files is issue 4021 on RustyFiles’ GitHub page. A grade needs at least 40 reports in total, and bug reports don’t count. Reports include older versions. Finder ships as part of macOS, so its grade counts macOS releases. RustyFiles first came out in November 2026, so it has no full month to count yet. Finder’s pictures are Apple’s own, from its Mac User Guide for macOS 27. The photographs in RustyFiles’ pictures are NASA’s.\n\nCompatibility. Doesn’t apply. Both apps show the same files on your Mac, so there’s nothing to convert.",
};
