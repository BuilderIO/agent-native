import type { Trial } from "../store-fieldwork";
const summary =
  "**Zed was much faster at all three large-file jobs.** Cursor sorted slightly faster than VS Code. VS Code was slightly faster at changing text to uppercase and removing duplicate lines.";
export const cursorTrial = {
  summary,
  fullGroup: true,
  platform: "mac",
  ownSession: ["Zed"],
  scope: "Three to five rounds per job · Mac · December 27, 2026",
  gradeNotes: {
    Cursor:
      "Cursor took 2.5 seconds to sort 800,000 lines and save. Zed took 0.2. VS Code was about as slow as Cursor in all three large-file jobs.",
  },
  method:
    "December 27, 2026 · We tested Microsoft VS Code 1.151.1, Cursor (now Grok Build) 3.36.4 and Zed 1.33.0 on one M4 Mac mini with 16 GB of memory and macOS 26.6.2. We used fresh profiles, signed out, and made-up text files of 27 and 49 MB. We checked every saved file against the expected result. We didn’t measure startup, opening files, typing, AI or projects with many files. Small files may give different results.\n\nIn VS Code and Cursor an extension timed each command until the app reported the file saved. Zed couldn’t run it, so we timed from just before the keyboard shortcut to the last file change on disk. VS Code and Cursor took turns going first on sorting and uppercase. We added two rounds to the planned three for both jobs because Cursor’s uppercase times varied by more than 15%. Zed ran those jobs later that day. We restarted Zed before each job and the others once per round. Rechecking both jobs with a restart before each changed times by at most 13.4%, for uppercase in VS Code. We couldn’t trim trailing spaces in Zed on the large file, so we chose duplicate removal before timing that job. All three took turns going first. The December 24 test used different files and jobs, so its times aren’t directly comparable.",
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
          task: "Remove duplicate lines from 5,440,000 lines and save",
          ms: [2828.65, 2909.63, 2829.11],
          rounds: [1, 2, 3],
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
          task: "Remove duplicate lines from 5,440,000 lines and save",
          ms: [3166.56, 3095.79, 3094.93],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Zed",
      tasks: [
        {
          task: "Sort 800,000 lines and save",
          ms: [170.87, 171.16, 167.72],
          rounds: [1, 2, 3],
        },
        {
          task: "Change 49 MB of text to uppercase and save",
          ms: [144.91, 145.29, 144.12],
          rounds: [1, 2, 3],
        },
        {
          task: "Remove duplicate lines from 5,440,000 lines and save",
          ms: [378.77, 367.1, 371.99],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
