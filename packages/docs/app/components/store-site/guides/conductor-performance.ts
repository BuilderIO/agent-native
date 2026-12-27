import type { Trial } from "../store-fieldwork";

const summary =
  "T3 Code printed four million lines in 1.20 seconds and Emdash took 2.29 seconds. T3 Code also reopened the project sooner.";
export const terminalTrial = {
  summary,
  fullGroup: true,
  platform: "mac",
  scope: "Five rounds per job · Mac · December 27, 2026",
  method:
    "We used T3 Code Beta 0.1.17 and Emdash 1.2.24 with a sample local Git project on an M4 Mac with 16 GB of memory and macOS 26.6.2. We left the network on but made no model calls or pushes. We added up 12 cycles from clicking to open a terminal until the new prompt had focus and from closing it until the original prompt regained focus, including T3 Code’s confirmation. We timed printing an 88 MB file from pressing Enter through the last line and a fresh prompt. After quitting, we timed each launch until the project name appeared and the terminal control was usable. Emdash restores the terminal automatically. In T3 Code you click to open it. We verified the prompt after timing. T3 Code went first in odd rounds. We added rounds four and five because one terminal took 1.05 seconds to open in round two, bringing that round’s total to 2.15 seconds. We kept all five rounds, including the 91.7% spread for that job.",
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
  apart: false,
} satisfies Trial;

export const terminalPerformance = {
  summary,
  scope: terminalTrial.scope,
  method: terminalTrial.method,
  limits:
    "We tested local terminal work against Emdash. Conductor wasn’t in the test and we didn’t time AI responses.",
  evidence: "How we timed the terminals and every run",
};
