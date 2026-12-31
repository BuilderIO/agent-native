import type { Trial } from "../store-fieldwork";

const sheetsSummary =
  "**LibreOffice Calc was the first to finish all three jobs on a Mac.** Google Sheets showed its sorted rows early. GridCraft’s web edition recalculated sooner than Google Sheets.";

export const googleSheetsTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  tableNote:
    "Google Sheets, LibreOffice Calc and Univer Sheets get their speed grades from one test on one Mac. GridCraft ran the same jobs in it, but its grade in this table still comes from our Excel comparison and covers opening, pasting and saving.\n\nLibreOffice Calc’s overall grade sits right at the line between B and C. It’s a C at 74.9, and a tiny change in any of its scores could make it a B.",
  metric: "Recalculating, pasting and sorting a 120,000-row workbook",
  scope:
    "Five rounds for pasting and sorting, four for recalculating · MacBook Pro with M2 Pro · December 30 and 31, 2026",
  gradeNotes: {
    "Google Sheets":
      "This grade covers recalculating, pasting and sorting a 120,000-row Excel workbook. Google Sheets ran online in Chrome, GridCraft’s web edition and Univer Sheets ran in Chrome from copies on the Mac, and LibreOffice Calc ran as a Mac app.",
    GridCraft:
      "GridCraft’s web edition ran in this test too. The table shows its grade from our Excel test.",
  },
  summary: sheetsSummary,
  method:
    "On December 30 and 31, 2026, we timed Google Sheets, GridCraft’s web edition 0.20.0, Univer Sheets 1.7.0 (the free edition) and LibreOffice Calc 26.8.4.1 on one MacBook Pro (Mac14,10) with an M2 Pro, 16 GB of memory and macOS 26.5.2. The web apps ran in Chrome 159.0.8154.113. In a separate five-round check that compared GridCraft only with itself, the GridCraft 0.20.0 build our Store installs with Agent-Native Desktop 0.2.2697 had middle times within 5% of that web download’s on all three jobs.\n\nAll four held the same Excel workbook, with 120,000 rows, 12 columns and formulas in five of them. Google Sheets opened it as an Excel file, without converting it. The free Univer Sheets can’t open Excel files, so we loaded the same values and formulas into it before timing. Each job started from a fresh copy. We recalculated after changing one exchange rate, pasted 60,000 rows into a new sheet and sorted all 120,000 rows by three columns, using real clicks and keys in all four apps. Columns A to L stayed on screen, with zoom at 75% in Google Sheets, 100% in GridCraft and Univer Sheets, and 60% in Calc. The pasted formula columns showed #VALUE! in all four apps.\n\nWhen pasting and sorting, Google Sheets showed the rows first, then took longer to finish the formulas and totals.\n\nThese times are much longer than the ones we showed before for most jobs. This Mac is slower than the one in our earlier tests, and each clock now runs until the screen is finished. For Google Sheets, most of the extra time in pasting and sorting comes after the first rows appear: it still has formula columns to fill when pasting and a summary total to update when sorting. When pasting, its progress bar and cell count then take a couple of seconds more. In the version we timed, GridCraft’s pasted date column showed ##### because the column was too narrow. The version our Store installs now shows the dates.\n\nWe ran five rounds, changed the order from round to round and used the middle time. In two of the original recordings, GridCraft missed typed keys, so the rate never changed to 1.1: once it became 11, once it stayed at 1. Round 1’s was left out, for all four apps, before anyone read the recordings, so recalculation uses four rounds. Round 4’s had already been repeated because large files were being copied during it; the repeat counts, and the missed keys were found only when the original was read. We also repeated one Google Sheets paste because the Mac got too busy.\n\nLarge files were copied over our network while rounds 2, 4 and 5 ran, so we ran those rounds again, and round 4 a third time. We decided on these repeats after we had seen the results of rounds 1 to 3, and chose what to repeat from clock times alone. The repeats count. Using the first runs instead changes no grade.\n\nFree disk space was 11 to 14 GB in rounds 1 to 3 and 14 to 16 GB in the later runs that count. Our Agent-Native desktop app was open during every round, and the Mac’s search indexing was paused while we timed. We skipped two extra LibreOffice Calc sorts that weren’t part of the grade.\n\nTwo AI readers chose where each clock stopped from the screen pictures, without seeing any times or scores. A “Saving…” or “Saved” message never held the clock.\n\nBefore each job the clipboard held one short line of plain text. Calc’s sort time depends on what is on the clipboard: after copying from a web page it took about 6 seconds in four tries that aren’t in the grade.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/office/spreadsheets-four-mac.md",
  images: [],
  runs: [
    {
      app: "Google Sheets",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [5396, 5877, 6859, 5991],
          rounds: [2, 3, 4, 5],
        },
        {
          task: "Paste 60,000 rows",
          ms: [9926, 9257, 9117, 10533, 9331],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sort by three columns",
          ms: [8719, 7449, 9122, 6935, 8116],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "GridCraft",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [2817, 2772, 2806, 3149],
          rounds: [2, 3, 4, 5],
        },
        {
          task: "Paste 60,000 rows",
          ms: [3894, 3728, 4223, 4254, 4033],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sort by three columns",
          ms: [6819, 6734, 6785, 6770, 7402],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Univer Sheets",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [20212, 21748, 20335, 20361],
          rounds: [2, 3, 4, 5],
        },
        {
          task: "Paste 60,000 rows",
          ms: [67364, 68280, 67549, 66349, 67443],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sort by three columns",
          ms: [31159, 31091, 32666, 31338, 30997],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "LibreOffice Calc",
      tasks: [
        {
          task: "Recalculate after changing one rate",
          ms: [1087, 1024, 1013, 1041],
          rounds: [2, 3, 4, 5],
        },
        {
          task: "Paste 60,000 rows",
          ms: [1107, 1101, 1107, 1102, 1122],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sort by three columns",
          ms: [3709, 3772, 3778, 3815, 3916],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
