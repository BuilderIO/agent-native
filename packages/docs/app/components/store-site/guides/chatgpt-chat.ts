import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**Jan was quickest at pasting a long draft**, while Gemini was much the slowest at replacing one. Opening felt much the same in all four.";

export const chatPerformance = {
  summary,
  scope: "Seven rounds per job · Mac · December 28, 2026",
  method:
    "We tested ChatGPT, Open WebUI 0.14.3, Jan 0.8.8 and Gemini in one session on an M4 Mac with 16 GB of memory and macOS 26.6.2. The three web apps ran in Chrome 159. ChatGPT and Gemini were signed out and loaded over the internet. Open WebUI’s local server was already running with sign-in off. Jan ran as a desktop app. None of the apps had saved chats, and we sent nothing to an AI. We pressed real keys, recorded the screen and stopped each clock when the next letter we typed appeared. Opening started with the app fully closed and includes starting Chrome for the web apps. We pasted a 28,900-character log with 14,402 lines, replaced it with a revised log, then cleared the box. After each edit we checked the whole draft. The first app changed every round.",
  limits:
    "Some times varied by more than 15%, so we ran seven rounds, kept them all and used the middle time. ChatGPT opened in 0.77 to 1.12 seconds. Gemini replaced the draft in about 8.2 seconds in three rounds, 9.2 in one and 11.5 to 11.9 in the other three. Jan and Gemini cleared the box in about 0.2 seconds, varying by about 0.03. We don’t know why the times differed. These jobs don’t include reopening saved chats or waiting for an AI reply. In a separate test on December 27, opening a saved 600-message chat took Jan about 2.6 seconds and Open WebUI about 0.09. It doesn’t count toward these grades. Open WebUI was timed with its server already running. With the server stopped, opening took about 10 seconds, and Open WebUI would get a D and come last.",
  evidence: "How we timed it, and every run",
};

export const chatTrial = {
  graded: true,
  plannedRounds: 7,
  fullGroup: true,
  platform: "mac",
  scope: chatPerformance.scope,
  summary: chatPerformance.summary,
  method: chatPerformance.method + " " + chatPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/chatgpt-chat/README.md",
  images: [],
  runs: [
    {
      app: "ChatGPT",
      tasks: [
        {
          task: "Open and type a letter",
          ms: [1123.037, 774.67, 986.658, 795.598, 875.705, 806.926, 856.261],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Paste a 28,900-character log",
          ms: [743.988, 741.448, 740.559, 744.71, 745.004, 739.97, 738.425],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Replace the whole draft",
          ms: [
            1282.764, 1292.541, 1279.097, 1298.677, 1286.915, 1286.265,
            1295.466,
          ],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Clear the whole draft",
          ms: [977.416, 979.313, 970.337, 974.84, 988.931, 966.465, 981.911],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
      ],
    },
    {
      app: "Open WebUI",
      tasks: [
        {
          task: "Open and type a letter",
          ms: [
            1013.495, 1060.263, 990.277, 1013.426, 1023.683, 1043.589, 1028.966,
          ],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Paste a 28,900-character log",
          ms: [
            1023.119, 1061.322, 1005.316, 1067.139, 1034.627, 1055.594,
            1058.691,
          ],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Replace the whole draft",
          ms: [476.795, 480.537, 459.776, 454.598, 473.644, 455.269, 448.627],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Clear the whole draft",
          ms: [
            1547.697, 1556.286, 1534.394, 1548.662, 1560.4, 1558.263, 1523.357,
          ],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
      ],
    },
    {
      app: "Jan",
      tasks: [
        {
          task: "Open and type a letter",
          ms: [956.93, 944.809, 958.385, 963.219, 962.073, 940.248, 968.502],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Paste a 28,900-character log",
          ms: [339.138, 355.114, 354.31, 370.047, 354.583, 354.156, 370.09],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Replace the whole draft",
          ms: [405.361, 396.437, 403.843, 417.558, 420.789, 417.116, 420.224],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Clear the whole draft",
          ms: [193.702, 182.343, 210.498, 180.939, 212.415, 205.065, 202.223],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
      ],
    },
    {
      app: "Gemini",
      tasks: [
        {
          task: "Open and type a letter",
          ms: [
            1096.126, 1056.972, 1030.604, 989.879, 1083.657, 1035.238, 1005.83,
          ],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Paste a 28,900-character log",
          ms: [
            1397.506, 1401.866, 1393.613, 1411.994, 1407.597, 1390.892,
            1409.979,
          ],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Replace the whole draft",
          ms: [
            11629.262, 11942.111, 11528.055, 8240.332, 9248.33, 8246.053,
            8237.146,
          ],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Clear the whole draft",
          ms: [189.929, 212.411, 220.719, 204.064, 194.446, 207.009, 203.898],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
      ],
    },
  ],
} satisfies Trial;
