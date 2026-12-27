import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: The comparison bundle translates these timing notes through walkGuideData.
export const chatPerformance = {
  summary:
    "Speed measures how quickly you can use the app. It doesn't measure how fast AI answers arrive. We timed opening the app to type, opening a long saved chat and switching to another long chat. We used the same synthetic conversations on one Mac and took the middle time of three runs. Open WebUI's local server was already running when we launched Chrome. Starting the server too brought its median launch time to 5.51 seconds.",
  scope: "Median of three rounds per job · Mac · December 27, 2026",
  method:
    "On an M4 Mac running macOS 27.2.1 we alternated Open WebUI 0.14.3 in Chrome 161 and Jan 0.8.8 on the desktop, starting with Open WebUI. We timed launch until the composer accepted a character. From a library of 2,000 chats we opened a 600-message chat with 300 tables, then switched to another with 300 code blocks and a 512-row table. For each chat we stopped when its last line appeared.",
  limits:
    "Open WebUI’s separate launch with the server stopped took 5.4 to 6.6 seconds. It doesn’t count toward the grade. We didn’t time ChatGPT or Gemini.",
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
    Jan: "We timed the desktop app starting and opening saved chats. We didn’t time AI answers.",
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
      ],
    },
  ],
} satisfies Trial;
