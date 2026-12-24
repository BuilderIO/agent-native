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
        "In **Excel**, the planner uses stripes to tell planned work from finished work.",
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
      "**LibreOffice Calc has the best speed score.** It was fastest at recalculating, filtering and sorting. Excel was fastest at saving the workbook and refreshing a PivotTable. The biggest difference in seconds was sorting by three columns: 2.6 in LibreOffice Calc, 2.7 in GridCraft and 9.6 in Excel. GridCraft’s Mac app needed 1.7 to 1.9 seconds each to recalculate, filter and refresh the PivotTable. The fastest time for each of those three jobs was under a quarter of a second.",
    scope:
      "Graded on recalculating, filtering, sorting, refreshing a PivotTable and saving one large workbook, in the Mac apps on one M4 Max. We timed Excel, LibreOffice Calc and GridCraft’s Mac app. Agent-Native installs GridCraft’s web version.",
    method:
      "Five jobs count toward the grade: recalculating, filtering, sorting, refreshing a PivotTable and saving. For each job we take the middle result of at least three runs and compare it with the fastest app’s. We skip jobs that take every app less than a second and give full credit to any app within a tenth of a second of the fastest, counting only the extra wait beyond that. We chose the rule about small differences after these runs. Without it, Excel would get a D and LibreOffice Calc a C. GridCraft would still get a D. We average the five ratios with a geometric mean, and the score is 100 divided by that. So a low score means slower than the fastest app here, not slow to use. We also timed starting each app and opening the workbook, but those times don’t count toward the grade, because each app opened at its own window size. For the other five jobs, all windows were the same size. Until December 23, the opening times did count. Leaving them out changed Excel’s score from 63.9 to 58.4, GridCraft’s from 34.3 to 29.0 and LibreOffice Calc’s from 75.7 to 77.0. No letter changed. Scripts gave every command: to Excel through AppleScript from another program, to LibreOffice Calc through a macro running inside it, and to GridCraft through its own control port. Each route has its own delay, so we timed a command that only selects a cell and subtracted it: 0.07 seconds for Excel, 0.05 for LibreOffice Calc and 0.04 for GridCraft. For saving, we subtracted the time until that command returned: 0.03 seconds for Excel and almost nothing for the other two. We also changed the rate by typing it. In every app, the median was within 12% of the script’s. We didn’t check the other jobs that way.",
    limits:
      "Every app was closed before it was timed starting up and opening the workbook. That job ends when the first screen of cells is complete and the app can answer a question about the last row. The PivotTable ends when the finished table is on screen. We used saved pictures for both, because Excel’s scrollbar and macOS notifications kept changing the screen after the work was done. The comparison ignores differences too faint to see, the strip where Excel’s scrollbar appears and the part of the screen where notifications appear. Recalculating, filtering and sorting end at the last change in the cells. Saving ends when the command has returned and the file has stopped changing. Starting and opening has four runs and the PivotTable three, all in the evening. The other jobs have five: four in the afternoon and one in the evening. Some times varied a lot. Excel recalculated in 0.48 seconds at best and 0.85 at worst. LibreOffice Calc gets its B by about two points, and no grade changes when we leave out any single round. We tested one very large workbook on one Mac, so smaller files may show little difference. Excel ran with AutoSave off and Adobe’s Acrobat add-in loaded, and we didn’t measure whether the add-in slows it down. We tested file compatibility with a newer LibreOffice, 26.8.4.",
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
  studies: [],
};
