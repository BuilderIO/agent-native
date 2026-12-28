import { affineBoard, appflowyCrew, clipSlide } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const notionAlternatives: AlternativesGuide = {
  slug: "notion",
  lead: "**A free app can link orders to products just like Notion.** Can you bring over the workspace your team already built?",
  quickTake:
    "Choose **AppFlowy** for a personal workspace on your own computer. Use **AFFiNE** when boards belong beside notes. Keep **Notion** for shared permissions and comments.",
  overview:
    "AppFlowy keeps tables, boards and calendars on your own computer, while AFFiNE pairs every page with a whiteboard. Moving an existing Notion workspace takes care, because **neither app brought pages over and back intact**.",
  original: {
    intro:
      "Notion is a shared workspace where **notes, plans and databases are all made from the same building blocks**. Free Notion workspaces have a block limit, even if you work alone. Once you reach it, deleting blocks won’t make room for new ones.",
    slides: [
      {
        src: "/store-preview/guides/notion/official-notion.webp",
        alt: "Notion with a marketing calendar and a campaign page open beside it",
        source:
          "https://notion.notion.site/Media-Kit-205535b1d9c4440497a3d7a2ac096286",
        width: 1800,
        height: 1012,
      },
    ],
    review: {
      intro:
        "Notion is a set of blocks you stack into whatever you need. Expect to spend some time arranging before it feels like yours.",
      good: [
        "**One table can suit everybody.** Notion says you can work from a board while a colleague uses a calendar on the same entries.",
        "**You choose who can edit a page.** Notion says you can invite a guest to comment on a draft or give a teammate edit access.",
        "**Your tables can talk to each other.** Notion says you can link tasks to a project and total their hours or costs.",
      ],
      bad: [
        "**Plan ahead for working offline.** Notion says free users must download each page and its subpages separately in the desktop or phone app.",
        "**Your originals stay on Notion’s servers.** You need an account to start, and files saved on your computer are copies rather than your main workspace.",
      ],
      quotes: [
        {
          kind: "good",
          text: "The collaborative components feel really powerful.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43378851",
          emphasis: "collaborative components feel really powerful",
        },
        {
          kind: "bad",
          text: "Everything is in your face and navigation seems clunky when you organise things one under the other.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45214412",
          emphasis: "navigation seems clunky",
        },
      ],
      questions: [
        {
          q: "Which Notion export should I choose?",
          a: "**Choose Markdown and CSV for AppFlowy on your computer.** Unzip the export and import each file separately.\n\nAFFiNE recommends HTML, but pages can lose headings and bullet lists with it.",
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
          a: "**Only as copies.** Notion’s desktop app can hold pages offline, but the originals stay on its servers.\n\nAppFlowy keeps work on your computer, and AFFiNE says its desktop app works offline without an account.",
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
        "AppFlowy is a free workspace with **pages, tables, boards and calendars that can stay on your own computer**.",
      slides: [
        clipSlide(appflowyCrew),
        {
          src: "/store-preview/guides/notion/plan-appflowy.webp",
          alt: "AppFlowy with part of Hokusai’s Great Wave, a checklist and a table of prints on one page",
        },
        {
          src: "/store-preview/guides/notion/grid-appflowy.webp",
          alt: "AppFlowy with eight Hokusai prints in a table, with colored tags for room and status",
        },
        {
          src: "/store-preview/guides/notion/board-appflowy.webp",
          alt: "AppFlowy with the same prints as cards, grouped by framed, at conservation and to frame",
        },
        {
          src: "/store-preview/guides/notion/calendar-appflowy.webp",
          alt: "AppFlowy with exhibition tasks on a calendar for March 2027",
        },
        {
          src: "/store-preview/guides/notion/print-appflowy.webp",
          alt: "AppFlowy with the exhibition plan’s title above Hokusai’s Great Wave",
        },
        {
          src: "/store-preview/guides/notion/export-appflowy.webp",
          alt: "AppFlowy’s export menu with PDF, HTML, Markdown and Copy to clipboard",
        },
      ],
      review: {
        intro:
          "AppFlowy differs from Notion in where the work lives. It stays on your computer, with no sign-in needed to start.",
        good: [
          "**One list can do several jobs.** In AppFlowy, a table can switch to a board grouped by status or a calendar for dated tasks.",
          "**You can take your work out one page at a time.** Export pages as PDF, HTML or Markdown with their pictures alongside, and tables as CSV.",
          "**You can link tables and write formulas.** When we renamed a product, its linked order showed the new name right away. You’ll need to rebuild formulas after importing a CSV.",
        ],
        bad: [
          "**Pages lost their formatting on the way back to Notion.** All 12 of our pages kept their edits, but headings, quotes and tables turned into plain text with visible formatting marks.",
          "**Imported CSV dates can shift a day early.** Every date in our CSV files landed a day early on US Pacific time.",
          "**A whole workspace takes a cloud account.** AppFlowy uses its cloud to import a full Notion workspace; without an account, you import individual Markdown and CSV files.",
          "**Adding teammates can cost more.** AppFlowy’s free cloud plan is for one person, and Pro costs $12 per person a month billed yearly, versus $10 for Notion Plus.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Good for making plans, todo lists, orginize project and so on.",
            source: "Linux app store, 2024",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/io.appflowy.AppFlowy#616803",
            emphasis: "Good for making plans",
          },
          {
            kind: "bad",
            text: "It used to work well, but after the most recent update it completely broke on my system, and doing a purge and reinstall did not solve the problem.",
            source: "Linux app store, 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/io.appflowy.AppFlowy#675981",
            emphasis: "it completely broke on my system",
          },
        ],
        questions: [
          {
            q: "Can AppFlowy import my whole Notion workspace?",
            a: "**AppFlowy offers whole-workspace import through its cloud**, with an email when it’s ready. Without an account you import files one by one, and pictures beside Markdown pages may need full paths.",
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
        "AFFiNE is a free workspace where **a page can turn into a whiteboard and back again**.",
      slides: [
        clipSlide(affineBoard),
        {
          src: "/store-preview/guides/tldraw/board-affine.webp",
          width: 1920,
          height: 959,
          alt: "A board called Spring launch plan in AFFiNE, with three colored notes, a checklist, a photo of an old bus and three boxes joined by arrows",
        },
        {
          src: "/store-preview/guides/notion/page-affine.webp",
          width: 1300,
          height: 959,
          alt: "A page called Spring catalogue plan in AFFiNE, with a checklist, a small price table and a photo of an old bus",
        },
      ],
      review: {
        intro:
          "AFFiNE lets you switch between a document and a whiteboard on the same page. If you use Notion for writing and Miro for planning, AFFiNE puts both jobs in one window.",
        good: [
          "**Planning and writing happen in one place.** Sketch the idea on the board, then flip back to the document, with nothing to copy across.",
          "**Three people can share for free.** AFFiNE’s free cloud workspace holds up to three people.",
        ],
        bad: [
          "**Expect to reformat pages in both apps.** AFFiNE’s experimental Notion import turned headings, bullet lists and quotes into plain text, and none of our 22 pages looked right back in Notion.",
          "**Its tables are simpler than Notion’s.** AFFiNE leaves out formulas and links between tables.",
          "**Work saved only in the browser is erased when you clear browser data.** Keep a separate copy of important pages.",
          "**Page-level permissions in AFFiNE’s cloud require Pro.**",
        ],
        questions: [
          {
            q: "Can AFFiNE import my Notion databases?",
            a: "**AFFiNE’s experimental HTML import dropped all three of our Notion databases**, even though the exported file contained the tables.",
            sources: [
              [
                "AFFiNE’s guide",
                "https://affine.pro/blog/import-your-data-from-notion-into-affine",
              ],
            ],
          },
          {
            q: "Can I use AFFiNE’s whiteboard on my phone?",
            a: "AFFiNE has iPhone and Android apps for working on pages. For the full whiteboard, use a computer.",
            sources: [
              ["AFFiNE’s download page", "https://affine.pro/download"],
            ],
          },
          {
            q: "Is it free to run AFFiNE on my own server?",
            a: "Yes, for up to ten people on its free self-hosted plan. You’ll need to look after the server yourself.",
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
  compatibility: {
    heading: "Can I move a Notion workspace?",
    table: {
      takeaway:
        "Move one page or project at a time, and **keep the original in Notion until the copy checks out**.",
      columns: [
        "Notion pages / workspace",
        "Back into Notion",
        "What to expect",
      ],
      rows: [
        {
          app: "AppFlowy",
          cells: [
            {
              status: "partial",
              text: "Individual files, no account",
            },
            { status: "missing", text: "0 of 12 pages looked right" },
            "Imported dates can **land a day early in AppFlowy (US Pacific time)**. Pictures beside Markdown pages may not appear.",
          ],
        },
        {
          app: "AFFiNE",
          cells: [
            {
              status: "partial",
              text: "Text opened, layout and databases lost",
            },
            { status: "missing", text: "0 of 22 pages looked right" },
            "**Databases can go missing on import** (all three of our pages with one lost theirs, even though the tables were in the file). AFFiNE marks its Notion import as experimental.",
          ],
        },
      ],
      caption:
        "The two apps got different Notion export formats, so don’t compare their counts directly. Compatibility grades come from a separate check of opening ten published Markdown files in each app.",
    },
    body: "**Compare each moved page, especially its dates, with the original** before you delete anything.",
    evidence: {
      label: "Notion’s export formats",
      href: "https://www.notion.com/help/export-your-content",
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
