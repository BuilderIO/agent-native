import type { Trial } from "../store-fieldwork";
export const cursorTrial = {
  summary:
    "**Zed finished all three large-file edits first**, followed by Microsoft’s VS Code, Cursor and VS Code (OSS). These edits work without signing in. The grade tells you nothing about how quickly Tab suggests code or an agent finishes a task.",
  fullGroup: true,
  platform: "mac",
  scope: "Three rounds per job · Mac · December 30, 2026",
  gradeNotes: {
    "VS Code":
      "VS Code sorted and saved 800,000 lines faster than Cursor or VS Code (OSS), but Zed finished first.",
    Cursor:
      "Cursor took between 8% and 26% longer than VS Code on these large edits.",
    "VS Code (OSS)":
      "VS Code (OSS) took about a third longer than VS Code to sort and save 800,000 lines.",
  },
  method:
    "December 30, 2026 · We tested Microsoft VS Code 1.151.1, Cursor (now Grok Build) 3.36.4, Zed 1.33.0 and VS Code (OSS), which is code-server 4.150.0 running inside Agent-Native 0.2.2050. All four ran on one M4 Mac mini with 16 GB of memory and macOS 26.6.2, signed out, with made-up text files of 27 and 49 MB. We didn’t measure startup, opening files, typing, AI or projects with many files. Small files may give different results.\n\nWe used the same keyboard shortcuts in all four apps and saved straight after each command. The clock ran from just before the shortcut until the screen showed the finished result and the saved file had stopped changing, whichever came later. Every saved file matched the expected result. The apps took turns going first. VS Code, Cursor and Zed restarted with a fresh profile before each job. VS Code (OSS) kept one server session open, and we opened a new file for each job. It warned that each file was large, and we chose Open Anyway before the clock started. Agent-Native also stayed open, hidden, while we timed the other three. Cursor started with its option that skips the first-run sign-in screen.\n\nThese times replace our December 28 test.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/vs-code-cursor/README.md",
  images: [],
  runs: [
    {
      app: "VS Code",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [2417.1, 2317.0, 2393.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [1234.1, 1091.0, 1219.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Remove duplicate lines from 5,440,000 lines and save",
          ms: [2579.9, 2515.5, 2516.7],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Cursor",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [2571.0, 2623.4, 2592.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [1478.2, 1444.5, 1471.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Remove duplicate lines from 5,440,000 lines and save",
          ms: [3128.7, 3206.9, 3178.1],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "VS Code (OSS)",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [3200.4, 3184.3, 3217.2],
          rounds: [1, 2, 3],
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [2154.3, 2150.4, 2138.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Remove duplicate lines from 5,440,000 lines and save",
          ms: [3839.9, 3765.5, 3757.6],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Zed",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [240.8, 250.5, 242.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [221.6, 218.1, 210.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Remove duplicate lines from 5,440,000 lines and save",
          ms: [429.0, 423.0, 415.6],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
