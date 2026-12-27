import type { Trial } from "../store-fieldwork";
const summary =
  "Hermes Agent listed skills and opened help faster. OpenClaw returned to the last message in a long conversation faster. We measured local commands without asking an AI model for an answer.";
const scope = "Median of three rounds per job on one Mac · December 27, 2026";
const method =
  "We timed OpenClaw 2026.12.22 and Hermes Agent 0.23.5. Both listed one local test skill, showed the result of /help after launch and reopened a saved conversation of 4,800 messages. OpenClaw used a local gateway. Hermes pointed to a local address with no model running. We started each clock when we launched the command. We stopped when the list finished, help appeared or the last message was visible. For the skills list, OpenClaw went first in round one and Hermes in rounds two and three. OpenClaw went first in every launch and resume round. Hermes took more than twice as long in the first round as in either later round for both jobs. The range divided by the median was 132% for launching Hermes and showing help, 151% for resuming a conversation in Hermes and 32% for resuming in OpenClaw. The skills list in Hermes varied by 18%.";
const limits =
  "We measured local commands. No AI model generated an answer, and Manus required sign-in.";
const evidence = "How we timed the commands and all nine runs per app";
export const manusPerformance = { summary, scope, method, limits, evidence };
export const manusTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  scope,
  summary,
  method,
  gradeNotes: {
    Manus:
      "Manus required sign-in. We timed only the local commands in OpenClaw and Hermes Agent.",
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
