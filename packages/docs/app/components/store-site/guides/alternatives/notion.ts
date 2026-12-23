import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const notionAlternatives: AlternativesGuide = {
  slug: "notion",
  lead: "Notion can turn a list of deadlines into a board for your team or a calendar for you. Can **AppFlowy** or **AFFiNE** do the same if you want to keep your notes on your own computer?",
  overview:
    "**AppFlowy comes closest to Notion for tables and calendars.** AFFiNE lets you spread the same notes out on a whiteboard. Both let you start without an account. Before you move a shared project, check who can edit it and what happens to the dates in your tables.",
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
        width: 1800,
        height: 1012,
      },
    ],
    review: {
      intro:
        "Notion is a set of blocks you stack into whatever you need. A paragraph, a photo, a checklist or a whole table are all pieces you can drag around. One page might be meeting notes, and the next a calendar your team plans from. Expect to spend some time arranging before it feels like yours.",
      good: [
        "**One table can suit everybody.** Notion’s guide shows how you can work from a board while a colleague uses a calendar. You’re both editing the same entries.",
        "**You choose who can edit a page.** Notion’s sharing settings let you invite a guest to comment on a draft or give a teammate permission to edit it.",
        "**Your tables can talk to each other.** Notion’s guide shows how to link tasks to a project and add up their hours or costs.",
      ],
      bad: [
        "**Deleting pages won’t reset a block limit.** If your workspace hits one, Notion says you can still edit or export what’s there, but you can’t keep adding new blocks.",
        "**Plan ahead for working offline.** Notion says free users need to download each page separately in the desktop or mobile app. That includes the pages nested inside it.",
      ],
      quotes: [
        {
          kind: "good",
          text: "The collaborative components feel really powerful.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43378851",
        },
        {
          kind: "bad",
          text: "Everything is in your face and navigation seems clunky when you organise things one under the other.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45214412",
        },
      ],
      questions: [
        {
          q: "How can I check my workspace’s block limit?",
          a: "Notion’s help page points to Settings, then Upgrade plan. If your workspace has a limit, check it before you move a large project in.",
          sources: [
            [
              "Notion’s help page",
              "https://www.notion.com/help/understanding-block-usage",
            ],
          ],
        },
        {
          q: "Which Notion export should I choose?",
          a: "Notion’s export menu offers HTML or Markdown with CSV files for databases. AFFiNE’s guide recommends HTML. For AppFlowy on your computer, choose Markdown and CSV, unzip the export and import the files separately.",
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
          a: "Only as copies. Notion’s desktop app can hold pages for working offline, but the originals stay on its servers. We kept our work on a Mac with AppFlowy. AFFiNE says its desktop app also works offline without an account.",
          sources: [
            [
              "Notion’s help page",
              "https://www.notion.com/help/use-pages-offline",
            ],
            [
              "Notion’s help page",
              "https://www.notion.com/help/data-residency",
            ],
            ["AFFiNE’s desktop app", "https://affine.pro/download"],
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
          caption:
            "AppFlowy keeps the checklist and the table beside the exhibition notes.",
        },
        {
          src: "/store-preview/guides/notion/grid-appflowy.webp",
          alt: "AppFlowy with eight Hokusai prints in a table, with colored tags for room and status",
          caption: "AppFlowy shows each print’s room and status in the table.",
        },
        {
          src: "/store-preview/guides/notion/board-appflowy.webp",
          alt: "AppFlowy with the same prints as cards, grouped by framed, at conservation and to frame",
          caption: "AppFlowy groups the same prints into columns by status.",
        },
        {
          src: "/store-preview/guides/notion/calendar-appflowy.webp",
          alt: "AppFlowy with exhibition tasks on a calendar for March 2027",
          caption: "AppFlowy puts dated tasks on the calendar.",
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
          "**One list can do several jobs.** In AppFlowy we turned a table of prints into a board grouped by status. Dated tasks can go on a calendar, too.",
          "**You can take your work out one page at a time.** AppFlowy offers PDF, web page and Markdown exports. AppFlowy saved the pictures alongside the Markdown file and exported tables as CSV.",
          "**You can link tables and write formulas.** AppFlowy describes both in its release notes. If you import a CSV file, you’ll need to set up the formulas again.",
        ],
        bad: [
          "**Check your deadlines.** Every date in our sample CSV files appeared a day early in AppFlowy on a Mac set to US Pacific time. Compare a few against your original table before moving the rest.",
          "**A whole workspace takes a cloud account.** AppFlowy’s guide sends you to its cloud to import a Notion workspace. Without an account, we could bring in individual Markdown and CSV files.",
          "**Adding teammates can cost more.** AppFlowy lists its free cloud plan for one person. With annual billing, Pro costs $12 per person a month, compared with $10 for Notion Plus.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Good for making plans, todo lists, orginize project and so on.",
            source: "Linux app store, 2024",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/io.appflowy.AppFlowy#616803",
          },
          {
            kind: "bad",
            text: "It used to work well, but after the most recent update it completely broke on my system, and doing a purge and reinstall did not solve the problem.",
            source: "Linux app store, 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/io.appflowy.AppFlowy#675981",
          },
        ],
        questions: [
          {
            q: "Can AppFlowy import my whole Notion workspace?",
            a: "AppFlowy’s guide says you can upload a Notion export to its cloud and get an email when the new workspace is ready. On a Mac without an account, we imported individual files. Pictures stored beside our sample Markdown pages didn’t appear.",
            sources: [
              [
                "AppFlowy’s guide",
                "https://docs.appflowy.io/docs/guides/import-from-notion",
              ],
            ],
          },
          {
            q: "Can my family or team use AppFlowy for free?",
            a: "AppFlowy lists its free cloud plan for one person. Its free self-hosted server allows up to three guests, but AppFlowy says that edition doesn’t connect to its desktop or phone apps.",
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
      slides: [],
      review: {
        intro:
          "AFFiNE lets you switch between a document and a whiteboard on the same page. If you use Notion for writing and Miro for planning, AFFiNE puts both jobs in one window.",
        good: [
          "**Planning and writing happen in one place.** Sketch the idea on the board, then flip back to the document, with nothing to copy across.",
          "**You can bring over databases.** AFFiNE’s guide recommends exporting from Notion as HTML. Check the result before you rely on it, especially if you use formulas or linked tables.",
          "**Three people can share for free.** AFFiNE’s pricing page lists room for three people in a free cloud workspace.",
        ],
        bad: [
          "**Its tables are simpler than Notion’s.** AFFiNE’s list of column types leaves out formulas and links between tables.",
          "**Keep a separate copy of important pages.** Clearing your browser’s data can erase work you’ve saved only there.",
          "**Check who can edit your pages.** AFFiNE’s cloud requires the Pro plan for permissions on individual pages.",
        ],
        questions: [
          {
            q: "Can AFFiNE import my Notion databases?",
            a: "Yes. AFFiNE’s guide recommends exporting your databases from Notion as HTML. Try one project first and check its dates, columns and links before moving the rest.",
            sources: [
              [
                "AFFiNE’s guide",
                "https://affine.pro/blog/import-your-data-from-notion-into-affine",
              ],
            ],
          },
          {
            q: "Can I use AFFiNE’s whiteboard on my phone?",
            a: "AFFiNE’s download page lists iPhone and Android apps for working on pages. For the full whiteboard, use a computer.",
            sources: [
              ["AFFiNE’s download page", "https://affine.pro/download"],
            ],
          },
          {
            q: "Is it free to run AFFiNE on my own server?",
            a: "AFFiNE’s guide allows up to ten people in a workspace on its free self-hosted plan. You’ll need to look after the server yourself.",
            sources: [
              [
                "AFFiNE’s guide",
                "https://docs.affine.pro/self-host-affine/features/basic-user-quota",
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
