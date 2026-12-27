import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const signupSpeed =
  "**Umami showed the page counts sooner, but we waited about 91 seconds for its signup funnel.** PostHog reopened the same funnel in 1.2 seconds. That matters if you regularly check where people leave during signup.\n\nPostHog reused a saved result. Umami calculated the funnel again. We timed self-hosted versions with 78,750 made-up page views. We couldn’t time Amplitude because we didn’t have access to an account.";

export const amplitudeTrial: Trial = {
  fullGroup: true,
  platform: "linux",
  scope: "Median wait over three rounds · December 26, 2026",
  summary: signupSpeed,
  method:
    "We ran PostHog build 91bf421c and Umami 3.5.1 on one offline Linux server with 16 virtual CPU cores and 61 GiB of memory. We used Chromium 156 without a visible window. These results don’t measure the cloud services.\n\nWe opened a table of page views over 90 days, changed the start date eight times and opened a three-step signup funnel. Umami was quicker for the table and the eight changes. We added the eight waits, leaving out the time spent choosing dates. Umami rounded its funnel counts on screen. We checked the exact totals in the report response.\n\nIn the first test, one date change took less than a second in both apps. That left only two jobs that counted. We chose eight changes for the second test and timed all three jobs again. An AI reviewer who couldn’t see the times spotted that our timer was waiting for a download icon after Umami’s table was ready. We checked every recording again and stopped at the finished report.\n\nWe also measured three fresh calculations for each report. PostHog took 218 ms for the table, 2.31 seconds for the eight ranges and 296 ms for the funnel. Umami took 426 ms, 2.76 seconds and 90.56 seconds. We clicked Refresh in an open PostHog report and opened a new page in Umami, so only Umami’s times include loading the page. These separate checks don’t count toward the grades.",
  gradeNotes: {
    PostHog:
      "We timed self-hosted PostHog. The Store connects to PostHog Cloud.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/posthog-umami/README.md",
  images: [],
  runs: [
    {
      app: "PostHog",
      tasks: [
        {
          task: "Open a 90-day table of page views",
          ms: [1045.147, 1054.505, 1047.163],
          rounds: [1, 2, 3],
        },
        {
          task: "Change the start date eight times",
          actions: 8,
          ms: [3814.831, 3700.788, 3748.322],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a three-step signup funnel",
          ms: [1121.098, 1228.295, 1375.929],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Umami",
      tasks: [
        {
          task: "Open a 90-day table of page views",
          ms: [442.585, 444.052, 443.983],
          rounds: [1, 2, 3],
        },
        {
          task: "Change the start date eight times",
          actions: 8,
          ms: [1408.726, 1439.004, 1390.552],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a three-step signup funnel",
          ms: [91639.413, 90388.992, 91123.816],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
