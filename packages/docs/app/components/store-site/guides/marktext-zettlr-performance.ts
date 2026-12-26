import type { Trial } from "../store-fieldwork";

const summary =
  "On Linux, **Zettlr cut the book and saved it fastest, while MarkText exported HTML and PDF fastest.** Zettlr cut and saved in about 0.3 seconds against about 3.6 in MarkText. MarkText exported HTML in under half a second against about 4.6 in Zettlr, and PDF in about 1.8 seconds against about 5.7 in Zettlr. In both exports each app kept every letter of the book; after the cut job only the book's last line remained, as intended.";

const method =
  "On December 26, 2026, we timed MarkText 0.24.0 and Zettlr 4.11.1 on one Linux computer (Ubuntu 24.04, 8 virtual CPUs, 16 GB of memory). Both ran official Linux builds with no account or sign-in. Zettlr used the Pandoc it comes with, and MarkText needed one extra system library to start. We used the same Markdown book in both apps, the text of Moby-Dick with two added lines, 1,828,228 bytes, with three rounds each and the starting app alternating by round. The middle time counts for each job, with a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more. Cutting selects everything but a final End line, then cuts and saves, with the same fixed 230 ms pause between the cut and save keys in both apps; the letters are the same with that pause taken out. HTML export uses each app's own HTML export, and PDF uses Zettlr's Simple PDF profile and MarkText's PDF export. Each export clock starts at the last click. The clock then waits a further second to confirm the finished file has stopped changing, and that second is taken off every export time. Our timer first looked for the file 0.3 seconds after the click, so a shorter export would still show at least that; MarkText's HTML time may therefore be shorter than shown. We checked every exported file's contents against the book: every letter in order, including the chapter numeral that Pandoc writes as list numbering.";

export const marktextZettlrTrial: Trial = {
  platform: "linux",
  graded: true,
  metric: "MarkText and Zettlr on Linux",
  summary,
  method,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/marktext-zettlr/README.md",
  gradeNotes: {
    MarkText:
      "We timed MarkText against Zettlr on Linux, three rounds each. Typora wasn't in this test.",
    Zettlr:
      "We timed Zettlr against MarkText on Linux, three rounds each, using the Pandoc it comes with. Typora wasn't in this test.",
  },
  images: [],
  runs: [
    {
      app: "MarkText",
      tasks: [
        {
          task: "Cut a 1,828,228-byte Markdown book and save it",
          ms: [3550, 3454, 3569],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the book as HTML",
          ms: [456, 456, 456],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the book as PDF",
          ms: [1810, 1760, 1810],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Zettlr",
      tasks: [
        {
          task: "Cut a 1,828,228-byte Markdown book and save it",
          ms: [303, 303, 303],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the book as HTML",
          ms: [4564, 4563, 4664],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the book as PDF",
          ms: [5715, 5715, 5716],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const typoraPerformance = {
  summary: // i18n-ignore: The Typora trial is available only in English.
    "MarkText and Zettlr were timed against each other on Linux. Typora has no grade from this test.",
  scope:
    "MarkText and Zettlr on Linux, three rounds each. Typora wasn't in this test.",
  method,
  limits:
    "Only MarkText and Zettlr were timed, on Linux. Typora wasn't in this test, so it has no speed grade here.",
  evidence: "How we timed it, and every run",
};
