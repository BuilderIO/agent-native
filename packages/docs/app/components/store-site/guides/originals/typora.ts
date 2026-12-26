import { typoraPerformance } from "../marktext-zettlr-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const typora: OriginalGuide = {
  slug: "typora",
  name: "Typora",
  icon: "/store-preview/brands/typora.png",
  plans:
    "Typora costs $14.99 once before tax, for one person on three devices. It’s free for 15 days. Checked December 2026.",
  performance: typoraPerformance,
  slides: [
    {
      src: "/store-preview/guides/typora/plan-typora.webp",
      alt: "Typora with an exhibition plan titled Thirty-six Views of Mount Fuji, Hokusai’s Great Wave and a checklist",
    },
    {
      src: "/store-preview/guides/typora/table-typora.webp",
      alt: "Typora with a table of eight Hokusai prints, their sizes, rooms and status",
    },
    {
      src: "/store-preview/guides/typora/label-typora.webp",
      alt: "Typora with Hokusai’s Red Fuji above its wall label and a numbered list of rooms",
    },
    {
      src: "/store-preview/guides/typora/official-typora.webp",
      alt: "Typora with matching files in the sidebar and the search word highlighted in the open document",
      source: "https://typora.io/presskit.zip",
    },
  ],
  choices: [
    {
      name: "Obsidian",
      href: "https://obsidian.md/",
      fit: "for linked notes, if open source doesn’t matter to you",
    },
  ],
  guideLink: "See Typora alternatives",
  studies: [
    {
      kind: "images",
      id: "zettlr-chapters-in-zettlr",
      heading: "Can you export several chapters as one document?",
      body: "**Zettlr lets you choose the chapters and their order.** Notes can stay in the same folder without appearing in the export. If you add or rename a chapter, update the list by hand. The request for this feature in Typora is still open.",
      images: [
        {
          label: "A chapter open in Preview in Zettlr 4.11.1 on Linux",
          src: "/store-preview/guides/zettlr/chapter-zettlr.webp",
          alt: "Zettlr in Preview with four chapters on the left and the open chapter’s table of contents on the right",
          width: 2880,
          height: 1800,
        },
      ],
      credit: [
        {
          text: "How to set up a project in Zettlr",
          href: "https://docs.zettlr.com/en/file-manager/projects.html",
        },
      ],
    },
  ],
};
