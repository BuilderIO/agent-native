import type { Trial } from "../store-fieldwork";

export const signupSpeed =
  "**Umami was quicker to change dates and open the signup funnel** when both self-hosted apps worked out every result fresh. Neither won the page table.\n\nWe grade this one set, 787,500 page views as before, with every result fresh, because then both apps do the same work. Left to itself, PostHog can reuse a saved result, while Umami calculates again. PostHog’s grade is borderline: with one round left out, its score runs from C (73.85) to B (77.80).\n\nNot graded: with saved results, PostHog was quicker on the page table. With a tenth of the data and both calculating fresh, Umami was quicker on all three jobs. Those times are in the test details.";

export const amplitudeTrial = {
  fullGroup: true,
  platform: "mac",
  scope: "Median wait over five rounds · December 30, 2026",
  summary: signupSpeed,
  method:
    "We ran PostHog build 91bf421c and Umami 3.5.1 with PostgreSQL 15.20 in one Linux virtual machine (6 CPUs, 11 GiB of memory) on an M4 Mac with 16 GB and macOS 26.6.2, with Chrome 159 in a visible window, on December 30, 2026. These results don’t measure the cloud services.\n\nWe opened a table of page views over 90 days, changed the start date eight times and opened a three-step signup funnel. Each app did five rounds, taking turns to go first, and the middle time counts. We added the eight waits. Each time runs from pressing Enter, or releasing the Apply button, until the complete result stayed on screen, read from screen recordings. A second reader who didn’t see our times checked the recordings, and we use that reader’s figures. PostHog was paused during Umami’s turns. Umami stayed idle during PostHog’s turns.\n\nFor the graded times we cleared PostHog’s saved results before every timed step, so each one was calculated again. Umami calculated every time. The saved-result times come from a later run of PostHog alone, where it could reuse what an untimed first pass had calculated. The smaller set has 78,750 page views and the larger one 787,500.\n\nNot graded, saved results: the page table took 999 ms in PostHog and 1,450 ms in Umami, the eight date changes 3,376 ms and 3,515 ms, and the funnel 1,120 ms and 1,108 ms. PostHog’s results were saved ones, and Umami’s are its fresh times. Not graded, 78,750 page views with both fresh: PostHog took 1,200 ms for the table, 3,970 ms for the date changes and 1,316 ms for the funnel, and Umami 379 ms, 1,127 ms and 382 ms.\n\nOn December 26, on a Linux server, Umami took about 91 seconds for that funnel with 78,750 page views. This test didn’t repeat that, and we don’t know why.",
  gradeNotes: {
    PostHog:
      "This speed grade covers self-hosted PostHog. The version you install here connects to PostHog Cloud.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/posthog-umami-mac/README.md",
  images: [],
  runs: [
    {
      app: "PostHog",
      tasks: [
        {
          task: "Open a 90-day table of page views",
          ms: [1408, 1573, 1570, 1365, 1458],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change the start date eight times",
          actions: 8,
          ms: [4560, 5378, 5063, 4649, 4580],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a three-step signup funnel",
          ms: [2553, 2930, 2810, 2268, 2217],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Umami",
      tasks: [
        {
          task: "Open a 90-day table of page views",
          ms: [1467, 1383, 1534, 1434, 1450],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change the start date eight times",
          actions: 8,
          ms: [3520, 3528, 3501, 3515, 3500],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a three-step signup funnel",
          ms: [1124, 1105, 1141, 1093, 1108],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
} satisfies Trial;
