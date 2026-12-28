import type { Trial } from "../store-fieldwork";

const summary =
  "**Gmail showed the inbox about half a second sooner.** Both apps opened a long conversation from a direct link in about two seconds. A December 27 fix cut the wait for the first messages in Agent-Native Mail’s inbox from nearly 18 seconds to about a second and a half.";
export const mailPerformance = {
  summary,
  scope: "Median of five rounds per job · Mac · December 27, 2026",
  method:
    "On December 27, 2026, we used the same signed-in test mailbox in both hosted apps on an M4 Mac in Chrome 159. We clicked a link in a fresh tab and waited for ten readable inbox rows, an unobscured subject search result or the latest message in a 44-message conversation. Each result had to stay visible for two frames. We counted selecting a matching suggestion in Mail and expanding trimmed content in Gmail when needed. We alternated which app went first. At least one app varied by more than 15% on each job, so we added two rounds and used the middle of all five.",
  limits:
    "Times include the network and servers. The browser may have reused cached data. Gmail search ranged from 2.33 to 5.97 seconds and Mail’s inbox from 1.46 to 2.30 seconds. Twice, a shortcut in Mail failed to show the message within 24 seconds. For all five timed runs we used the link Mail created when we opened the conversation. Mail scored 90.84 (A). Leaving out one round at a time gave 86.99 to 90.77, with a B in four of the five cases. Our Superhuman page uses a separate test, so don’t compare times or grades between the two pages. Here, each search started from a link in a new tab, so the time includes loading the app. There, both apps were already open.",
  evidence: "How we timed it, and every run",
};

export const mailTrial = {
  fullGroup: true,
  platform: "mac",
  scope: mailPerformance.scope,
  summary: mailPerformance.summary,
  method: mailPerformance.method + " " + mailPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/gmail-mail/README.md",
  gradeNotes: {
    Gmail: "Gmail opened the inbox first. Its search times varied by 80.3%.",
    "Agent-Native Mail":
      "This grade compares Mail with Gmail only. Mail’s inbox opened much faster after the fix, but the wait still varied by 55.5%. Leaving out one round at a time put Mail on either side of the cutoff between A and B.",
  },
  images: [],
  runs: [
    {
      app: "Gmail",
      tasks: [
        {
          task: "Open the inbox",
          ms: [1254, 1041, 1025, 1060, 1027],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Search by subject",
          ms: [3782, 5968, 4851, 4529, 2333],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a 44-message thread",
          ms: [2316, 2150, 2072, 2074, 2924],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Agent-Native Mail",
      tasks: [
        {
          task: "Open the inbox",
          ms: [2299, 1455, 1511, 1663, 1522],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Search by subject",
          ms: [4712, 4410, 4686, 4470, 4599],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a 44-message thread",
          ms: [1972, 2002, 2306, 1922, 2235],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
} satisfies Trial;
