import type { Trial } from "../store-fieldwork";

const summary =
  "On a Mac, **Zettlr was faster at cutting almost a whole book and at saving it as a PDF, and Typora was faster at saving it as a web page.** The cut took about 1.86 seconds in Typora and 0.24 in Zettlr. The PDF took about 6.2 seconds in Typora and 3.7 in Zettlr, and the web page (HTML) about 1.9 in Typora and 2.8 in Zettlr.";

const method =
  "On December 26, 2026, we timed Typora 1.14.18 and Zettlr 4.11.1 on one Mac mini with an Apple M4 chip and 16 GB of memory, running macOS 26.6.2. We used the same Markdown book in both apps, the text of Moby-Dick with two added lines, 1,828,228 bytes, and a final End line for the cut job, with six rounds each and each app going first in three of them. The middle time counts for each job, with a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more, also with any single round left out. Cutting selects everything but a final End line, then cuts and saves, with the same fixed 230 ms pause between the cut and save keys in both apps; that pause is part of both cut times, and without it Typora would score 34.7, still a D. HTML export uses each app's own HTML export, and PDF uses Typora's PDF export and Zettlr's Simple PDF profile. Each export clock starts at the last click, and stops when the finished file is complete and correct. We checked every exported file's contents against the book: every letter in order, including the chapter numeral that Zettlr's HTML writes as list numbering. In the first three rounds, macOS's notification service was active in the background; we saw no notice over the apps, but we looked before and after each job, not during it. We also timed the same small jobs over and over to see how steady this Mac was. The times varied by 5.1% in the first check, just over our 5% limit, and by 4.5% in a second one. A 5.1% change in one app's times could make Zettlr a B. If both apps' times changed that much in opposite directions, Typora could get a C.";

const cutTask = "Cut a 1,828,228-byte Markdown book and save it";
const htmlTask = "Export the book as HTML";
const pdfTask = "Export the book as PDF";

export const typoraZettlrTrial: Trial = {
  platform: "mac",
  graded: true,
  metric: "Typora and Zettlr on a Mac",
  summary,
  method,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/typora-zettlr-mac/README.md",
  gradeNotes: {
    Typora:
      "Close call: on a steadier run, Typora could get a C. We timed it against Zettlr on a Mac, six rounds each.",
    Zettlr:
      "Close call: on a steadier run, Zettlr could get a B. We timed it against Typora on a Mac, six rounds each.",
  },
  images: [],
  runs: [
    {
      app: "Typora",
      tasks: [
        {
          task: cutTask,
          ms: [1869, 1852, 1857, 1864, 1854, 1853],
          rounds: [1, 2, 3, 4, 5, 6],
        },
        {
          task: htmlTask,
          ms: [1936, 1936, 1959, 1946, 1930, 1951],
          rounds: [1, 2, 3, 4, 5, 6],
        },
        {
          task: pdfTask,
          ms: [6204, 6233, 6231, 6206, 6209, 6227],
          rounds: [1, 2, 3, 4, 5, 6],
        },
      ],
    },
    {
      app: "Zettlr",
      tasks: [
        {
          task: cutTask,
          ms: [244, 240, 240, 242, 237, 240],
          rounds: [1, 2, 3, 4, 5, 6],
        },
        {
          task: htmlTask,
          ms: [2752, 2767, 2758, 2778, 2763, 2764],
          rounds: [1, 2, 3, 4, 5, 6],
        },
        {
          task: pdfTask,
          ms: [3721, 3713, 3701, 3715, 3734, 3771],
          rounds: [1, 2, 3, 4, 5, 6],
        },
      ],
    },
  ],
};

export const typoraPerformance = {
  summary,
  scope:
    "Typora and Zettlr on a Mac, six rounds each. MarkText wasn't in this test.",
  method,
  limits:
    "Only Typora and Zettlr were timed, on a Mac. MarkText wasn't in this test, so it has no speed grade here. This covers one long plain-text Markdown book on one Mac, in the two named versions, and Zettlr's Simple PDF profile rather than a LaTeX build. Picture-heavy books or LaTeX PDFs may give different results.",
  evidence: "How we timed it, and every run",
};

const typoraFollowUpSummary =
  "In a separate three-round test, Zettlr cut and saved the book faster. Typora finished the HTML export sooner. When we pasted at the very end, Typora dropped a line break and the “# ” that marked a heading. We replaced that job in both apps with pasting over a selection. The main grades still use the six-round test.";

export const typoraFollowUp: Trial = {
  platform: "mac",
  graded: true,
  apart: true,
  fullGroup: true,
  metric: "Typora and Zettlr with the same Markdown book",
  scope: "Three rounds on one Mac · December 27, 2026",
  summary: typoraFollowUpSummary,
  method:
    "We used Typora 1.14.18 and Zettlr 4.11.1 on a Mac with the same 1,828,228-byte book. Zettlr’s copy also had a marker line. Typora went first in rounds one and three. We kept the cut results and replaced the short opening task with HTML export. Both apps had the same pause before Save, 250 ms after cutting and 300 ms after pasting. For HTML we timed from the final confirmation and checked the end of the file. Each measurement included a fixed one-second wait to make sure the app had finished. We subtracted it from both apps. File checks were about 12 ms apart.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/typora-zettlr-mac/december-27.md",
  images: [],
  runs: [
    {
      app: "Typora",
      tasks: [
        {
          task: "Cut the whole book and save",
          ms: [2051.4, 2037.1, 1614.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste over a selection and save",
          ms: [921.6, 937.7, 919.2],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the book as HTML",
          ms: [808.9, 817.8, 808.8],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Zettlr",
      tasks: [
        {
          task: "Cut the whole book and save",
          ms: [695.1, 719.1, 728.9],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste over a selection and save",
          ms: [1188.9, 1161.7, 1163.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the book as HTML",
          ms: [3261, 3317, 3234.6],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
