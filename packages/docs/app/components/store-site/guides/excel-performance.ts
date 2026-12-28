import type { Trial } from "../store-fieldwork";

export const gridcraftWebTrial: Trial = {
  graded: true,
  apart: true,
  platform: "mac",
  fullGroup: true,
  metric:
    "Recalculating, pasting and sorting in Excel for Mac and GridCraft’s web edition",
  scope:
    "Five rounds for recalculating and pasting, three for sorting · Mac · December 27, 2026",
  summary: // i18n-ignore: Translated under cmp:excel:add[0].summary.
    "**Excel usually recalculated 120,000 rows and pasted 60,000 in under a second. GridCraft’s web edition needed about three seconds for each.** GridCraft sorted the whole workbook about three seconds sooner.\n\nThese grades compare just Excel for Mac and the web edition Get installs.",
  gradeNotes: {
    GridCraft:
      "Update Agent-Native Desktop to 0.2.2395 or later before pasting large tables into GridCraft. In older versions, Command-V can leave out most of the rows without showing an error.",
  },
  method:
    "December 27, 2026 · We used Excel for Mac 16.118 and GridCraft’s web edition 0.20.0 in Chrome 159, running locally, on one Mac with an M4 Max. Both opened fresh copies of the same workbook, with 120,000 rows and about 600,000 formulas, and we alternated which app went first. We used the middle time for each job.\n\nFor recalculating, we changed one exchange rate and pressed Return. For pasting, we copied 60,000 rows, chose a cell on another sheet and pressed Return. With Command-V, GridCraft pasted only 13,053 of the rows, both times we tried. On December 28, GridCraft in Agent-Native Desktop 0.2.2395 pasted the whole table with Command-V. For sorting, we set up the same three columns in both apps and clicked OK. Each job ended with the last large change in the cells. We checked the totals, the last pasted row and the first and last sorted rows after every round.\n\nWe ran five rounds of recalculating and pasting because times varied by more than 15%. The range divided by the median was 16.1% for Excel’s recalculating, which took between 0.39 and 0.46 seconds, and 80.1% for its pasting. Excel’s paste took 1.19 seconds in the first round and 0.66 or 0.67 in the other four. Two of its paste tries failed in our setup and were repeated. Other work was running on this Mac.\n\nGridCraft kept working for up to about half a second after the sorted rows appeared. Counting that would put Excel right at the line between B and A.\n\nThe test with LibreOffice Calc covers five jobs and GridCraft’s Mac app, so Excel’s grade there is different.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/excel-gridcraft-web/README.md",
  images: [],
  runs: [
    {
      app: "Microsoft Excel",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [404, 456, 392, 456, 391],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Paste 60,000 rows",
          ms: [1187, 663, 658, 656, 672],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sort by three columns",
          ms: [10183, 10252, 10186],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GridCraft",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [2667, 2713, 2928, 2647, 2625],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Paste 60,000 rows",
          ms: [3065, 3137, 3156, 3122, 3089],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sort by three columns",
          ms: [7144, 6771, 6839],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
