import type { Trial } from "../store-fieldwork";
const manusSummary =
  "Manus entered text faster in the desktop message box. OpenClaw switched screens faster. We didn’t measure how fast either assistant answers.";

export const manusPerformance = {
  summary: manusSummary,
  scope:
    "Middle time per job on one Mac · Five rounds of typing and deleting, three of switching · December 27, 2026",
  method:
    "We used Manus 2.1.15 and OpenClaw 2026.12.21 on a MacBook Pro with an M5 Pro chip and macOS 27.2. A script sent 2,000 keystrokes in a burst to type into the empty message box, then another burst to delete the text. Each burst took at most 0.17 seconds to send. We also added up seven switches between the message box and an empty list, Library in Manus and People in OpenClaw. We counted until each screen had finished appearing, including the fade in Manus. We alternated which app went first. Typing and deleting varied by up to 22%, so we ran five rounds of both.",
  limits: "We sent no messages, and OpenClaw had no AI model connected.",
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
    OpenClaw:
      "OpenClaw earned a B for desktop controls against Manus and a C for terminal commands against Hermes Agent. The table shows the desktop grade.",
    "Hermes Agent":
      "Hermes Agent earned its A for terminal commands against OpenClaw. We didn’t time Hermes Agent against Manus.",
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
          ms: [2221, 2203, 2183],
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
const scope = "Median of three rounds per job on one Mac · December 30, 2026";
const method =
  "We timed OpenClaw 2026.12.22 and Hermes Agent 0.23.5. Both listed one local test skill, showed the result of /help after launch and reopened a saved conversation of 4,800 messages. OpenClaw used a local gateway. Hermes pointed to a local address with no model running. We recorded the screen and started each clock when we launched the command. We stopped when the finished list, the help panel or the conversation was complete and readable on screen. In every job, OpenClaw went first in rounds one and three and Hermes in round two. The range divided by the median was 22% for resuming a conversation in OpenClaw and 7% or less for everything else.";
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
          ms: [1083.2, 1104.1, 1082.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Launch and show help",
          ms: [2408.7, 2425.4, 2575.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen a saved conversation",
          ms: [1380.3, 1133.2, 1133.2],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Hermes Agent",
      tasks: [
        {
          task: "List installed skills",
          ms: [393.9, 397.8, 392.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Launch and show help",
          ms: [1650.4, 1549.9, 1580.2],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen a saved conversation",
          ms: [1648.4, 1560.4, 1633.2],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
