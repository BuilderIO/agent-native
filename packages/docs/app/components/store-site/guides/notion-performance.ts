import type { Trial } from "../store-fieldwork";

const summary =
  "**AppFlowy imported, exported and reopened a very long page much faster than Notion.** A long file without blank lines is cut off by Notion at 100,000 characters, although it says the import is complete.";
const method =
  "We ran this test on December 27, 2026, on one Mac with an Apple M4 chip and 16 GB of memory. We used the AppFlowy 0.16.0 and Notion 7.48.0 Mac apps, with Notion signed in and online. Both got the same file of 135,007 words. Each app did three rounds, taking turns going first, and the middle time counts. An import ends when the app says it is complete and lists the page. An export runs from the click until the save window is ready, then from Save until the file is complete. For reopening, we quit the app fully and timed from its launch until the long page showed and stayed still. Each app gets a tenth of a second per action without a deduction.";
const limits =
  "All six exports had every word and the last line. We also put the same words in one block with no blank lines: Notion kept 12,346 of them, cutting the paragraph at 100,000 characters, while it said the import was complete. With a blank line every 10 lines it kept everything. Opening a page that was already imported took under a second in both apps, so it isn’t counted. Shorter pages may feel much closer.";

const importTask = "Import a 135,007-word file";
const exportTask = "Export the long page";
const reopenTask = "Quit and reopen to the long page";

export const notionTrial: Trial = {
  platform: "mac",
  graded: true,
  fullGroup: true,
  metric: "AppFlowy and Notion on a Mac",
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
          ms: [3831.6, 3844.3, 3842],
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

const affineSummary =
  "**AppFlowy opens a very long page much faster than AFFiNE**, and importing one is quicker too. AFFiNE jumps to the end of a long page faster. Notion wasn’t timed here, so this says nothing about how it compares.";
const affineMethod =
  "We timed AppFlowy 0.15.3 and AFFiNE 0.27.4 on December 26, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). Both used the same three made-up Markdown files, each with about 90,000 words and about 475 KB. We didn’t sign in to either app. Each app did every job five times, the apps took turns going first, and the middle time counts. Every round started from a fresh copy of the same prepared workspace. Each app gets a tenth of a second per job without a deduction.";
const affineLimits =
  "Each job ends when the result is on screen and the page stays still for the next 0.2 seconds, which aren’t counted. Neither app opens an imported page by itself, so the import has two parts: from confirming the file until you can open the page, then from that click until the page is shown. The time our script needed between the two isn’t counted. In AppFlowy the first part ends when the import window has closed. Its “Import completed” message stays on screen for about two and a half more seconds. If we counted those too, AFFiNE’s letter would stay the same. Jumping to the end takes one press of the End key. It’s the only job AFFiNE won. We also timed finding a word in a long page. The middle times were 0.78 seconds in AppFlowy and just under one second in AFFiNE. A job only counts if at least one app needs a second, so we left it out. With it, AFFiNE’s letter would stay the same. A page of about 10,000 words opened in AFFiNE in about 0.4 seconds in a single check outside this test, so everyday notes may feel much closer. Both apps ran without the internet, behind a local proxy that refused every connection. For AppFlowy we also used the Mac’s own network block. AFFiNE crashed every time we quit it in this offline setup. That happened after the timing. When we reopened a page after one of these crashes, its first heading and last line were still there. We don’t know if it happens with a normal connection. AppFlowy quit normally.";
export const appFlowyAffineTrial: Trial = {
  platform: "mac",
  graded: true,
  apart: true,
  fullGroup: true,
  linkThrough: "AppFlowy",
  metric: "AppFlowy and AFFiNE on a Mac",
  scope: "Five rounds each · December 26, 2026",
  summary: affineSummary,
  method: affineMethod + " " + affineLimits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/appflowy-affine/README.md",
  images: [],
  runs: [
    {
      app: "AppFlowy",
      tasks: [
        {
          task: "Import a 90,000-word page and open it",
          ms: [1498.2, 1512.8, 1494.1, 1489.4, 1527],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a 90,000-word page",
          ms: [349.2, 372.1, 345.2, 354.9, 353.2],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to the end of a 90,000-word page",
          ms: [1260.8, 1264, 1277.4, 1257.4, 1255.9],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "AFFiNE",
      tasks: [
        {
          task: "Import a 90,000-word page and open it",
          ms: [7503.5, 7382.1, 7490.6, 7439.4, 7316.8],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a 90,000-word page",
          ms: [5737.2, 5959.9, 5796.7, 5861.5, 5975.4],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to the end of a 90,000-word page",
          ms: [581.2, 562.6, 612.7, 606.9, 631.3],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
