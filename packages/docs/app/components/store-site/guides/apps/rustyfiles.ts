import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const rustyfiles: AppGuide = {
  id: "rustyfiles",
  name: "RustyFiles",
  path: "/apps/reviews/rustyfiles/",
  title: "RustyFiles review 2027: Should your Mac have a second Finder?",
  description:
    "RustyFiles suits people who move files between two folders or pull single files out of ZIPs. Its Mac version is a beta, so keep using Finder too.",
  intro:
    "You’ve got a folder of photographs, a folder of captions and a ZIP from someone else. In Finder that’s three windows. In RustyFiles it’s one. That’s tempting if you sort big projects, with one thing to know first: on the Mac, this is still a beta.",
  edition: "Tested December 2026 · RustyFiles 1.3.3 · macOS 26 or later",
  choice: "A free, open-source file manager with two panes",
  reason:
    "RustyFiles puts two folders side by side and opens ZIP files like folders. Its Mac version is a first beta.",
  window: {
    src: "/store-preview/guides/finder/rustyfiles-dual.webp",
    width: 2560,
    height: 1600,
    alt: "RustyFiles, a folder of photographs beside the whole project",
  },
  slides: [
    {
      src: "/store-preview/guides/finder/rustyfiles-dual.webp",
      alt: "RustyFiles, a folder of photographs beside the whole project",
      caption: "RustyFiles, a folder of photographs beside the whole project",
    },
    {
      src: "/store-preview/guides/finder/rustyfiles-gallery.webp",
      alt: "RustyFiles, a folder of NASA photographs as large pictures",
      caption: "RustyFiles, a folder of NASA photographs as large pictures",
    },
    {
      src: "/store-preview/guides/finder/rustyfiles-zip.webp",
      alt: "RustyFiles, inside a ZIP without unpacking it",
      caption: "RustyFiles, inside a ZIP without unpacking it",
    },
    {
      src: "/store-preview/guides/finder/rustyfiles-rename.webp",
      alt: "RustyFiles, every new name before anything changes",
      caption: "RustyFiles, every new name before anything changes",
    },
    {
      src: "/store-preview/guides/finder/rustyfiles-usage.webp",
      alt: "RustyFiles, what takes up the most space",
      caption: "RustyFiles, what takes up the most space",
    },
  ],
  headline: "Does it feel at home on a Mac?",
  body: "It’s laid out the way you’d expect: places on the left, files on the right, tabs along the top. **It keeps Finder’s habits too**, down to the space bar and the color tags.",
  result: "What feels familiar: tabs, columns, tags and previews.",
  snag: "Your desktop still belongs to Finder, and AirDrop is tucked inside the right-click menu, under Send with Ferry. Think of it as a second tool, not a replacement.",
  comparison: "Features",
  tradeoff:
    "RustyFiles is better for handling a lot of files at once. Finder is better connected to iCloud and the rest of your Mac.",
  compatibility: {
    heading: "Using it beside Finder",
    body: "Both apps show the same folders and the same color tags, so there’s nothing to import, and you can go back to Finder at any time.",
    evidence: {
      label: "RustyFiles’ documentation",
      href: "https://github.com/gelenmedya/rustyfiles#readme",
    },
  },
  takeaway:
    "Add it if you sort photos, deliver projects or keep opening ZIPs to find one file. **The more files you handle, the more two panes help.**\n\nWait if you’d hand it files you can’t replace. Let it leave beta first.\n\nStay with Finder if your day runs on iCloud, or your Mac runs anything older than macOS 26.",
  feedback:
    "Only RustyFiles’ features are graded so far. It’s too new for a development grade, and speed isn’t graded.",
  original: "finder",
  studies: {},
  method: [
    [
      "Last updated December 2026, for RustyFiles 1.3.3 on macOS 26. The Store installs 1.3.0. In 1.3.3, we copied, moved, renamed and compressed files, opened a ZIP, used Undo and measured a folder. Other answers come from its documentation, public source and open bug reports, and Finder’s come from Apple’s Mac User Guide and well-known Finder behavior. RustyFiles 1.3.3 skips linked files when it makes a ZIP, as ",
      {
        text: "its public code",
        href: "https://github.com/gelenmedya/rustyfiles/blob/v1.3.3/crates/rf-archive/src/lib.rs#L1835",
      },
      " shows. The Store’s 1.3.0 has ",
      {
        text: "the same code",
        href: "https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/crates/rf-archive/src/lib.rs#L1828",
      },
      ". The open report about ZIPs and skipped files is ",
      {
        text: "issue 4021",
        href: "https://github.com/gelenmedya/rustyfiles/issues/4021",
      },
      ". Reports include older versions. RustyFiles first came out in November 2026, so it has no full month to count yet. Finder’s picture is Apple’s own, from its Mac User Guide for macOS 27. The photographs in RustyFiles’ pictures are NASA’s.",
    ],
    [
      "Compatibility. Doesn’t apply. Both apps show the same files on your Mac, so there’s nothing to convert.",
    ],
  ],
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
            "Yes. Turn on the second pane and the window splits into two folders, each with its own place. Drag a file across, or send it to the other side from the menu. Copy the wrong thing and Undo takes it back.",
          ],
        },
        {
          text: [
            "What works well: **You can see where a file is going before you move it.**",
          ],
        },
        {
          text: [
            "What doesn’t: Dragging works for us, but someone else on a Mac says it ",
            {
              text: "“didn’t work at all”",
              href: "https://github.com/gelenmedya/rustyfiles/issues/4706",
            },
            " for them. The menu works too.",
          ],
        },
      ],
      credit: ["Photographs: NASA"],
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
            "Yes. Double-click a ZIP and look around. Copy out the one file you need and leave the rest.",
          ],
        },
        {
          text: [
            "What works well: No more unpacking a huge download to find one page.",
          ],
        },
        {
          text: [
            "What doesn’t: Making a ZIP is less dependable. **On a Mac it leaves out linked files, and programs inside may not run once unpacked.** An open report says RustyFiles drops the same things on the way out.",
          ],
        },
      ],
      credit: ["Photographs: NASA"],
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
            "Yes. Replace a word, add a number, change the case or put something in front of every name. New names appear beside the old ones as you type. If two would end up the same, it stops you until that’s fixed.",
          ],
        },
        {
          text: [
            "What works well: **You see every new name before you commit, and one undo puts them all back.**",
          ],
        },
        {
          text: ["What doesn’t: It works on one folder at a time."],
        },
      ],
      credit: ["Photographs: NASA"],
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
            "Yes. Point it at a folder and it adds up everything inside, then draws it as blocks.",
          ],
        },
        {
          text: [
            "What works well: **The biggest folder is the first thing you see.**",
          ],
        },
        {
          text: [
            "What doesn’t: Folders it isn’t allowed to open are left out of the total. It shows how many.",
          ],
        },
      ],
      credit: ["Photographs: NASA"],
    },
    {
      kind: "story",
      id: "can-you-trust-it-with-your-files",
      heading: "Can you trust it with your files?",
      blocks: [
        {
          text: [
            "Carefully. **The worry isn’t that it crashes. It’s that it can leave something out and you might not notice.** Its ZIPs leave out linked files, and we saw no message. An open report lists other actions that skip a file or stop partway in silence.",
          ],
        },
        {
          text: [
            "So give it the jobs where a mistake is easy to see: looking, sorting, renaming. After a big copy, compare the number of files on both sides before you delete anything. And keep a backup.",
          ],
        },
        {
          text: [
            "Get it from the Store, from rustyfiles.com or from its GitHub page. Its maker warns that a lookalike site, rustyfiles.org, hands out a copy with a hidden cryptocurrency miner.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Is RustyFiles safe?",
      "Its source is public and it doesn’t need an account. The Mac version is a beta, so keep a backup. Download it only from the Store, rustyfiles.com or its GitHub page. Its maker warns that rustyfiles.org hands out a copy with a hidden cryptocurrency miner.",
      "The maker’s warning about the lookalike site",
      "https://github.com/gelenmedya/rustyfiles/issues/1204",
    ],
    [
      "How do I install it?",
      "Get it from the Store, or open the download and drag it to Applications, like any other Mac app. The version from its own site updates itself. The Store’s copy doesn’t.",
      "RustyFiles’ install steps",
      "https://github.com/gelenmedya/rustyfiles#install",
    ],
    [
      "Will it change my files or tags?",
      "Not by opening them. It shows the same folders and tags you see in Finder.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
    [
      "Does it work on Windows?",
      "Yes. The Windows version came first, and it’s further along.",
      "RustyFiles’ documentation",
      "https://github.com/gelenmedya/rustyfiles#readme",
    ],
  ],
  reports: [
    {
      name: "RustyFiles",
      love: "",
      miss: "",
      takeaway:
        "It’s too early for a score. The app only became public in November 2026.",
      quotes: [
        {
          text: "incredibly fast, has a clean UI, dual panes, and instant file previews",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/musicvano.bsky.social/post/3n44fwbylo22h",
        },
        {
          text: "On the light theme with the default glass material I genuinely cannot tell which file is selected.",
          source: "GitHub, 2026",
          href: "https://github.com/gelenmedya/rustyfiles/issues/4830",
        },
      ],
    },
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
  ],
  verdict: {
    intro:
      "RustyFiles gives you two folders side by side in one window, which is a relief when you have hundreds of files to sort. Use it beside Finder, not in place of it. The Mac version is still a beta, so keep a backup.",
    good: [
      "**You can see both ends of a move.** Turn on the second pane, then drag a file across or send it from the menu. If you copy the wrong thing, Undo takes it back. In Finder you’d line up two windows.",
      "**You can look around a ZIP before you unpack it.** Double-click to open it, copy out the one file you want and leave the rest alone. Finder has to unpack the whole thing first.",
      "**You can check a batch of new names before they’re used.** Swap a word, add numbers or change the case, and each new name shows beside the old one. It won’t start while two names clash, and one undo brings the old names back. It handles one folder at a time.",
      "**You can find what’s filling your disk.** Pick a folder and RustyFiles draws what’s inside as blocks, so the biggest stands out. If it isn’t allowed into some folders, it tells you how many it left out.",
      "**There’s nothing to move, and nothing to pay.** It shows the same folders and color tags as Finder, so you can go back at any time. It’s free, with no account and no ads.",
    ],
    bad: [
      "**Its ZIPs leave out linked files, and we saw no message.** These are small files that only point to another file, and an app or a code project can stop working without them. An open report lists other actions that miss a file or stop partway. After a big copy, compare the number of files before you delete the originals.",
      "**It’s new, and it shows.** It first came out in November 2026 and needs macOS 26 or later. Dragging worked for us, but two people report trouble with it on their Macs. Another can’t tell which file is selected in the light theme.",
      "**Finder still has jobs to do.** It runs your desktop, and you need it to make a Smart Folder. RustyFiles has AirDrop too, but it’s inside the right-click menu under Send with Ferry. Return opens a file here, where Finder would rename it.",
      "**Be careful where you download it.** Its maker warns that a lookalike site, rustyfiles.org, hands out a copy with a hidden cryptocurrency miner. Use our Store, rustyfiles.com or its GitHub page. The Store’s copy doesn’t update itself.",
    ],
  },
};
