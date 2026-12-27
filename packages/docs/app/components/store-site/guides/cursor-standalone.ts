import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const cursorStandaloneTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  metric: "Cursor and standalone code-server",
  scope: "Five rounds on one Mac · December 27, 2026",
  summary:
    "**Cursor finished all three large edits sooner.** Changing a whole file to uppercase took about half as long in Cursor. This comparison uses standalone code-server. The VS Code (OSS) grade in the table covers the version inside Agent-Native.",
  method:
    "Cursor ran as the signed-out Grok Build 3.36.4 desktop app on an M4 Mac with macOS 26.6.2. We ran code-server 4.150.0 (Code 1.150.0) directly on the Mac with Chrome running without a visible window. Both started with fresh profiles. An extension timed each command through saving the file. We selected the text beforehand and checked every saved file afterward. We added two rounds because Cursor’s uppercase times varied by more than 15%.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/cursor-standalone.md",
  images: [],
  runs: [
    {
      app: "Cursor",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [2480.99, 2428.03, 2325.01, 2448.97, 2404.44],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [1139.17, 1158.74, 904.01, 1196.78, 910.99],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Remove duplicate lines and save",
          ms: [3179.23, 3240.2, 3252.01, 3137.76, 3261.69],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
      ],
    },
    {
      app: "code-server",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [3252.72, 3367.23, 3353.88, 3359.18, 3386.18],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [2240.89, 2260.09, 2261.78, 2258.57, 2285.19],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Remove duplicate lines and save",
          ms: [3765.34, 3809.43, 3783.24, 3851.11, 3855.45],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
      ],
    },
  ],
};
