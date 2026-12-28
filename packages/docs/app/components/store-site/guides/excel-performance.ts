import type { Trial } from "../store-fieldwork";

export const excelTrial: Trial = {
  platform: "mac",
  separateGradeSources: {
    shared: "GridCraft",
    other: "Microsoft Excel",
    extra: "Univer Sheets",
    sentence:
      "You can compare the speed grades of Excel, LibreOffice Calc, GridCraft and GenOffice Sheets with each other. They cover only opening, pasting and saving, not recalculating, filtering, sorting or PivotTables. Univer Sheets’ grade comes from a separate comparison with GridCraft, so it isn’t on the same scale.",
  },
  metric: "Opening, pasting and saving a large workbook",
  scope: "Median of three rounds per job · Mac · December 28, 2026",
  summary: // i18n-ignore: Translated under cmp:excel:trial.summary and orig:excel:perf.summary.
    "**GenOffice Sheets opened a large workbook in less than half the time Excel needed.** LibreOffice Calc took more than twice as long as Excel, and GridCraft nearly three times as long.\n\nExcel and GridCraft pasted a large table almost at once, while Calc and GenOffice Sheets needed a few seconds. Excel was the quickest to save, with GenOffice Sheets close behind.\n\n**Earlier test, December 22:** Calc recalculated and filtered the workbook fastest. Calc and GridCraft’s Mac app sorted it much faster than Excel. These results aren’t part of the grades.",
  method:
    "On December 28, 2026, we timed Excel 16.118, LibreOffice Calc 26.8.4.1, GenOffice Sheets 0.15.893 and GridCraft’s web edition 0.20.0 in Chrome 159. All four ran on the same MacBook Pro with an M4 Max, 48 GB of memory and macOS 27.2. The workbook has 120,000 rows and about 600,000 formulas.\n\nWe chose these three jobs because all four apps can finish them. An earlier test also covered recalculating, filtering, sorting and PivotTables, but GenOffice Sheets didn’t recalculate this workbook and refused to sort it or refresh its PivotTable. Changing B2 from 1 to 1.1 left H5 at 2,471.6 instead of 2,718.76, even after recalculating and saving. GenOffice Sheets said the 120,000 rows were too many to sort.\n\nWe used real clicks and keys. Opening starts with the click on Open and ends with the last large change in the cells. We copied the rows as plain text from outside the apps, and pasting starts with Command-V. Saving covers waiting for the save window and then for the finished file. Calc also shows an import window when you paste and asks about the file format when you save. Waiting for those windows counts, but the time we spent answering them doesn’t.\n\nWe changed the order of the apps in each round and used the middle time for each job. Pasting times varied by more than 15% in Excel, GridCraft and Calc, and saving times did in Excel, Calc and GenOffice Sheets. We pasted 10,000 rows because GridCraft’s web edition 0.20.0 can cut off larger pastes made with Command-V. Agent-Native Desktop 0.2.2395 and later fixes that. We timed the web edition its makers publish. Get installs Agent-Native’s own build of the same version. On another Mac, the two builds were within 4% of each other in all three jobs.\n\nOther programs used 19% to 38% of the Mac’s processor during the jobs we counted. Excel opened the file in a larger window than the other apps. In a separate check, a smaller window didn’t make it faster. We checked every formula count and every pasted cell in the saved copies.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/excel/four-apps-mac.md",
  gradeNotes: {
    "GenOffice Sheets":
      "**GenOffice Sheets left a total unchanged after we edited a value in an imported Excel workbook.** Even recalculating and saving didn’t fix it. It also refused to sort the large table. A simple formula in a new workbook updated correctly.",
    GridCraft:
      "This grade covers opening, pasting and saving in GridCraft’s web edition. It leaves out recalculating, filtering, sorting and PivotTables. Update Agent-Native Desktop to 0.2.2395 or later before pasting large tables. In older versions, Command-V can leave out most of the rows without showing an error.",
  },
  images: [],
  runs: [
    {
      app: "Microsoft Excel",
      tasks: [
        {
          task: "Open a workbook with 120,000 rows",
          ms: [2679, 2781, 2804],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [197, 232, 204],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [2352, 2096, 2510],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "LibreOffice Calc",
      tasks: [
        {
          task: "Open a workbook with 120,000 rows",
          ms: [6703, 6403, 7132],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [4135, 5080, 4310],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [7279, 8660, 8067],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GridCraft",
      tasks: [
        {
          task: "Open a workbook with 120,000 rows",
          ms: [8231, 8428, 8199],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [265, 360, 276],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [6790, 6985, 6993],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GenOffice Sheets",
      tasks: [
        {
          task: "Open a workbook with 120,000 rows",
          ms: [1309, 1380, 1255],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [3770, 3910, 3872],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [3329, 2859, 2820],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const gridcraftWebTrial: Trial = {
  platform: "mac",
  metric:
    "Recalculating, pasting and sorting in Excel for Mac and GridCraft’s web edition",
  scope:
    "Five rounds for recalculating and pasting, three for sorting · Mac · December 27, 2026",
  summary: // i18n-ignore: Translated under cmp:excel:add[0].summary.
    "**Excel usually recalculated a large workbook and pasted a large table in under a second. GridCraft’s web edition needed about three seconds for each.** GridCraft sorted the whole workbook about three seconds sooner.\n\nThis earlier test isn’t part of the speed grades.",
  method:
    "December 27, 2026 · We used Excel for Mac 16.118 and GridCraft’s web edition 0.20.0 in Chrome 159, running locally, on one Mac with an M4 Max. Both opened fresh copies of the same workbook, with 120,000 rows and about 600,000 formulas, and we alternated which app went first. We used the middle time for each job.\n\nFor recalculating, we changed one exchange rate and pressed Return. For pasting, we copied 60,000 rows, chose a cell on another sheet and pressed Return. With Command-V, GridCraft pasted only 13,053 of the rows, both times we tried. On December 28, GridCraft in Agent-Native Desktop 0.2.2395 pasted the whole table with Command-V. For sorting, we set up the same three columns in both apps and clicked OK. Each job ended with the last large change in the cells. We checked the totals, the last pasted row and the first and last sorted rows after every round.\n\nWe ran five rounds of recalculating and pasting because times varied by more than 15%. The range divided by the median was 16.1% for Excel’s recalculating, which took between 0.39 and 0.46 seconds, and 80.1% for its pasting. Excel’s paste took 1.19 seconds in the first round and 0.66 or 0.67 in the other four. Two of its paste tries failed in our setup and were repeated. Other work was running on this Mac.\n\nGridCraft kept working for up to about half a second after the sorted rows appeared.",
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
