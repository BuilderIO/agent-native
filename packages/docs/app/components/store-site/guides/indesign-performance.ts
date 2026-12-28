import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**DesignCraft saves the most time when you’re sending out proofs.** Exporting a full-book PDF felt roughly six times faster than in InDesign.\n\nDesignCraft also opened a long book noticeably faster, while a book-wide find-and-replace felt quick in both.";
const method =
  "We timed each app on its own Mac mini of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2) on December 25, 2026. We used Adobe InDesign 2027 (22.0.1.10) and DesignCraft 0.22.0 in Google Chrome 159 with an empty profile. Each app did every job three times and the middle time counts. The clock stops when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. The book is a 69.8 MB IDML file with its pictures inside, made from a 28-page booklet repeated four times. Opening runs from the first click on File > Open until the first page has finished appearing. Replacing runs from the first click on Edit > Find/Change until the app has reported 52 replacements, its window is closed and the page has stopped changing. Exporting runs from the first click on File > Export until the PDF of the book with the replaced word is completely written. Starting the apps wasn’t timed.";
const limits =
  "InDesign needs two extra clicks, and they count: OK after replacing (about 0.24 seconds) and Continue to Export in its Check Document window (about 0.9 seconds). Without them InDesign gets 38.1, still a D. The apps ran on two Macs. Making either app’s times 5% faster or slower changes no letter. We checked every PDF: 112 pages, all 52 replaced labels, texts, fonts and pictures. Pictures were compressed but not made smaller, and the PDF wasn’t tagged. Both apps had opened a 28-page file once before the clock started.";

export const indesignTrial: Trial = {
  platform: "mac",
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/indesign-designcraft/README.md",
  images: [],
  runs: [
    {
      app: "Adobe InDesign",
      tasks: [
        {
          task: "Open a 112-page book",
          ms: [11635.7, 11296.9, 11390.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace a word in 52 places",
          ms: [1161.8, 1194.0, 1178.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Export all 112 pages as one PDF",
          ms: [14602.1, 14650.3, 14591.8],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "DesignCraft",
      tasks: [
        {
          task: "Open a 112-page book",
          ms: [4239.3, 4142.6, 4209.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace a word in 52 places",
          ms: [605.9, 630.1, 624.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Export all 112 pages as one PDF",
          ms: [2502.1, 2488.7, 2472.8],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const indesignPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs with one 112-page book, three rounds each · December 25, 2026",
  evidence: "How we timed it, and every run",
};

const scribusSummary =
  "**DesignCraft opened, exported and saved a 112-page book sooner than Scribus on a Mac.** The biggest gap was the PDF export, about 3 seconds against 19.";

export const scribusTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  linkThrough: "DesignCraft",
  scope: "Middle time of three rounds per job · Mac · December 27, 2026",
  summary: scribusSummary,
  method:
    "On December 27, 2026, we timed Scribus 1.6.1 and DesignCraft 0.22.0 in Google Chrome 159 on one Mac with an M4 chip, 16 GB of memory and macOS 26.7.4. Both held the same 112-page book. DesignCraft opened the IDML file. Scribus opened its own copy, converted beforehand, so it did no import. Exporting ran from the File menu until the PDF was written, and saving from Save As until the new file was written. Typing file names wasn’t timed. Each app did each job three times, and we alternated which went first. Each app used its own export settings, and DesignCraft’s PDF was about a third of the size. Its export came after that round’s find-and-replace, so one word in the text differed. Scribus can’t replace the book’s 52 separate labels in one pass, so we didn’t time replacing. DesignCraft also ran this book against InDesign, so we used it to put Scribus on InDesign’s scale.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/indesign-scribus-mac/README.md",
  images: [],
  runs: [
    {
      app: "DesignCraft",
      tasks: [
        {
          task: "Open a 112-page book",
          ms: [4263.9, 4309.3, 4240.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Export all 112 pages as one PDF",
          ms: [2563.0, 2566.9, 2544.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a native copy",
          ms: [1265.1, 1262.9, 1258.5],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Scribus",
      tasks: [
        {
          task: "Open a 112-page book",
          ms: [6522.4, 6507.4, 6527.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Export all 112 pages as one PDF",
          ms: [19174.0, 19092.0, 19167.9],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a native copy",
          ms: [2798.4, 2813.6, 2838.1],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
