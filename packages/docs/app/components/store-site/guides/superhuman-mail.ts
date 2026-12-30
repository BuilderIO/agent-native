import type { Trial } from "../store-fieldwork";

const superhumanSummary =
  "Superhuman opened the inbox and individual messages faster. With both apps already open, Agent-Native Mail found old messages faster.";

export const superhumanPerformance = {
  summary: superhumanSummary,
  scope: "Five rounds of each job · Mac · December 30, 2026",
  method:
    "We opened the same mailbox in Chrome on one M2 Pro Mac, using Superhuman’s official extension and the hosted version of Agent-Native Mail. We alternated which app went first. Times were read from frame-by-frame screen recordings. From a link in a new signed-in tab, we waited until every visible mail row, or the subject and conversation, was complete. For seven subject searches, we added up the waits from pressing Return to the finished result, including Superhuman’s loading spinner and any late change to Mail’s preview. Typing and pauses are left out.",
  limits:
    "The times include network and server delays. Chrome may have reused cached data. Mail’s inbox times ranged from 1.67 to 2.76 seconds and its message times from 1.94 to 2.90 seconds. We left out one Superhuman inbox round because a new draft arrived during it. Our Gmail page uses a separate test, so don’t compare times or grades between the two pages. There, each search started from a link in a new tab, so the time includes loading the app. Here, both apps were already open. Both tests timed the inbox from a link in a new tab, but on different days and Macs, and they waited for different things to appear. Mail took 1.87 seconds here and 1.52 seconds there.",
  evidence: "How we timed both apps and every round",
};

export const superhumanTrial = {
  fullGroup: true,
  platform: "mac",
  scope: superhumanPerformance.scope,
  summary: superhumanSummary,
  method: superhumanPerformance.method + " " + superhumanPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/superhuman-mail/README.md",
  gradeNotes: {
    Superhuman:
      "Superhuman opened the inbox and a message faster than Agent-Native Mail.",
    "Agent-Native Mail":
      "This grade compares Mail with Superhuman only. Mail’s advantage was search. Its C was close to a D, but leaving out any one round kept it at C.",
  },
  images: [],
  runs: [
    {
      app: "Superhuman",
      tasks: [
        {
          task: "Open the inbox",
          ms: [617, 608, 613, 624],
          rounds: [1, 2, 3, 5],
          voided: [4],
        },
        {
          task: "Open a message from a link",
          ms: [741, 730, 734, 729, 743],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Search by subject seven times",
          actions: 7,
          ms: [2215, 1945, 1889, 1703, 1798],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Agent-Native Mail",
      tasks: [
        {
          task: "Open the inbox",
          ms: [2015, 1712, 2763, 1871, 1668],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a message from a link",
          ms: [1944, 2632, 2900, 2221, 2032],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Search by subject seven times",
          actions: 7,
          ms: [823, 809, 821, 780, 758],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
} satisfies Trial;
