import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const appleNotesAlternatives: AlternativesGuide = {
  slug: "apple-notes",
  lead: "Apple Notes can hold a shopping list, a sketch and a scan of your receipt. Can **Memos** or **AFFiNE** take its place if you want to keep notes on your own server?",
  overview:
    "Memos gives you a stream of quick notes on a computer you control. AFFiNE lets you turn a page into a whiteboard. **Keep Apple Notes if you scan paper or share lists with your family.**",
  original: {
    intro:
      "Apple Notes is the notes app that comes with every Mac, iPhone and iPad.",
    slides: [
      {
        src: "/store-preview/guides/apple-notes/official-apple-notes.webp",
        alt: "Apple Notes on an iPad with a camping trip plan, its checklist and a photo, next to a list of notes, folders and tags",
        caption:
          "Apple Notes on an iPad, a shared trip plan beside its folders and tags. This is the maker’s own picture.",
        source: "https://apps.apple.com/us/app/notes/id1110145109",
      },
      {
        src: "/store-preview/guides/apple-notes/handwriting-apple-notes.webp",
        alt: "Apple Notes on an iPad with a handwritten page about cinnamon rolls, a drawing and a row of pens and colors",
        caption:
          "Apple Notes on an iPad, a handwritten page with its drawing tools. This is the maker’s own picture.",
        source: "https://apps.apple.com/us/app/notes/id1110145109",
      },
      {
        src: "/store-preview/guides/apple-notes/tags-apple-notes.webp",
        alt: "Apple Notes on an iPad with nine notes that match the tags food and travel, and one about Tokyo open",
        caption:
          "Apple Notes on an iPad, notes narrowed down by two tags. This is the maker’s own picture.",
        source: "https://apps.apple.com/us/app/notes/id1110145109",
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
    memos: {
      intro:
        "Memos is a free, private place for quick notes that reads like a personal feed.",
      slides: [],
      review: {
        intro:
          "Memos is a stream of short notes. You can run it on your own computer and open it in a browser.",
        good: [
          "**Find related notes with a tag.** Add #dinner to a recipe, then search for an ingredient within that tag.",
          "**Your notes are readable outside Memos.** Its export format stores each note as a Markdown file and keeps attachments separately.",
        ],
        bad: [
          "**Keep shared lists in Apple Notes.** One Memos user reported that people they shared a checklist with couldn’t tick off items.",
          "**You’re the one who keeps it running.** Back up the database and attachments before you update Memos. The export leaves out accounts and settings.",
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
            a: "Memos’ guide explains how to restore its own backups. We couldn’t verify a way to import an Apple Notes export.",
            sources: [
              [
                "Memos documentation",
                "https://usememos.com/docs/usage/export-import",
              ],
            ],
          },
          {
            q: "Can I read my Memos notes on my phone?",
            a: "Yes, in its browser, as long as the phone can reach the computer Memos runs on. If that computer is at home and switched off, so are your notes. The edition in our Store stays on one Mac, so it won’t reach your phone.",
            sources: [
              ["Memos documentation", "https://usememos.com/docs/usage/memos"],
              [
                "The app’s Store page",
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
    affine: {
      intro:
        "AFFiNE is a free workspace where a page can turn into a whiteboard and back again.",
      slides: [],
      review: {
        intro:
          "AFFiNE combines documents and a whiteboard. Use a page for the details and the board to sketch how they fit together.",
        good: [
          "**AFFiNE runs on Windows, Linux and Android.** It also has Mac and iPhone apps.",
          "**A quick note can grow into a plan.** Start with a line about a kitchen remodel, add a table of quotes, then spread it all out on the board and draw the room.",
          "**Bring in several notes at once.** The desktop app lets you select several Markdown files together.",
        ],
        bad: [
          "**Sync takes setup.** To see the same notes on your phone and computer, sign in and turn on sync.",
          "**Photos and PDFs fill the free cloud plan.** Notes kept only on your computer have no limit. Free syncing holds 10 GB, takes no file over 10 MB and covers three devices, which one person can use up.",
        ],
        questions: [
          {
            q: "Can I bring my Apple Notes into AFFiNE?",
            a: "On a Mac, save a few notes as Markdown, one at a time. Open them in AFFiNE and compare the text and pictures with the originals before moving more.",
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
