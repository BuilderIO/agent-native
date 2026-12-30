import type { Trial } from "../store-fieldwork";

const summary =
  "On a Mac, **Zettlr cut almost a whole book and saved it far faster than MarkText or Typora.** MarkText saved the book as a PDF fastest, and Typora and Zettlr opened it much faster than MarkText.";

const method =
  "We ran this test on December 27, 2026, on one Mac mini with an Apple M4 chip and 16 GB of memory, running macOS 26.6.2. The versions were MarkText 0.24.0, Typora 1.14.18 and Zettlr 4.11.1. All three used the same Markdown book, two novels in one file with three added lines, 1,828,228 bytes: Moby-Dick and Typee by Herman Melville; the copy for cutting also had a final End line. MarkText and Typora were timed first, with four rounds of cutting and PDF export and three of opening. Zettlr ran three rounds later that evening, after a repeat run of Typora came within 3% of its earlier times. The middle time counts for each job. Cutting selects everything but the End line, then cuts and saves. The clock starts at Command-X and Command-S follows about 0.3 s later. Each cut time is the midpoint between the time until the saved file held only that line and the same time without that pause, so it is approximate: Zettlr’s is about 0.2 s, somewhere from 0.04 to 0.37 s, and the letters are the same at either end. PDF uses each app’s own export, with Zettlr’s Simple PDF profile. It runs from the click on Export to the finished file, including the wait for MarkText’s and Typora’s save windows, but not the time we spent choosing where to save. Zettlr shows no save window. Zettlr’s clock starts at the click. MarkText’s and Typora’s start at each app’s first visible reaction to it, because their click times weren’t saved. All three PDFs use A4 paper but lay it out differently: 592 pages from MarkText, 362 from Typora and 453 from Zettlr. Opening runs from the command that opens the file until the title and first paragraph stay on screen, and can read up to 0.1 s quicker than it was. About five seconds later we checked that the end of the book had loaded. Each job gets a tenth of a second without a deduction, and counts only if at least one app needed a second or more.";

const cutTask = "Cut a 1,828,228-byte Markdown book and save it";
const pdfTask = "Export the book as PDF";
const openTask = "Open the whole book";

export const typoraZettlrTrial: Trial = {
  platform: "mac",
  graded: true,
  metric: "MarkText, Typora and Zettlr on a Mac",
  summary,
  method,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/typora-zettlr-mac/three-apps.md",
  ownSession: ["Zettlr"],
  images: [],
  runs: [
    {
      app: "MarkText",
      tasks: [
        {
          task: cutTask,
          ms: [2605.5, 2627, 2618.5, 2606],
          rounds: [2, 3, 4, 5],
        },
        {
          task: pdfTask,
          ms: [2962, 3036, 3093, 2971],
          rounds: [2, 3, 4, 5],
        },
        {
          task: openTask,
          ms: [3188, 3161, 3177],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Typora",
      tasks: [
        {
          task: cutTask,
          ms: [1731, 1714.5, 1727.5, 1712.5],
          rounds: [2, 3, 4, 5],
        },
        {
          task: pdfTask,
          ms: [5966, 6049, 6037, 5985],
          rounds: [2, 3, 4, 5],
        },
        {
          task: openTask,
          ms: [574, 576, 573],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Zettlr",
      tasks: [
        {
          task: cutTask,
          ms: [207, 206, 211],
          rounds: [1, 2, 3],
        },
        {
          task: pdfTask,
          ms: [3826, 3800, 3786],
          rounds: [1, 2, 3],
        },
        {
          task: openTask,
          ms: [664, 654, 675],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const typoraPerformance = {
  summary,
  scope: "MarkText, Typora and Zettlr on a Mac · December 27, 2026",
  method,
  limits:
    "This covers one long plain-text Markdown book on one Mac, in the three named versions. Picture-heavy books or LaTeX PDFs may give different results.",
  evidence: "How we timed it, and every run",
};
