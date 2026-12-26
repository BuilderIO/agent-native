import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const notion: OriginalGuide = {
  slug: "notion",
  name: "Notion",
  icon: "/store-preview/brands/notion.png",
  window: {
    src: "/store-preview/guides/notion/official-notion.webp",
    width: 1800,
    height: 1012,
    alt: "Notion with a marketing calendar and a campaign page open beside it",
  },
  plans:
    "Notion has a free plan. With annual billing, Plus costs $10 per person a month and Business costs $20. Checked December 2026.",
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
  ],
  guideLink: "See Notion alternatives",
  studies: [
    {
      kind: "images",
      id: "appflowy-moving-dates-and-pictures-to-appflowy",
      heading: "Did the deadlines and pictures make it across?",
      body: "**Check a dated row and a page with a picture before moving the rest.** Using Notion’s file layout in US Pacific time, a March 4 loan came into AppFlowy as March 3 and stayed a day early on export. Nearby image files stayed stuck on “Loading image…” until we supplied their full paths.",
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
      credit: [
        "We made these sample Markdown and CSV files ourselves using Notion’s file layout.",
      ],
    },
  ],
};
