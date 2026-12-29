import type { Trial } from "../store-fieldwork";

const summary =
  "**PdfCraft was fastest at extracting and combining pages.** Acrobat was quickest at rearranging them. In ONLYOFFICE we extracted 56 pages by deleting the other 544 in batches, which took over a minute.\n\nTry a smaller range if PdfCraft stalls. In two separate attempts to extract 201 pages, its web edition produced no file or error. We waited 90 seconds the first time and five minutes the second.";
const method =
  "We started with a 600-page PDF open on the same Mac. We saved pages 444 to 499, appended a 31-page PDF, then tested rotating, deleting and moving pages in a fresh copy. We timed each job three times in each app, rotating the order. The bars show the middle time, including the final save. We excluded typing and pointer travel. All 27 files passed checks for page text, size and rotation.";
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
  "**PdfCraft opened a 600-page book soonest and was quickest at jumping between pages.** ONLYOFFICE was slightly quicker at deleting a page and saving a copy. Stirling PDF was slowest at jumping, and Preview was slowest at saving.";

export const pdfEditorsTrial: Trial = {
  graded: true,
  apart: true,
  platform: "mac",
  fullGroup: true,
  metric: "Opening, reading and editing a PDF",
  scope: "Three rounds on one Mac, December 28, 2026",
  summary: pdfEditorSummary,
  method:
    "We ran PdfCraft 0.23.2 in Chrome 159, ONLYOFFICE Desktop Editors 10.0.0, Stirling PDF 3.6.3 and Preview 11.0 on the same Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. The order changed each round, and the middle of three times counts. For opening and for eight page jumps, the clock stopped when the whole window, including the page, was finished and still. For deleting a page and saving, it stopped when the new file was complete, and all 599 remaining pages were right in every saved file. The first tenth of a second behind the fastest app costs no points, or eight tenths for the eight jumps. If we stop at the finished page and ignore toolbars and side panels, ONLYOFFICE gets an A and Preview a D, and the other two keep their grades. Stirling PDF needs one more click to open a second file, and that wait counts. Preview went back to the last page we had viewed in the book, while the others started on page 1. A check with a fresh copy gave Preview the same grade. We timed opening and jumping about an hour after saving, in new rounds of the same apps. This replaces our December 26 test of PdfCraft and ONLYOFFICE, where ONLYOFFICE took more than twice as long to save. We don’t know why it was slower then.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pdf-editors/README.md",
  images: [],
  runs: [
    {
      app: "PdfCraft",
      tasks: [
        {
          task: "Open a 600-page PDF",
          ms: [1787, 1802, 1786],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight pages",
          ms: [1503, 1485, 1516],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Delete page 444 and save a new PDF",
          ms: [1996, 2003, 2001],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "ONLYOFFICE Document Editor",
      tasks: [
        {
          task: "Open a 600-page PDF",
          ms: [2917, 2947, 2936],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight pages",
          ms: [1793, 1770, 1750],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Delete page 444 and save a new PDF",
          ms: [1815, 1804, 1764],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Stirling PDF",
      tasks: [
        {
          task: "Open a 600-page PDF",
          ms: [2298, 2231, 2252],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight pages",
          ms: [7198, 7181, 7221],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Delete page 444 and save a new PDF",
          ms: [2934, 2892, 2932],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Preview",
      tasks: [
        {
          task: "Open a 600-page PDF",
          ms: [2847, 2817, 2832],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight pages",
          ms: [3833, 3866, 3850],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Delete page 444 and save a new PDF",
          ms: [5178, 5178, 5211],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
