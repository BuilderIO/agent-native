import type { Trial } from "../store-fieldwork";

const summary =
  "PostHog Cloud opened the trend and retention reports in about 1.8 seconds each. Amplitude took about 3.3 seconds for each. The three-step funnel took about 1.5 seconds in Amplitude and 1.8 seconds in PostHog Cloud.";

export const cloudPerformance = {
  summary,
  scope: "Median of three rounds per job · Mac · December 27, 2026",
  method:
    "We loaded the same 16,060 made-up events for 4,200 users in both services. In a warm, signed-in Chrome 159 browser on an M4 Mac we clicked a saved report link and timed how long it took for the expected results and chart to appear. The times include the network and server work. Our connection measured 763 Mbps down and 810 Mbps up. Times varied widely. One PostHog retention report took 15 seconds. We kept it and used the middle time of three runs. We replaced an earlier set because another app opened during it. Both sets gave the same letters. A local file transfer of about 576 KB may have overlapped the first round, but the slow report was in the third.",
  limits:
    "Either service may reuse saved results. Only Amplitude and PostHog Cloud took this test. We timed self-hosted PostHog and Umami separately on Linux.",
  evidence: "How we timed it, and every run",
};

export const cloudTrial = {
  fullGroup: true,
  platform: "mac",
  scope: cloudPerformance.scope,
  summary: cloudPerformance.summary,
  method: cloudPerformance.method + " " + cloudPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/amplitude-cloud/README.md",
  gradeNotes: {
    Amplitude:
      "We opened saved reports while signed in. The times include network and server work.",
    PostHog:
      "This grade is for PostHog Cloud against Amplitude. The self-hosted test used different reports.",
    Umami:
      "We timed Umami against self-hosted PostHog on Linux, separately from the cloud test.",
  },
  images: [],
  runs: [
    {
      app: "Amplitude",
      tasks: [
        {
          task: "Open a daily trend",
          ms: [3412, 3164, 3352],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a three-step funnel",
          ms: [2810, 1412, 1528],
          rounds: [1, 2, 3],
        },
        {
          task: "Open daily retention",
          ms: [3147, 3294, 3325],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PostHog",
      tasks: [
        {
          task: "Open a daily trend",
          ms: [1783, 1682, 1963],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a three-step funnel",
          ms: [1838, 1603, 2106],
          rounds: [1, 2, 3],
        },
        {
          task: "Open daily retention",
          ms: [1743, 1594, 14998],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
