import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const notionAlternatives: AlternativesGuide = {
  slug: "notion",
  lead: "Notion puts your notes, plans and databases in one place, and it’s hard to give up once your team lives there. People still look for a way out. Some want their notes on their own computer. Some are tired of waiting for pages to load. Some would rather not pay for every person.",
  overview:
    "AppFlowy is the closest free match, right down to its databases. AFFiNE is the more visual one, where any page can open up into a whiteboard. **Both let you start without an account. Neither makes working with a whole team as easy as Notion does.**",
  original: {
    intro:
      "Notion is a shared workspace where notes, plans and databases are all made from the same building blocks.",
    slides: [
      {
        src: "/store-preview/guides/notion/official-notion.webp",
        alt: "Notion with a marketing calendar and a campaign page open beside it",
        caption:
          "Notion, a campaign page open beside a shared calendar. This is the maker’s own picture.",
        source:
          "https://notion.notion.site/Media-Kit-205535b1d9c4440497a3d7a2ac096286",
      },
    ],
    review: {
      intro:
        "Notion is a set of blocks you stack into whatever you need. A paragraph, a photo, a checklist or a whole table are all pieces you can drag around. One page might be meeting notes, and the next a calendar your team plans from. Expect to spend some time arranging before it feels like yours.",
      good: [
        "**One table can suit everybody.** You can see a project as cards, a colleague can see it as a calendar, and both of you are editing the same thing.",
        "**It’s the easy one to share.** Send a link and anyone can read the page. To comment or edit, they need a free Notion account. Some who moved to other note apps come back to Notion when they need to work with others.",
        "**Your tables can talk to each other.** Link tasks to the project they belong to, then have Notion add up hours or costs across them.",
      ],
      bad: [
        "**A full free plan can’t be emptied.** Every paragraph, list item and table row counts toward a limit. Deleting old pages doesn’t give you any of it back, so the only way on is to pay.",
        "**You have to plan for losing your connection.** On the free plan you mark each page for offline use, subpages separately. Only the first 50 rows of a table come along.",
        "**The phone app draws the most complaints.** Slow pages come next, then AI prompts in places people used to just write. AppFlowy and AFFiNE have AI too, so switching won’t end that.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I love Notion for the infinite amount of workflows I can build with it…",
          source: "Bluesky, 2024",
          url: "https://bsky.app/profile/denisbondare.bsky.social/post/3lbcy6tdaxs2h",
        },
        {
          kind: "good",
          text: "Notion is so good to me, and it gets better every year. It's also easy & intuitive. And free.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/breadsticc.art/post/3macqh2gscc2s",
        },
        {
          kind: "bad",
          text: "Limiting our blocks now on the free plan, huh? Time to move on to another app, then.",
          source: "App Store (iPhone and iPad), 2026",
          url: "https://apps.apple.com/us/app/id1232780281?see-all=reviews",
        },
        {
          kind: "bad",
          text: "However, their decision to push numerous incredibly *intrusive* AI features on top of replacing essential UI components with AI toggles, have really left me with immense frustration.",
          source: "App Store (iPhone and iPad), 2026",
          url: "https://apps.apple.com/us/app/id1232780281?see-all=reviews",
        },
      ],
      questions: [
        {
          q: "What happens when I hit Notion’s free limit?",
          a: "You can still read, edit, move and export what’s there, but you can’t add more. Notion gives you a three-day grace period first. To see how close you are, open Settings, then Upgrade plan.",
          sources: [
            [
              "Notion’s help page",
              "https://www.notion.com/help/understanding-block-usage",
            ],
          ],
        },
        {
          q: "Can I take everything out of Notion at once?",
          a: "Yes. Settings has an option to export all workspace content, as web pages or as Markdown with your tables in CSV files. Choose web pages if you’re moving to AFFiNE. If you’re the only person in the workspace, turn on “Include private pages” first, or yours will be left out. Colleagues need to export their own private pages.",
          sources: [
            [
              "Notion’s help page",
              "https://www.notion.com/help/export-your-content",
            ],
            [
              "AFFiNE’s guide",
              "https://affine.pro/blog/import-your-data-from-notion-into-affine",
            ],
          ],
        },
        {
          q: "Can I keep my Notion pages on my own computer?",
          a: "Only as copies. Notion’s desktop app can hold pages for working offline, but the originals stay on its servers. AppFlowy and AFFiNE can both keep the real thing on your computer.",
          sources: [
            [
              "Notion’s help page",
              "https://www.notion.com/help/use-pages-offline",
            ],
            [
              "Notion’s help page",
              "https://www.notion.com/help/data-residency",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    appflowy: {
      intro:
        "AppFlowy is a free workspace with pages, tables, boards and calendars that can stay on your own computer.",
      slides: [
        {
          src: "/store-preview/guides/notion/plan-appflowy.webp",
          alt: "AppFlowy with part of Hokusai’s Great Wave, a checklist and a table of prints on one page",
          caption: "AppFlowy, a picture, a checklist and a table on one page.",
        },
        {
          src: "/store-preview/guides/notion/grid-appflowy.webp",
          alt: "AppFlowy with eight Hokusai prints in a table, with colored tags for room and status",
          caption: "AppFlowy, the prints as a table.",
        },
        {
          src: "/store-preview/guides/notion/board-appflowy.webp",
          alt: "AppFlowy with the same prints as cards, grouped by framed, at conservation and to frame",
          caption: "AppFlowy, the same table as a board.",
        },
        {
          src: "/store-preview/guides/notion/calendar-appflowy.webp",
          alt: "AppFlowy with exhibition tasks on a calendar for March 2027",
          caption: "AppFlowy, tasks on a calendar.",
        },
        {
          src: "/store-preview/guides/notion/print-appflowy.webp",
          alt: "AppFlowy with the exhibition plan’s title above Hokusai’s Great Wave",
          caption: "AppFlowy, the top of the exhibition plan.",
        },
        {
          src: "/store-preview/guides/notion/export-appflowy.webp",
          alt: "AppFlowy’s export menu with PDF, HTML, Markdown and Copy to clipboard",
          caption: "AppFlowy, saving a page as PDF, web page or Markdown.",
        },
      ],
      review: {
        intro:
          "AppFlowy will look familiar if you’ve used Notion: pages down the side, a clean sheet to write on, and tables that can turn into boards. The difference is how it starts. You open it, skip the sign-in, and everything you write stays on your computer until you choose otherwise.",
        good: [
          "**Your tables stay useful after the move.** Bring one in and AppFlowy recognizes the tags, numbers, checkboxes and links. Then you can look at the same rows as a board or a calendar.",
          "**You can take your work out, one page at a time.** Pages save as PDF, web pages or Markdown with their pictures, and tables as CSV files that any spreadsheet opens.",
          "**It’s catching up with Notion where it counts.** Tables can link to each other, and formulas arrived in September 2026. Tables you bring in as CSV files carry only the results, so you’d set your formulas up again.",
        ],
        bad: [
          "**Check your dates after moving.** Every date in the tables we brought in landed one day early on a Mac set to US Pacific time. If deadlines matter, compare a few before you delete anything in Notion.",
          "**Keep copies of important work.** Lost or unsynced work came up most in the bug reports we read. One person who ran their own server lost a whole document, before a fix in version 0.15.3.",
          "**An iPad gets the phone app, stretched.** People who like AppFlowy on a computer keep asking for a proper iPad layout.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I’ve seen a lot of big improvements to #AppFlowy over the past few months. If you haven’t tried it yet I highly recommend it. If you’re familiar with Notion you’ll be right at home.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/amayasnep.bsky.social/post/3lmlveglpyc2x",
          },
          {
            kind: "bad",
            text: "First attempt at leaving Notion for something open source and/or AI-free hasn't gone well, as AppFlowy doesn't have the features I need.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/zoy.merveilles.town.ap.brid.gy/post/3m2p432tmma32",
          },
          {
            kind: "bad",
            text: "The app really needs to be updated to work on the iPad. Currently it just emulates an iPhone version of the app.",
            source: "App Store (iPhone and iPad), 2025",
            url: "https://apps.apple.com/us/app/id6457261352?see-all=reviews",
          },
          {
            kind: "good",
            text: "I am in love with the Appflowy note taking app.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/casainho.bsky.social/post/3lgobanzj4s2i",
          },
        ],
        questions: [
          {
            q: "Can AppFlowy import my whole Notion workspace?",
            a: "Yes, but only through AppFlowy’s cloud. You upload Notion’s export there and get an email when it’s ready. Without an account, the app on your computer takes Markdown, text and CSV files instead, so a big workspace means a lot of files to bring in. Pictures stored beside a page, the way Notion exports them, didn’t load when we tried.",
            sources: [
              [
                "AppFlowy’s guide",
                "https://docs.appflowy.io/docs/guides/import-from-notion",
              ],
            ],
          },
          {
            q: "Can my family or team use AppFlowy for free?",
            a: "Barely. The free cloud plan is for one person. If you run its free server yourself, you can add up to three guests, but that server doesn’t work with the desktop or phone apps. For a real team you’d pay $12 a person each month, billed yearly.",
            sources: [
              ["AppFlowy’s pricing", "https://appflowy.com/pricing"],
              [
                "AppFlowy’s guide",
                "https://github.com/AppFlowy-IO/AppFlowy-SelfHost-Commercial",
              ],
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
          src: "/store-preview/guides/notion/plan-affine.webp",
          alt: "AFFiNE with an exhibition plan titled Thirty-six Views of Mount Fuji and Hokusai’s Great Wave",
          caption: "AFFiNE, the exhibition plan with Hokusai’s Great Wave.",
        },
        {
          src: "/store-preview/guides/notion/database-affine.webp",
          alt: "AFFiNE with eight Hokusai prints in a database, with colored tags for status and room",
          caption: "AFFiNE, the prints as a database.",
        },
        {
          src: "/store-preview/guides/notion/kanban-affine.webp",
          alt: "AFFiNE with the same prints as cards, grouped by framed, at conservation and to frame",
          caption: "AFFiNE, the same database as a board.",
        },
        {
          src: "/store-preview/guides/notion/board-affine.webp",
          alt: "AFFiNE with the exhibition plan laid out on its whiteboard",
          caption: "AFFiNE, the same page on a whiteboard.",
        },
        {
          src: "/store-preview/guides/notion/label-affine.webp",
          alt: "AFFiNE with Hokusai’s Red Fuji above its wall label",
          caption: "AFFiNE, a wall label under Red Fuji.",
        },
        {
          src: "/store-preview/guides/notion/docs-affine.webp",
          alt: "AFFiNE’s list of all documents",
          caption: "AFFiNE, all documents.",
        },
      ],
      review: {
        intro:
          "AFFiNE is a tidy page with a whiteboard behind it. You write a normal document, press one button, and the same words sit on an endless board where you can draw, add sticky notes and pull arrows between things. If you use Notion for writing and Miro for thinking, it puts both in one window.",
        good: [
          "**Planning and writing happen in one place.** Sketch the idea on the board, then flip back to the document, with nothing to copy across.",
          "**Your Notion tables arrive as tables.** Export from Notion as web pages, not Markdown, and AFFiNE rebuilds each one with its rows, tags, dates and checkboxes.",
          "**A small team pays very little.** Three people can share a workspace for free. Pro costs $6.75 a month in all, billed yearly, for up to ten people in a workspace.",
        ],
        bad: [
          "**Its tables are simpler than Notion’s.** You can’t link one table to another or write a formula. Imported formulas become plain values that no longer update.",
          "**Work made in a browser can disappear.** It stays in that browser until you turn on sync, and AFFiNE warns it may be cleared when space runs low. The desktop app is the safer place.",
          "**Your extra views need rebuilding.** Each imported table arrives in one plain view. If the same database appears on five Notion pages, expect five separate copies.",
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
            q: "Can AFFiNE import my Notion databases?",
            a: "Yes, if you pick HTML when you export from Notion. The Markdown route leaves databases behind. Statuses, people and links between tables turn into plain text, and dates lose their time of day, so bring one project across first and look it over.",
            sources: [
              [
                "AFFiNE’s guide",
                "https://affine.pro/blog/import-your-data-from-notion-into-affine",
              ],
            ],
          },
          {
            q: "Can I use AFFiNE’s whiteboard on my phone?",
            a: "Not fully. You can read and write pages in the iPhone and Android apps, but the full whiteboard is for a computer.",
            sources: [
              ["AFFiNE’s download page", "https://affine.pro/download"],
            ],
          },
          {
            q: "Is it free to run AFFiNE on my own server?",
            a: "Yes, for up to ten people in a workspace. You’ll be looking after the server yourself. One person who does says it’s built mostly with AFFiNE’s own hosting in mind.",
            sources: [
              [
                "AFFiNE’s guide",
                "https://docs.affine.pro/self-host-affine/features/basic-user-quota",
              ],
              [
                "A Hacker News post",
                "https://news.ycombinator.com/item?id=44955629",
              ],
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
