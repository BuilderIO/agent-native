import type { Trial } from "../store-fieldwork";

const summary =
  "**PdfCraft was fastest at extracting and combining pages.** Acrobat was quickest at rearranging them. ONLYOFFICE has no direct range-extract tool, so pulling a slice out of a long PDF takes much longer.\n\nTry a smaller range if PdfCraft’s web edition stalls - extracting a couple hundred pages at once can fail silently.";
const method =
  "We started with a 600-page PDF open on the same Mac. We saved pages 444 to 499 (56 pages; in ONLYOFFICE, by deleting the other 544 in batches, which took over a minute), appended a 31-page PDF, then tested rotating, deleting and moving pages in a fresh copy. We timed each job three times in each app, rotating the order. The bars show the middle time, including the final save. We excluded typing and pointer travel. All 27 files passed checks for page text, size and rotation. Separately, in two Chrome attempts to extract pages 100–300 (201 pages) in PdfCraft web 0.23.2, it produced no file or error within 90 seconds and 5 minutes.";
const limits =
  "We used PdfCraft 0.23.2 in Chrome, Acrobat 26.003.22210 and ONLYOFFICE 10.0.0. We added up response times, including opening the second PDF for the merge, and excluded our pauses. An independent reading of the recordings gave the same grades.";

export const acrobatTrial: Trial = {
  platform: "mac",
  fullGroup: true,
  noSeparateNote: true,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/acrobat-trio/README.md",
  images: [],
  runs: [
    {
      app: "Adobe Acrobat",
      tasks: [
        {
          task: "Save 56 of 600 pages as a new PDF",
          ms: [3468, 3327, 3250],
          rounds: [1, 2, 3],
        },
        {
          task: "Add a 31-page PDF at the end of a 600-page PDF",
          ms: [5866, 5870, 5853],
          rounds: [1, 2, 3],
        },
        {
          task: "Turn, delete and move pages in a 600-page PDF",
          ms: [5784, 5811, 6140],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PdfCraft",
      tasks: [
        {
          task: "Save 56 of 600 pages as a new PDF",
          ms: [2449, 2346, 2423],
          rounds: [1, 2, 3],
        },
        {
          task: "Add a 31-page PDF at the end of a 600-page PDF",
          ms: [4700, 4659, 4456],
          rounds: [1, 2, 3],
        },
        {
          task: "Turn, delete and move pages in a 600-page PDF",
          ms: [11543, 12033, 11963],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "ONLYOFFICE Document Editor",
      tasks: [
        {
          task: "Save 56 of 600 pages as a new PDF",
          ms: [72278, 71606, 72595],
          rounds: [1, 2, 3],
        },
        {
          task: "Add a 31-page PDF at the end of a 600-page PDF",
          ms: [8792, 9298, 9001],
          rounds: [1, 2, 3],
        },
        {
          task: "Turn, delete and move pages in a 600-page PDF",
          ms: [21591, 21362, 21011],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const acrobatPerformance = {
  summary,
  method,
  limits,
  scope: "Three rounds per job on a 600-page PDF · December 28, 2026",
  evidence: "How we timed it, and every run",
};

const pdfEditorSummary =
  "**PdfCraft opened a 600-page book soonest, and ONLYOFFICE was a little quicker at jumping between pages.** Stirling PDF was slowest at jumping, and Preview was slowest at saving.";

export const pdfEditorsTrial: Trial = {
  graded: true,
  apart: true,
  platform: "mac",
  fullGroup: true,
  metric: "Opening, reading and editing a PDF",
  scope: "Three rounds on one Mac, December 30, 2026",
  summary: pdfEditorSummary,
  method:
    "We ran PdfCraft 0.23.2 in Chrome 159, ONLYOFFICE Desktop Editors 10.0.0, Stirling PDF 3.6.3 and Preview 11.0 on the same Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. The order changed each round, and the middle of three times counts. For opening and for eight page jumps, the clock stopped when the whole window, including the page, was finished and still. For deleting a page and saving, it stopped at the later of two moments: the new file was complete, or the screen was finished. All 599 remaining pages were right in every saved file. We ignored fading scrollbars in Stirling PDF and Preview, and ONLYOFFICE’s focus ring. The first tenth of a second behind the fastest app costs no points, or eight tenths for the eight jumps. Preview went back to the last page we had viewed in the book, while the others started on page 1. Preview took about 9.8 seconds to delete a page and save. Our written cut-off for a changed pixel was 24. A line that shifted by one pixel measured 25, and we chose to ignore it after seeing the times. This lowers the score of our own app, PdfCraft. With the cut-off at 24, PdfCraft would score 100.00 (A), ONLYOFFICE 81.71 (B), Stirling PDF 57.76 (C) and Preview 45.52 (D). Counting the fading focus ring gave higher scores: Stirling PDF 61.82 and Preview 48.72. Leaving out one round at a time gave 94.9 for PdfCraft, 85.8 to 86.0 for ONLYOFFICE, 53.5 to 54.3 for Stirling PDF and 42.2 to 42.6 for Preview. Preview’s first round was redone because the recording stopped before showing the end of the save: the file was complete at 9.10 seconds, and the recording stopped at 12.2 seconds with the old title still on screen. That first try measured 1.89 seconds to open and at least 9.72 seconds to delete and save. Its eight jumps, 3.09 seconds, were measured over the page area only, so they can’t be compared. Using that try instead keeps Preview’s D (42.4 to 42.5), every letter and the order. One other redo was set aside without a score because macOS photo analysis was still busy when it started. The third round ran with a macOS photo analysis process paused.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pdf-editors/README.md",
  images: [],
  runs: [
    {
      app: "PdfCraft",
      tasks: [
        {
          task: "Open a 600-page PDF",
          ms: [1359, 1329, 1340],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight pages",
          ms: [1093, 1129, 1112],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Delete page 444 and save a new PDF",
          ms: [2435, 2435, 2445],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "ONLYOFFICE Document Editor",
      tasks: [
        {
          task: "Open a 600-page PDF",
          ms: [2280, 2274, 2271],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight pages",
          ms: [788, 759, 760],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Delete page 444 and save a new PDF",
          ms: [1981, 1981, 1986],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Stirling PDF",
      tasks: [
        {
          task: "Open a 600-page PDF",
          ms: [1682, 1662, 1674],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight pages",
          ms: [3650, 3721, 3759],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Delete page 444 and save a new PDF",
          ms: [4790, 4983, 4774],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Preview",
      tasks: [
        {
          task: "Open a 600-page PDF",
          ms: [1856, 1872, 1881],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight pages",
          ms: [3349, 3328, 3454],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Delete page 444 and save a new PDF",
          ms: [9865, 9755, 9721],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
