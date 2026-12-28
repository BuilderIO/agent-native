import type { Trial } from "../store-fieldwork";

const summary =
  "T3 Code printed four million lines in 1.20 seconds and Emdash took 2.29 seconds. T3 Code also reopened the project sooner.";
export const terminalTrial = {
  summary,
  fullGroup: true,
  platform: "mac",
  scope: "Five rounds per job · Mac · December 27, 2026",
  method:
    "We used T3 Code Beta 0.1.17 and Emdash 1.2.24 with a sample local Git project on an M4 Mac with 16 GB of memory and macOS 26.6.2. We left the network on but made no model calls or pushes. We added up 12 cycles from clicking to open a terminal until the new prompt had focus and from closing it until the original prompt regained focus, including T3 Code’s confirmation. We timed printing an 88 MB file from pressing Enter through the last line and a fresh prompt. After quitting, we timed each launch until the project name appeared and the terminal control was usable. Emdash restores the terminal automatically. In T3 Code you click to open it. We verified the prompt after timing. T3 Code went first in odd rounds. We added rounds four and five because one terminal took 1.05 seconds to open in round two, bringing that round’s total to 2.15 seconds. We kept all five rounds, including the 91.7% spread for that job. We timed Emdash against T3 Code, not directly against Conductor. For its speed grade, we took how Emdash compared with T3 Code and applied that to T3 Code’s result against Conductor. This assumes the two would differ by as much on the Conductor jobs, which we didn’t measure.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/t3-code-emdash/README.md",
  images: [],
  runs: [
    {
      app: "T3 Code",
      tasks: [
        {
          task: "Open and close a terminal 12 times",
          actions: 24,
          ms: [1131.546668, 2145.7855, 1132.023379, 1123.545916, 1108.197915],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Print 4 million lines",
          ms: [
            1167.698974609375, 1251.65966796875, 1186.395263671875,
            1226.67578125, 1204.751953125,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Reopen the saved project",
          ms: [1144.156291, 1139.949875, 1086.514625, 1080.413708, 1079.931375],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Emdash",
      tasks: [
        {
          task: "Open and close a terminal 12 times",
          actions: 24,
          ms: [1296.111627, 1329.337912, 1331.889164, 1279.566749, 1294.101084],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Print 4 million lines",
          ms: [
            2343.813232421875, 2291.16845703125, 2237.683349609375,
            2334.920654296875, 2273.14892578125,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Reopen the saved project",
          ms: [1883.056167, 1908.816417, 1893.393709, 1893.19725, 1902.51875],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
  gradeNotes: {
    "T3 Code":
      "We compared T3 Code and Emdash on one M4 Mac using local terminal commands and a project restart. Conductor was outside this test.",
    Emdash:
      "We compared T3 Code and Emdash on one M4 Mac using local terminal commands and a project restart. Conductor was outside this test.",
  },
  graded: true,
  linkThrough: "T3 Code",
  apart: false,
} satisfies Trial;

const conductorSummary =
  "Conductor reopened and cloned a project sooner. T3 Code showed a very large file in its terminal much sooner.";
export const conductorTrial = {
  summary: conductorSummary,
  fullGroup: true,
  platform: "mac",
  scope: "Five rounds per job · Mac · December 27, 2026",
  method:
    "We used T3 Code Beta 0.1.17 and Conductor 0.107.2 on one M4 Mac with 16 GB of memory and macOS 27.0.1, and took turns going first. We recorded the screen at 60 frames a second and timed each job from one key press or click to the last change in the app window. For the file, we typed a command that shows a 22 MB, 1,000,000-line file and timed from pressing Return until the last line and a new prompt appeared. For reopening, we quit both apps and timed from clicking the Dock icon until the newest project’s empty chat was drawn. For cloning, we copied a 21,501-file project from a Git server on the same Mac and timed until the new project’s empty chat was drawn. Each round added one more project to each app. In T3 Code, reopening and cloning ended when the branch name appeared. T3 Code’s terminal is a wide panel at the bottom and Conductor’s is a narrower one at the side. Adding a project folder and opening the list of changes took less than a second in both apps, so neither counts.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/conductor-t3-code/README.md",
  images: [],
  runs: [
    {
      app: "Conductor",
      tasks: [
        {
          task: "Show a 22 MB file in the terminal",
          ms: [4146, 4132, 4115, 4148, 4205],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Reopen the app",
          ms: [912, 919, 916, 949, 918],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Clone a 21,501-file project",
          ms: [1490, 1427, 1416, 1397, 1405],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "T3 Code",
      tasks: [
        {
          task: "Show a 22 MB file in the terminal",
          ms: [461, 467, 455, 434, 445],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Reopen the app",
          ms: [1331, 1815, 1654, 1828, 1585],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Clone a 21,501-file project",
          ms: [1814, 1649, 1805, 1619, 1649],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
  gradeNotes: {
    Emdash:
      "We compared T3 Code and Emdash on one M4 Mac using local terminal commands and a project restart. Conductor was outside this test.",
  },
} satisfies Trial;

export const conductorPerformance = {
  summary: conductorSummary,
  scope: conductorTrial.scope,
  method: conductorTrial.method,
  limits: "We timed work on the Mac only, not AI responses.",
  evidence: "How we timed the two apps and every run",
};
