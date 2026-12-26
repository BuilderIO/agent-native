import { clipSlide, memosExplore } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const appleNotesAlternatives: AlternativesGuide = {
  slug: "apple-notes",
  credits: [
    {
      text: "AFFiNE board and page pictures: The launch plan is made up, and the catalogue plan including the suppliers and prices is made up.",
    },
    {
      text: "Memos screenshots: Made-up notes in Memos 26.11.3 (first screenshot) and in the Agent-Native version of Memos (second screenshot).",
    },
  ],
  lead: "Apple Notes can hold a shopping list, a sketch and a scan of your receipt. Can **Memos** or **AFFiNE** take its place if you want to keep notes on your own server?",
  overview:
    "Memos gives you a stream of quick notes on a computer you control. AFFiNE lets you turn a page into a whiteboard. **Apple Notes is the one that scans paper and shares lists with family**, and it saves notes as Markdown only one at a time, so moving a big collection takes a while.",
  original: {
    intro:
      "Apple Notes is the notes app that comes with every Mac, iPhone and iPad.",
    slides: [
      {
        src: "/store-preview/guides/apple-notes/notes-checklist-photo.webp",
        width: 2032,
        height: 1072,
        alt: "Apple Notes on a Mac showing a checklist with two items ticked above a lighthouse photo",
      },
      {
        src: "/store-preview/guides/apple-notes/notes-tags-photo.webp",
        width: 2032,
        height: 1072,
        alt: "Apple Notes with #coast and #packing selected and two matching notes, Friday at the shore and Saturday picnic",
      },
    ],
    review: {
      intro:
        "Apple Notes keeps your notes in folders. You can also tag a note, link it to another one or lock it.",
      good: [
        "**You can search inside scans.** Look up a shop’s name to find a receipt you scanned into Apple Notes.",
        "**You can do more than type.** Scan paper, sketch by hand or record audio and get a transcript in a note.",
        "**Your family can help with a list.** Invite them to a note and they can add items and tick them off.",
      ],
      bad: [
        "**Exports go one note at a time.** On a Mac you can save a note as PDF or Markdown.",
        "**Watch for overlapping edits.** One person said their shopping list got mixed up when they and their wife edited it at the same time.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I love Apple Notes for being easy and “just works” within the Apple Ecosystem. Easy to share with family, notes updated across devices, etc.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44187587",
        },
        {
          kind: "bad",
          text: "I use it for sharing things like shopping lists with my wife. If I edit something while she's also editing, it gets mangled.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=41690522",
        },
      ],
      questions: [
        {
          q: "Can I try another app and still come back?",
          a: "Yes. Leave your old notes where they are while you try it. Apple’s guide says Notes can import a folder of Markdown files and keep its subfolders. Check that all your notes arrived before deleting any copies.",
          sources: [
            [
              "Apple’s guide",
              "https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    affine: {
      intro:
        "AFFiNE is a free workspace where a page can turn into a whiteboard and back again.",
      slides: [
        {
          src: "/store-preview/guides/tldraw/board-affine.webp",
          width: 1920,
          height: 959,
          alt: "A board called Spring launch plan in AFFiNE, with three colored notes, a checklist, a photo of an old bus and three boxes joined by arrows",
          caption: "The launch plan is made up.",
          credit: {
            text: "Photo: Pablo Garcia Saldaña, CC0",
            href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
          },
        },
        {
          src: "/store-preview/guides/notion/page-affine.webp",
          width: 1300,
          height: 959,
          alt: "A page called Spring catalogue plan in AFFiNE, with a checklist, a small price table and a photo of an old bus",
          caption:
            "We made up this catalogue plan, including the suppliers and prices.",
          credit: {
            text: "Photo: Pablo Garcia Saldaña, CC0",
            href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
          },
        },
      ],
      review: {
        intro:
          "AFFiNE pairs documents with a whiteboard: pages hold the details, and boards sketch how they fit together.",
        good: [
          "**AFFiNE runs on Windows, Linux and Android.** It also has Mac and iPhone apps.",
          "**A quick note can grow into a plan.** A line about a kitchen remodel can gain a table of quotes, then spread out on the board for drawing the room.",
        ],
        bad: [
          "**Sync takes setup.** The same notes appear on your phone and computer only after you sign in and turn on sync.",
          "**Photos and PDFs fill the free cloud plan.** Notes kept only on your computer have no limit. Free syncing holds 10 GB, takes no file over 10 MB and covers three devices, which one person can use up.",
        ],
        questions: [
          {
            q: "Can I bring my Apple Notes into AFFiNE?",
            a: "On a Mac, you can save notes as Markdown, one at a time. None of the 20 notes we tested passed. To pass, a note had to look right in AFFiNE, keep a small edit and look right back in Apple Notes. For one note, AFFiNE created no document at all. Try a few first, and keep the originals in Apple Notes.",
            sources: [
              [
                "Apple’s guide",
                "https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac",
              ],
              ["AFFiNE’s download page", "https://affine.pro/download"],
            ],
          },
          {
            q: "Can my family share a list in AFFiNE?",
            a: "Yes, once you’ve turned on AFFiNE’s cloud. Three people can share a workspace for free. Everyone will need an account. If they all use Apple devices, an Apple Notes invite is less fuss.",
            sources: [["AFFiNE’s pricing", "https://affine.pro/pricing"]],
          },
          {
            q: "Will AFFiNE work without the internet?",
            a: "Yes. The desktop app works offline without an account.",
            sources: [
              ["AFFiNE’s download page", "https://affine.pro/download"],
            ],
          },
        ],
      },
    },
    memos: {
      intro:
        "Memos is a free, private place for quick notes that reads like a personal feed.",
      slides: [
        clipSlide(memosExplore),
        {
          src: "/store-preview/guides/memos/memos-notes.png",
          alt: "Memos with one note, Balcony garden, first jobs, a checklist of three tasks and the tags garden and spring in the sidebar",
          caption: "Memos 26.11.3 with a made-up note.",
          width: 2880,
          height: 1800,
        },
        {
          src: "/store-preview/guides/memos/memos-search.webp",
          alt: "Memos inside Agent-Native filtered to “notebook”, showing matching stationery-shop notes with the term highlighted and tags in the sidebar",
          width: 1572,
          height: 1012,
        },
      ],
      review: {
        intro:
          "Memos is a stream of short notes. You can run it on your own computer and open it in a browser.",
        good: [
          "**Find related notes with a tag.** A tag such as #dinner on a recipe narrows search to that tag when you look for an ingredient.",
          "**Your notes are readable outside Memos.** Its export format stores each note as a Markdown file and keeps attachments separately.",
        ],
        bad: [
          "**Shared checklists are weak.** One Memos user reported that people they shared a checklist with couldn’t tick off items.",
          "**You’re the one who keeps it running.** Backups of the database and attachments matter before updates, and the export leaves out accounts and settings.",
        ],
        quotes: [
          {
            kind: "good",
            text: "It's the first note taking app I've went all in on that seems to make time a first-class feature.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43434536",
          },
          {
            kind: "good",
            text: "memos is FOSS, and I run it on my machine, without the need to trust you.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40926553",
          },
          {
            kind: "bad",
            text: "Recently discovered that other users on my memos instance can't edit notes I've shared to them. They can't even mark checkmarks in lists.",
            source: "GitHub, 2026",
            url: "https://github.com/usememos/memos/issues/5994",
          },
          {
            kind: "bad",
            text: "This makes it very hard to find my notes.",
            source: "GitHub, 2026",
            url: "https://github.com/usememos/memos/issues/6408",
          },
        ],
        questions: [
          {
            q: "Can I move my Apple Notes into Memos?",
            a: "Not directly. Memos’ import page asks for a ZIP file exported by Memos, and we found no way to import Apple Notes in its documentation. For a few notes, choose Edit > Copy as Markdown in Apple Notes on a Mac and paste the text into a new memo. Move photos and other attachments separately.",
            sources: [
              [
                "Memos documentation",
                "https://usememos.com/docs/usage/export-import",
              ],
            ],
          },
          {
            q: "Can I read my Memos notes on my phone?",
            a: "Yes, in its browser, as long as the phone can reach the computer Memos runs on. If that computer is at home and switched off, so are your notes. The Agent-Native version stays on one Mac, so it won’t reach your phone.",
            sources: [
              ["Memos documentation", "https://usememos.com/docs/usage/memos"],
              [
                "The app’s page",
                "https://www.agent-native.com/apps/store/memos/",
              ],
            ],
          },
          {
            q: "Are my notes in Memos private?",
            a: "It depends on who runs it. The person who runs a Memos server can read private notes on it.",
            sources: [
              ["Memos documentation", "https://usememos.com/docs/usage/spaces"],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you bring your Apple Notes with you?",
    table: {
      takeaway:
        "Export a few notes first, and keep the originals in Apple Notes until the copies check out.",
      columns: [
        "Notes (Markdown export)",
        "Back to Apple Notes",
        "What to expect",
      ],
      rows: [
        {
          app: "AFFiNE",
          cells: [
            { status: "partial", text: "One note at a time" },
            { status: "missing", text: "0 of 20 notes passed" },
            "None of the 20 notes we tested passed. To pass, a note had to look right in AFFiNE, keep a small edit and look right back in Apple Notes. For one note, AFFiNE created no document at all.",
          ],
        },
        {
          app: "Memos",
          cells: [
            { status: "unknown", text: "No direct import found" },
            { status: "unknown", text: "Not tried" },
            "Memos expects a ZIP file made by Memos. For a few Apple Notes, choose Edit > Copy as Markdown on a Mac and paste the text into a new memo. We haven’t tried this. Keep your own copies of attachments.",
          ],
        },
      ],
    },
    body: "**Keep your originals in Apple Notes.** Compare the text, lists and pictures in one or two copies before moving the rest.",
    evidence: {
      label: "Memos on export and import",
      href: "https://usememos.com/docs/usage/export-import",
    },
  },
  outside: [
    {
      id: "affine",
      name: "AFFiNE",
      icon: "affine.png",
      href: "https://affine.pro",
      action: "Visit AFFiNE",
    },
  ],
};
