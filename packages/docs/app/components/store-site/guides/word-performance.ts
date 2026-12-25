import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "LibreOffice Writer opened the 836,000-word document fastest, in about two seconds. Replacing 5,168 matches in a 1.7-million-word document took ONLYOFFICE more than five minutes. The other three finished in seconds. To open the document, WordCraft took under three seconds and Microsoft Word about eight. LibreOffice also saved the edited book fastest, but you’d hardly notice that.";
const note =
  "All four apps used the same illustrated book, The Range of Light. We repeated it to make unusually long documents, so the differences are big enough to time.";
const method =
  "December 25, 2026 · The book itself has 209,128 words and 13 pictures. We used longer versions built by repeating the book. The one we opened has 836,392 words, 49 pictures and about 1,300 pages. We added up four waits: for the Open command, for choosing the file, for the first page to be complete, and for a typed Return to show on it. The one for replacing has 1,672,744 words. We changed “mountain” to “icefield” 5,168 times, matching case and including words such as “mountains”. Both words were already filled in. We timed from the click on Replace All to the last change on screen, then checked the saved file for all 5,168 changes. The one for saving has 418,216 words and 25 pictures, and we first made 708 untimed replacements of “glacier” in it. We saved it under a new name as a .docx file. We timed from the last click or key that starts the save until the finished file was complete. Choosing the name and folder isn’t in the time. WordCraft’s web edition saves through Chrome’s save window. We checked the text, the replacements and the number of pictures, but not the formatting. Each app ran three times on its own Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2 (Word 16.118.1, WordCraft in Chrome 159.0.8154.113, LibreOffice Writer 26.8.4.1, ONLYOFFICE 10.0.0). LibreOffice’s three saves come from a repeated series after another login disturbed the first one.";
const limits =
  "The test says nothing about how well formatting survives. In LibreOffice the new word was on the page after about half a second. Our timer waited longer because LibreOffice then drew its red spell-check line under it, and we count until the last visible change. Counted to the new word alone, LibreOffice would get an A and WordCraft a C, so both B grades are close calls.";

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
    "Median times for three jobs in long illustrated Word documents, three rounds each · December 25, 2026",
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
