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
        values: ["unknown", "verified", "partial"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/README.md#L61-L63",
        ],
        note: "AFFiNE offers this on its whiteboard, not in a normal page.",
        tested: [1],
      },
      {
        id: "search-all",
        name: "Search every notebook at once",
        values: ["unknown", "verified", "verified"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://affine.pro/download",
        ],
        tested: [1],
      },
      {
        id: "checklists",
        name: "Checklists",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/apply-a-tag-to-a-note-in-onenote",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
        ],
        tested: [1],
      },
      {
        id: "tables",
        name: "Tables",
        values: ["unknown", "verified", "verified"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
        ],
        tested: [1],
      },
      {
        id: "handwriting",
        name: "Write by hand",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/basic-tasks-in-onenote-on-windows",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/how-to/draw-with-a-pen.md",
          "https://affine.pro/download",
        ],
        note: "On a Mac, NoteCraft doesn’t sense how hard you press. AFFiNE’s pens are on its whiteboard. In AFFiNE’s phone and tablet apps, drawing there is off until you turn it on under experimental features.",
        tested: [1],
      },
      {
        id: "offline",
        name: "Work without the internet",
        values: ["unknown", "verified", "verified"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://affine.pro/download",
        ],
      },
      {
        id: "edit-together",
        name: "Edit a page together",
        values: ["verified", "missing", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/share-a-local-onenote-notebook-on-onedrive",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://affine.pro/pricing",
        ],
        note: "AFFiNE needs its cloud or your own server. NoteCraft can’t merge two people’s edits.",
      },
      {
        id: "record-audio",
        name: "Record sound in your notes",
        values: ["unknown", "partial", "partial"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft/blob/v0.0.34/docs/gaps.md#L798-L816",
          "https://docs.affine.pro/features/meeting-macos",
        ],
        note: "NoteCraft’s desktop app records sound, but the Agent-Native version can’t. AFFiNE records meetings, on a Mac only.",
      },
      {
        id: "ink-to-text",
        name: "Turn handwriting into text",
        values: ["unknown", "partial", "unknown"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/gaps.md",
          "",
        ],
        note: "NoteCraft needs its text reader set up first, and that’s made for printed text, so expect mistakes. We haven’t tried it. We found no command for it in AFFiNE 0.27.4’s public code or English menu text, but AFFiNE’s docs don’t say either way. We haven’t checked whether its AI chat can read a photo of handwriting.",
      },
      {
        id: "history",
        name: "Go back to an older version",
        values: ["unknown", "verified", "verified"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://affine.pro/pricing",
        ],
        note: "AFFiNE’s free cloud keeps seven days.",
      },
      {
        id: "search-pictures",
        name: "Find words inside pictures",
        values: ["unknown", "partial", "missing"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/common/reader/src/reader.ts#L719-L725",
        ],
        note: "NoteCraft reads printed words in Latin letters, once you’ve set up its text reader. We haven’t tried this. AFFiNE’s search covers a picture’s caption, not the words in the picture.",
      },
      {
        id: "password",
        name: "Lock notes with a password",
        values: ["unknown", "partial", "missing"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft/blob/v0.0.34/docs/feature-parity.md?plain=1#L36",
          "https://github.com/toeverything/AFFiNE/discussions/13683",
        ],
        note: "NoteCraft’s desktop app can lock a section, but the Agent-Native version can’t. Neither can import OneNote’s password-protected sections. We found no password lock for notes in AFFiNE 0.27.4’s public code, and a request for one is still open.",
      },
      {
        id: "open-onenote",
        name: "Open OneNote notebooks",
        values: ["verified", "partial", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/basic-tasks-in-onenote-on-windows",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/desktop/dialogs/import/index.tsx#L374-L376",
        ],
        note: "On a Mac, NoteCraft’s import tool converted all five notebooks we gave it but warned of missing pictures or files in two. Pen marks sat about two lines too high on both pages we checked. AFFiNE lists OneNote import as experimental in its desktop app. We haven’t tried it.",
        tested: [1],
      },
      {
        id: "take-out",
        name: "Take a whole notebook out",
        values: ["partial", "partial", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/office/export-and-import-onenote-notebooks-a4b60da5-8f33-464e-b1ba-b95ce540f309",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://github.com/toeverything/AFFiNE/blob/canary/packages/frontend/core/src/desktop/dialogs/setting/workspace-setting/storage/export.tsx",
        ],
        note: "OneNote’s web export works only for notebooks in a personal OneDrive. In NoteCraft’s own desktop app, each page has its own folder of files. In Agent-Native Desktop, NoteCraft 0.0.34 froze when we opened File and gave an error when we tried to export from Send Page. The File menu worked in web version 0.0.42. AFFiNE saves single pages as ordinary files, and its desktop app can back up a whole workspace.",
        tested: [1],
      },
      {
        id: "phone",
        name: "iPhone and Android apps",
        values: ["unknown", "partial", "verified"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://affine.pro/download",
        ],
        note: "NoteCraft has an Android test version and nothing for iPhone or iPad.",
      },
      {
        id: "browser",
        name: "Use it in a browser",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://www.onenote.com/download",
          "https://notecraft.cloud/",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/README.md#L71",
        ],
        note: "NoteCraft’s own browser demo keeps nothing once you close the tab.",
      },
      {
        id: "own-computer",
        name: "Keep your notes on your own computer",
        values: ["unknown", "verified", "verified"],
        sources: [
          "",
          "https://github.com/BuilderIO/agent-native-desktop/blob/dd099032b55b13b37e2228d987d3d7eaa51f42d2/apps/desktop/src/electron/NoteFilesGuest.ts",
          "https://affine.pro/download",
        ],
        tested: [1],
        note: "NoteCraft’s own desktop app keeps each page in a folder on your computer. In Agent-Native Desktop, NoteCraft keeps your notes on your Mac between starts, inside the app.",
      },
      {
        id: "no-account",
        name: "Start without an account",
        values: ["unknown", "verified", "verified"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/utils/first-app-data.ts#L74-L95",
        ],
        tested: [1],
      },
      {
        id: "linux",
        name: "An app for Linux",
        values: ["unknown", "verified", "verified"],
        sources: [
          "",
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
    ],
  },
  feedback: [
    {
      name: "Microsoft OneNote",
      love: "**Notes that stay in step everywhere.** One person has 20 years of lists and ideas in it, “perfectly synchronized across computers and mobile”.",
      miss: "**An easier way out.** One person felt locked in, because OneNote saves notes in its own format.",
      quotes: [
        {
          text: "My life is in there - 20 years worth of todos, lists, thoughts, ideas, etc.. always evolving, perfectly synchronized across computers and mobile",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46236948",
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
      love: "**One person says NoteCraft is the OneNote alternative they’d finally found**, though they’re waiting for its touch and pen support to work. Another likes what it adds over OneNote.",
      miss: "**Bringing notebooks over in one piece.** In an earlier version, one person lost some text, links and images when they imported theirs. These quotes come from its bug list, where people go when something breaks.",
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
      "Yes. OneNote for the web is free with a Microsoft account.",
      "OneNote",
      "https://www.onenote.com/download",
    ],
    [
      "Can any free app open OneNote files?",
      "Yes. NoteCraft’s app for your computer opens OneNote sections and whole notebooks, though pen marks can shift.",
      "NoteCraft on GitHub",
      "https://github.com/AlienTechSoftware/notecraft",
    ],
    [
      "What is the best free OneNote alternative?",
      "NoteCraft’s own desktop app if you have old notebooks or love OneNote’s layout. AFFiNE for a fresh start.",
      "NoteCraft, feature by feature",
      "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
    ],
    [
      "Can I export a OneNote notebook from work?",
      "Not from the web version. Its export works only for notebooks in a personal OneDrive, not ones in a work or school account. Ask your employer before you move work notes to a personal account.",
      "Microsoft’s notebook export limits",
      "https://support.microsoft.com/en-us/office/export-and-import-onenote-notebooks-a4b60da5-8f33-464e-b1ba-b95ce540f309",
    ],
    [
      "Is NoteCraft safe for important notes?",
      "Keep a backup, because it’s early software and its makers say so. That’s easier in NoteCraft’s own desktop app, which stores your notes as ordinary files you can copy. The Agent-Native version keeps them inside the app, and we couldn’t export a notebook from it.",
      "NoteCraft on what’s missing",
      "https://github.com/AlienTechSoftware/notecraft#status-and-what-is-missing",
    ],
  ],
  takeaway:
    "**Switch to NoteCraft’s own desktop app** if you want your notes as files on your own computer, or need to open old OneNote notebooks. The Agent-Native version keeps your notes inside the app instead. Keep the originals until you trust the copy.\n\n**Switch to AFFiNE** if you’re starting fresh and like to sketch as well as write.\n\n**Who should stay with OneNote?** Stay if you write by hand or share notebooks with others. If your notebooks belong to your school or employer, check whether you can take a copy before you switch.",
  method:
    "We removed OneNote’s Features grade because we couldn’t confirm 13 features, including audio recording and password protection.\n\nNoteCraft gets a C for Features. In Agent-Native Desktop, NoteCraft 0.0.34 gave an error when we tried to export from Send Page, so we couldn’t get a notebook out. The edition we offer also lacks audio recording and section locks.\n\nWe couldn’t verify a full year of dated releases for OneNote, so we removed its Development grade.\n\nAFFiNE’s Development grade fell from C to D after we excluded previews, mobile updates and version numbers without release notes.\n\nWe used NoteCraft 0.0.42 on a Mac with notes of our own. We also ran its import tool on five real course notebooks that students had shared publicly, and opened one of the five in NoteCraft. Because those notebooks belong to other people, we don’t show them. For AFFiNE we used its published code and documentation. We made the AFFiNE board and page in the pictures ourselves, in version 0.27.4 on a Mac. On December 24, 2026, we tried NoteCraft 0.0.34 in Agent-Native Desktop 0.2.2099 on a Mac. We quit and reopened it, clicked File and tried to export a notebook. We haven’t signed in to OneNote, so what we say about it comes from Microsoft’s help pages and the people who use it. We left sorting notes into notebooks and sections out of the feature table, because we couldn’t check it in OneNote. The OneNote picture is Microsoft’s own.\n\nEach report is one person describing their own use. Each app’s user feedback sources are listed with its reports. The score counts praise as one and mixed feelings as half, so 100 would mean praise from everyone. An app only gets a grade once we have 10 reports about it, and lists of bug reports never count, because people go there when something breaks.\n\nThe exhibition in our pictures is a sample plan. The prints are real works by Katsushika Hokusai, from The Met’s Open Access collection.",
};
