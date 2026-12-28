import type { Trial } from "../store-fieldwork";

const summary =
  "**AppFlowy exported and reopened a very long page fastest, and AFFiNE imported it fastest.** Notion took far longer to import it. It also cuts off a long file without blank lines at 100,000 characters, although it says the import is complete.";
const method =
  "We ran this test on December 27, 2026, on one Mac with an Apple M4 chip and 16 GB of memory. We used the AppFlowy 0.16.0, Notion 7.48.0 and AFFiNE 0.27.5 Mac apps. Notion was signed in to a test workspace, AppFlowy and AFFiNE ran without a cloud sign-in, and the Mac stayed online. All three got the same file of 135,007 words. Each app did three rounds, and the middle time counts. AppFlowy and Notion took turns, and AFFiNE ran its three rounds afterwards. An import runs from the last click that starts it until the app’s notice that it’s complete is fully on screen, before the page is opened. How long the notice then stays on screen isn’t counted. An export runs from the click until the save window is ready, then from Save until the file is complete. For reopening, we quit the app fully and timed from its launch until the long page showed and stayed still. Each app gets a tenth of a second per action without a deduction.";
const limits =
  "All nine exports had every word and the last line. AFFiNE saves one Markdown file, while the other two save a ZIP. We also put the same words in one block with no blank lines: Notion kept 12,346 of them, cutting the paragraph at 100,000 characters, while it said the import was complete. With a blank line every 10 lines it kept everything. Opening the imported page isn’t counted. It took under a second in AppFlowy and Notion and about 1.7 seconds in AFFiNE. Shorter pages may feel much closer.";

const importTask = "Import a 135,007-word file";
const exportTask = "Export the long page";
const reopenTask = "Quit and reopen to the long page";

export const notionTrial: Trial = {
  platform: "mac",
  graded: true,
  fullGroup: true,
  metric: "AppFlowy, Notion and AFFiNE on a Mac",
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/appflowy-notion/README.md",
  images: [],
  runs: [
    {
      app: "AppFlowy",
      tasks: [
        {
          task: importTask,
          ms: [1197.6, 1202.3, 1189],
          rounds: [1, 2, 3],
        },
        {
          task: exportTask,
          ms: [607.5, 611.1, 604.7],
          rounds: [1, 2, 3],
          actions: 2,
        },
        {
          task: reopenTask,
          ms: [643, 643, 651],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Notion",
      tasks: [
        {
          task: importTask,
          ms: [30214.8, 32706.6, 33245.3],
          rounds: [1, 2, 3],
        },
        {
          task: exportTask,
          ms: [3939.6, 3814.8, 3381.4],
          rounds: [1, 2, 3],
          actions: 2,
        },
        {
          task: reopenTask,
          ms: [1874, 1792, 1827],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "AFFiNE",
      tasks: [
        {
          task: importTask,
          ms: [929.2, 950.1, 949.4],
          rounds: [1, 2, 3],
        },
        {
          task: exportTask,
          ms: [949.2, 928.5, 955.4],
          rounds: [1, 2, 3],
          actions: 2,
        },
        {
          task: reopenTask,
          ms: [4038, 4046, 4074],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const notionPerformance = {
  summary,
  scope:
    "Median times for three jobs with a very long page, three rounds each · December 27, 2026",
  method,
  limits,
  evidence: "How we timed it, and every run",
};
