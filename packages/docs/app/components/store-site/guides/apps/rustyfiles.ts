import { clipSlide, rustyfilesRename, rustyfilesZip } from "../clips";
import { finderNotes, finderPerformance } from "../finder-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const rustyfiles: AppGuide = {
  id: "rustyfiles",
  name: "RustyFiles",
  path: "/apps/reviews/rustyfiles/",
  title: "RustyFiles review 2027: Should your Mac have a second Finder?",
  description:
    "RustyFiles puts two folders side by side on a Mac and lets you browse a ZIP before unpacking it, but a ZIP it creates can leave out linked files.",
  edition: "Tested December 2026 · RustyFiles 1.3.3 · macOS 26 or later",
  choice: "A free dual-pane file manager to use alongside Finder",
  reason:
    "RustyFiles is a free, open-source file manager for Mac, for sorting files between two folders side by side and looking inside ZIPs without unpacking them first. The Mac version is still in beta, and a ZIP it creates can leave out linked files, so check what arrives before deleting originals.",
  window: {
    src: "/store-preview/guides/finder/rustyfiles-dual.webp",
    width: 2560,
    height: 1600,
    alt: "RustyFiles, a folder of photographs beside the whole project",
  },
  slides: [
    clipSlide(rustyfilesRename),
    {
      src: "/store-preview/guides/finder/rustyfiles-dual.webp",
      alt: "RustyFiles, a folder of photographs beside the whole project",
    },
    {
      src: "/store-preview/guides/finder/rustyfiles-gallery.webp",
      alt: "RustyFiles, a folder of NASA photographs as large pictures",
    },
    {
      src: "/store-preview/guides/finder/rustyfiles-zip.webp",
      alt: "RustyFiles, inside a ZIP without unpacking it",
    },
    clipSlide(rustyfilesZip),
    {
      src: "/store-preview/guides/finder/rustyfiles-rename.webp",
      alt: "RustyFiles, every new name before anything changes",
    },
    {
      src: "/store-preview/guides/finder/rustyfiles-usage.webp",
      alt: "RustyFiles, what takes up the most space",
    },
  ],
  hideOriginalGallery: true,
  headline: "Does it feel at home on a Mac?",
  body: "**Two panes keep both folders in view** while you sort files. Tabs let you keep other folders open too.",
  result: "Finder’s color tags show in RustyFiles.",
  snag: "Watch the Return key. RustyFiles’ Mac keyboard shortcuts list Return for opening a file. In Finder it starts a rename.",
  comparison: "Features",
  tradeoff:
    "**RustyFiles saves a step when you’re looking for a file in a ZIP.** Finder unpacks the whole archive when you open it. RustyFiles lets you browse first.\n\nIt can also open existing Smart Folders. Its Mac version is still in beta, and a ZIP it creates can leave out linked files, so check what arrives before deleting originals.",
  performance: finderPerformance.summary,
  compatibility: {
    heading: "Using it beside Finder",
    table: {
      rowLabel: "What you bring",
      takeaway: "**Check what arrived before deleting the originals.**",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Folders and color tags from Finder",
          cells: [
            { status: "verified", text: "Same in both apps" },
            "Nothing to import, and Finder stays usable at any time.",
          ],
        },
        {
          app: "ZIP made in RustyFiles",
          cells: [
            { status: "partial", text: "Linked files left out" },
            "RustyFiles left out a linked file without warning, and a program in the same ZIP wouldn’t run after unpacking.\n\nThe version Agent-Native installs has the same code for skipping links.",
          ],
        },
        {
          app: "Files moved between panes",
          cells: [
            { status: "verified", text: "Drag or menu" },
            "Undo takes a wrong copy back. An open report lists actions that miss a file or stop partway.",
          ],
        },
      ],
    },
    body: "**Keep a backup.** The Mac app is still in beta and needs macOS 26 or later.",
    evidence: {
      label: "RustyFiles’ documentation",
      href: "https://github.com/gelenmedya/rustyfiles#readme",
    },
  },
  takeaway:
    "**Add RustyFiles if you often sort photos between folders or look inside ZIP files.** Keep a backup and check what arrived before deleting the originals.\n\n**Stick with Finder if you rely on iCloud or use a Mac running anything older than macOS 26.** For apps and code projects, check that your archive preserves links and lets programs run before you hand it off.",
  original: "finder",
  studies: {},
  method: [
    ...finderNotes.map((note) => [note]),
    [
      "We left Finder’s Development grade blank. We confirmed Finder updates in three of the 12 months (February, September and October 2026) and none in five others (January, April, June, August and November). We couldn’t tell whether Finder changed in the remaining four.",
    ],
    [
      "Last updated December 2026, for RustyFiles 1.3.3 on macOS 26. Agent-Native installs 1.3.0.\n\nIn 1.3.3, we copied, moved, renamed and compressed files, opened a ZIP, used Undo and measured a folder. Other answers come from its documentation, public source and open bug reports, and our Finder notes draw on Apple’s Mac User Guide and reports from Mac users.\n\nWe also tried four things ourselves in Finder 26.3 on macOS 26.3.1: sorting folders by size, opening nested folders in columns, giving a file a color tag, and previewing a file on the desktop and moving it into a new folder. On December 24, 2026, in Finder 27.3, we moved a file to the Trash and found another by its name and by a word inside it. We also typed a server’s address into Connect to Server, but didn’t connect. RustyFiles 1.3.3 skips linked files when it makes a ZIP, as ",
      {
        text: "its public code",
        href: "https://github.com/gelenmedya/rustyfiles/blob/v1.3.3/crates/rf-archive/src/lib.rs#L1835",
      },
      " shows. The Agent-Native version, 1.3.0, has ",
      {
        text: "the same code",
        href: "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/crates/rf-archive/src/lib.rs#L1828",
      },
      ". The open report about ZIPs and skipped files is ",
      {
        text: "issue 4021",
        href: "https://github.com/gelenmedya/rustyfiles/issues/4021",
      },
      ". Reports include older versions.",
    ],
  ],
  credits: [
    {
      text: "RustyFiles photos: NASA. Cosmic Cliffs: NASA, ESA, CSA and STScI",
    },
  ],
  notes: {
    "search-files":
      "Finder finds files by name and by words inside them. RustyFiles searches file names, not the words inside files.",
    "make-and-open-zip-files":
      "Finder: It makes and opens ZIP files. RustyFiles: It leaves linked files out of the ZIPs it makes.",
    "color-tags": "RustyFiles: It uses the same ones.",
    "rename-many-files-at-once": "RustyFiles: It warns you about clashes.",
    airdrop:
      "RustyFiles: The Agent-Native version has nearby sharing switched off. The maker’s own Mac download has AirDrop.",
    "smart-folders": "RustyFiles: It opens Smart Folders you create in Finder.",
    "run-the-desktop-and-its-icons":
      "RustyFiles: Only its Windows version can.",
    "see-whats-filling-your-disk":
      "Finder: It can show folder sizes and sort by them once you turn on Calculate all sizes. RustyFiles adds up how much space every file and folder takes.",
    "compare-two-folders": "RustyFiles needs the Compare folders mod for this.",
    "copy-move-delete":
      "Both copy, move, rename and delete files, and deleted files go to the Trash. In RustyFiles you do this between its two panels.",
  },
  stories: [
    {
      kind: "story",
      id: "can-i-work-in-two-folders-at-once",
      heading: "Can I work in two folders at once?",
      blocks: [
        {
          images: [
            {
              label: "RustyFiles",
              detail: "two folders side by side",
              src: "/store-preview/guides/finder/rustyfiles-dual.webp",
              alt: "RustyFiles, two folders side by side",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "**Yes, and it’s the best reason to add it to a Mac.** Turn on the second pane and you can see where a file is going before you move it, without lining up two Finder windows. Drag it across, or send it to the other side from the menu.",
          ],
        },
        {
          text: ["If you copy the wrong thing, Undo takes it back."],
        },
      ],
      credit: ["NASA. Cosmic Cliffs: NASA, ESA, CSA and STScI"],
    },
    {
      kind: "story",
      id: "can-i-look-inside-a-zip-without-unpacking-it",
      heading: "Can I look inside a ZIP without unpacking it?",
      blocks: [
        {
          images: [
            {
              label: "RustyFiles",
              detail: "inside a ZIP without unpacking it",
              src: "/store-preview/guides/finder/rustyfiles-zip.webp",
              alt: "RustyFiles, inside a ZIP without unpacking it",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "**Yes, so you can check a big download before you unpack it.** Double-click a ZIP and look around as if it were a folder. You can also copy out a single file.",
          ],
        },
        {
          text: [
            "**Use another tool to pack up an app or a code project.** A ZIP made in RustyFiles can leave out a linked file without warning, and a bundled program can fail to run after unpacking (ours wouldn’t).",
          ],
        },
        {
          text: [
            "Test an unpacked copy of your own project before you hand it off.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-i-rename-many-files-at-once",
      heading: "Can I rename many files at once?",
      blocks: [
        {
          images: [
            {
              label: "RustyFiles",
              detail: "every new name before anything changes",
              src: "/store-preview/guides/finder/rustyfiles-rename.webp",
              alt: "RustyFiles, every new name before anything changes",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "**You can check every new name before you commit to the batch.** Replace a word, add a number, change the case or put something in front of each name. The new names appear beside the old ones as you type, and one Undo puts them all back.",
          ],
        },
        {
          text: [
            "It works in one folder at a time, so a shoot spread over several folders takes several rounds.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-it-show-whats-filling-my-disk",
      heading: "Can it show what’s filling my disk?",
      blocks: [
        {
          images: [
            {
              label: "RustyFiles",
              detail: "what takes up the most space",
              src: "/store-preview/guides/finder/rustyfiles-usage.webp",
              alt: "RustyFiles, what takes up the most space",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "**Yes, for finding one big folder quickly.** RustyFiles draws a folder’s contents as blocks, and the biggest block takes up the most space.",
          ],
        },
        {
          text: [
            "**Don’t trust the total straight away.** It skips folders it can’t open, so check the count of skipped folders before you decide what to delete.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Is RustyFiles safe?",
      "**Its source is public and it doesn’t need an account.** The Mac version is a beta, so keep a backup.\n\nDownload it only from Apps & Mods, rustyfiles.com, its GitHub page or another source its GitHub page lists. Its maker warns that rustyfiles.org hands out a copy with a hidden cryptocurrency miner.",
      "The maker’s warning about the lookalike site",
      "https://github.com/gelenmedya/rustyfiles/issues/1204",
    ],
    [
      "How do I install it?",
      "**Get it from Apps & Mods (called Store in older versions), or drag it to Applications like any other Mac app.** RustyFiles says its Mac download checks for updates.\n\nThe Agent-Native version disables those checks.",
      "How Agent-Native starts RustyFiles",
      "https://github.com/BuilderIO/agent-native/tree/main/mods/rustyfiles",
    ],
    [
      "Can I keep using Finder?",
      "**Yes. Both apps show the same folders and color tags.** You don’t have to import anything.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
    [
      "Can I use RustyFiles on an older Mac?",
      "**You need macOS 26 or later.** Agent-Native offers RustyFiles on Macs with Apple silicon.",
      "Mac requirements for the Agent-Native version",
      "https://github.com/BuilderIO/agent-native/tree/main/mods/rustyfiles",
    ],
    [
      "Does it work on Windows?",
      "**Yes, there’s a Windows version too.** This page covers the Mac version.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
  ],
  reports: [
    {
      name: "RustyFiles",
      love: "A Windows reviewer liked **how quickly photo thumbnails appeared** while scrolling.",
      miss: "On Windows 11, one person sometimes couldn’t **start dragging a file or folder**.",
      quotes: [
        {
          text: "I opened one of my photo folders, and the thumbnails appeared almost instantly as I scrolled through the large collection.",
          emphasis: "the thumbnails appeared almost instantly as I scrolled",
          source: "How-To Geek, 2026, on Windows",
          href: "https://www.howtogeek.com/windows-file-explorer-boring-switching-to-free-open-source-file-manager/",
        },
        {
          text: "Initiating a drag operation on files or folders intermittently fails.",
          emphasis: "a drag operation on files or folders intermittently fails",
          source: "GitHub, 2026, on Windows 11",
          href: "https://github.com/gelenmedya/rustyfiles/issues/1067",
        },
      ],
    },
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
  ],
  verdict: {
    intro:
      "**Can RustyFiles make sorting a big photo shoot, and peeking inside a ZIP, easier than juggling Finder windows?**",
    good: [
      "**You can see both ends of a move.** Turn on the second pane, then drag a file across or send it from the menu. If you copy the wrong thing, Undo takes it back.\n\nIn Finder you’d line up two windows.",
      "**You can look around a ZIP before you unpack it.** Double-click and browse the files inside. That’s handy when you’re trying to find which download has the photo you need.",
      "**You can check a batch of new names before they’re used.** Swap a word, add numbers or change the case, and each new name shows beside the old one. One undo brings all the old names back.",
      "**You can find what’s filling your disk.** Pick a folder and RustyFiles draws what’s inside as blocks, so the biggest stands out. You can see which folders are worth opening first.",
      "**There’s nothing to move, and nothing to pay.** It shows the same folders and color tags as Finder, so you can go back at any time. It’s free and doesn’t need an account.",
    ],
    bad: [
      "**A ZIP made in RustyFiles left out a linked file, with no warning.** These links point to other files or folders. Without them, an app or a code project can stop working.\n\nAn open report lists other actions that miss a file or stop partway. After a big copy, check the files at the destination before you delete the originals.",
      "**The Mac app is still in beta.** It needs macOS 26 or later.",
      "**AirDrop lives in Finder here.** The Agent-Native version turns off nearby sharing. In the maker’s Mac download, AirDrop shows under Send with Ferry when you right-click a file.\n\nWe didn’t try sending a file.",
      "**Be careful where you download it.** Its maker warns that a lookalike site, rustyfiles.org, hands out a copy with a hidden cryptocurrency miner. Use Apps & Mods, rustyfiles.com, its GitHub page or another source its GitHub page lists.\n\nCheck Apps & Mods (called Store in older versions) for updates.",
    ],
  },
};
