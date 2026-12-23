import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const appleNotes: GuideData = {
  slug: "apple-notes",
  grid: {
    apps: ["Apple Notes", "Memos", "AFFiNE"],
    rows: [
      {
        id: "phone-apps",
        name: "iPhone and Android apps",
        values: ["partial", "partial", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://github.com/mudkipme/MoeMemos",
          "https://affine.pro/download",
        ],
        note: "Apple lists Notes for iPhone and iPad. Memos opens in a phone’s browser, and other people make phone apps for it.",
      },
      {
        id: "windows-linux",
        name: "Use it on Windows and Linux",
        values: ["unknown", "verified", "verified"],
        sources: [
          "",
          "https://github.com/usememos/memos",
          "https://affine.pro/download",
        ],
      },
      {
        id: "no-server",
        name: "Start with nothing to set up",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://usememos.com/docs",
          "https://affine.pro/download",
        ],
        note: "You run the full version of Memos yourself. The edition in our Store keeps notes on one Mac.",
        tested: [1, 2],
      },
      {
        id: "own-server",
        name: "Keep notes on your own server",
        values: ["unknown", "partial", "partial"],
        sources: [
          "",
          "https://github.com/BuilderIO/agent-native-desktop/blob/6ac2ceae04dee9a441ae0492efcfe989985a38af/apps/desktop/src/electron/localWeb/memos.ts#L33-L42",
          "https://docs.affine.pro/self-host-affine/features/basic-user-quota",
        ],
        note: "The full version of Memos runs on your own server. The edition in our Store keeps notes on one Mac. AFFiNE’s server is a separate edition you install yourself. It’s free for up to ten people, under its own license.",
        tested: [1],
      },
      {
        id: "shared-list",
        name: "Tick off a shared list together",
        values: ["verified", "partial", "partial"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://github.com/usememos/memos/issues/5994",
          "https://affine.pro/pricing",
        ],
        note: "In Memos, people can read a shared note and comment on it. Only its writer or an admin of the server can change it. AFFiNE needs its cloud or your own server.",
        tested: [1],
      },
      {
        id: "scan",
        name: "Scan paper into a note",
        values: ["verified", "missing", "missing"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://usememos.com/docs/usage/attachments",
          "https://affine.pro/download",
        ],
        note: "Apple Notes scans with an iPhone or iPad. In the other two, you can add a photo.",
      },
      {
        id: "lock-note",
        name: "Lock a single note",
        values: ["verified", "missing", "missing"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://usememos.com/docs/usage/spaces",
          "https://github.com/toeverything/AFFiNE/pull/14905",
        ],
        note: "In Memos, new notes start private, except in a shared space, where its members can see them. Whoever runs the server can read them all. AFFiNE turned down a proposal to add password-locked blocks in May 2026.",
      },
      {
        id: "handwriting",
        name: "Write or draw by hand",
        values: ["verified", "partial", "partial"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://usememos.com/docs/usage/attachments",
          "https://affine.pro/download",
        ],
        note: "In Memos, you draw in a separate sketch, not in the note itself. AFFiNE’s pens are on its whiteboard. In AFFiNE’s phone and tablet apps, drawing there is off until you turn it on under experimental features.",
      },
      {
        id: "record-audio",
        name: "Record sound in a note",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://github.com/usememos/memos/pull/5801",
          "https://docs.affine.pro/features/meeting-macos",
        ],
        note: "Apple Notes also writes out what was said. Memos can too, if its admin connects an AI service. AFFiNE records meetings, on a Mac only.",
      },
      {
        id: "import-folder",
        name: "Bring in many notes at once",
        values: ["verified", "missing", "verified"],
        sources: [
          "https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac",
          "https://usememos.com/docs/usage/export-import",
          "https://affine.pro/download",
        ],
        note: "Apple’s guide says Notes can import a folder of Markdown files. AFFiNE opened a zip of Markdown files in a browser. Memos documents how to restore its own backups.",
        tested: [1, 2],
      },
      {
        id: "save-all",
        name: "Save every note at once as ordinary files",
        values: ["partial", "verified", "partial"],
        sources: [
          "https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac",
          "https://usememos.com/docs/usage/export-import",
          "https://github.com/toeverything/AFFiNE/blob/canary/packages/frontend/core/src/desktop/dialogs/setting/workspace-setting/storage/export.tsx",
        ],
        note: "Apple’s guide describes exporting one note at a time. Memos puts every note and picture in one zip. AFFiNE saves single pages as ordinary files. Its desktop app can back up a whole workspace, in a file of AFFiNE’s own.",
        tested: [1],
      },
      {
        id: "folders",
        name: "Sort notes into folders",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://usememos.com/docs/usage/spaces",
          "https://github.com/toeverything/AFFiNE/blob/canary/packages/frontend/i18n/src/resources/en.json",
        ],
        note: "Memos has Spaces, which keep groups of notes apart, but no folders inside them.",
      },
      {
        id: "offline",
        name: "Work without the internet",
        values: ["unknown", "partial", "verified"],
        sources: [
          "",
          "https://usememos.com/docs/usage/memos",
          "https://affine.pro/download",
        ],
        note: "Memos needs to reach the computer it runs on. Moe Memos, a phone app made by other people, works offline.",
      },
      {
        id: "open-source",
        name: "Open source",
        values: ["missing", "verified", "partial"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://github.com/usememos/memos",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/LICENSE",
        ],
        note: "AFFiNE’s editor is open source. Its server and some of the desktop app’s native code have separate licenses.",
      },
      {
        id: "links",
        name: "Link one note to another",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://usememos.com/docs/usage/memos",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
        ],
      },
      {
        id: "tags",
        name: "Tags",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://usememos.com/docs/usage/tags",
          "https://docs.affine.pro/core-concepts/elements-of-affine/doc-info",
        ],
        tested: [1],
      },
      {
        id: "search",
        name: "Search every note",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://usememos.com/docs/usage/search-archive",
          "https://affine.pro/download",
        ],
        note: "Apple Notes can search text in scanned documents.",
        tested: [1],
      },
      {
        id: "checklists",
        name: "Checklists",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://usememos.com/docs/usage/writing-markdown",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
        ],
        tested: [1, 2],
      },
      {
        id: "tables",
        name: "Tables",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://usememos.com/docs/usage/writing-markdown",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
        ],
        tested: [1, 2],
      },
      {
        id: "pictures",
        name: "Pictures inside a note",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://usememos.com/docs/usage/attachments",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
        ],
        tested: [1, 2],
      },
    ],
  },
  feedback: [
    {
      name: "Apple Notes",
      love: "**Apple Notes is quick to jot things down in**, and it keeps an iPhone, iPad and Mac in step. Many people have used it for years.",
      miss: "**Apple Notes can crash while you type.** Some people want to lock a whole folder. Others want an app for Windows or Android. Some people have lost notes.",
      quotes: [
        {
          text: "Switched to Notes and never looked back. Improvements have made it only better",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/scottyn.bsky.social/post/3layo64w2p22c",
        },
        {
          text: "Apple Notes and Reminders did the job just fine and worked perfectly across devices",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49153266",
        },
        {
          text: "I love apple notes but I have a windows pc at work and I also use android phone sometimes",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/danielpourasg.com/post/3lbbzov6bbs23",
        },
        {
          text: "today I went onto my notes app and found out that half of my notes have disappeared",
          source: "App Store (iPhone and iPad), 2026",
          href: "https://apps.apple.com/gb/app/id1110145109?see-all=reviews",
        },
      ],
    },
    {
      name: "Memos",
      love: "**Memos makes it quick to write something down.** People also like running it on a machine of their own.",
      miss: "**Updates that break something are the most common complaint** in the bug reports we read, then trouble setting Memos up and signing in. Most of the update complaints name an older version.",
      quotes: [
        {
          text: "I've been using https://www.usememos.com/ as of late, so the concept resonates with me. It's the first note taking app I've went all in on that seems to make time a first-class feature",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43434536",
        },
        {
          text: "Recently discovered that other users on my memos instance can't edit notes I've shared to them. They can't even mark checkmarks in lists",
          source: "GitHub, 2026",
          href: "https://github.com/usememos/memos/issues/5994",
        },
        {
          text: "I dont have a full list of all my notes... only large cards on an infinite scroll. This makes it very hard to find my notes",
          source: "GitHub, 2026",
          href: "https://github.com/usememos/memos/issues/6408",
        },
      ],
    },
    { name: "AFFiNE" },
  ],
  questions: [
    [
      "Will my notes still be on my phone?",
      "With AFFiNE, yes, in its iPhone and Android apps once you sign in. Its makers say those are for capturing and reviewing notes, and the desktop app does more. Memos opens in a phone’s browser when the phone can reach the computer it runs on.",
      "AFFiNE’s apps",
      "https://affine.pro/download",
    ],
    [
      "Are these Apple Notes alternatives open source?",
      "Memos is. AFFiNE’s editor is too, but its server and some of the desktop app’s native code have separate licenses.",
      "AFFiNE’s license",
      "https://github.com/toeverything/AFFiNE/blob/v0.27.4/LICENSE",
    ],
    [
      "How can I export my Apple Notes?",
      "On a Mac, export one note at a time as PDF or Markdown.",
      "Import and export notes on Mac",
      "https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac",
    ],
    [
      "What is the best free Apple Notes alternative?",
      "AFFiNE for most people, because it runs on Windows, Linux and Android and opens Markdown notes. We used it only in a browser, and its free plan syncs three devices. Choose Memos for short notes on a server of your own.",
      "AFFiNE pricing",
      "https://affine.pro/pricing",
    ],
    [
      "Do I need a server for Memos?",
      "You need a computer to run it on. Your own is enough if you only use it there. The edition in our Store keeps notes on one Mac, with no server to look after. Its export button may not work there, so check that the file really arrived.",
      "Memos in our Store",
      "https://www.agent-native.com/apps/store/memos/",
    ],
  ],
  takeaway:
    "**Switch to Memos** if you want a private stream of notes on your own server and enjoy running one.\n\n**Switch to AFFiNE** if you use Windows or Android too, or your notes keep turning into projects.\n\n**Who should stay with Apple Notes?** Most people with an iPhone and a Mac. It’s free, it’s already there, and it scans, records and takes handwriting. We found nothing here that does all of that. If your only worry is being locked in, export your most important notes as Markdown a few times a year.",
  method:
    "We used Memos 26.11.3 on our own Mac and AFFiNE in a browser. We brought a zip of our own Markdown files into AFFiNE, but not notes saved from Apple Notes. We haven’t used Apple Notes for this page. We used Apple’s App Store description, its Mac import and export guide and reports from people who use Notes. Its pictures are Apple’s own.\n\nEach report is one person describing their own use. They were picked from Hacker News, Bluesky, Lemmy, Apple’s App Store, Linux app store reviews and a blog, so they show patterns, not what everyone thinks. Lists of bug reports are never scored, because people go there when something breaks. The reviews on Apple’s App Store cover the iPhone and iPad apps.\n\nThe exhibition in our pictures is a sample plan. The prints are real works by Katsushika Hokusai, from The Met’s Open Access collection.",
};
