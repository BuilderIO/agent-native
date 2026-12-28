import type { Trial } from "../store-fieldwork";
export const cursorTrial = {
  summary:
    "**Zed was much faster at all three large-file jobs.** VS Code came second, then Cursor. VS Code (OSS) was the slowest of the four.",
  fullGroup: true,
  platform: "mac",
  scope: "Three rounds per job · Mac · December 28, 2026",
  gradeNotes: {
    "VS Code":
      "VS Code took 2.3 seconds to sort 800,000 lines and save. Zed took 0.2.",
    Cursor:
      "Cursor took 2.5 seconds to sort 800,000 lines and save. Zed took 0.2. Cursor took between 9% and 30% longer than VS Code.",
    "VS Code (OSS)":
      "VS Code (OSS) took 3.1 seconds to sort 800,000 lines and save. VS Code took 2.3 and Zed took 0.2.",
  },
  method:
    "December 28, 2026 · We tested Microsoft VS Code 1.151.1, Cursor (now Grok Build) 3.36.4, Zed 1.33.0 and VS Code (OSS), which is code-server 4.150.0 running inside Agent-Native 0.2.2050. All four ran on one M4 Mac mini with 16 GB of memory and macOS 26.6.2, signed out, with made-up text files of 27 and 49 MB. We didn’t measure startup, opening files, typing, AI or projects with many files. Small files may give different results.\n\nWe used the same keyboard shortcuts in all four apps and saved straight after each command. The clock ran from just before the shortcut to the last change to the file on disk. Every saved file matched the expected result. The apps took turns going first. VS Code, Cursor and Zed restarted with a fresh profile before each job. VS Code (OSS) kept one server session open, and we opened a new file for each job. It warned that each file was large, and we chose Open Anyway before the clock started without changing any settings. Agent-Native also stayed open, hidden, while we timed the other three.\n\nWe repeated round 2 for all four apps because other processes used 11.6% of the processor just before Zed removed duplicate lines, compared with 0.1% to 0.3% for the other apps. Our limit is a 10-point difference between apps on the same job. The script repeated all three jobs, but only duplicate removal exceeded the limit. We kept the original sorting and uppercase times. The excluded duplicate-removal times in milliseconds were 2,501.75 for VS Code, 3,127.18 for Cursor, 3,623.45 for VS Code (OSS) and 342.50 for Zed. These times replace our December 24 and December 27 tests.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/vs-code-cursor/README.md",
  images: [],
  runs: [
    {
      app: "VS Code",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [2348.45, 2348.51, 2346.24],
          rounds: [1, 2, 3],
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [1091.66, 1059.75, 1036.25],
          rounds: [1, 2, 3],
        },
        {
          task: "Remove duplicate lines from 5,440,000 lines and save",
          ms: [2542.76, 2507.95, 2550.23],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Cursor",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [2553.37, 2549.62, 2541.63],
          rounds: [1, 2, 3],
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [1396.75, 1382.53, 1356.09],
          rounds: [1, 2, 3],
        },
        {
          task: "Remove duplicate lines from 5,440,000 lines and save",
          ms: [3082.7, 3129.64, 3073.55],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "VS Code (OSS)",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [3070.81, 3088.81, 3166.64],
          rounds: [1, 2, 3],
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [2053.27, 2041.5, 2081.18],
          rounds: [1, 2, 3],
        },
        {
          task: "Remove duplicate lines from 5,440,000 lines and save",
          ms: [3578.94, 3578.34, 3649.73],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Zed",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [160.58, 161.41, 164.39],
          rounds: [1, 2, 3],
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [135.34, 135.12, 136.05],
          rounds: [1, 2, 3],
        },
        {
          task: "Remove duplicate lines from 5,440,000 lines and save",
          ms: [351.76, 350.49, 353.15],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
