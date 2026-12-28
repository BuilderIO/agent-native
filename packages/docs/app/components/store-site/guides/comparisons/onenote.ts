import { onenoteNotecraftTrial, onenoteTrial } from "../onenote-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const onenote: GuideData = {
  slug: "onenote",
  trial: onenoteTrial,
  additionalTrials: [onenoteNotecraftTrial],
  grid: {
    apps: ["Microsoft OneNote", "NoteCraft", "AFFiNE"],
    rows: [
      {
        id: "write-anywhere",
        name: "Type anywhere on the page",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://my.cumbria.ac.uk/Student-Life/Learning/Skills-Cumbria/Digital-Skills/Microsoft-Office/OneNote/",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/README.md#L61-L63",
        ],
        note: "AFFiNE offers this on its whiteboard, not in a normal page.",
        tested: [1],
      },
      {
        id: "search-all",
        name: "Search every notebook at once",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://ask.captechu.edu/ask-capitol-knowledge-base/advising/guide-to-onenote/",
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
        values: ["verified", "verified", "verified"],
        sources: [
          "https://github.com/msiemens/onenote.rs/blob/11026f2f811250eaa288529a7b8e2effb7a88766/crates/parser/src/onenote/table.rs",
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
        values: ["partial", "verified", "verified"],
        sources: [
          "https://github.com/obsidianmd/obsidian-help/blob/e985dd640686d3bc88bb70b7ed2a788b72eb38e4/en/Import%20notes/Import%20from%20Microsoft%20OneNote.md",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://affine.pro/download",
        ],
        note: "OneNote for Windows can keep a local notebook. We couldn’t confirm which cloud notebooks you can edit offline.",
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
        values: ["verified", "missing", "partial"],
        sources: [
          "https://td.byui.edu/TDClient/79/ITHelpCenter/KB/ArticleDet?ID=11806",
          "https://github.com/AlienTechSoftware/notecraft/blob/v0.0.34/docs/gaps.md#L798-L816",
          "https://docs.affine.pro/features/meeting-macos",
        ],
        note: "NoteCraft’s desktop app records sound, but the Agent-Native version can’t. AFFiNE records meetings, on a Mac only.",
      },
      {
        id: "ink-to-text",
        name: "Turn handwriting into text",
        values: ["verified", "missing", "missing"],
        tested: [1],
        sources: [
          "https://vteo.vt.edu/tutorials/onenote-getting-started-guide.html",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/gaps.md",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/blocksuite/affine/gfx/brush/src/adapter/plain-text/index.ts#L3-L10",
        ],
        note: "OneNote’s desktop app can turn pen strokes into typed text. On our Mac, choosing Ink to Text crashed NoteCraft 0.0.42 in Agent-Native both times. Our saved pen strokes survived, but they didn’t turn into text. AFFiNE’s whiteboard brush toolbar only changes stroke width and color, and converting strokes to plain text outputs “Brush Stroke” without reading handwriting.",
      },
      {
        id: "history",
        name: "Go back to an older version",
        values: ["verified", "missing", "verified"],
        tested: [1],
        sources: [
          "https://td.byui.edu/TDClient/79/ITHelpCenter/KB/ArticleDet?ID=11806",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://affine.pro/pricing",
        ],
        note: "In NoteCraft 0.0.42 in Agent-Native, our edits survived a restart, but Page Versions listed only the current page. We couldn’t restore an earlier copy. AFFiNE’s free cloud keeps seven days.",
      },
      {
        id: "search-pictures",
        name: "Find words inside pictures",
        values: ["verified", "missing", "missing"],
        tested: [1],
        sources: [
          "https://atus.wwu.edu/kb/onenote-capture-organize-and-search-notes-any-device",
          "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/common/reader/src/reader.ts#L719-L725",
        ],
        note: "NoteCraft 0.0.42 in Agent-Native couldn’t read text in our picture because the files its text reader needs were missing. AFFiNE searches picture captions only.",
      },
      {
        id: "password",
        name: "Lock notes with a password",
        values: ["verified", "missing", "missing"],
        sources: [
          "https://github.com/obsidianmd/obsidian-help/blob/e985dd640686d3bc88bb70b7ed2a788b72eb38e4/en/Import%20notes/Import%20from%20Microsoft%20OneNote.md",
          "https://github.com/AlienTechSoftware/notecraft/blob/v0.0.34/docs/feature-parity.md?plain=1#L36",
          "https://github.com/toeverything/AFFiNE/discussions/13683",
        ],
        note: "OneNote locks a section at a time. NoteCraft’s desktop app can lock a section, but the Agent-Native version can’t. Neither can import OneNote’s password-protected sections. We found no password lock for notes in AFFiNE’s public code, and a request for one is still open.",
      },
      {
        id: "open-onenote",
        name: "Open OneNote notebooks",
        values: ["verified", "missing", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/basic-tasks-in-onenote-on-windows",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/desktop/dialogs/import/index.tsx#L374-L376",
        ],
        note: "NoteCraft 0.0.42 in Agent-Native couldn’t import files on our Macs. The file picker never opened. NoteCraft’s separate Mac import tool converted all five notebooks we gave it but warned of missing pictures or files in two. Pen marks sat about two lines too high on both pages we checked. AFFiNE lists OneNote import as experimental in its desktop app. We haven’t tried it.",
        tested: [1],
      },
      {
        id: "take-out",
        name: "Take a whole notebook out",
        values: ["partial", "missing", "partial"],
        sources: [
          "https://support.microsoft.com/en-us/office/export-and-import-onenote-notebooks-a4b60da5-8f33-464e-b1ba-b95ce540f309",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://github.com/toeverything/AFFiNE/blob/canary/packages/frontend/core/src/desktop/dialogs/setting/workspace-setting/storage/export.tsx",
        ],
        note: "OneNote’s web export requires personal OneDrive. NoteCraft’s desktop app stores pages in folders, but Send Page failed in Agent-Native. AFFiNE saves individual pages and can back up a whole workspace on desktop.",
        tested: [1],
      },
      {
        id: "phone",
        name: "iPhone and Android apps",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://my.cumbria.ac.uk/Student-Life/Learning/Skills-Cumbria/Digital-Skills/Microsoft-Office/OneNote/",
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
        values: ["partial", "verified", "verified"],
        sources: [
          "https://github.com/obsidianmd/obsidian-help/blob/e985dd640686d3bc88bb70b7ed2a788b72eb38e4/en/Import%20notes/Import%20from%20Microsoft%20OneNote.md",
          "https://github.com/BuilderIO/agent-native-desktop/blob/dd099032b55b13b37e2228d987d3d7eaa51f42d2/apps/desktop/src/electron/NoteFilesGuest.ts",
          "https://affine.pro/download",
        ],
        tested: [1],
        note: "OneNote for Windows lets you keep a notebook on your computer. That option isn’t available on a Mac. NoteCraft’s own desktop app keeps each page in a folder on your computer. In Agent-Native Desktop, NoteCraft keeps your notes on your Mac between starts, inside the app.",
      },
      {
        id: "no-account",
        name: "Start without an account",
        values: ["missing", "verified", "verified"],
        sources: [
          "",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/utils/first-app-data.ts#L74-L95",
        ],
        tested: [0, 1],
        note: "On a Mac, you need a Microsoft account to open or create a notebook when you first start OneNote. We didn’t check the current Windows version.",
      },
      {
        id: "linux",
        name: "An app for Linux",
        values: ["missing", "verified", "verified"],
        sources: [
          "https://atus.wwu.edu/kb/onenote-capture-organize-and-search-notes-any-device",
          "https://github.com/AlienTechSoftware/notecraft",
          "https://affine.pro/download",
        ],
        note: "On Linux, use OneNote in a browser. Microsoft doesn’t offer a native Linux app.",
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
  gridIntro:
    "NoteCraft’s own desktop app can import OneNote notebooks, but **pictures and pen marks can change in the move**. AFFiNE calls its OneNote import experimental.",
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
          emphasis: "perfectly synchronized across computers and mobile",
        },
        {
          text: "I used OneNote for some time but I realized there is a lock-in because it saves its notes in its proprietary format.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40956193",
          emphasis: "there is a lock-in",
        },
      ],
    },
    {
      name: "NoteCraft",
      love: "One person calls NoteCraft **the OneNote alternative they’d finally found**, though they’re waiting for touch and pen support to work. Another likes what it adds over OneNote.",
      miss: "**Bringing notebooks over in one piece.** In an earlier version, one person lost some text, links and images when they imported theirs. These quotes come from its bug list, where people go when something breaks.",
      quotes: [
        {
          text: "I love the app! I've finally found an alternative to OneNote. Unfortunately, I can't really use it yet because the touch and pen support isn't working properly",
          source: "GitHub, 2026",
          href: "https://github.com/AlienTechSoftware/notecraft/issues/901",
          emphasis: "touch and pen support isn't working properly",
        },
        {
          text: "I am loving notecraft and all the development and enhacements made over one note so far.",
          source: "GitHub, 2026",
          href: "https://github.com/AlienTechSoftware/notecraft/issues/314",
          emphasis: "I am loving notecraft",
        },
        {
          text: "After import, NoteCraft contains only part of the original content. Some text, links and images are missing",
          source: "GitHub, 2026, about an earlier version",
          href: "https://github.com/AlienTechSoftware/notecraft/issues/508",
          emphasis: "Some text, links and images are missing",
        },
      ],
    },
    { name: "AFFiNE" },
  ],
  questions: [
    [
      "Is OneNote free?",
      "**Yes.** OneNote for the web is free with a Microsoft account.",
      "OneNote",
      "https://www.onenote.com/download",
    ],
    [
      "Can any free app open OneNote files?",
      "**Yes, NoteCraft’s desktop app** opens OneNote sections and whole notebooks, though pen marks can shift. NoteCraft 0.0.42 in Agent-Native couldn’t import files on our Macs. The file picker never opened.",
      "NoteCraft on GitHub",
      "https://github.com/AlienTechSoftware/notecraft",
    ],
    [
      "What is the best free OneNote alternative?",
      "**NoteCraft’s desktop app** if you have old notebooks or want OneNote’s layout, or **AFFiNE** for a fresh start.",
      "NoteCraft, feature by feature",
      "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
    ],
    [
      "Can I export a OneNote notebook from work?",
      "**Not from the web version**, which only exports notebooks in a personal OneDrive. Ask your employer before moving work notes to a personal account.",
      "Microsoft’s notebook export limits",
      "https://support.microsoft.com/en-us/office/export-and-import-onenote-notebooks-a4b60da5-8f33-464e-b1ba-b95ce540f309",
    ],
    [
      "Is NoteCraft safe for important notes?",
      "**NoteCraft’s makers recommend a backup.** Its own desktop app saves pages into folders you can copy yourself; exporting from Agent-Native failed for us.",
      "NoteCraft on what’s missing",
      "https://github.com/AlienTechSoftware/notecraft#status-and-what-is-missing",
    ],
  ],
  takeaway:
    "**Download NoteCraft’s desktop app from its maker to open old notebooks** and keep pages in folders you can back up. Exporting failed in the version Get installs. **Choose AFFiNE for a fresh start** that mixes writing and sketches. Keep OneNote for shared notebooks or when pen marks must stay exactly where you put them.\n\nCheck with your school or employer before taking a copy of a notebook that belongs to them.",
  method:
    "In Agent-Native Desktop 0.2.2439 on two Macs, NoteCraft 0.0.42 opened no picker for a OneNote file. We also tried a notebook folder and an Obsidian vault without reaching a picker. The separate importer results below cover a different tool.\n\nWe used university guides and documentation for importing OneNote notebooks.\n\nOn December 26, 2026, we opened a fresh installation of OneNote 16.118.1 for Mac while signed out. The welcome screen offered only “Sign up for free” and “Sign in”.\n\nThe commands to open or create a notebook and add a page were disabled. We stopped there, so we didn’t check saving or reopening notes that day. On December 27 we signed in to version 16.118 for the speed test.\n\nNoteCraft gets a C for Features. In Agent-Native Desktop, NoteCraft 0.0.34 gave an error when we tried to export from Send Page, so we couldn’t get a notebook out. The edition we offer also lacks audio recording and section locks.\n\nHomebrew lists a new version of OneNote for Mac in each of the 12 months we checked.\n\nAFFiNE’s Development grade fell from C to D after we excluded previews, mobile updates and version numbers without release notes.\n\nWe used NoteCraft 0.0.42 on a Mac with notes of our own. We also ran its import tool on five real course notebooks that students had shared publicly, and opened one of the five in NoteCraft. Because those notebooks belong to other people, we don’t show them. For AFFiNE we used its published 0.27.4 code and documentation. We made the AFFiNE board and page in the pictures ourselves, in version 0.27.4 on a Mac. On December 24, 2026, we tried NoteCraft 0.0.34 in Agent-Native Desktop 0.2.2099 on a Mac. We quit and reopened it, clicked File and tried to export a notebook. We didn’t check sorting notes into notebooks and sections in OneNote. The OneNote picture is Microsoft’s own.\n\nEach report is one person describing their own use. Each app’s user feedback sources are listed with its reports. The score counts praise as one and mixed feelings as half, so 100 would mean praise from everyone. An app only gets a grade once we have 3 reports about it, and lists of bug reports never count, because people go there when something breaks.\n\nThe exhibition in our pictures is a sample plan. The prints are real works by Katsushika Hokusai, from The Met’s Open Access collection.",
};
