import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const onenote: GuideData = {
  slug: "onenote",
  grid: {
    apps: ["Microsoft OneNote", "NoteCraft", "AFFiNE"],
    rows: [
      {
        id: "write-anywhere",
        name: "Type anywhere on the page",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-for-mac-help-and-learning/basic-tasks-in-onenote-for-mac",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://affine.pro/download",
        ],
        note: "AFFiNE offers this on its whiteboard, not in a normal page.",
        tested: [1, 2],
      },
      {
        id: "open-onenote",
        name: "Open OneNote notebooks",
        values: ["verified", "partial", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-for-mac-help-and-learning/basic-tasks-in-onenote-for-mac",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://affine.pro/download",
        ],
        note: "NoteCraft’s import tool converted all five real notebooks we gave it, but pen marks sat about two lines too high on both pages we checked. AFFiNE’s importer is experimental and needs its desktop app. We haven’t tried it.",
        tested: [1],
      },
      {
        id: "take-out",
        name: "Take a whole notebook out",
        values: ["partial", "verified", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/export-and-import-onenote-notebooks",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://github.com/toeverything/AFFiNE/blob/canary/packages/frontend/core/src/desktop/dialogs/setting/workspace-setting/storage/export.tsx",
        ],
        note: "OneNote saves notebooks in its own format. The web version does this for personal accounts only, and OneNote for Windows can do it for work and school ones. In NoteCraft, every page is already an ordinary file. AFFiNE saves single pages as ordinary files, and its desktop app can back up a whole workspace.",
        tested: [1],
      },
      {
        id: "own-computer",
        name: "Keep your notes on your own computer",
        values: ["partial", "verified", "verified"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-for-mac-help-and-learning/frequently-asked-questions-about-onenote-for-mac",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://affine.pro/download",
        ],
        note: "OneNote for Mac keeps a copy for offline use, but your notebooks live in Microsoft’s cloud.",
        tested: [1],
      },
      {
        id: "no-account",
        name: "Start without an account",
        values: ["missing", "verified", "verified"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-for-mac-help-and-learning/frequently-asked-questions-about-onenote-for-mac",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://affine.pro/download",
        ],
        tested: [1, 2],
      },
      {
        id: "ink-to-text",
        name: "Turn handwriting into text",
        values: ["partial", "partial", "missing"],
        sources: [
          "https://support.microsoft.com/en-us/office/draw-and-annotate-with-ink-in-onenote-for-mac-07dcdd04-140c-4e1e-9e01-ed40938f21a9",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/gaps.md",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/blocksuite/ai/entries/edgeless/actions-config.ts",
        ],
        note: "OneNote can’t do this on a Mac. NoteCraft needs its text reader set up first, and that’s made for printed text, so expect mistakes. We haven’t tried it. AFFiNE’s pen and whiteboard menus have no command to convert handwriting to text. We haven’t checked whether its AI chat can read a photo of handwriting.",
      },
      {
        id: "edit-together",
        name: "Edit a page together",
        values: ["verified", "missing", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/how-to-share-a-onenote-notebook",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://affine.pro/pricing",
        ],
        note: "AFFiNE needs its cloud or your own server. NoteCraft can’t merge two people’s edits.",
      },
      {
        id: "phone",
        name: "iPhone and Android apps",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/how-to-download-onenote",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://affine.pro/download",
        ],
        note: "Some people say OneNote’s iPad app does less than the one for a computer. NoteCraft has an Android test version and nothing for iPhone or iPad.",
      },
      {
        id: "browser",
        name: "Use it in a browser",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/how-to-download-onenote",
          "https://notecraft.cloud/",
          "https://app.affine.pro",
        ],
        note: "In a browser, NoteCraft keeps nothing once you close the tab.",
        tested: [2],
      },
      {
        id: "linux",
        name: "An app for Linux",
        values: ["missing", "verified", "verified"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/how-to-download-onenote",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://affine.pro/download",
        ],
      },
      {
        id: "open-source",
        name: "Open source",
        values: ["missing", "verified", "partial"],
        sources: [
          "https://onenote.cloud.microsoft/en-us/",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/LICENSE",
        ],
        note: "AFFiNE’s editor is open source. Its server and some of the desktop app’s native code have separate licenses.",
      },
      {
        id: "record-audio",
        name: "Record sound in your notes",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/record-audio-or-video-notes",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://docs.affine.pro/features/meeting-macos",
        ],
        note: "AFFiNE records meetings, on a Mac only.",
      },
      {
        id: "search-pictures",
        name: "Find words inside pictures",
        values: ["verified", "partial", "missing"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/search-notes-in-onenote",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/common/reader/src/reader.ts#L719-L725",
        ],
        note: "NoteCraft reads printed words in Latin letters, once you’ve set up its text reader. We haven’t tried this. AFFiNE’s search covers a picture’s caption, not the words in the picture.",
      },
      {
        id: "password",
        name: "Lock notes with a password",
        values: ["verified", "verified", "missing"],
        sources: [
          "https://support.microsoft.com/en-us/office/protect-notes-with-a-password-in-microsoft-onenote-280af2bf-0959-4889-9191-e326b2bbedee",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/desktop/dialogs/setting/workspace-setting/index.tsx#L39-L62",
        ],
        note: "NoteCraft can’t read password-protected sections from OneNote. AFFiNE’s settings and page controls offer no password lock for a note or notebook. Its whiteboard lock applies to objects.",
      },
      {
        id: "handwriting",
        name: "Write by hand",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/office/take-handwritten-notes-in-onenote-0ec88c54-05f3-4cac-b452-9ee62cebbd4c",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/how-to/draw-with-a-pen.md",
          "https://affine.pro/download",
        ],
        note: "On a Mac, NoteCraft doesn’t sense how hard you press. AFFiNE’s pens are on its whiteboard. In AFFiNE’s phone and tablet apps, drawing there is off until you turn it on under experimental features.",
        tested: [1],
      },
      {
        id: "search-all",
        name: "Search every notebook at once",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/search-notes-in-onenote",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://affine.pro/download",
        ],
        tested: [1],
      },
      {
        id: "offline",
        name: "Work without the internet",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-for-mac-help-and-learning/frequently-asked-questions-about-onenote-for-mac",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://affine.pro/download",
        ],
      },
      {
        id: "history",
        name: "Go back to an older version",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.microsoft.com/en-us/excel/using-office-for-the-web-in-onedrive",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://affine.pro/pricing",
        ],
        note: "OneNote shows older versions of a page in a browser. AFFiNE’s free cloud keeps seven days.",
      },
      {
        id: "checklists",
        name: "Checklists",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-for-mac-help-and-learning/use-tags-to-categorize-and-prioritize-notes-in-onenote-for-mac",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
        ],
        tested: [1, 2],
      },
      {
        id: "tables",
        name: "Tables",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.microsoft.com/en-us/office/insert-and-format-a-table-in-onenote-for-mac-db2b6f24-f978-4b1a-a13e-77d2257a6744",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
        ],
        tested: [1, 2],
      },
    ],
  },
  feedback: [
    {
      name: "Microsoft OneNote",
      love: "**OneNote keeps the same notes on every device**, and its search finds words even inside pictures. Some people have relied on it for well over ten years.",
      miss: "**Glitches and crashes draw the most complaints about OneNote**, then syncing trouble. Some people get lost in its loose layout. Others feel locked in, because their notes are hard to take anywhere else.",
      quotes: [
        {
          text: "It even searches text in images, so you can pop in images of slides and it'll know what's on them",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/sovereignty.bsky.social/post/3kxqdldsxlg2c",
        },
        {
          text: "My life is in there - 20 years worth of todos, lists, thoughts, ideas, etc.. always evolving, perfectly synchronized across computers and mobile",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46236948",
        },
        {
          text: "I used to write about everything in there, but it got ridiculously slow as my notes grew",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/olivierforget.net/post/3lesayxae7s2p",
        },
        {
          text: "I used OneNote for some time but I realized there is a lock-in because it saves its notes in its proprietary format.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40956193",
        },
      ],
    },
    {
      name: "NoteCraft",
      love: "**NoteCraft feels like the OneNote replacement some people were waiting for.** Three say so, each while reporting something that’s missing.",
      miss: "**Trouble installing or starting NoteCraft came up most** in the bug reports we read, then fonts and formatting, then bringing in OneNote notebooks. These points and quotes come from its bug list, where people go when something breaks.",
      quotes: [
        {
          text: "I love the app! I've finally found an alternative to OneNote. Unfortunately, I can't really use it yet because the touch and pen support isn't working properly",
          source: "GitHub, 2026",
          href: "https://github.com/AlienTechSoftware/notecraft/issues/901",
        },
        {
          text: "I am loving notecraft and all the development and enhacements made over one note so far.",
          source: "GitHub, 2026",
          href: "https://github.com/AlienTechSoftware/notecraft/issues/314",
        },
        {
          text: "After import, NoteCraft contains only part of the original content. Some text, links and images are missing",
          source: "GitHub, 2026, about an earlier version",
          href: "https://github.com/AlienTechSoftware/notecraft/issues/508",
        },
      ],
    },
    { name: "AFFiNE" },
  ],
  questions: [
    [
      "Is OneNote free?",
      "Yes, with a Microsoft account, on every device it runs on.",
      "OneNote",
      "https://onenote.cloud.microsoft/en-us/",
    ],
    [
      "Can any free app open OneNote files?",
      "Yes. NoteCraft’s app for your computer opens OneNote sections and whole notebooks, though pen marks can shift. AFFiNE’s desktop app has an experimental importer.",
      "NoteCraft on GitHub",
      "https://github.com/AlienTechSoftware/notecraft",
    ],
    [
      "What is the best free OneNote alternative?",
      "NoteCraft if you have old notebooks or love OneNote’s layout. AFFiNE for a fresh start.",
      "NoteCraft, feature by feature",
      "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
    ],
    [
      "Can I export a OneNote notebook from work?",
      "Yes. In OneNote for Windows, choose File, then Save a Copy. On a Mac, copy the sections into a personal notebook, then export that one from the web. The web version exports whole notebooks from personal accounts only, and your employer may set limits of its own.",
      "Microsoft’s guide to moving work and school notebooks",
      "https://support.microsoft.com/en-us/onenote/how-to-transfer-onenote-notebooks-between-accounts",
    ],
    [
      "Is NoteCraft safe for important notes?",
      "Keep a backup. It’s early software and its makers say so. Your notes are ordinary files, so copying them is easy.",
      "NoteCraft on what’s missing",
      "https://github.com/AlienTechSoftware/notecraft#status-and-what-is-missing",
    ],
  ],
  takeaway:
    "**Switch to NoteCraft** if you want your notes as files on your own computer, or need to open old OneNote notebooks. Keep the originals until you trust the copy.\n\n**Switch to AFFiNE** if you’re starting fresh and like to sketch as well as write.\n\n**Who should stay with OneNote?** Stay if you write by hand on a tablet, share notebooks with others or need them on your phone. Stay, too, if your notebooks belong to your school or employer. Even then, export a copy of anything personal while you still can.",
  method:
    "We used NoteCraft 0.0.42 on a Mac with notes of our own. We also ran its import tool on five real course notebooks that students had shared publicly, and opened one of the five in NoteCraft. Because those notebooks belong to other people, we don’t show them. We used AFFiNE in a browser. We haven’t signed in to OneNote, so what we say about it comes from Microsoft’s help pages and the people who use it. The OneNote picture is Microsoft’s own.\n\nEach report is one person describing their own use. They were picked from Hacker News, Bluesky, app stores and XDA Developers, so they show patterns, not what everyone thinks. The score counts praise as one and mixed feelings as half, so 100 would mean praise from everyone. An app only gets a grade once we have 40 reports about it, and lists of bug reports never count, because people go there when something breaks. Apple’s App Store reviews cover OneNote on Mac, iPhone and iPad and AFFiNE on iPhone and iPad.\n\nThe exhibition in our pictures is a sample plan. The prints are real works by Katsushika Hokusai, from The Met’s Open Access collection.",
};
