import type { Trial } from "../store-fieldwork";

const summary =
  "Cursor and VS Code were close on three large files. Cursor sorted slightly faster. VS Code was slightly faster at changing text to uppercase and removing extra spaces.";
export const cursorTrial: Trial = {
  summary,
  fullGroup: true,
  platform: "mac",
  scope: "Five rounds per job · Mac · December 27, 2026",
  method:
    "We used Microsoft’s VS Code 1.151.1 and Cursor, now called Grok Build 3.36.4, signed out with fresh profiles on an M4 Mac mini with 16 GB of memory and macOS 26.6.2. We used made-up text files of 27, 49 and 42 MB. The same extension in each editor ran each command directly and timed it through saving. We checked all 30 saved files. This test leaves out startup, opening files, typing, AI and projects with many files. We alternated which app went first. We planned three rounds and added two after Cursor’s uppercase times varied by more than 15%. We give no letters for this test because Zed sorted much faster than VS Code on December 24 and hasn’t finished these jobs. That earlier test used different files and tasks, so the times aren’t directly comparable.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/vs-code-cursor/README.md",
  images: [],
  runs: [
    {
      app: "VS Code",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [2622.24, 2642.28, 2717.41, 2583.56, 2607.72],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [1143.98, 1158.69, 1137.97, 1118.82, 1123.49],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Trim trailing spaces on 1,200,000 lines and save",
          ms: [1254.82, 1258.68, 1312.55, 1285.42, 1290.25],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Cursor",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [2335.41, 2452.59, 2458.08, 2557.34, 2468.96],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [958.85, 999.4, 1193.47, 1167.21, 1177.34],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Trim trailing spaces on 1,200,000 lines and save",
          ms: [1429.44, 1419.25, 1426.01, 1414.71, 1458.54],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
  unranked: true,
};
