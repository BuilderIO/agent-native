import type { Trial } from "../store-fieldwork";

export const excelTrial: Trial = {
  platform: "mac",
  ungradedTasks: ["Filter to one region (not graded)"],
  separateGradeSources: {
    shared: "GridCraft",
    other: "Microsoft Excel",
    extra: "Univer Sheets",
    sentence:
      "You can compare the speed grades of Excel, LibreOffice Calc, GridCraft and GenOffice Sheets with each other. They cover only opening, pasting and saving, not recalculating, filtering, sorting or PivotTables. Univer Sheets’ grade comes from a separate comparison with GridCraft, so it isn’t on the same scale.",
  },
  metric: "Opening, pasting and saving a large workbook",
  scope: "Median of three rounds per job · Mac · December 30, 2026",
  summary: // i18n-ignore: Translated under cmp:excel:trial.summary and orig:excel:perf.summary.
    "**GenOffice Sheets opened a large workbook in about half Excel’s time**, with LibreOffice Calc and GridCraft well behind.\n\nExcel, GridCraft and LibreOffice Calc pasted a large table in under half a second, while GenOffice Sheets took about three and a half seconds. Excel was the quickest to save, with GenOffice Sheets close behind.\n\n**Filtering isn’t graded.** GridCraft was by far the slowest to filter to one region, while GenOffice Sheets was the quickest, followed by Calc and Excel. GenOffice left the visible total unchanged after filtering, so we don’t grade that job. We decided this after seeing the times. Counting it would lower Excel’s speed grade from B to C, raise GenOffice’s from D to C, and put GridCraft behind GenOffice overall.\n\n**Earlier test, December 22:** Calc recalculated and filtered the workbook fastest. Calc and GridCraft’s Mac app sorted it much faster than Excel. That five-job test used the Mac apps with scripts and gave Excel a C, GridCraft a D and LibreOffice Calc a B. These results aren’t part of the grades.",
  method:
    "On December 30, 2026, we timed Excel 16.118, LibreOffice Calc 26.8.4.1, GenOffice Sheets 0.15.893 and GridCraft’s web edition 0.20.0 in Chrome 159. All four ran on the same MacBook Pro with an M4 Max, 48 GB of memory and macOS 27.2. The workbook has 120,000 rows and about 600,000 formulas.\n\nWe grade opening, pasting and saving. We also timed filtering to one region, and every app showed the same 14,911 rows. The total above them should change to match. It did in Excel, Calc and GridCraft but not in GenOffice Sheets, and an app that leaves a wrong total on screen hasn’t completed the job. Our rules written before the test said this wouldn’t count against GenOffice Sheets, and we changed that after seeing the times. An earlier test also covered recalculating, sorting and PivotTables, but GenOffice Sheets didn’t recalculate this workbook and refused to sort it or refresh its PivotTable. Changing B2 from 1 to 1.1 left H5 at 2,471.6 instead of 2,718.76, even after recalculating and saving. GenOffice Sheets said the 120,000 rows were too many to sort.\n\nWe used real clicks and keys. Opening starts with the click on Open and ends with the last large change in the cells. We copied the rows as plain text from outside the apps, and pasting starts with Command-V. Saving covers waiting for the save window and then for the finished file. Calc also shows an import window when you paste and asks about the file format when you save. Waiting for those windows counts, but the time we spent answering them doesn’t. A save window has appeared once it stops changing, apart from its default button turning blue. Times that start with a click include the 40 ms the mouse button was held down. Filtering starts with the click that applies the filter and ends when the app window, status bar included, stops changing.\n\nWe changed the order of the apps in each round and used the middle time for each job. We pasted 10,000 rows because GridCraft’s web edition 0.20.0 can cut off larger pastes made with Command-V. Agent-Native Desktop 0.2.2395 and later fixes that. We timed the web edition Get installs, Agent-Native’s own build of GridCraft 0.20.0.\n\nOther programs used 4% to 24% of the Mac’s processor during the jobs we counted. Excel opened the file in a larger window than the other apps. In a separate check, a smaller window didn’t make it faster. We checked every formula count and every pasted cell in the saved copies.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/excel/four-apps-mac.md",
  gradeNotes: {
    "GenOffice Sheets":
      "GenOffice Sheets left a total unchanged after we edited a value in an imported Excel workbook. Even recalculating and saving didn’t fix it. It also refused to sort the large table. A simple formula in a new workbook updated correctly.",
    GridCraft:
      "This grade covers opening, pasting and saving in GridCraft’s web edition. It leaves out recalculating, filtering, sorting and PivotTables.",
  },
  images: [],
  runs: [
    {
      app: "Microsoft Excel",
      tasks: [
        {
          task: "Open a workbook with 120,000 rows",
          ms: [2624, 2549, 2635],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [177, 178, 168],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [1856, 1780, 1848],
          rounds: [1, 2, 3],
        },
        {
          task: "Filter to one region (not graded)",
          ms: [847, 787, 801],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "LibreOffice Calc",
      tasks: [
        {
          task: "Open a workbook with 120,000 rows",
          ms: [3473, 3230, 3439],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [405, 393, 393],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [2980, 3039, 3196],
          rounds: [1, 2, 3],
        },
        {
          task: "Filter to one region (not graded)",
          ms: [490, 497, 496],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GridCraft",
      tasks: [
        {
          task: "Open a workbook with 120,000 rows",
          ms: [7382, 7340, 7645],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [237, 234, 254],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [5279, 5239, 5352],
          rounds: [1, 2, 3],
        },
        {
          task: "Filter to one region (not graded)",
          ms: [2576, 2582, 2660],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GenOffice Sheets",
      tasks: [
        {
          task: "Open a workbook with 120,000 rows",
          ms: [1433, 1264, 1279],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [3469, 3494, 3689],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [2135, 2125, 2164],
          rounds: [1, 2, 3],
        },
        {
          task: "Filter to one region (not graded)",
          ms: [230, 233, 240],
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
  summary: // i18n-ignore: Translated under cmp:excel:add[1].summary.
    "**Excel usually recalculated a large workbook and pasted a large table sooner than GridCraft’s web edition.** GridCraft sorted the whole workbook sooner.\n\nThis earlier test isn’t part of the speed grades. When we took the grade off on December 28, Excel had B (88.0) and GridCraft D (35.9) for these three jobs.",
  timesNote: // i18n-ignore: Translated under cmp:excel:add[1].timesNote.
    "When we took the grade off on December 28, Excel had B (88.0) and GridCraft D (35.9) for these three jobs. The timed paste used Return, because Command-V in GridCraft’s web edition 0.20.0 pasted only part of the rows. Agent-Native Desktop 0.2.2395 fixed that.",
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
