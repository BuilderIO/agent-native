import type { Trial } from "../store-fieldwork";

const superhumanSummary =
  "Superhuman was quicker for reading new mail. Both the inbox and an individual message opened in under a second. With both apps already open, Agent-Native Mail found old mail faster, finishing seven subject searches in less than a third of the time.";

export const superhumanPerformance = {
  summary: superhumanSummary,
  scope:
    "Five rounds for the inbox and three for each other job · Mac · December 27, 2026",
  method:
    "We opened the same mailbox in Chrome 159 on one M4 Mac, using Superhuman’s official extension and the hosted version of Agent-Native Mail. We alternated which app went first. From a link in a new signed-in tab, we waited until we could read ten inbox rows or the subject and first line of a message. For seven different subject searches, we added up the waits from pressing Return to seeing the matching row, leaving out typing and pauses.",
  limits:
    "The times include network and server delays. Chrome may have reused cached data. Mail’s inbox times varied by 22%, so we added two rounds for both apps. Mail scored 50.53, just above the 50 needed for a C. Leaving out one round at a time gave Mail 50.6 to 50.9 and Superhuman 85.3 to 86.0. Neither letter changed. Our Gmail page uses a separate test, so don’t compare times or grades between the two pages. There, each search started from a link in a new tab, so the time includes loading the app. Here, both apps were already open. Both tests timed the inbox from a link in a new tab, but in separate sessions. Mail took 2.53 seconds here and 1.52 seconds there, and we don’t know why.",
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
          ms: [644.7, 647.7, 647, 647.6, 647.5],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a message from a link",
          ms: [731.1, 714, 697.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Search by subject seven times",
          actions: 7,
          ms: [2093.8, 2143.2, 2192.9],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Agent-Native Mail",
      tasks: [
        {
          task: "Open the inbox",
          ms: [2163.2, 2480.2, 2714.3, 2547, 2530.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a message from a link",
          ms: [1864.5, 1863.9, 1797.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Search by subject seven times",
          actions: 7,
          ms: [644.2, 648.5, 638.9],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
