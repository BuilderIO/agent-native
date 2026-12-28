import { appleNotesPerformance } from "../apple-notes-performance";
import {
  memosCapturePlatforms,
  memosFindNote,
  memosLookAfter,
  memosOrganizeByTag,
  memosShareList,
} from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const memos: AppGuide = {
  id: "memos",
  name: "Memos",
  path: "/apps/reviews/memos/",
  opensWithClip: true,
  quickTake:
    "Use **Memos** for quick personal notes. Keep shared checklists elsewhere if everyone needs to tick off items.",
  title: "Memos review: Can a private feed replace Apple Notes in 2027?",
  description:
    "Memos is a private stream of short notes with checklists, tables and tags, on a computer or server you run. See what moving Apple Notes over involves.",
  edition:
    "Reviewed December 2026 · Runs in a browser on a computer or server you manage",
  choice: "A free Apple Notes alternative for quick notes",
  reason:
    "Write short notes with checklists, pictures and several tags, and keep them on a machine you run.",
  slides: [],
  originalLead: "/store-preview/guides/apple-notes/notes-checklist-photo.webp",
  hideOriginalGallery: true,
  verdict: {
    intro:
      "Hosting **Memos** yourself puts you in control of your notes and makes you responsible for backups.",
    good: [
      "**Keep a recipe and its shopping list together.** A note can hold a checklist, a table and pictures.",
      "**Narrow a search with tags.** Add #dinner to a recipe, then search within that tag for an ingredient.",
      "**You can share a note for a limited time.** Make a link that stops working after a day, a week or a month. That’s handy for showing someone a note, but not for working on it together.",
      "**You can read the files outside Memos.** The export format stores notes as Markdown files and attachments separately.",
    ],
    bad: [
      "**Long notes need a setting change.** By default a memo stops at 8 KiB. An administrator can raise the limit.",
      "**Keep the family list in Apple Notes.** One Memos user reported that people they shared a checklist with couldn’t tick off items.",
      "**Choose a server you trust.** Its operator can read even notes marked private, and running your own means managing updates and backups.",
      "**No way in for Apple Notes archives.** Memos’ import page expects its own ZIP backup and rejected our Apple Notes Markdown files.",
    ],
  },
  headline: "How does Memos feel next to Apple Notes?",
  body: "**Apple Notes users can keep using tags, but there are no folders to choose from.** A recipe tagged #dinner and #vegetarian appears under both headings in the same stream.",
  result:
    "In Memos the tags sit in the sidebar, alongside a single stream of notes.",
  snag: "If you use folders to separate work from home, think about how you’d find those notes by tag instead.",
  comparison: "Features",
  tradeoff:
    "**Apple Notes is better for paper and handwriting.** It lets you scan a page and write directly in a note. We found no built-in scanner in Memos’ documentation.\n\nMemos opens a separate canvas for drawing. When we marked up an attached picture, Memos kept the original beside the marked-up copy.",
  performance: appleNotesPerformance.summary,
  compatibility: {
    heading: "Can I bring my Apple Notes into Memos?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Apple Notes archives stay in Apple Notes.** Memos takes its own ZIP backup.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Notes from Apple Notes",
          cells: [
            { status: "missing", text: "Doesn’t open them" },
            "**Paste the text one note at a time.** The importer expects a Memos ZIP file, so it rejected all ten Apple Notes Markdown files on Linux.",
          ],
        },
        {
          app: "Notes exported from Memos",
          cells: [
            { status: "partial", text: "Markdown and attachments" },
            "The export format stores notes as Markdown files and attachments separately. It leaves out accounts and settings, so **back up the database and attachments** before each update.",
          ],
        },
      ],
    },
    body: "**The Agent-Native version needs no setup**, but it keeps your notes on one Mac. Its export button may not work there.\n\nEven if a message says the export started, look for the ZIP file in your downloads before you rely on it. You can also use Copy Content for a note’s text, but save photos and other files separately.",
    evidence: {
      label: "What Memos can import and export",
      href: "https://usememos.com/docs/usage/export-import",
    },
  },
  takeaway:
    "**Switch to Memos if you want to organize short notes by tag on a computer you maintain yourself.** Stay with Apple Notes if you share lists with family, scan paper, write by hand or want notes on an iPhone with nothing to set up.",
  feedback:
    "Memos’ public list of bug reports is never scored, because people go there when something breaks.",
  original: "apple-notes",
  stories: [
    {
      kind: "story",
      id: "find-a-note",
      heading: "Can I find an old note quickly?",
      blocks: [
        {
          text: [
            "**A word or a tag is often enough.** Search highlights matching words, so you can tell similar notes apart without opening each one.",
          ],
        },
        {
          images: [
            {
              label: "Memos in Agent-Native",
              src: "/store-preview/guides/memos/memos-search.webp",
              alt: "Memos inside Agent-Native filtered to “notebook”, showing matching stationery-shop notes with the term highlighted and tags in the sidebar",
              width: 1572,
              height: 1012,
            },
          ],
        },
        {
          text: [
            "For a few short notes you look up occasionally, a stream works well. If you keep revising the same long documents, Apple Notes’ folders make it easier to return to them.",
          ],
        },
      ],
      clip: memosFindNote,
    },
    {
      kind: "story",
      id: "capture-and-platforms",
      heading: "Can I open the same notes on my phone and computer?",
      blocks: [
        {
          text: [
            "**The Agent-Native edition keeps your notes on one Mac.** If you run your own Memos server, you can open your notes in a browser on any phone or computer that can reach it.",
          ],
        },
        {
          text: [
            "You can paste screenshots, record audio (with transcription if an admin connects an AI service), or publish a note behind a public link. Users pair self-hosted Memos with ",
            {
              text: "Moe Memos",
              href: "https://github.com/mudkipme/MoeMemos",
            },
            " for offline phone access, or reach their server over a private VPN such as Tailscale or WireGuard.",
          ],
        },
        {
          text: [
            "Memos doesn’t save edits automatically, so you can lose changes if you forget to save. Scrolling through years of notes in one feed can also feel slow.",
          ],
        },
      ],
      clip: memosCapturePlatforms,
    },
    {
      kind: "story",
      id: "organize-by-tag",
      heading: "How well does Memos keep notes organized?",
      blocks: [
        {
          text: [
            "**Memos works well when a note belongs in more than one place.** A garden checklist can sit under both the project and the season. You only have one list to keep up to date.",
          ],
        },
        {
          images: [
            {
              label: "Memos",
              src: "/store-preview/guides/memos/memos-notes.png",
              alt: "Memos with one note, Balcony garden, first jobs, a checklist of three tasks and the tags garden and spring in the sidebar",
              width: 2880,
              height: 1800,
            },
            {
              label: "Apple Notes",
              src: "/store-preview/guides/apple-notes/notes-tags-photo.webp",
              alt: "Apple Notes with #coast and #packing selected and two matching notes, Friday at the shore and Saturday picnic",
              width: 2032,
              height: 1072,
            },
          ],
        },
        {
          text: [
            "Apple Notes lets you narrow a search with several tags too. If you also need separate folders for work and home, Apple Notes gives you both.",
          ],
        },
      ],
      clip: memosOrganizeByTag,
    },
    {
      kind: "story",
      id: "look-after-memos",
      heading: "How much work is it to run Memos?",
      blocks: [
        {
          text: [
            "**If you run Memos yourself, your phone can reach your notes only while the server is on.** Your own computer can do the job.",
          ],
        },
        {
          text: [
            "**Back up the database and attachments before updating.** A normal export leaves out accounts and settings.",
          ],
        },
        {
          text: [
            "One user couldn’t open Memos after missing a required version.",
          ],
        },
        {
          text: [
            "The Agent-Native version avoids the setup, but your notes stay on one Mac. An export can fail to arrive.",
          ],
        },
      ],
      clip: memosLookAfter,
    },
    {
      kind: "story",
      id: "share-a-list",
      heading: "Can I use Memos for a family checklist?",
      blocks: [
        {
          text: [
            "**Keep a shared packing list in Apple Notes.** Memos is fine for your own errands, but a family needs to see what someone else has already packed.",
          ],
        },
        {
          images: [
            {
              label: "Memos",
              src: "/store-preview/guides/memos/memos-share-v2.webp",
              alt: "Memos showing a Share this memo dialog over a fictional Weekend camping pack list checklist, with expiry choices Never, 1 day, 7 days and 30 days and a Create new link button",
              width: 1280,
              height: 800,
            },
          ],
        },
        {
          text: [
            "One Memos user said the people they shared a checklist with couldn’t tick off items. A link works better when your family only needs to read the list. You can set it to expire after a day, a week or a month.",
          ],
        },
      ],
      clip: memosShareList,
    },
  ],
  studies: {},
  questions: [
    [
      "Is Memos free?",
      "**Yes, all of it.** You only pay for a server if you decide to rent one.",
      "Memos pricing",
      "https://usememos.com/pricing",
    ],
    [
      "Does Memos work on my phone?",
      "**Yes, in the phone’s browser, as long as it can reach your server.** If that computer is off, your browser can’t reach your notes, though third-party apps such as Moe Memos work offline.",
      "Moe Memos, a phone app made by other people",
      "https://github.com/mudkipme/MoeMemos",
    ],
    [
      "Do I need a server for Memos?",
      "**Your own computer can run Memos.** Install it with Docker or start the program yourself.\n\nThe version you install here needs no setup but keeps your notes on one Mac. Check Downloads after exporting, because the ZIP file may never arrive.",
      "Memos in Apps & Mods",
      "https://www.agent-native.com/apps/store/memos/",
    ],
    [
      "Do Memos updates go smoothly?",
      "**Skipping a required release left one person unable to open Memos.**\n\nBack up the database and attachments before updating. The export alone leaves out accounts and settings.",
      "Memos’s upgrade guide",
      "https://usememos.com/docs/operations/upgrade",
    ],
    [
      "Can Memos scan paper or take handwriting?",
      "**For scanning and handwriting directly in a note, use Apple Notes.** In the Memos web app, we could reopen both a sketch and a marked-up picture for editing after signing in again.",
      "Drawings and attachments in Memos",
      "https://usememos.com/docs/usage/attachments",
    ],
    [
      "Can I add a missing tool to Memos?",
      "**Carry unfinished and Split headings are ready to use as mods.** Carry unfinished copies only the unchecked tasks from a note into a new linked memo, and Split headings turns one long note into linked memos per Markdown heading after showing a preview.",
      "What mods are",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "Apple Notes",
      love: "**Apple Notes keeps an iPhone, iPad and Mac in step and makes sharing simple.** One person says it “worked perfectly across devices”, and another calls sharing “dead simple unlike the other tools out there”.",
      miss: "**Simultaneous list edits and table bugs.** One person says a shared shopping list “gets mangled” when two people edit at once, and another reports table rows fading away on desktop.",
      quotes: [
        {
          text: "Apple Notes and Reminders did the job just fine and worked perfectly across devices",
          emphasis: "worked perfectly across devices",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49153266",
        },
        {
          text: "apple notes is legit good in the latest version, and sharing is dead simple unlike the other tools out there. and free yay",
          emphasis: "sharing is dead simple",
          source: "Bluesky, April 2023",
          href: "https://bsky.app/profile/andrewlombardi.com/post/3jualguqp6l24",
        },
        {
          text: "I use it for sharing things like shopping lists with my wife. If I edit something while she's also editing, it gets mangled.",
          emphasis: "it gets mangled",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41690522",
        },
        {
          text: "If you use tables, the last few rows start to fade away. This happens for every table used in every single note.",
          emphasis: "the last few rows start to fade away",
          source: "Bluesky, April 2024",
          href: "https://bsky.app/profile/luciusnite.com/post/3kq7km7inra2c",
        },
      ],
    },
    {
      name: "Memos",
      love: "**Memos puts time first and stays light to self-host.** One user says it’s the first notes app they’ve gone all in on that makes time a first-class feature, and another calls it “lovely for quick notes and thoughts”.",
      miss: "**Shared checklists, exports and finding older notes.** One person says others can’t tick off items on a shared checklist, another struggled to figure out exports, and a third finds old notes hard to locate in an infinite scroll.",
      quotes: [
        {
          text: "It's the first note taking app I've went all in on that seems to make time a first-class feature",
          emphasis: "make time a first-class feature",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43434536",
        },
        {
          text: "This is just personal twitter which is lovely for quick notes and thoughts.",
          emphasis: "lovely for quick notes and thoughts",
          source: "Bluesky, March 2025",
          href: "https://bsky.app/profile/vivianlobo.bsky.social/post/3ljwp7seebg26",
        },
        {
          text: "Last time I tried usememos I couldn't figure out how you can export the notes, which gave me a bad feeling",
          emphasis: "couldn't figure out how you can export the notes",
          source: "Lemmy, August 2025",
          href: "https://lemmy.world/comment/19115760",
        },
        {
          text: "Recently discovered that other users on my memos instance can't edit notes I've shared to them. They can't even mark checkmarks in lists",
          emphasis: "can't even mark checkmarks in lists",
          source: "GitHub, 2026",
          href: "https://github.com/usememos/memos/issues/5994",
        },
      ],
    },
  ],
  notes: {
    "same-notes-everywhere":
      "Apple Notes syncs across your Apple devices automatically once iCloud is on. Self-hosted Memos opens from any browser that can reach your server, while the Agent-Native version keeps notes on one Mac.",
    "format-text":
      "Both offer headings, bold text and lists. Memos has a formatting toolbar and shortcuts as well as Markdown.",
    "own-server": "",
    "shared-list":
      "One Memos user reported that people they shared a checklist with couldn’t tick off items.",
    scan: "Apple Notes scans with an iPhone or iPad. In Memos, you can add a photo.",
    "lock-note":
      "The person who runs a Memos server can read private notes on it.",
    handwriting:
      "Memos opens a separate canvas. Our sketch and the marks we added to a picture were still there after we signed in again.",
    "import-folder":
      "Apple Notes can import a folder of Markdown files. Memos’ importer expects its own backup format.",
    "save-all":
      "Apple documents how to export one note at a time. A Memos export stores notes as Markdown files with attachments in separate files.",
    "open-source": "",
    "record-audio":
      "Apple Notes also writes out what was said. Memos can too, if its admin connects an AI service.",
  },
  method: [
    [
      "The highlighted search results are from Agent-Native. On Linux, Memos rejected all ten published Markdown notes from Apple Notes because its importer expects a Memos ZIP file.",
    ],
    [
      "We confirmed two Apple Notes updates on Mac, but couldn’t tell whether Notes changed in five other months.",
    ],
    [
      "In Memos 26.11.3 on Linux, we drew a sketch and marked up an attached image in the browser. After signing in again in a fresh browser session, we could reopen both for editing with our strokes intact. We didn’t try a stylus or a mobile device. We also used Memos’ documentation, published code and user reports. We tried importing files into Apple Notes and made a sample checklist on a Mac. We also used ",
      {
        text: "Apple’s App Store description of Notes",
        href: "https://apps.apple.com/us/app/notes/id1110145109",
      },
      " and its Mac import and export guide.",
    ],
  ],
};
