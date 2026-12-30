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
      "OpenClaw earned a B for desktop controls against Manus. The table shows the desktop grade.",
    "Hermes Agent":
      "Hermes Agent’s grade covers terminal commands, not desktop controls.",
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
  "OpenClaw started, reopened a long conversation and showed the answer to one question sooner. We used a stand-in model that answers at once, so these times don’t show how fast a real model replies.";
const scope = "Median of five rounds per job on one Mac · December 30, 2026";
const method =
  "We timed OpenClaw 2026.12.22 and Hermes Agent 0.23.5 on a Mac with an M4 chip and 16 GB of memory. Before each job, OpenClaw’s background service was running and nothing from Hermes Agent was, because that’s how each installs. Both listed one local test skill, showed /help after launch in a new conversation, reopened a saved conversation of 4,800 messages and answered one question typed as a command. For that question only, a stand-in model on the same Mac answered at once, so answers from a real model take longer. OpenClaw normally reopens your last conversation when it starts; we began a new one each time. We started each clock when the command started and stopped when the result was complete and readable, and for the question, when the prompt was back. The apps took turns going first. Listing skills took under a second in both apps (672 ms in OpenClaw and 380 ms in Hermes Agent, which was quicker), so it isn’t graded.";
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
          ms: [671.8, 670.0, 672.6, 672.6, 666.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Launch and show help",
          ms: [1046.9, 1023.5, 1060.7, 1056.7, 1045.9],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Reopen a saved conversation",
          ms: [1239.5, 1245.4, 1233.7, 1230.8, 1234.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Ask one question and read the answer",
          ms: [850.4, 765.5, 800.4, 767.1, 782.8],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Hermes Agent",
      tasks: [
        {
          task: "List installed skills",
          ms: [379.6, 378.4, 383.7, 390.1, 372.4],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Launch and show help",
          ms: [3295.2, 3329.1, 3311.3, 3297.3, 3316.6],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Reopen a saved conversation",
          ms: [3258.2, 3263.7, 3258.3, 3248.9, 3273.5],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Ask one question and read the answer",
          ms: [2743.6, 2745.9, 2756.0, 2767.0, 2765.1],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
