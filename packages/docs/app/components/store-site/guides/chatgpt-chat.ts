import type { Trial } from "../store-fieldwork";

const summary =
  "How soon can you start typing, switch between long conversations or paste a long report? That’s what the speed grade covers. It tells you nothing about how long the AI takes to reply. Open WebUI’s local server was already running when we launched Chrome. Starting it from scratch brought the typical wait to about five and a half seconds.";

export const chatPerformance = {
  summary,
  scope: "Median of three rounds per job · Mac · December 27 and 28, 2026",
  method:
    "On an M4 Mac running macOS 27.2.1 we alternated Open WebUI 0.14.3 in Chrome 161 and Jan 0.8.8 on the desktop, starting with Open WebUI. We timed launch until the composer accepted a character. From a library of 2,000 chats we opened a 600-message chat with 300 tables, then switched to another with 300 code blocks and a 512-row table. For each chat we stopped when its last line appeared. We used the same synthetic conversations on one Mac and took the middle time of three runs. On December 28 we timed three more jobs on an M4 Mac with 16 GB of memory and macOS 26.7, with Open WebUI 0.14.3 in Chrome 161 and Jan 0.8.8 taking turns. With 2,000 saved chats, we timed launch until a typed letter and the chat list both showed. Then we pasted a 30,000-row report into the message box, and replaced that draft with another 30,000-row report. We checked each full draft. Open WebUI was faster at opening a long chat, switching chats and opening with the chat list shown. Jan was faster at launching and typing, pasting and replacing.",
  limits:
    "Open WebUI’s separate launch with the server stopped took 5.4 to 6.6 seconds. It doesn’t count toward the grade. The test with Jan excluded ChatGPT and Gemini.",
  evidence: "How we timed it, and every run",
};

export const chatTrial = {
  fullGroup: true,
  platform: "mac",
  scope: chatPerformance.scope,
  summary: chatPerformance.summary,
  method: chatPerformance.method + " " + chatPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/chatgpt-chat/README.md",
  gradeNotes: {
    "Open WebUI":
      "The local server was already running. These times measure the interface, not AI answers.",
    Jan: "Jan’s grade covers startup, opening saved chats and editing long drafts. It excludes the wait for an AI reply.",
  },
  images: [],
  runs: [
    {
      app: "Open WebUI",
      tasks: [
        {
          task: "Launch and type a character",
          ms: [1198.751, 1276.253, 1264.768],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a 600-message chat",
          ms: [87.895, 89.976, 87.734],
          rounds: [1, 2, 3],
        },
        {
          task: "Switch to another 600-message chat",
          ms: [241.72, 239.963, 240.335],
          rounds: [1, 2, 3],
        },
        {
          task: "Open with 2,000 chats listed and type",
          ms: [1036.126, 991.022, 891.005],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste a 30,000-row report",
          ms: [3870.326, 3809.527, 3829.758],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace the draft with another report",
          ms: [2239.873, 2283.672, 2256.228],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Jan",
      tasks: [
        {
          task: "Launch and type a character",
          ms: [689.733, 682.219, 716.864],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a 600-message chat",
          ms: [2598.371, 2599.587, 2566.85],
          rounds: [1, 2, 3],
        },
        {
          task: "Switch to another 600-message chat",
          ms: [1878.106, 1882.459, 1789.484],
          rounds: [1, 2, 3],
        },
        {
          task: "Open with 2,000 chats listed and type",
          ms: [3841.03, 3907.669, 3840.877],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste a 30,000-row report",
          ms: [757.71, 731.058, 722.832],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace the draft with another report",
          ms: [804.825, 796.467, 807.972],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
