import type { Trial } from "../store-fieldwork";

const summary =
  "Gmail showed the first ten inbox rows in 1.08 seconds. Agent-Native Mail took 17.92 seconds. Mail was quicker to show a search result and open a 44-message conversation.";
export const mailPerformance = {
  summary,
  scope: "Median of three rounds per job · Mac · December 27, 2026",
  method:
    "On December 27, 2026, we opened the same signed-in test mailbox with about 200 conversations on an M4 Mac in Chrome 159. Each job began with a click in a fresh tab. We waited for ten readable inbox rows, a matching thread visible after a subject search, or the latest message in a 44-message thread. Agent-Native Mail search times include selecting a matching suggestion to close the overlay when it appeared and waiting for an unobscured result. Gmail times include expanding the message when needed. Each result had to stay visible for two frames. We alternated which app went first and took the middle time of three rounds.",
  limits:
    "Both apps used the network. Times include the servers and may reflect cached results. The connection measured 782 Mbps down and 798 Mbps up. Search times varied by 32.4% in Gmail and 19.5% in Mail. In an earlier set a search menu hid the result in Mail. One attempt took 36.746 seconds and another timed out. We repeated the entire search test, selecting the matching suggestion to see the thread.",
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
    Gmail:
      "Gmail showed the inbox first. Its subject search times varied by 32.4%.",
    "Agent-Native Mail":
      "Mail took nearly 18 seconds to show the inbox. Search times varied by 19.5%. We reran the search test after the menu hid the result.",
  },
  images: [],
  runs: [
    {
      app: "Gmail",
      tasks: [
        { task: "Open the inbox", ms: [1143, 1083, 1064], rounds: [1, 2, 3] },
        {
          task: "Search by subject",
          ms: [3319, 2718, 2438],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a 44-message thread",
          ms: [2428, 2355, 2422],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Agent-Native Mail",
      tasks: [
        {
          task: "Open the inbox",
          ms: [18399, 17913, 17922],
          rounds: [1, 2, 3],
        },
        {
          task: "Search by subject",
          ms: [1985, 2206, 1818],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a 44-message thread",
          ms: [2034, 1978, 2096],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
