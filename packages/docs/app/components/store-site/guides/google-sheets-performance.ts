import type { Trial } from "../store-fieldwork";

const univerSummary =
  "**GridCraft was faster than Univer Sheets at all three jobs on a Mac.** Univer Sheets took about 12 seconds to recalculate, 35 to paste 60,000 rows and 14 to sort. GridCraft’s web edition took about 2, 3.5 and 5.";
const univerMethod =
  "On December 28, 2026, we timed Univer Sheets 1.7.0, the free edition, and GridCraft’s web edition 0.20.0 in Chrome 159.0.8154.113 on the same Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. Both held the same 120,000-row workbook with formulas. The free Univer Sheets can’t open Excel files, so we loaded the same values and formulas into it before timing. Each app recalculated after one changed rate, pasted 60,000 rows and sorted by three columns, three times, alternating which went first. A script gave both apps their commands directly, so the times leave out menus. We stopped at the last large change in the cells and checked every result. Univer Sheets was still working out formulas when its paste clock stopped, so a finished paste takes at least this long. Right after sorting, its summary cell for the last row still showed the old value. GridCraft ran the same jobs in our Google Sheets test, so we used it to put Univer Sheets on Google Sheets’ scale.";

export const univerGridcraftMacTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  linkThrough: "GridCraft",
  summary: univerSummary,
  method: univerMethod,
  scope: "Median of three rounds per job · Mac · December 28, 2026",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/office/univer-gridcraft-mac.md",
  images: [],
  runs: [
    {
      app: "Univer Sheets",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [11863, 11935, 12036],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 60,000 rows",
          ms: [34402, 34580, 34588],
          rounds: [1, 2, 3],
        },
        {
          task: "Sort by three columns",
          ms: [13890, 13935, 13979],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GridCraft",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [2198, 2216, 2184],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 60,000 rows",
          ms: [3421, 3416, 3472],
          rounds: [1, 2, 3],
        },
        {
          task: "Sort by three columns",
          ms: [5344, 5366, 5445],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

const calcSummary =
  "**LibreOffice Calc recalculated and pasted far sooner than GridCraft’s web edition on a Mac.** GridCraft sorted 120,000 rows much sooner.";

export const calcGridcraftMacTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  linkThrough: "GridCraft",
  summary: calcSummary,
  method:
    "On December 28, 2026, we timed LibreOffice Calc 26.8.4.1 and GridCraft’s web edition 0.20.0 in Chrome 159.0.8154.113 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. Both held the same 120,000-row workbook, and each job started from a fresh copy. Each app recalculated after one changed rate, pasted 60,000 rows and sorted by three columns, three times, alternating which went first. A script gave both apps their commands directly, so the times leave out menus. We stopped at the last large change in the cells and checked every result. GridCraft ran the same jobs in our Google Sheets test, so we used it to put LibreOffice Calc on Google Sheets’ scale.",
  scope: "Median of three rounds per job · Mac · December 28, 2026",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/office/calc-gridcraft-mac.md",
  images: [],
  runs: [
    {
      app: "LibreOffice Calc",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [315, 271, 262],
          rounds: [1, 2, 3],
        },
        { task: "Paste 60,000 rows", ms: [520, 526, 544], rounds: [1, 2, 3] },
        {
          task: "Sort by three columns",
          ms: [14770, 15240, 15121],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GridCraft",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [2120, 2135, 2130],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste 60,000 rows",
          ms: [3014, 3283, 3097],
          rounds: [1, 2, 3],
        },
        {
          task: "Sort by three columns",
          ms: [5540, 5845, 5807],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

const sheetsSummary =
  "**GridCraft recalculated 120,000 rows in about a third of the time Google Sheets needed.** Google Sheets was quicker at rearranging data. It sorted the workbook in less than half the time and pasted 60,000 rows about a second sooner.";

export const googleSheetsTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  separateGradeSources: {
    shared: "GridCraft",
    other: "Excel",
    extra: "Univer Sheets",
    sentence:
      "Speed grades here come from separate tests. GridCraft ran the same jobs against Google Sheets, Univer Sheets and LibreOffice Calc on a Mac, and we used it to put Univer Sheets and LibreOffice Calc on Google Sheets’ scale. GridCraft’s table grade is from the Excel comparison and covers opening, pasting and saving.",
  },
  metric: "Recalculating, pasting and sorting a 120,000-row workbook",
  scope:
    "Five rounds for recalculating and three for pasting and sorting · Mac · December 27, 2026",
  gradeNotes: {
    "Google Sheets":
      "This grade covers recalculating, pasting and sorting a 120,000-row Excel workbook in Chrome. Google Sheets ran online and GridCraft’s web edition ran locally on the Mac.",
    GridCraft:
      "GridCraft’s web edition ran in this test too. The table shows its grade from our Excel test.",
  },
  summary: sheetsSummary,
  method:
    "December 27, 2026 · We used the same Excel workbook in both apps, with 120,000 rows, 12 columns and formulas in five of them. Google Sheets opened it as an Excel file, without converting it to its own format. We didn’t test a sheet in Google’s format. Both apps ran in Chrome 159.0.8154.113 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. Google Sheets worked online. GridCraft web 0.20.0 ran from a copy on that Mac.\n\nFor recalculating, we changed one exchange rate. We pasted 60,000 rows into a new sheet and sorted all 120,000 by three columns. We used clicks and keys in Google Sheets, but a script gave GridCraft its commands directly, so GridCraft’s times leave out menus. We stopped at the last large change in the cells and checked every result.\n\nWe used the middle time for each job. Google Sheets went first in rounds 1, 3 and 4, and GridCraft in rounds 2 and 5. We added two rounds for recalculating because Google’s first three times ranged from 5.6 to 12.4 seconds. We don’t know why one took 12.4. Google’s times include its servers and our connection, which measured about 800 Mbps after round 3.\n\nGoogle Sheets once sorted by the wrong columns because our setup had failed, so we left that time out and repeated the sort. We planned to time a filter too, but it failed twice in practice and we timed pasting instead. With a 30,000-row workbook, GridCraft finished in under a second, so we chose the larger one.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-sheets-gridcraft/README.md",
  images: [],
  runs: [
    {
      app: "Google Sheets",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [5569, 6154, 12406, 7274, 5838],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Paste 60,000 rows",
          ms: [2051, 2026, 2078],
          rounds: [1, 2, 3],
        },
        {
          task: "Sort by three columns",
          ms: [2339, 2246, 2261],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GridCraft",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [2084, 2126, 2118, 2089, 2114],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Paste 60,000 rows",
          ms: [2995, 3260, 2980],
          rounds: [1, 2, 3],
        },
        {
          task: "Sort by three columns",
          ms: [5381, 5729, 5493],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
