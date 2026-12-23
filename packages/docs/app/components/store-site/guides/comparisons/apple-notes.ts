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
        note: "Apple Notes is on iPhone and iPad, not Android. Memos opens in a phone’s browser, and other people make phone apps for it.",
      },
      {
        id: "windows-linux",
        name: "Use it on Windows and Linux",
        values: ["partial", "verified", "verified"],
        sources: [
          "https://support.apple.com/guide/icloud/notes-on-icloudcom-overview-mm6704cac5/icloud",
          "https://github.com/usememos/memos",
          "https://affine.pro/download",
        ],
        note: "On these, Apple Notes works only in a browser, at iCloud.com.",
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
        values: ["missing", "verified", "verified"],
        sources: [
          "https://support.apple.com/guide/icloud/notes-on-icloudcom-overview-mm6704cac5/icloud",
          "https://usememos.com/docs",
          "https://docs.affine.pro/self-host-affine/features/basic-user-quota",
        ],
        note: "AFFiNE’s own server is free for up to ten people, under its own license.",
        tested: [1],
      },
      {
        id: "shared-list",
        name: "Tick off a shared list together",
        values: ["verified", "partial", "partial"],
        sources: [
          "https://support.apple.com/guide/notes/share-notes-and-collaborate-apd4e6e2c9a6/mac",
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
          "https://support.apple.com/en-us/108963",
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
          "https://support.apple.com/guide/notes/lock-your-notes-not28c5f5468/mac",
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
          "https://support.apple.com/guide/notes/record-and-transcribe-audio-apdb5106e334/mac",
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
        note: "Apple Notes and AFFiNE both open many Markdown files at once. Memos only accepts notes that came out of Memos.",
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
          "https://support.apple.com/guide/notes/add-and-remove-folders-apd558a85438/mac",
          "https://usememos.com/docs/usage/spaces",
          "https://github.com/toeverything/AFFiNE/blob/canary/packages/frontend/i18n/src/resources/en.json",
        ],
        note: "Memos has Spaces, which keep groups of notes apart, but no folders inside them.",
      },
      {
        id: "offline",
        name: "Work without the internet",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://support.apple.com/guide/notes/about-accounts-and-folders-notc3b2d538b/mac",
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
          "https://support.apple.com/guide/notes/add-links-apde615d29c2/mac",
          "https://usememos.com/docs/usage/memos",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
        ],
      },
      {
        id: "tags",
        name: "Tags",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.apple.com/guide/notes/use-tags-apdc88ed7f1d/mac",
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
        note: "Apple Notes also finds words in handwriting, scans and photos.",
        tested: [1],
      },
      {
        id: "checklists",
        name: "Checklists",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.apple.com/guide/notes/add-lists-apd93c815aa0/mac",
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
          "https://support.apple.com/guide/notes/add-a-table-apd0a136b9cc/mac",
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
          "https://support.apple.com/guide/notes/add-photos-pdfs-and-more-not95edd2813/mac",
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
      "Can I use Apple Notes on Windows or Android?",
      "Only in a browser, at iCloud.com. There you can write, search and share notes that are kept in iCloud. There’s no app.",
      "Notes on iCloud.com",
      "https://support.apple.com/guide/icloud/notes-on-icloudcom-overview-mm6704cac5/icloud",
    ],
    [
      "Can I export all my Apple Notes at once?",
      "Not from the Notes menu, which exports one note at a time as PDF or Markdown. You can ask Apple for a copy of your iCloud data, which includes notes. We haven’t tried it or checked the format.",
      "Asking Apple for a copy of your data",
      "https://support.apple.com/en-us/102208",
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
    "We used Memos 26.11.3 on our own Mac and AFFiNE in a browser. We brought a zip of our own Markdown files into AFFiNE, but not notes saved from Apple Notes. We haven’t used Apple Notes for this page, so what we say about it comes from Apple’s guides and the people who use it. Its pictures are Apple’s own.\n\nEach report is one person describing their own use. They were picked from Hacker News, Bluesky, Lemmy, Apple’s App Store, Linux app store reviews and a blog, so they show patterns, not what everyone thinks. Lists of bug reports are never scored, because people go there when something breaks. The reviews on Apple’s App Store cover the iPhone and iPad apps.\n\nThe exhibition in our pictures is a sample plan. The prints are real works by Katsushika Hokusai, from The Met’s Open Access collection.",
};
