import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "LibreOffice Writer opened a long illustrated book fastest, in about two seconds. WordCraft took under three and Microsoft Word about eight. LibreOffice also saved the edited book fastest, but you’d hardly notice that. Replacing one word throughout the book took minutes in ONLYOFFICE and only seconds in the other three.";
const method =
  "December 25, 2026 · Each app got the same illustrated Word documents. For opening, we used four copies of The Range of Light in one document and added the waits for the Open command, file selection, opening the file and seeing Return take effect on the first page. For replacing, we used eight copies and timed the click on Replace All through the last visible change: 5,168 times “mountain” became “icefield”. For saving, we timed the final confirmation until the new Word file was complete. Each app ran three times on its own Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2 (Word 16.118.1, WordCraft in Chrome 159.0.8154.113, LibreOffice Writer 26.8.4.1, ONLYOFFICE 10.0.0). LibreOffice’s three saves come from a repeated series after another login disturbed the first one.";
const limits =
  "The test says nothing about how well formatting survives. In LibreOffice the new word was on the page after about half a second. Our timer waited longer because LibreOffice then drew its red spell-check line under it, and we count until the last visible change. Counted to the new word alone, LibreOffice would get an A and WordCraft a C, so both B grades are close calls.";

export const wordTrial: Trial = {
  fullGroup: true,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/word-processors/README.md",
  images: [],
  runs: [
    {
      app: "Microsoft Word",
      tasks: [
        {
          task: "Open a long illustrated book and type",
          ms: [8366.774791657925, 8442.435791671276, 8562.321083337069],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace a word throughout the book",
          ms: [4320.3552916646, 4304.5930833518505, 4369.567666649818],
          rounds: [1, 2, 3],
        },
        {
          task: "Save as a Word document",
          ms: [1094.3974166810513, 1079.1383750140667, 1123.6120833158493],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "WordCraft",
      tasks: [
        {
          task: "Open a long illustrated book and type",
          ms: [2687.7714583277702, 2614.145249992609, 2624.277166649699],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace a word throughout the book",
          ms: [1536.5219583511353, 1537.7148333340883, 1541.8968333303928],
          rounds: [1, 2, 3],
        },
        {
          task: "Save as a Word document",
          ms: [493.9479999989271, 466.0495833158493, 448.00445833802223],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "LibreOffice Writer",
      tasks: [
        {
          task: "Open a long illustrated book and type",
          ms: [1813.7495000064373, 1842.7297916710377, 1829.5525833070278],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace a word throughout the book",
          ms: [3133.8457083404064, 3119.6475000083447, 3114.775708347559],
          rounds: [1, 2, 3],
        },
        {
          task: "Save as a Word document",
          ms: [257.63058334589005, 259.4817083477974, 245.78504166007042],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "ONLYOFFICE Document Editor",
      tasks: [
        {
          task: "Open a long illustrated book and type",
          ms: [6265.1637916862965, 6096.508791685104, 6201.630583375692],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace a word throughout the book",
          ms: [337099.04745835066, 337985.08712500334, 335948.03616666794],
          rounds: [1, 2, 3],
        },
        {
          task: "Save as a Word document",
          ms: [1656.498750001192, 1646.8674166798592, 1649.9487083554268],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const wordPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs in long illustrated Word documents, three rounds each · December 25, 2026",
  evidence: "How we timed it, and every run",
  shortLabels: {
    "Open a long illustrated book and type": "Open a long book",
    "Replace a word throughout the book": "Replace a word",
    "Save as a Word document": "Save as Word",
  },
};
