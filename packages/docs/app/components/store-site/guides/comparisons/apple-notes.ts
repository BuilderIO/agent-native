import {
  appleNotesTrial,
  obsidianNotesTrial,
} from "../apple-notes-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const appleNotes: GuideData = {
  slug: "apple-notes",
  trial: appleNotesTrial,
  additionalTrials: [obsidianNotesTrial],
  grid: {
    apps: ["Apple Notes", "AFFiNE", "Memos"],
    rows: [
      {
        id: "search",
        name: "Search every note",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://affine.pro/download",
          "https://usememos.com/docs/usage/search-archive",
        ],
        note: "Apple Notes can search text in scanned documents.",
      },
      {
        id: "folders",
        name: "Sort notes into folders",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://github.com/toeverything/AFFiNE/blob/canary/packages/frontend/i18n/src/resources/en.json",
          "https://usememos.com/docs/usage/spaces",
        ],
        note: "Memos has Spaces, which keep groups of notes apart, but no folders inside them.",
      },
      {
        id: "same-notes-everywhere",
        name: "Same notes on your phone and computer",
        values: ["verified", "verified", "missing"],
        note: "Changes appear on your other devices by themselves once sync is on. AFFiNE's free cloud plan covers up to 3 login devices, and the Memos copy we offer keeps notes on one Mac.",
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/README.md",
          "https://github.com/BuilderIO/agent-native-desktop/blob/6ac2ceae04dee9a441ae0492efcfe989985a38af/apps/desktop/src/electron/localWeb/memos.ts#L34-L42",
        ],
      },
      {
        id: "format-text",
        name: "Format text",
        values: ["verified", "verified", "verified"],
        note: "All three have headings, bold text and lists. Memos has a formatting toolbar and shortcuts as well as Markdown.",
        sources: [
          "#scoring",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
          "https://usememos.com/docs/usage/writing-markdown",
        ],
        tested: [0],
      },
      {
        id: "pictures",
        name: "Pictures inside a note",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
          "https://usememos.com/docs/usage/attachments",
        ],
      },
      {
        id: "checklists",
        name: "Checklists",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
          "https://usememos.com/docs/usage/writing-markdown",
        ],
      },
      {
        id: "tables",
        name: "Tables",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
          "https://usememos.com/docs/usage/writing-markdown",
        ],
      },
      {
        id: "links",
        name: "Link one note to another",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
          "https://usememos.com/docs/usage/memos",
        ],
      },
      {
        id: "offline",
        name: "Work without the internet",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://www.howtogeek.com/780202/how-to-store-apple-notes-locally-on-your-device-not-on-icloud/",
          "https://affine.pro/download",
          "https://usememos.com/docs/usage/memos",
        ],
        note: "Apple Notes: Notes kept on the device stay available offline, and iCloud notes sync when you reconnect. Memos needs to reach the computer it runs on. Moe Memos, a phone app made by other people, works offline.",
      },
      {
        id: "tags",
        name: "Tags",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://docs.affine.pro/core-concepts/elements-of-affine/doc-info",
          "https://usememos.com/docs/usage/tags",
        ],
      },
      {
        id: "handwriting",
        name: "Write or draw by hand",
        values: ["verified", "partial", "partial"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://affine.pro/download",
          "https://usememos.com/docs/usage/attachments",
        ],
        tested: [2],
        note: "Memos opens a separate canvas for drawing and keeps the original picture when you mark up a copy. AFFiNE’s pens are on its whiteboard. In AFFiNE’s phone and tablet apps, drawing there is off until you turn it on under experimental features.",
      },
      {
        id: "record-audio",
        name: "Record sound in a note",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://docs.affine.pro/features/meeting-macos",
          "https://github.com/usememos/memos/pull/5801",
        ],
        note: "Apple Notes also writes out what was said. Memos can too, if its admin connects an AI service. AFFiNE records meetings, on a Mac only.",
      },
      {
        id: "scan",
        name: "Scan paper into a note",
        values: ["verified", "missing", "missing"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://affine.pro/download",
          "https://usememos.com/docs/usage/attachments",
        ],
        note: "Apple Notes scans with an iPhone or iPad. In the other two, you can add a photo.",
      },
      {
        id: "lock-note",
        name: "Lock a single note",
        values: ["verified", "missing", "missing"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://github.com/toeverything/AFFiNE/pull/14905",
          "https://usememos.com/docs/usage/spaces",
        ],
        note: "The person who runs a Memos server can read private notes on it. AFFiNE turned down a proposal to add password-locked blocks in May 2026.",
      },
      {
        id: "shared-list",
        name: "Tick off a shared list together",
        values: ["verified", "partial", "partial"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://affine.pro/pricing",
          "https://github.com/usememos/memos/issues/5994",
        ],
        note: "One Memos user reported that people they shared a checklist with couldn’t tick off items. AFFiNE needs its cloud or your own server.",
      },
      {
        id: "import-folder",
        name: "Bring in many notes at once",
        values: ["verified", "verified", "missing"],
        sources: [
          "https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/desktop/dialogs/import/index.tsx#L287-L288",
          "https://github.com/usememos/memos/blob/26.11.3/core/memoexport/reader.go#L125-L128",
        ],
        note: "Apple’s guide says Notes can import a folder of Markdown files. AFFiNE’s desktop app lets you select several Markdown files at once. Memos documents how to restore its own backups.",
      },
      {
        id: "save-all",
        name: "Save every note at once as ordinary files",
        values: ["partial", "partial", "verified"],
        sources: [
          "https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac",
          "https://github.com/toeverything/AFFiNE/blob/canary/packages/frontend/core/src/desktop/dialogs/setting/workspace-setting/storage/export.tsx",
          "https://github.com/usememos/memos/blob/26.11.3/docs/design/memos-export-format.md?plain=1#L30-L72",
        ],
        note: "Apple’s guide describes exporting one note at a time. The Memos export format uses Markdown files for notes and separate files for attachments. AFFiNE saves single pages as ordinary files. Its desktop app can back up a whole workspace, in a file of AFFiNE’s own.",
      },
      {
        id: "phone-apps",
        name: "iPhone and Android apps",
        values: ["partial", "verified", "missing"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://affine.pro/download",
          "https://github.com/mudkipme/MoeMemos",
        ],
        note: "Apple lists Notes for iPhone and iPad. Memos opens in a phone’s browser, and other people make phone apps for it.",
      },
      {
        id: "windows-linux",
        name: "Use it on Windows and Linux",
        values: ["partial", "verified", "verified"],
        sources: [
          "https://www.idownloadblog.com/2022/02/17/how-to-access-iphone-notes-on-windows-pc/",
          "https://affine.pro/download",
          "https://github.com/usememos/memos",
        ],
        note: "Apple Notes: No Windows or Linux app. Use Notes at iCloud.com in a browser; changes sync back to Apple devices.",
      },
      {
        id: "no-server",
        name: "Start with nothing to set up",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://affine.pro/download",
          "https://usememos.com/docs",
        ],
        note: "You run the full version of Memos yourself. The Agent-Native version keeps notes on one Mac.",
      },
      {
        id: "own-server",
        name: "Keep notes on your own server",
        values: ["missing", "partial", "missing"],
        sources: [
          "https://en.wikipedia.org/wiki/Apple_Notes",
          "https://docs.affine.pro/self-host-affine/features/basic-user-quota",
          "https://github.com/BuilderIO/agent-native-desktop/blob/6ac2ceae04dee9a441ae0492efcfe989985a38af/apps/desktop/src/electron/localWeb/memos.ts#L33-L42",
        ],
        note: "The full version of Memos runs on your own server. The Agent-Native version keeps notes on one Mac. AFFiNE’s server is a separate edition you install yourself. It’s free for up to ten people. Apple Notes: No server of your own to run. Notes live on the device or in Apple’s iCloud.",
      },
      {
        id: "open-source",
        name: "Open source",
        values: ["missing", "partial", "verified"],
        sources: [
          "https://apps.apple.com/us/app/notes/id1110145109",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/LICENSE",
          "https://github.com/usememos/memos",
        ],
        note: "AFFiNE’s editor is open source. Its server and some of the desktop app’s native code have separate licenses.",
      },
    ],
  },
  gridIntro:
    "Memos organizes short notes with tags. **Apple Notes can scan paper straight into a note**, while AFFiNE gives you space to sketch beside your writing.",
  feedback: [
    {
      name: "Apple Notes",
      love: "**Apple Notes keeps an iPhone, iPad and Mac in step.** One person says it “worked perfectly across devices”.",
      miss: "**Editing a shared list at the same time.** One person says theirs “gets mangled” when two of them do it.",
      quotes: [
        {
          text: "Apple Notes and Reminders did the job just fine and worked perfectly across devices",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49153266",
          emphasis: "worked perfectly across devices",
        },
        {
          text: "I use it for sharing things like shopping lists with my wife. If I edit something while she's also editing, it gets mangled.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41690522",
          emphasis: "it gets mangled",
        },
      ],
    },
    { name: "AFFiNE" },
    {
      name: "Memos",
      love: "**Memos is built around time.** One person says it’s the first notes app they’ve gone all in on that puts time front and center.",
      miss: "**Shared checklists and an easier way to find notes.** One person says others can’t tick off items on a list they’ve shared. Another finds old notes hard to find in one long scroll.",
      quotes: [
        {
          text: "I've been using https://www.usememos.com/ as of late, so the concept resonates with me. It's the first note taking app I've went all in on that seems to make time a first-class feature",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43434536",
          emphasis: "make time a first-class feature",
        },
        {
          text: "Recently discovered that other users on my memos instance can't edit notes I've shared to them. They can't even mark checkmarks in lists",
          source: "GitHub, 2026",
          href: "https://github.com/usememos/memos/issues/5994",
          emphasis: "can't even mark checkmarks in lists",
        },
        {
          text: "I dont have a full list of all my notes... only large cards on an infinite scroll. This makes it very hard to find my notes",
          source: "GitHub, 2026",
          href: "https://github.com/usememos/memos/issues/6408",
          emphasis: "very hard to find my notes",
        },
      ],
    },
  ],
  questions: [
    [
      "Will my notes still be on my phone?",
      "**With AFFiNE, yes**, in its iPhone and Android apps once you sign in (they focus on capturing and reviewing notes, while desktop does more). Memos opens in a phone’s browser only when the phone can reach the computer running it.",
      "AFFiNE’s apps",
      "https://affine.pro/download",
    ],
    [
      "Are these Apple Notes alternatives open source?",
      "**Memos is open source**, and AFFiNE’s editor is too. AFFiNE’s server and some native desktop code use separate licenses.",
      "AFFiNE’s license",
      "https://github.com/toeverything/AFFiNE/blob/v0.27.4/LICENSE",
    ],
    [
      "How can I export my Apple Notes?",
      "**One note at a time** on a Mac, as PDF or Markdown.",
      "Import and export notes on Mac",
      "https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac",
    ],
    [
      "What is the best free Apple Notes alternative?",
      "**Try AFFiNE if you need the same notes on several devices.** Its free plan syncs three devices, while Memos suits quick notes on a server of your own.",
      "AFFiNE pricing",
      "https://affine.pro/pricing",
    ],
    [
      "Do I need a server for Memos?",
      "**You can run Memos on your own computer.** The version Get installs works on one Mac without a server to manage.\n\nCheck Downloads after exporting because the ZIP file may not arrive.",
      "Memos in Apps & Mods",
      "https://www.agent-native.com/apps/store/memos/",
    ],
  ],
  takeaway:
    "**Choose Memos for short notes organized with tags** on a server you control, or **choose AFFiNE** for a whiteboard alongside notes and Windows or Android apps.\n\n**Keep Apple Notes for shared family lists, scanning, recording and handwriting.** If you’re worried about moving later, export important notes as Markdown a few times a year.",
  method:
    "We confirmed two Apple Notes updates on Mac, but couldn’t tell whether Notes changed in five other months.\n\nAFFiNE’s Development grade fell from C to D after we excluded previews, mobile updates and version numbers without release notes.\n\nIn Memos 26.11.3 on Linux, we drew a sketch and marked up an attached image in the browser. After signing in again in a fresh browser session, we could reopen both for editing with our strokes intact. We didn’t try a stylus or a mobile device. We also used Memos’ documentation, published code and user reports. Its picture shows our own made-up note in version 26.11.3. We made the AFFiNE board and page in the pictures ourselves, in version 0.27.4 on a Mac; AFFiNE’s other features, phone-app scope, plans and licenses come from its documentation, download and pricing pages, and public code.\n\nOn a Mac, we imported Markdown articles published by other people under open licences into Apple Notes. We exported each note as Markdown. For the 19 notes that opened in AFFiNE 0.27.4’s desktop app, we changed the first heading and tried to import the edited Markdown back into Apple Notes 4.13.\n\nNone of the 20 notes we tested passed. To pass, a note had to look right in AFFiNE, keep a small edit and look right back in Apple Notes. For one note, AFFiNE created no document at all. The other 19 didn’t look right in AFFiNE before we edited them. For example, words ran together in some notes.\n\nTwo of the 22 articles we tried didn’t show up in Apple Notes within five minutes. We replaced them with spare articles we’d picked in advance. AFFiNE hadn’t opened any article at that point. We left out articles with a settings block at the top, a line starting with ::: right under a table, or a list number above 99999, because we suspected these could stop Apple Notes from importing them.\n\nThe title appeared twice in all 19 notes in AFFiNE and in all 18 returns we could inspect. We ignored repeated titles when deciding whether a note passed. For one note, no new copy appeared in Apple Notes within five minutes. AI models ran the test and judged its pictures, two of them separately for each note. For 19 notes, one of those two came from the same model family as the model that ran the test, at a different setting.\n\nWe used Apple’s App Store description, its Mac import and export guide and reports from people who use Notes. We made the checklist, tagged notes, and made a heading, bold text and a bulleted list in Apple Notes 4.13 on a Mac.\n\nEach report is one person describing their own use. Each app’s user feedback sources are listed with its reports. Lists of bug reports are never scored, because people go there when something breaks.",
};
