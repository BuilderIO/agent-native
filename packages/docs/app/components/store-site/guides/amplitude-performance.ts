import type { Trial } from "../store-fieldwork";

export const signupSpeed =
  "**The two felt close, with PostHog a little quicker** to open the page table and the signup funnel. With a tenth of the data, Umami was quicker on all three jobs.\n\nThese results are for self-hosted versions. We couldn’t time Amplitude because we didn’t have access to an account.";

export const amplitudeTrial = {
  fullGroup: true,
  platform: "mac",
  scope: "Median wait over five rounds · December 27, 2026",
  summary: signupSpeed,
  method:
    "We ran PostHog build 91bf421c and Umami 3.5.1 with PostgreSQL 15.20 in one Linux virtual machine (6 CPUs, 11 GiB of memory) on an M2 Mac with 16 GB and macOS 26.6.2, with Chrome 159 without a visible window on the Mac. These results don’t measure the cloud services.\n\nWe opened a table of page views over 90 days, changed the start date eight times and opened a three-step signup funnel. Each app did five rounds, taking turns to go first, and the middle time counts. We added the eight waits. Each time runs from our click or page load until the exact counts were on the page. We didn’t record video, and nobody else checked the screens. PostHog reused saved results and Umami calculated again. PostHog was paused during Umami’s turns. Umami stayed idle during PostHog’s turns. We ran the database’s analyze step after loading the data. A macOS photo analysis process kept the processor busy during most turns.\n\nWith 78,750 page views most jobs took under a second, so we timed ten times as many. At 78,750, PostHog took 0.82 seconds for the table, 3.46 for the eight changes and 0.90 for the funnel, and Umami 0.32, 1.28 and 0.34.\n\nOn December 26, on a Linux server, Umami took about 91 seconds for that funnel with 78,750 page views. This test didn’t repeat that, and we don’t know why.",
  gradeNotes: {
    PostHog:
      "We timed self-hosted PostHog. The Store connects to PostHog Cloud.",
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
          ms: [885, 938, 787, 817, 876],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change the start date eight times",
          actions: 8,
          ms: [3663, 3487, 3387, 3613, 3557],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a three-step signup funnel",
          ms: [806, 1119, 879, 887, 889],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Umami",
      tasks: [
        {
          task: "Open a 90-day table of page views",
          ms: [1437, 1443, 1477, 1460, 1462],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change the start date eight times",
          actions: 8,
          ms: [4408, 4388, 4340, 4425, 4422],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a three-step signup funnel",
          ms: [1122, 1134, 1121, 1123, 1117],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
} satisfies Trial;
