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
    unique:
      "Notion lets **everyone work in the same place**. A page can hold a document, a database and a conversation about both, and you decide who sees it.",
    good: "Notion **asks very little of the people you invite**. They open a link and start typing. One Notion database can be a table for you and a calendar for someone else.",
    bad: "**Your work lives on Notion’s servers.** You can keep pages for offline use in the desktop and phone apps, but on the free plan you choose them one at a time. The free plan also stops you adding new blocks once you reach its limit, and Notion’s help pages don’t say what that limit is.",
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
  },
  apps: {
    appflowy: {
      intro:
        "AppFlowy is a free workspace with pages, tables, boards and calendars that can stay on your own computer.",
      unique:
        "AppFlowy is **the closest free app to Notion’s idea**. Pages and databases sit side by side, one table can also be a board or a calendar, and nothing has to leave your computer.",
      good: "With AppFlowy, **you can start with no account and no bill**. Bring in a table and AppFlowy turns repeated words into colored tags, and recognizes dates, numbers and checkboxes. Pages come back out as PDF, web page or Markdown.",
      bad: "**Check your dates after you move to AppFlowy.** In the tables we brought in, every date landed a day early on our Mac, which is set to US Pacific time. Pictures stored beside a Markdown page didn’t load. Lost or unsynced work came up most in the bug reports we read.",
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
    },
    affine: {
      intro:
        "AFFiNE is a free workspace where a page can turn into a whiteboard and back again.",
      unique:
        "In AFFiNE, **every page has a second side**. Press one button and your document sits on an endless board, with room for sticky notes, drawings and arrows around it. The full whiteboard is for a computer, not a phone.",
      good: "AFFiNE is **a pleasure to read and write in**, and it works straight away in a browser. Pictures, checklists and tables came across neatly when we brought in a document. AFFiNE has tables, boards and calendars for tracking work, too.",
      bad: "**Where AFFiNE saves your work matters more here.** In a browser it stays in that browser, and AFFiNE itself warns that it could be cleared when space runs low. Use the desktop app or turn on sync for anything you care about.",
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
