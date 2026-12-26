import type { Trial } from "../store-fieldwork";

const summary =
  "On Linux, **Zettlr cut the book and saved it fastest, while MarkText exported HTML and PDF fastest.** Zettlr cut and saved in about 0.3 seconds against about 3.6 in MarkText. MarkText exported HTML in about 1.5 seconds against about 5.6 in Zettlr, and PDF in about 2.8 seconds against about 6.7 in Zettlr. Both apps kept every letter of the book in all three jobs.";

const method =
  "On December 26, 2026, we timed MarkText 0.24.0 and Zettlr 4.11.1 on one Linux computer (Ubuntu 24.04, 8 virtual CPUs, 16 GB of memory). Both ran official Linux builds with no account or sign-in. Zettlr used the Pandoc it comes with. We used the same made-up Markdown book of 1,828,228 bytes in both apps, with three rounds each and the starting app alternating by round. The middle time counts for each job, with a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more. Cutting selects everything but a final End line, then cuts and saves, with the same fixed 230 ms pause between the cut and save keys in both apps; the letters are the same with that pause taken out. HTML export uses each app's own HTML export, and PDF uses Zettlr's Simple PDF profile and MarkText's PDF export. Each export clock starts at the last click and ends when the finished file stops changing. We checked every exported file's contents against the book: every letter in order, including the chapter numeral that Pandoc writes as list numbering.";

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
      "We timed MarkText against Zettlr on Linux. Typora wasn't in this test.",
    Zettlr:
      "We timed Zettlr against MarkText on Linux, using the Pandoc it comes with. This grade compares only MarkText and Zettlr. Zettlr may also have a separate Mac grade from its test with Typora.",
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
          ms: [1456, 1456, 1456],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the book as PDF",
          ms: [2810, 2760, 2810],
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
          ms: [5564, 5563, 5664],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the book as PDF",
          ms: [6715, 6715, 6716],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
