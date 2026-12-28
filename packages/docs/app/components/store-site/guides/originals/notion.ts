import { notionPerformance } from "../notion-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const notion: OriginalGuide = {
  slug: "notion",
  name: "Notion",
  icon: "/store-preview/brands/notion.png",
  window: {
    src: "/store-preview/guides/notion/release116-notion.png",
    width: 840,
    height: 912,
    alt: "Notion table showing the status of four trail maintenance tasks",
  },
  plans:
    "**Notion has a free plan.** With annual billing, Plus costs $10 per person a month and Business costs $20. Checked December 2026.",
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
  choices: [
    {
      name: "Obsidian",
      href: "https://obsidian.md/",
      fit: "for linked notes in Markdown files, if open source doesn’t matter to you",
    },
    {
      name: "Anytype",
      href: "https://anytype.io/",
      fit: "for notes and databases you can back up on your own server; free plan, source available but not under an open-source license",
    },
    {
      name: "Logseq",
      href: "https://logseq.com/",
      fit: "for free, open-source outline notes",
    },
  ],
  guideLink: "See Notion alternatives",
  performance: notionPerformance,
  studies: [
    {
      kind: "images",
      id: "appflowy-moving-dates-and-pictures-to-appflowy",
      heading: "What happens to dates and pictures?",
      body: "**AppFlowy read a March 4 loan as March 3 on US Pacific time, and kept that date on export.**\n\n**Pictures beside Markdown pages stayed on “Loading image…” until full file paths were supplied.**",
      images: [
        {
          label: "AppFlowy, dates a day early",
          src: "/store-preview/guides/notion/loans-appflowy.webp",
          alt: "AppFlowy with a table of loans. The Great Wave is due on March 3, and our file says March 4",
        },
        {
          label: "AppFlowy, a missing picture",
          src: "/store-preview/guides/notion/loading-appflowy.webp",
          alt: "AppFlowy with an imported page that says “Loading image…” where a print should be",
        },
      ],
    },
  ],
};
