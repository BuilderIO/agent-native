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
  performance: {
    summary:
      "LibreOffice Calc led on recalculating, filtering and sorting. Excel saved the workbook and refreshed a PivotTable fastest. Sorting took nearly ten seconds in Excel and under three in both Calc and GridCraft for Mac.",
    scope:
      "Graded on recalculating, filtering, sorting, refreshing a PivotTable and saving one large workbook, in the Mac apps on one M4 Max. We timed Excel, LibreOffice Calc and GridCraft’s Mac app. Agent-Native installs GridCraft’s web version.",
    method:
      "Five jobs count toward the grade: recalculating, filtering, sorting, refreshing a PivotTable and saving. For each job we take the middle result of at least three runs and compare it with the fastest app’s. We skip jobs that take every app less than a second and give full credit to any app within a tenth of a second of the fastest, counting only the extra wait beyond that. We chose the rule about small differences after these runs. Without it, Excel would get a D and LibreOffice Calc a C. GridCraft would still get a D. We average the five ratios with a geometric mean, and the score is 100 divided by that. So a low score means slower than the fastest app here, not slow to use. We also timed starting each app and opening the workbook, but those times don’t count toward the grade, because each app opened at its own window size. For the other five jobs, all windows were the same size. Until December 23, the opening times did count. Leaving them out changed Excel’s score from 63.9 to 58.4, GridCraft’s from 34.3 to 29.0 and LibreOffice Calc’s from 75.7 to 77.0. No letter changed. Scripts gave every command: to Excel through AppleScript from another program, to LibreOffice Calc through a macro running inside it, and to GridCraft through its own control port. Each route has its own delay, so we timed a command that only selects a cell and subtracted it: 0.07 seconds for Excel, 0.05 for LibreOffice Calc and 0.04 for GridCraft. For saving, we subtracted the time until that command returned: 0.03 seconds for Excel and almost nothing for the other two. We also changed the rate by typing it. In every app, the median was within 12% of the script’s. We didn’t check the other jobs that way.",
    limits:
      "Every app was closed before it was timed starting up and opening the workbook. That job ends when the first screen of cells is complete and the app can answer a question about the last row. The PivotTable ends when the finished table is on screen. We used saved pictures for both, because Excel’s scrollbar and macOS notifications kept changing the screen after the work was done. The comparison ignores differences too faint to see, the strip where Excel’s scrollbar appears and the part of the screen where notifications appear. Recalculating, filtering and sorting end at the last change in the cells. Saving ends when the command has returned and the file has stopped changing. Starting and opening has four runs and the PivotTable three, all in the evening. The other jobs have five: four in the afternoon and one in the evening. Some times varied a lot. Excel recalculated in 0.48 seconds at best and 0.85 at worst. LibreOffice Calc gets its B by about two points, and no grade changes when we leave out any single round. We tested one very large workbook on one Mac, so smaller files may show little difference. Excel ran with AutoSave off and Adobe’s Acrobat add-in loaded, and we didn’t measure whether the add-in slows it down. We tested file compatibility with a newer LibreOffice, 26.8.4. We checked the front app before and after each step, not in between.",
    evidence: "Test details and measurements",
    shortLabels: {
      "Start the app and open a large workbook (not graded)":
        "Start and open (not graded)",
      "Recalculate after changing one rate": "Recalculate",
      "Filter to one region": "Filter",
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
