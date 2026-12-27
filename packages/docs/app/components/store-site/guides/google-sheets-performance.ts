import sharedOffice from "../../../../scripts/store-evidence/fieldwork/office/shared.json";
import type { Trial } from "../store-fieldwork";

const paste = "Paste 25,000 rows of text into a blank sheet";
const fill = "Fill one formula down 25,000 rows";
const recalc = "Recalculate 25,000 rows after one changed value";
const sortRows = "Sort 25,000 rows by quantity, ascending"; // i18n-ignore: English research article.
const filterRows = "Filter 25,000 rows to West only"; // i18n-ignore: English research article.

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
  summary: calcSummary, // i18n-ignore: English research article.
  method: calcMethod, // i18n-ignore: English research article.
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

const selectionSummary =
  "**Selecting a block of cells took about the same time in both editors.** That tells you little about how quickly formulas update.";

export const googleSheetsTrial: Trial = {
  separateGradeSources: {
    shared: "GridCraft",
    other: "Excel",
    extra: "Univer Sheets",
    sentence:
      "Speed grades here come from two separate tests, so they can’t all be compared with each other. Univer Sheets was tested on Linux, GridCraft and LibreOffice Calc on a Mac. GridCraft ran in both, and its grade comes from the Mac.",
  },
  metric: "Selecting cells in Google Sheets and Univer Sheets",
  scope:
    "Google Sheets moved to A28 in **13.65 ms** and the local Agent-Native version of Univer Sheets took **23.8 ms**. Selecting 30 names took about 25 ms in Google Sheets and 22 ms in Univer. These small differences cover selection only.",
  summary: selectionSummary,
  method:
    "December 21, 2026 · M4 Max · Chrome 159.0.8154.113. We opened Google’s public class list in view-only mode and loaded the same 186 cells in the Agent-Native version of Univer Sheets 1.6.3 in Chrome. After warmup we alternated six pairs per task. From A1 we timed Enter after typing A28 in the name box. From A2 we timed Command-Shift-Down. We stopped after two frames with the expected address and grid focus, then checked the highlighted rows and copied text. All 24 checks passed. Both editors selected the same 30 names in order. Google Sheets and Univer Sheets Core also produced the same eight totals in a separate formula check. December 19, 2026 · Google Sheets in Chrome on an M4 and Univer Sheets Core 1.6.3 on an M5 Pro. Both tests started with a paste. Sheets copied 54 cells for verification, while Univer read the totals directly. Different machines, scripted delays and background load rule out comparing these formula times. We didn’t test workbook import or export. On December 20, six additional pairs in Univer Sheets 1.6.3 on an M2 Pro timed a scripted paste and a formula update until the canvas received the expected values. Totals rose by 80 on all 12 sheets. In a separate test on the shared M5 Pro, Univer ran alongside an audio editor. We verified pasted cells, formula results and undo at both table sizes.",
  source: "office/README.md",
  runs: [
    {
      app: "Google Sheets",
      tasks: [
        {
          task: "Go to cell A28",
          ms: [11.3, 13.6, 14.2, 13.3, 13.7, 18],
          rounds: [1, 2, 3, 4, 5, 6],
        },
        {
          task: "Select A2 through A31",
          ms: [26.2, 23.1, 24.2, 28, 19.9, 25.3],
          rounds: [1, 2, 3, 4, 5, 6],
        },
        {
          task: "Paste, fill eight totals and verify 54 copied cells",
          attempts: 4,
          ms: [2662, 2682, 2664, 2662],
          rounds: [1, 2, 3, 4],
        },
      ],
    },
    {
      app: "Univer Sheets",
      tasks: [
        { task: "Go to cell A28", ms: [32.1, 18, 23.5, 24.1, 18.6, 33.1] },
        {
          task: "Select A2 through A31",
          ms: [28.7, 28.3, 20.3, 19.3, 17.1, 24.4],
          rounds: [1, 2, 3, 4, 5, 6],
        },
      ],
    },
    {
      app: "Univer Sheets Core",
      tasks: [
        {
          task: "Paste the table and fill eight totals",
          attempts: 4,
          ms: [758, 755, 802, 827],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Paste 24 rows",
          ms: [66.1, 65.2, 69.4, 60.9, 62.9, 64.9],
          rounds: [1, 2, 3, 4, 5, 6],
          attempts: 6,
        },
        {
          task: "Edit and recalculate 24 rows",
          ms: [71.5, 65.5, 74.9, 61.4, 63.0, 63.6],
          rounds: [1, 2, 3, 4, 5, 6],
          attempts: 6,
        },
        {
          task: "Paste 960 rows",
          ms: [118.8, 118.5, 121.0, 121.9, 123.1, 119.7],
          rounds: [1, 2, 3, 4, 5, 6],
          attempts: 6,
        },
        {
          task: "Edit and recalculate 960 rows",
          ms: [70.2, 70.9, 72.7, 65.5, 68.9, 67.8],
          rounds: [1, 2, 3, 4, 5, 6],
          attempts: 6,
        },
        ...sharedOffice.univer,
      ],
    },
  ],
  images: [],
};
