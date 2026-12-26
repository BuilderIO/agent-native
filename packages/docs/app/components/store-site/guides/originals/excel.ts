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
      caption: "This is Microsoft’s own Project Planner template.",
      width: 1600,
      height: 1000,
    },
  ],
  plans:
    "Microsoft 365 Personal costs $9.99 a month, or $99.99 a year. Excel on the web is free. Checked December 2026.",
  choices: [],
  guideLink: "Compare Excel alternatives",
  studies: [
    {
      kind: "images",
      id: "project-planner",
      heading: "Will your Excel workbook look the same?",
      body: "**Try your most designed workbook first.** We opened Microsoft’s own Project Planner template in LibreOffice Calc and GenOffice Sheets. Calc kept the colored bars that show how each task is going, but filled in the striped ones, as you can see in its review on this page. GenOffice Sheets kept the numbers and lost every bar. The box where you pick a period turned solid black.\n\n**A file that looks wrong on screen may still be fine underneath.** We edited 20 workbooks with GenOffice’s command-line tool, and most of the saved copies looked right in Excel. Open a copy in Excel before you decide the formatting is gone.",
      images: [
        {
          label: "GenOffice Sheets",
          src: "/store-preview/guides/excel/dash-genoffice.webp",
          alt: "The same file in GenOffice Sheets, with the task numbers but no bars, and a black box where the period should be",
          width: 1600,
          height: 1000,
        },
      ],
      credit: ["Workbook: Microsoft’s Project Planner template"],
    },
    {
      kind: "images",
      id: "sales-dashboard",
      heading: "Will your charts still be right?",
      body: "**Ordinary charts came through in GenOffice Sheets.** Compare the sales dashboard in Excel’s and GenOffice’s reviews on this page. It kept its bar, line and pie charts, and the shading behind the totals. Look at the last column, though. The small trend lines are flat, so you can’t see how each region changed over the year.\n\n**Less common charts need a closer look.** A Pareto chart stayed blank in both LibreOffice Calc and GenOffice Sheets, and a funnel chart came out slanted in Calc. GridCraft’s documentation says you can’t add error bars or set where an axis starts and ends.",
      images: [],
      credit: [
        "Sources: ",
        {
          text: "what GenOffice Sheets supports",
          href: "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
        },
        " and ",
        {
          text: "GridCraft’s chart documentation",
          href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/chart-parity.md",
        },
      ],
    },
    {
      kind: "images",
      id: "pivottable-totals",
      heading: "Can you still make a PivotTable?",
      body: "**Yes, and GridCraft’s Mac app matched Excel’s totals to the dollar.** We added up the same sales list by region and month in both. Excel grouped the dates into months for us. In GridCraft, you move the date to Columns and choose Group by Months yourself. The picture shows GridCraft’s web version, 0.20.0, which is the one Agent-Native installs.\n\n**Check the copy if it’s going back to Excel.** The PivotTable we saved in GridCraft’s Mac app opened there with the right numbers but without its dollar signs. LibreOffice Calc has PivotTables too, and refreshed one in our speed test. We haven’t tried them in GenOffice Sheets. Univer Sheets can make a one-time summary with a free mod.",
      pairs: true,
      images: [
        {
          label: "Microsoft Excel",
          src: "/store-preview/guides/gridcraft/pivot-excel.webp",
          alt: "A PivotTable in Excel adding up sales by region and month, with a grand total of $147,567",
          width: 2660,
          height: 1800,
        },
        {
          label: "GridCraft",
          src: "/store-preview/guides/gridcraft/pivot-gridcraft.webp?v=71e189e418",
          alt: "The same PivotTable in GridCraft’s web version, with the same grand total of $147,567",
          width: 1440,
          height: 900,
        },
      ],
      credit: ["The sales list is made up."],
    },
  ],
};
