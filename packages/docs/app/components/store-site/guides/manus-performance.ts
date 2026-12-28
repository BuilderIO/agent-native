import type { Trial } from "../store-fieldwork";
const manusSummary =
  "Manus entered text faster in the desktop message box. OpenClaw switched screens faster. We didn’t measure how fast either assistant answers.";

export const manusPerformance = {
  summary: manusSummary,
  scope:
    "Middle time per job on one Mac · Five rounds of typing and deleting, three of switching · December 27, 2026",
  method:
    "We used Manus 2.1.15 and OpenClaw 2026.12.21 on a MacBook Pro with an M5 Pro chip and macOS 27.2. A script sent 2,000 keystrokes in a burst to type into the empty message box, then another burst to delete the text. Each burst took at most 0.17 seconds to send. We also added up seven switches between the message box and an empty list, Library in Manus and People in OpenClaw. We counted until every word was readable. We corrected the times after the test to exclude the end of the fade in Manus. We alternated which app went first. Typing and deleting varied by up to 22%, so we ran five rounds of both.",
  limits:
    "We sent no messages, and OpenClaw had no AI model connected. Manus scored 88.71, just below an A. Leaving out one round at a time gave Manus 88.2 to 88.8 and OpenClaw 84.5 to 87.1. Both kept a B.",
  evidence: "How we timed both apps and every round",
};
export const manusTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  summary: manusSummary,
  scope: manusPerformance.scope,
  method: manusPerformance.method + " " + manusPerformance.limits,
  gradeNotes: {
    Manus:
      "We compared Manus’s message box and menus with OpenClaw’s. We didn’t time AI replies.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/manus-openclaw.md",
  images: [],
  runs: [
    {
      app: "Manus",
      tasks: [
        {
          task: "Type 2,000 characters",
          ms: [2521, 2382, 2529, 2589, 2520],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Delete 2,000 characters",
          ms: [2022, 1971, 2429, 2249, 2073],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Switch screens seven times",
          ms: [1629, 1603, 1591],
          rounds: [1, 2, 3],
          actions: 7,
        },
      ],
    },
    {
      app: "OpenClaw",
      tasks: [
        {
          task: "Type 2,000 characters",
          ms: [4113, 3723, 4395, 3918, 4020],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Delete 2,000 characters",
          ms: [2494, 2216, 2043, 2262, 2373],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Switch screens seven times",
          ms: [401, 420, 419],
          rounds: [1, 2, 3],
          actions: 7,
        },
      ],
    },
  ],
};
const summary =
  "Hermes Agent listed skills and opened help faster. OpenClaw returned to the last message in a long conversation faster. We measured local commands without asking an AI model for an answer.";
const scope = "Median of three rounds per job on one Mac · December 27, 2026";
const method =
  "We timed OpenClaw 2026.12.22 and Hermes Agent 0.23.5. Both listed one local test skill, showed the result of /help after launch and reopened a saved conversation of 4,800 messages. OpenClaw used a local gateway. Hermes pointed to a local address with no model running. We started each clock when we launched the command. We stopped when the list finished, help appeared or the last message was visible. For the skills list, OpenClaw went first in round one and Hermes in rounds two and three. OpenClaw went first in every launch and resume round. Hermes took more than twice as long in the first round as in either later round for both jobs. The range divided by the median was 132% for launching Hermes and showing help, 151% for resuming a conversation in Hermes and 32% for resuming in OpenClaw. The skills list in Hermes varied by 18%.";
export const hermesTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  scope,
  summary,
  method: method + " Manus wasn’t part of this test.",
  gradeNotes: {
    Manus: "Manus wasn’t part of this test.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/openclaw-hermes.md",
  images: [],
  runs: [
    {
      app: "OpenClaw",
      tasks: [
        {
          task: "List installed skills",
          ms: [1108.9, 1123.1, 1123.9],
          rounds: [1, 2, 3],
        },
        {
          task: "Launch and show help",
          ms: [2432.8, 2352.8, 2359.9],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen a saved conversation",
          ms: [1330.1, 1015.4, 1008.2],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Hermes Agent",
      tasks: [
        {
          task: "List installed skills",
          ms: [302.5, 304.3, 358.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Launch and show help",
          ms: [4418.2, 1914.7, 1895.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen a saved conversation",
          ms: [4976.6, 1986.3, 1974.8],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const hermesDesktopTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  scope:
    "Median time per job on one Mac · Three rounds of typing and deleting, five of starting · December 28, 2026",
  summary:
    "Hermes Agent entered and deleted a long draft sooner than OpenClaw in their desktop apps. Both started in about the same time.",
  method:
    "December 28, 2026 · We used Hermes Agent 0.23.5, built from its published code, and OpenClaw 2026.12.21 on a MacBook Pro with an M5 Pro chip. A script typed 2,000 characters into the empty message box in one burst, then deleted them in another. We also started each app from fully closed until its message box was ready. OpenClaw showed a window only after we opened it a second time, and it opened on its model settings, so its time includes that and a click on the chat icon. Our script’s own waiting added at most 0.6 seconds to an OpenClaw start. Both letter grades are the same with that taken off. We alternated which app went first. We sent no messages and connected no AI model.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/hermes-openclaw-desktop.md",
  images: [],
  runs: [
    {
      app: "Hermes Agent",
      tasks: [
        {
          task: "Type 2,000 characters",
          ms: [1012.5, 1038.3, 1003.9],
          rounds: [1, 2, 3],
          actions: 1,
        },
        {
          task: "Delete 2,000 characters",
          ms: [1108.8, 1072.2, 1043.4],
          rounds: [1, 2, 3],
          actions: 1,
        },
        {
          task: "Start the app until you can type",
          ms: [4848.9, 5164.1, 4452.8, 4507.7, 4421],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
      ],
    },
    {
      app: "OpenClaw",
      tasks: [
        {
          task: "Type 2,000 characters",
          ms: [4143.6, 3862.5, 4141.7],
          rounds: [1, 2, 3],
          actions: 1,
        },
        {
          task: "Delete 2,000 characters",
          ms: [2108.7, 2393.4, 2153.3],
          rounds: [1, 2, 3],
          actions: 1,
        },
        {
          task: "Start the app until you can type",
          ms: [4886.7, 4864.6, 6567.5, 4327.4, 4841.3],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
      ],
    },
  ],
};
