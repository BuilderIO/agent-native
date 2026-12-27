import type { Trial } from "../store-fieldwork";

const paste = "Paste 25,000 rows of text into a blank sheet";
const fill = "Fill one formula down 25,000 rows";
const recalc = "Recalculate 25,000 rows after one changed value";
const sortRows = "Sort 25,000 rows by quantity, ascending";
const filterRows = "Filter 25,000 rows to West only";

const summary =
  "**GridCraft was faster on Linux for pasting large tables, filling a column and recalculating.** The biggest wait was pasting 25,000 rows into Univer Sheets, about two seconds compared with under a second in GridCraft.";
const method =
  "On December 26, 2026, we timed Univer Sheets 1.7.0 and GridCraft 0.20.0 in Chrome for Testing 159.0.8154.112 on the same Linux computer (8 cores, 32 GB of memory), one app at a time in a visible browser window with a new empty profile. Both apps ran in Chrome with its sandbox turned off, so a normal Linux desktop may give different times. Each app did each job four times, alternating between apps. Pasting put 25,000 rows of text into a blank sheet. Filling down copied the formula =D2*E2*$H$1 from row 2 to row 25,001 with Ctrl+D. Recalculating changed one value and waited for three chained formula columns on all 25,000 rows to settle. We checked every result against values worked out separately, including the last row of each job. The clock ran from the paste or key press until the screen last changed. We took a screenshot every 300 ms and stopped at the first screenshot of a screen that then stayed unchanged for 3 seconds, and we did not count those 3 seconds. One screenshot took up to 51 ms, so a time can be up to about 351 ms too long. Each app gets a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more with any one round left out. We chose Fill Down after practice runs had already shown it slow in Univer Sheets. Sorting took under a second in both apps at this size, and this edition of Univer Sheets has no Find and Replace, so neither counts. GridCraft did not finish pasting 120,000 rows in our testing, while Univer Sheets pasted all 120,000 rows correctly. The end of a job is what is visible on screen. All four rounds counted in every job. None of these rounds was thrown out.";

export const univerGridcraftLinuxTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  gradeNotes: {
    "Univer Sheets":
      "This grade is a close call. Our timer can stop up to about 0.35 seconds late. Depending on which times that affected, Univer Sheets could get a D, or recalculating could be too quick to count, which would leave no speed grade.",
    GridCraft:
      "GridCraft keeps the speed grade it earned against Excel on this page. In this Linux test it was faster at all three jobs. Its own times for pasting and filling down varied by more than 20%.",
  },
  summary,
  method,
  scope:
    "Four timed rounds of three jobs on 25,000 rows · Linux · December 26, 2026",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/office/univer-gridcraft-linux.md",
  images: [],
  runs: [
    {
      app: "Univer Sheets",
      tasks: [
        { task: paste, ms: [1963, 1995, 1970, 1967], rounds: [1, 2, 3, 4] },
        { task: fill, ms: [1425, 1395, 1431, 1405], rounds: [1, 2, 3, 4] },
        { task: recalc, ms: [1151, 1168, 1157, 1119], rounds: [1, 2, 3, 4] },
      ],
    },
    {
      app: "GridCraft",
      tasks: [
        { task: paste, ms: [838, 587, 616, 742], rounds: [1, 2, 3, 4] },
        { task: fill, ms: [651, 650, 652, 1049], rounds: [1, 2, 3, 4] },
        { task: recalc, ms: [737, 661, 655, 654], rounds: [1, 2, 3, 4] },
      ],
    },
  ],
};

const calcSummary =
  "**LibreOffice Calc was faster than Univer Sheets on Linux at every job.** Pasting 25,000 rows took Calc about 0.6 seconds against 2 seconds in Univer Sheets, filling and recalculating took over a second in Univer Sheets and were near instant in Calc, and sorting and filtering finished in a fifth of a second or less in both.";
const calcMethod =
  "On December 27, 2026, we timed Univer Sheets 1.7.0 (the free edition, served locally) and LibreOffice Calc 24.2.7.2 on the same Linux computer (16 cores), one app at a time in a visible window, alternating who went first. Pasting put the same 25,000 rows of text into a blank sheet. Filling copied =D2*E2*$H$1 from row 2 to row 25,001. Recalculating changed H1 from 2 to 3 and waited for three chained formula columns on all rows. Sorting ordered the table by quantity, ascending. Filtering kept West rows only (6,445 of 25,000). For filling and recalculating, the last rows were on screen when the job started, so the end shows the last row done. One ffmpeg screen recording at 30 frames a second covered both apps. The clock started at the frame where the pointer left its parking spot in the bottom-right corner, read from the recording itself. It ran from the paste, key or last click until the cell area first matched its final picture and stayed unchanged until the recording ended, at least 2 seconds later (toolbars, the formula bar and the status bar do not count). We set the match allowance below the change from one typed digit, after checking that a single digit registers in both apps and a still screen registers nothing. Times are exact to about 33 ms, one frame. Calc's text import window was clicked as soon as it appeared, with its tab settings left as they were. Each app gets a tenth of a second per job without a deduction, and a job counts only if at least one app's median was a second or more, so sorting and filtering, both under a second, do not count toward the grade. We picked paste, fill and recalculate knowing Univer Sheets' times for them from the December 26 test above. An earlier analysis of these same recordings started the clock about a second early, at a faint flicker in the first frames, which added about a second to every job in both apps. The times here were corrected by re-reading the start frame in the recordings; nothing was re-timed. An even earlier attempt the same day was thrown out before these rounds because its screenshot timer reused stale frames, so its times are not counted anywhere. We checked every result against values worked out separately, including the last row, and read the end pictures blind before decoding them. All three rounds counted in every job. None was thrown out.";

export const univerCalcLinuxTrial: Trial = {
  graded: true,
  apart: true,
  platform: "linux",
  fullGroup: true,
  gradeNotes: {
    "Univer Sheets":
      "This Linux grade stands beside the December 26 grade against GridCraft. Both tests used the same 25,000 rows, and the three shared jobs were picked knowing Univer Sheets' times from that earlier test.",
    "LibreOffice Calc":
      "LibreOffice Calc keeps the speed grade it earned on the Mac test on this page. In this Linux test it finished every job first.",
  },
  summary: calcSummary,
  method: calcMethod,
  scope:
    "Three timed rounds of five jobs on 25,000 rows · Linux · December 27, 2026",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/office/univer-calc-linux.md",
  images: [],
  runs: [
    {
      app: "Univer Sheets",
      tasks: [
        { task: paste, ms: [2000, 2000, 2000], rounds: [1, 2, 3] },
        { task: fill, ms: [1300, 1267, 1267], rounds: [1, 2, 3] },
        { task: recalc, ms: [1300, 1333, 1333], rounds: [1, 2, 3] },
        { task: sortRows, ms: [200, 200, 233], rounds: [1, 2, 3] },
        { task: filterRows, ms: [133, 133, 133], rounds: [1, 2, 3] },
      ],
    },
    {
      app: "LibreOffice Calc",
      tasks: [
        { task: paste, ms: [600, 600, 600], rounds: [1, 2, 3] },
        { task: fill, ms: [100, 100, 100], rounds: [1, 2, 3] },
        { task: recalc, ms: [33, 33, 33], rounds: [1, 2, 3] },
        { task: sortRows, ms: [67, 67, 67], rounds: [1, 2, 3] },
        { task: filterRows, ms: [67, 33, 67], rounds: [1, 2, 3] },
      ],
    },
  ],
};

const sheetsSummary =
  "**GridCraft recalculated 120,000 rows in 2.1 seconds, and Google Sheets took 6.2.** Google Sheets was faster at the other two jobs. It pasted 60,000 rows in 2.1 seconds against 3, and sorted the workbook in 2.3 seconds against 5.5.";

export const googleSheetsTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  separateGradeSources: {
    shared: "GridCraft",
    other: "Excel",
    extra: "Univer Sheets",
    sentence:
      "Speed grades here come from three separate tests, so they can’t all be compared with each other. We timed Google Sheets against GridCraft’s web edition on a Mac, and Univer Sheets against GridCraft on Linux. GridCraft and LibreOffice Calc keep their grades from the Excel test on a Mac.",
  },
  metric: "Recalculating, pasting and sorting a 120,000-row workbook",
  scope:
    "Five rounds for recalculating and three for pasting and sorting · Mac · December 27, 2026",
  gradeNotes: {
    "Google Sheets":
      "We timed Google Sheets against GridCraft’s web edition in Chrome on recalculating, pasting and sorting a 120,000-row Excel workbook. Google Sheets worked online and GridCraft ran on the Mac.",
    GridCraft:
      "GridCraft’s web edition earned a C in this test against Google Sheets. The table shows its Mac app’s grade from our Excel test.",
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
