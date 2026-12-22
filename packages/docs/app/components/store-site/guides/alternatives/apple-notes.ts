import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const appleNotesAlternatives: AlternativesGuide = {
  slug: "apple-notes",
  lead: "Apple Notes is already on your Mac and your phone, it costs nothing, and it’s better than most people give it credit for. That makes it hard to replace. The usual reasons to try are practical ones: a Windows or Android device joins the family, you want your notes kept somewhere you control, or the app has started to crash.",
  overview:
    "Memos is a private stream of quick notes that you host yourself and open in any browser that can reach it. AFFiNE is for notes that keep growing into plans, documents and drawings. **If everyone you share with uses Apple devices, neither is as effortless as Apple Notes.**",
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
        "Apple Notes keeps your notes in folders, with a plain page to type on. What you write turns up on your other Apple devices. Underneath that plain look there’s a scanner, a sketchpad, a voice recorder and a lock.",
      good: [
        "**You can find things you never typed.** Search reads your handwriting and the words inside photos and scans, so a snapped receipt turns up when you look for the shop’s name.",
        "**It takes whatever you throw at it.** Scan a form with your iPhone, sketch with a finger, or record a meeting and get a transcript you can search. Transcripts need a newer Mac and a supported language.",
        "**A shared list is one everybody can use.** Invite your family to a note and they can add to it and tick things off, not only read it.",
      ],
      bad: [
        "**One Windows or Android device spoils it.** From there you’re using a website, with no app to install. That’s a recurring reason people start looking.",
        "**Getting your notes out takes some work.** The app saves one note at a time, as PDF or Markdown. For everything at once, you can ask Apple for a copy of your iCloud data in many countries. We haven’t tried that route.",
        "**When it goes wrong, it can go badly.** Some people describe crashes in the middle of typing, and a few have lost notes. Save a copy of anything you couldn’t replace.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Switched to Notes and never looked back. Improvements have made it only better",
          source: "Bluesky, 2024",
          url: "https://bsky.app/profile/scottyn.bsky.social/post/3layo64w2p22c",
        },
        {
          kind: "bad",
          text: "I love Apple Notes but it has become almost unusably unstable.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/beyerstein.bsky.social/post/3n56smy52ns2g",
        },
        {
          kind: "good",
          text: "I love Apple Notes for being easy and “just works” within the Apple Ecosystem. Easy to share with family, notes updated across devices, etc.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44187587",
        },
        {
          kind: "bad",
          text: "today I went onto my notes app and found out that half of my notes have disappeared…",
          source: "App Store (iPhone and iPad), 2026",
          url: "https://apps.apple.com/gb/app/id1110145109?see-all=reviews",
        },
      ],
      questions: [
        {
          q: "What happens to locked notes if I leave Apple Notes?",
          a: "It depends on whether you can still open them. Unlock them before you export, because one person who exported in bulk got blank pages for the locked ones. If you’ve forgotten a password you made just for notes, Apple can’t get you back in.",
          sources: [
            [
              "Apple’s guide",
              "https://support.apple.com/guide/notes/lock-your-notes-not28c5f5468/mac",
            ],
            [
              "A Hacker News post",
              "https://news.ycombinator.com/item?id=43935482",
            ],
          ],
        },
        {
          q: "Can I try another app and still come back?",
          a: "Yes. Leave your old notes where they are while you try it. If you return, Apple Notes can import a whole folder of Markdown files and keep the folders inside it.",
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
        "Memos is a free, private place for quick notes that reads like a feed only you can see.",
      slides: [
        {
          src: "/store-preview/guides/apple-notes/notes-memos.webp",
          alt: "Memos with exhibition notes, Hokusai’s Great Wave and a checklist in its stream",
          caption: "Memos, exhibition notes with a checklist.",
        },
        {
          src: "/store-preview/guides/apple-notes/pictures-memos.webp",
          alt: "Memos with every attached picture shown together",
          caption: "Memos, every picture in one place.",
        },
        {
          src: "/store-preview/guides/apple-notes/list-memos.webp",
          alt: "Memos with a wall label and a table of prints",
          caption: "Memos, a wall label and a table.",
        },
        {
          src: "/store-preview/guides/apple-notes/search-memos.webp",
          alt: "Memos showing search results with the word highlighted",
          caption: "Memos, a search with the word highlighted.",
        },
      ],
      review: {
        intro:
          "Memos feels like posting to a social feed that only you follow. There’s one box at the top. You write, press Save, and the note joins the stream with the newest first. It has no titles or folders, and it opens in your browser from a computer you run yourself.",
        good: [
          "**Nothing to name, nothing to file.** Write the thought and you’re done. Put # in front of a word and it becomes a tag you can click later.",
          "**You can look back by day.** When you’ve forgotten the words but know it was the week of the trip, open the calendar and see what you wrote.",
          "**Leaving takes one button, if you run the server.** You get every note and picture in one zip, as text files that open without Memos. The button may not work in our Store edition, so check that the file arrived.",
        ],
        bad: [
          "**A shared shopping list doesn’t work.** Other people on your Memos can read the list and comment on it. Only the person who wrote it, or whoever runs the server, can tick off the milk.",
          "**You’re the one who keeps it running.** Updates and backups are yours to do. In the bug reports we read, updates that broke something came up most.",
          "**Long notes are refused at first.** A new Memos stops at about 8,000 characters, a few printed pages. Your text stays in the box, but it won’t save until you shorten it or raise the limit in settings.",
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
            a: "No, not in one go. Memos only imports files that Memos itself exported, so you’d copy each note over by hand. It’s easier to leave the old ones in Apple Notes and start fresh.",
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
            a: "It depends on who runs it. New notes start out visible only to you. But whoever looks after the server can read them, so if a friend hosts yours, treat it like a shared notebook.",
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
      slides: [
        {
          src: "/store-preview/guides/apple-notes/plan-affine.webp",
          alt: "AFFiNE with an exhibition plan titled Thirty-six Views of Mount Fuji and Hokusai’s Great Wave",
          caption: "AFFiNE, an exhibition plan with Hokusai’s Great Wave.",
        },
        {
          src: "/store-preview/guides/apple-notes/label-affine.webp",
          alt: "AFFiNE with Hokusai’s Red Fuji above its wall label",
          caption: "AFFiNE, a wall label under Red Fuji.",
        },
        {
          src: "/store-preview/guides/apple-notes/board-affine.webp",
          alt: "AFFiNE with the exhibition plan laid out on its whiteboard",
          caption: "AFFiNE, the same page on a whiteboard.",
        },
        {
          src: "/store-preview/guides/apple-notes/docs-affine.webp",
          alt: "AFFiNE’s list of all documents",
          caption: "AFFiNE, all documents.",
        },
      ],
      review: {
        intro:
          "AFFiNE is a tidy page with a whiteboard behind it. You write a normal note, press one button, and the same words sit on an endless board where you can draw, add sticky notes and pull arrows between things. It’s a bigger, busier app than Apple Notes.",
        good: [
          "**It goes where Apple Notes won’t.** There are apps for Windows, Linux and Android as well as Mac and iPhone. You can try it in a browser before making an account.",
          "**A quick note can grow into a plan.** Start with a line about a kitchen remodel, add a table of quotes, then spread it all out on the board and draw the room.",
          "**It takes a whole pile of notes at once.** AFFiNE opens a zip of Markdown files and keeps the pictures in it. That worked with our own files, but we haven’t tried notes saved from Apple Notes.",
        ],
        bad: [
          "**It’s a lot of app for a shopping list.** Boards, databases and collections all sit around your note. If you mostly jot, they’re in the way.",
          "**Your phone and computer don’t match until you set it up.** Notes stay on the device where you wrote them until you sign in and turn on sync. Apple Notes does that part for you.",
          "**Photos and PDFs fill the free cloud plan.** Notes kept only on your computer have no limit. Free syncing holds 10 GB, takes no file over 10 MB and covers three devices, which one person can use up.",
        ],
        quotes: [
          {
            kind: "good",
            text: "If you’ve ever wondered what it would be like to have Calendar, Notion and Miro on the same app, this might be exactly what you're looking for.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/bomberstudios.com/post/3lpetqo5qt22o",
          },
          {
            kind: "good",
            text: "…so far Affine seems to broadly do most of the Miro-y things I’m interested in.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/beewubs.bsky.social/post/3mx4f4als6k2n",
          },
          {
            kind: "bad",
            text: "I'm back to Notion after my brief test of AFFiNE. Not a huge fan of what seems like arbitrary limits on storage use? It's self host... It's storage I own. What?",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/nickdjm.ca/post/3lkyqyjixms26",
          },
          {
            kind: "bad",
            text: "…it also lacks basic quality of life features like formatting parts of a text in board mode, comments like miro, and scroll to zoom where you mouse is",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/techdesign.rocks/post/3mevh7sx4pk2v",
          },
        ],
        questions: [
          {
            q: "Can I bring my Apple Notes into AFFiNE?",
            a: "Yes, but the slow half is getting them out. You save each note from Apple Notes as Markdown, one at a time. Start with the notes you still open, and check the first few in AFFiNE before you do the rest.",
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
            a: "Yes, in the desktop app, even without an account. Don’t rely on the browser version for that. It keeps notes in the browser, and AFFiNE warns they may be cleared when space runs low.",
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
