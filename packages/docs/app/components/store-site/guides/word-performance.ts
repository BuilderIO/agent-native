import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**LibreOffice Writer opened and saved long illustrated documents fastest, while WordCraft was quickest at replacing text throughout a draft.** That edit took over five minutes in ONLYOFFICE and just seconds in Word and the other two editors.";
const note =
  "All four apps used the same illustrated book, The Range of Light. We repeated it to make unusually long documents, so the differences are big enough to time.";
const method =
  "December 25, 2026 · We used the median of three rounds per job. The book itself has 209,128 words and 13 pictures. We used longer versions built by repeating the book. The one we opened has 836,392 words, 49 pictures and about 1,300 pages. We added up four waits: for the Open command, for choosing the file, for the first page to be complete, and for a typed Return to show on it. The one for replacing has 1,672,744 words. We changed “mountain” to “icefield” 5,168 times, matching case and including words such as “mountains”. Both words were already filled in. We timed from the click on Replace All to the last change on screen, then checked the saved file for all 5,168 changes. The one for saving has 418,216 words and 25 pictures, and we first made 708 untimed replacements of “glacier” in it. We saved it under a new name as a .docx file. We timed from the last click or key that starts the save until the finished file was complete. Choosing the name and folder isn’t in the time. WordCraft’s web edition saves through Chrome’s save window. We checked the text, the replacements and the number of pictures, but not the formatting. Each app ran three times on its own Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2 (Word 16.118.1, WordCraft in Chrome 159.0.8154.113, LibreOffice Writer 26.8.4.1, ONLYOFFICE 10.0.0). LibreOffice’s three saves come from a repeated series after another login disturbed the first one.";
const limits =
  "The test says nothing about how well formatting survives. In LibreOffice the new word was on the page after about half a second. Our timer waited longer because LibreOffice then drew its red spell-check line under it, and we count until the last visible change. Counted to the new word alone, LibreOffice would get an A and WordCraft a C, so both B grades are close calls.";

export const wordTrial: Trial = {
  fullGroup: true,
  gradeNotes: {
    "GenOffice Docs":
      "On a Mac, we compared GenOffice Docs with LibreOffice Writer on opening, editing, saving and replacing text in a 2,400-page document.",
  },
  separateGradeSources: {
    shared: "LibreOffice Writer",
    other: "Microsoft Word",
    extra: "GenOffice Docs",
    sentence:
      "The table uses the illustrated Word test. We graded GenOffice Docs separately against LibreOffice Writer on a 2,400-page document. Writer keeps its Word test grade here.",
  },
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
          ms: [8366.774791657925, 8442.435791671276, 8562.321083337069],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace 5,168 matches in a 1.7-million-word document",
          ms: [4320.3552916646, 4304.5930833518505, 4369.567666649818],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a 418,000-word document as .docx",
          ms: [1094.3974166810513, 1079.1383750140667, 1123.6120833158493],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "WordCraft",
      tasks: [
        {
          task: "Open an 836,000-word document",
          ms: [2687.7714583277702, 2614.145249992609, 2624.277166649699],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace 5,168 matches in a 1.7-million-word document",
          ms: [1536.5219583511353, 1537.7148333340883, 1541.8968333303928],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a 418,000-word document as .docx",
          ms: [493.9479999989271, 466.0495833158493, 448.00445833802223],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "LibreOffice Writer",
      tasks: [
        {
          task: "Open an 836,000-word document",
          ms: [1813.7495000064373, 1842.7297916710377, 1829.5525833070278],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace 5,168 matches in a 1.7-million-word document",
          ms: [3133.8457083404064, 3119.6475000083447, 3114.775708347559],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a 418,000-word document as .docx",
          ms: [257.63058334589005, 259.4817083477974, 245.78504166007042],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "ONLYOFFICE Document Editor",
      tasks: [
        {
          task: "Open an 836,000-word document",
          ms: [6265.1637916862965, 6096.508791685104, 6201.630583375692],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace 5,168 matches in a 1.7-million-word document",
          ms: [337099.04745835066, 337985.08712500334, 335948.03616666794],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a 418,000-word document as .docx",
          ms: [1656.498750001192, 1646.8674166798592, 1649.9487083554268],
          rounds: [1, 2, 3],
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
    "Word took the longest to open the book, but all four editors saved it in under two seconds.",
  evidence: "How we timed it, and every run",
  shortLabels: {
    "Open an 836,000-word document":
      "Open an illustrated document\n836,000 words · 49 images",
    "Replace 5,168 matches in a 1.7-million-word document":
      "Replace all 5,168 matches\n1.7 million words",
    "Save a 418,000-word document as .docx":
      "Save a new .docx file\n418,000 words · 25 images",
  },
};

export const genOfficeDocsTrial: Trial = {
  graded: true,
  apart: true,
  platform: "mac",
  fullGroup: true,
  metric: "Editing a 2,400-page Word document",
  scope: "Three rounds on one Mac, December 26 and 27, 2026",
  summary:
    "**LibreOffice Writer took 2.74 seconds to open the document and edit the last line. GenOffice Docs took 34.92 seconds.** Text appeared sooner in GenOffice, but we needed the last page. About 33 seconds went into waiting for all 2,400 pages to load. Shorter documents may feel different.\n\nGenOffice’s three opening times ranged from 32.26 to 46.86 seconds, a spread of 42% of the median. We stopped after three rounds because the variation couldn’t change either grade. Even if we subtract the loading wait from each run in both apps, GenOffice still gets a D (20.6 points).\n\nGenOffice Docs earned a D and LibreOffice Writer an A. We used different files and jobs in the illustrated Word test, so the grades aren’t comparable across tests.",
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
