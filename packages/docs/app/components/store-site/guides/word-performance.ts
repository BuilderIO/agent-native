import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**LibreOffice Writer opened a very long illustrated document and replaced text in it soonest, and WordCraft saved it a little sooner.** Replacing took more than a minute and a half in ONLYOFFICE and over twenty seconds in GenOffice Docs, against about a second and a half in Word and WordCraft.";
const note =
  "All five apps used the same illustrated book, The Range of Light. We repeated it to make an unusually long document, so the differences are big enough to time.";
const method =
  "December 28, 2026 · We used the middle time of five rounds for each job. Every app opened the same Word file, four.docx: 836,392 words, 49 pictures, 1,330 pages as Word counts them and 5,831,357 bytes. Opening ran from the Open click in the file window until page one was completely drawn. For replacing, we changed “mountain” to “icefield” 2,584 times, matching case, and timed from the click on Replace All until the page and the app’s own finished message stopped changing. For saving a copy, we added the wait for the save window and the wait for the finished file, leaving out our typing and clicking. LibreOffice Writer also asks which format to keep, and that wait counts. We checked every saved file for the full text, all 2,584 changes and all 49 pictures. Each job started with a fresh start of the app. All ran on one Mac with an M4 Max chip, 48 GB of memory and macOS 27.2: Microsoft Word 16.118, LibreOffice Writer 26.8.4.1, ONLYOFFICE 10.0.0, GenOffice 0.15.893 and the WordCraft 0.21.0 web edition that Get installs.";
const limits =
  "The test says nothing about how well formatting survives. We ignored spelling underlines and the cursor. Word’s opening time ranged from about 1.4 to 3.3 seconds between rounds. WordCraft’s first save took more than three seconds, against about one in the other four rounds. Not graded: a December 25 save test with a 418,000-word document. Writer took 0.26 seconds, WordCraft’s web edition 0.47, Word 1.09 and ONLYOFFICE 1.65, so Writer won it. The test above, which also counts the wait for the save window and Writer’s question about the format, replaced it. We didn’t record why.";

export const wordTrial: Trial = {
  fullGroup: true,
  summary,
  method: note + " " + method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/word-processors/README.md",
  images: [],
  runs: [
    {
      app: "Microsoft Word",
      tasks: [
        {
          task: "Open an 836,000-word document",
          ms: [2740, 1380, 3256, 2767, 1409],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace 2,584 matches in an 836,000-word document",
          ms: [1463, 1237, 1178, 1373, 1400],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save an 836,000-word document as .docx",
          ms: [5763, 4888, 5228, 4872, 5256],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "WordCraft",
      tasks: [
        {
          task: "Open an 836,000-word document",
          ms: [3296, 3213, 3242, 3282, 3179],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace 2,584 matches in an 836,000-word document",
          ms: [1475, 1421, 1363, 1320, 1444],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save an 836,000-word document as .docx",
          ms: [3349, 1085, 1242, 1092, 1221],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "LibreOffice Writer",
      tasks: [
        {
          task: "Open an 836,000-word document",
          ms: [1991, 1459, 1589, 1345, 1317],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace 2,584 matches in an 836,000-word document",
          ms: [275, 239, 258, 240, 243],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save an 836,000-word document as .docx",
          ms: [1794, 1179, 1428, 1106, 1311],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "ONLYOFFICE Document Editor",
      tasks: [
        {
          task: "Open an 836,000-word document",
          ms: [6986, 6775, 7021, 6745, 6743],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace 2,584 matches in an 836,000-word document",
          ms: [98621, 99210, 97651, 99127, 96969],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save an 836,000-word document as .docx",
          ms: [3852, 3419, 3571, 3434, 4753],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "GenOffice Docs",
      tasks: [
        {
          task: "Open an 836,000-word document",
          ms: [2959, 3615, 3618, 3597, 3568],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace 2,584 matches in an 836,000-word document",
          ms: [23186, 22687, 22332, 23179, 22284],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save an 836,000-word document as .docx",
          ms: [2545, 2380, 2333, 2807, 2300],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

export const wordPerformance = {
  summary,
  note,
  method,
  limits,
  scope:
    "Writer was soonest to open the book and replace text, and the editors differed most at replacing.",
  evidence: "How we timed it, and every run",
  shortLabels: {
    "Open an 836,000-word document":
      "Open an illustrated document\n836,000 words · 49 images",
    "Replace 2,584 matches in an 836,000-word document":
      "Replace all 2,584 matches\n836,000 words",
    "Save an 836,000-word document as .docx":
      "Save a new .docx file\n836,000 words · 49 images",
  },
};

// An older two-app test. The five-app test sets the grades, so these are times only.
export const genOfficeDocsTrial: Trial = {
  platform: "mac",
  fullGroup: true,
  metric: "Editing a 2,400-page Word document",
  scope: "Three rounds on one Mac, December 26 and 27, 2026",
  summary:
    "**LibreOffice Writer opened the long document and let us edit its last line much sooner than GenOffice Docs.** Text appeared sooner in GenOffice, but we needed the last page, and it loads the whole document first. Shorter documents may feel different.",
  method:
    "We restarted each app for each turn on the same Mac and used the middle of three times. We opened a short file first, then timed opening an 837,604-word document through the file chooser, jumping to the end and deleting the last digit. We also timed deleting that digit and saving a fresh copy in place, and replacing “sluice” with “floodgate” 2,743 times.\n\nIn both PDF exports of our three-page test file, GenOffice split one line between the bottom of page 2 and the top of page 3, cutting through the letters. Writer exported it correctly. We chose Replace All instead of PDF export before timing. After round one, before anyone read the times, we switched from Save As to Save in both apps because our timer kept rejecting the save window. After a practice run failed, we raised the longest allowed gap between file checks from 10 to 50 milliseconds.\n\nBoth apps ran signed out with network access. GenOffice made automatic connections at startup and between jobs. We tested GenOffice 0.15.259 and LibreOffice 26.8.4.1. GenOffice offered 0.15.893 and we left it uninstalled.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/genoffice-writer/README.md",
  images: [],
  runs: [
    {
      app: "GenOffice Docs",
      tasks: [
        {
          task: "Open and edit the last line",
          ms: [34920.87037497759, 46855.90754160285, 32261.131541609764],
          rounds: [1, 2, 3],
        },
        {
          task: "Edit the last line and save",
          ms: [2300.4112499952316, 2327.3566666841507, 2326.87283334136],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace 2,743 matches",
          ms: [8062.641499996185, 7788.006458342075, 7851.401958346367],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "LibreOffice Writer",
      tasks: [
        {
          task: "Open and edit the last line",
          ms: [2735.574000030756, 2712.1331249773502, 2820.0876249969006],
          rounds: [1, 2, 3],
        },
        {
          task: "Edit the last line and save",
          ms: [532.5812500417233, 519.6885417103767, 515.4070416986942],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace 2,743 matches",
          ms: [180.53412500023842, 134.30291664600372, 157.05674999952316],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
