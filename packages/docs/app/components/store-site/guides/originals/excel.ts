import { excelTrial } from "../excel-performance";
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
      width: 1600,
      height: 1000,
    },
    {
      src: "/store-preview/guides/gridcraft/formula-excel.webp",
      alt: "XLOOKUP finds the $95 price of a monitor arm in Excel.",
      width: 2000,
      height: 780,
    },
  ],
  plans:
    "Microsoft 365 Personal costs $9.99 a month, or $99.99 a year. **Excel on the web is free.** Checked December 2026.",
  choices: [
    {
      name: "Google Sheets",
      href: "https://workspace.google.com/products/sheets/",
      fit: "for free shared spreadsheets online; it isn’t open source",
    },
    {
      name: "ONLYOFFICE Spreadsheet Editor",
      href: "https://www.onlyoffice.com/spreadsheet-editor.aspx",
      fit: "for a free, open-source spreadsheet that opens Excel files",
    },
    {
      name: "Excel for the web",
      href: "https://www.microsoft.com/en-us/microsoft-365/excel",
      fit: "for Microsoft’s own free browser version; it isn’t open source",
    },
  ],
  guideLink: "Compare Excel alternatives",
  performance: {
    summary: excelTrial.summary,
    scope: "All four apps ran on the same Mac with an M4 Max.",
    method: excelTrial.method,
    limits:
      "This was one very large workbook on one Mac, so smaller files may show little difference.",
    evidence: "Test details and measurements",
    shortLabels: {
      "Open a workbook with 120,000 rows": "Open",
      "Paste 10,000 rows": "Paste",
      "Save an Excel copy": "Save",
      "Recalculate after changing one rate": "Recalculate",
      "Filter to one region": "Filter",
      "Filter to one region (not graded)": "Filter (not graded)",
      "Sort by three columns": "Sort",
      "Refresh a PivotTable": "PivotTable",
      "Save the workbook": "Save",
    },
  },
  studies: [
    {
      kind: "images",
      id: "project-planner",
      heading: "Will your Excel workbook look the same?",
      body: "**Progress bars can change or disappear.** In Microsoft’s Project Planner, Calc kept the progress bars but filled in the striped ones.\n\nGenOffice Sheets kept the numbers but lost every bar, and the period selector turned black. Most copies saved with its command-line tool looked right in Excel.",
      images: [
        {
          label: "GenOffice Sheets",
          src: "/store-preview/guides/excel/dash-genoffice.webp",
          alt: "The same file in GenOffice Sheets, with the task numbers but no bars, and a black box where the period should be",
          width: 1600,
          height: 1000,
        },
      ],
      credit: ["Template: Microsoft"],
    },
    {
      kind: "images",
      id: "sales-dashboard",
      heading: "Will your charts still be right?",
      body: "**The dashboard kept its bar, line and pie charts in GenOffice Sheets.** The shading behind totals survived too, but the tiny trend lines went flat, hiding each region’s progress.\n\n**Less common charts need a closer look.** A Pareto chart stayed blank in Calc and GenOffice Sheets, and a funnel chart came out slanted in Calc.\n\nGridCraft says you can’t add error bars or set where an axis starts and ends.",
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
      body: "**GridCraft matched Excel’s sales totals by region and month on Mac.** The picture shows the web editor that Get installs.\n\nExcel grouped the dates automatically. In GridCraft, move the date to Columns and choose Group by Months.\n\nOur Mac PivotTable kept the numbers in Excel but **lost its dollar signs**.\n\nCalc refreshed our PivotTable. On December 22, GenOffice Sheets refused to refresh it because the 120,000-row workbook was too large to load in full.\n\nUniver’s free Quick pivot mod makes a one-time summary.",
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
    },
  ],
};
