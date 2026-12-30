import type { Trial } from "../store-fieldwork";

export const excelTrial: Trial = {
  retiming: "retest",
  platform: "mac",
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
    "**GenOffice Sheets opened a large workbook much sooner than Excel**, with LibreOffice Calc and GridCraft well behind.\n\nExcel, GridCraft and LibreOffice Calc pasted a large table in under half a second, while GenOffice Sheets took almost four seconds. Excel was the quickest to save, with GenOffice Sheets close behind.\n\nWe retested all four apps on December 30, and Calc’s slower times from December 28 didn’t come back.\n\n**Earlier test, December 22:** Calc recalculated and filtered the workbook fastest. Calc and GridCraft’s Mac app sorted it much faster than Excel. That five-job test used the Mac apps with scripts and gave Excel a C, GridCraft a D and LibreOffice Calc a B. These results aren’t part of the grades.",
  method:
    "On December 30, 2026, we timed Excel 16.118, LibreOffice Calc 26.8.4.1, GenOffice Sheets 0.15.893 and GridCraft’s web edition 0.20.0 in Chrome 159. All four ran on the same MacBook Pro with an M4 Max, 48 GB of memory and macOS 27.2. The workbook has 120,000 rows and about 600,000 formulas.\n\nWe chose these three jobs because all four apps can finish them. An earlier test also covered recalculating, filtering, sorting and PivotTables, but GenOffice Sheets didn’t recalculate this workbook and refused to sort it or refresh its PivotTable. Changing B2 from 1 to 1.1 left H5 at 2,471.6 instead of 2,718.76, even after recalculating and saving. GenOffice Sheets said the 120,000 rows were too many to sort.\n\nWe used real clicks and keys. Opening starts with the click on Open and ends with the last large change in the cells. We copied the rows as plain text from outside the apps, and pasting starts with Command-V. Saving covers waiting for the save window and then for the finished file. Calc also shows an import window when you paste and asks about the file format when you save. Waiting for those windows counts, but the time we spent answering them doesn’t. Times that start with a click include the 40 ms the mouse button was held down.\n\nWe changed the order of the apps in each round and used the middle time for each job. Calc’s opening times varied by more than 15%. We pasted 10,000 rows because GridCraft’s web edition 0.20.0 can cut off larger pastes made with Command-V. Agent-Native Desktop 0.2.2395 and later fixes that. We timed the web edition its makers publish. Get installs Agent-Native’s own build of the same version. On another Mac, the two builds were within 4% of each other in all three jobs.\n\nOther programs used 6% to 25% of the Mac’s processor during the jobs we counted. Excel opened the file in a larger window than the other apps. In a separate check, a smaller window didn’t make it faster. We checked every formula count and every pasted cell in the saved copies.",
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
          ms: [2688, 2660, 2739],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [200, 194, 186],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [2104, 2218, 2059],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "LibreOffice Calc",
      tasks: [
        {
          task: "Open a workbook with 120,000 rows",
          ms: [3999, 3809, 4823],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [426, 424, 410],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [3734, 3836, 3362],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GridCraft",
      tasks: [
        {
          task: "Open a workbook with 120,000 rows",
          ms: [7950, 7795, 7895],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [250, 243, 250],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [5624, 5514, 5638],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GenOffice Sheets",
      tasks: [
        {
          task: "Open a workbook with 120,000 rows",
          ms: [1349, 1364, 1353],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 10,000 rows",
          ms: [3802, 3794, 3816],
          rounds: [1, 2, 3],
        },
        {
          task: "Save an Excel copy",
          ms: [2801, 2645, 2576],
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
    "**Excel usually recalculated a large workbook and pasted a large table sooner than GridCraft’s web edition.** GridCraft sorted the whole workbook sooner.\n\nThis earlier test isn’t part of the speed grades. When we took the grade off on December 28, Excel had B (88.0) and GridCraft D (35.9) for these three jobs. A new run of four jobs is under way.",
  timesNote: // i18n-ignore: Translated under cmp:excel:add[1].timesNote.
    "When we took the grade off on December 28, Excel had B (88.0) and GridCraft D (35.9) for these three jobs. A new run of four jobs is under way. The timed paste used Return, because Command-V in GridCraft’s web edition 0.20.0 pasted only part of the rows. Agent-Native Desktop 0.2.2395 fixed that.",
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
