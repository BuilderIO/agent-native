import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleSheets: OriginalGuide = {
  slug: "google-sheets",
  name: "Google Sheets",
  icon: "/store-preview/brands/google-sheets.png",
  window: {
    src: "/store-preview/guides/google-sheets/sheets-picture-1228.png",
    width: 2400,
    height: 1604,
    alt: "Google Sheets with a café’s weekly sales table and a column chart of items sold",
  },
  slides: [],
  plans: "You **don’t pay for Google Sheets at home**.",
  choices: [],
  guideLink: "Compare Google Sheets alternatives",
  studies: [
    {
      kind: "images",
      id: "gridcraft-formulas",
      heading: "Can I trust a price lookup?",
      body: "**GridCraft and Excel returned the same price with XLOOKUP** on a small list in their Mac apps.",
      images: [
        {
          label: "GridCraft, Mac app",
          src: "/store-preview/guides/gridcraft/formula-gridcraft.webp",
          alt: "An XLOOKUP formula in GridCraft finding the price of a monitor arm in a short list",
          width: 2000,
          height: 780,
        },
        {
          label: "Microsoft Excel",
          src: "/store-preview/guides/gridcraft/formula-excel.webp",
          alt: "The same XLOOKUP formula in Microsoft Excel, with the same answer",
          width: 2000,
          height: 780,
        },
      ],
      credit: [
        "Source: ",
        {
          text: "GridCraft’s list of functions",
          href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/function-parity.md",
        },
        ".",
      ],
    },
  ],
};
