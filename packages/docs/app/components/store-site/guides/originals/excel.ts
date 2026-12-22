import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const excel: OriginalGuide = {
  slug: "excel",
  name: "Microsoft Excel",
  icon: "/store-preview/brands/excel.png",
  window: {
    src: "/store-preview/guides/excel/excel-dashboard.webp",
    width: 1600,
    height: 1000,
    alt: "A sales dashboard with three charts and data bars open in Microsoft Excel",
  },
  slides: [
    {
      src: "/store-preview/guides/excel/dash-excel.webp",
      alt: "Microsoft’s Project Planner template open in Microsoft Excel",
      caption:
        "In **Excel**, the planner uses stripes to tell planned work from finished work, and every period number fits.",
      width: 1600,
      height: 1000,
    },
  ],
  plans:
    "Microsoft 365 Personal costs $9.99 a month, or $99.99 a year. Office Home 2024 is $179.99 once. Excel on the web is free with a Microsoft account. Checked December 2026.",
  choices: [
    [
      "LibreOffice Calc",
      "https://www.libreoffice.org/discover/calc/",
      "for a full free office suite that can run some Excel macros",
    ],
    [
      "GenOffice Sheets",
      "https://github.com/genspark-ai/genoffice",
      "for a free suite with an AI agent beside every document",
    ],
  ],
  guideLink: "Compare Excel alternatives",
  studies: [],
};
