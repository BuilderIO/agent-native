import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleSheets: OriginalGuide = {
  slug: "google-sheets",
  name: "Google Sheets",
  icon: "/store-preview/brands/google-sheets.png",
  slides: [],
  plans: "You don’t pay for Google Sheets at home.",
  choices: [],
  guideLink: "Compare Google Sheets alternatives",
  studies: [
    {
      kind: "images",
      id: "gridcraft-formulas",
      heading: "Will a price lookup give the same answer?",
      body: "**GridCraft for Mac and Excel found the same monitor arm price with XLOOKUP.** That example covers a small price list. It doesn’t establish that a whole Google Sheets workbook will transfer or that the web edition behaves identically.",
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
        "Sources: ",
        {
          text: "GridCraft’s list of functions",
          href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/function-parity.md",
        },
        " and ",
        {
          text: "the report on European numbers and dates",
          href: "https://github.com/storytold/gridcraft/issues/889",
        },
        ".",
      ],
    },
  ],
};
