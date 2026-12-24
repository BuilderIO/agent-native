import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const browserTrial: Trial = {
  summary:
    "Zen finished all three jobs first in our test. It drew the sheet of thumbnails more than three and a half times as fast as Chrome and Brave, and took between half and 60 percent of their time for the long manual and the big table. Chrome was slightly faster than Brave in all three. Chrome and Brave were almost level. Chrome gets a C and Brave a D only because the line between those grades runs between their scores.",
  method:
    "December 23, 2026 · We ran these tests on a rented Mac, not on one of our own: a Mac mini with M4, 16 GB and macOS 26.6.2. Chrome 159.0.8154.113, Brave 1.101.68 and Zen 1.27.1b opened our own test pages, stored on that Mac, in new signed-out profiles. Each browser used one normal tab. Zen’s window was smaller than the other two, but the part we tested was the same size and fully visible in all three. Right before and after each job, we checked that nothing covered the part of the window we measured. Zen turns on a developer mode by itself for pages stored on the Mac. We turned it off for our test page. A macOS notice was probably on screen while we tested. It was outside all three browser windows. We repeated one round because a software updater was running. We checked all three browsers for running updaters the same way. For Chrome and Brave, we also checked whether the updater’s own log changed. We didn’t have that second check for Zen. We timed these browsers twice. We only use the second run, because in the first one Zen opened the pages in small windows and a tip covered part of the page.",
  fullGroup: true,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/browsers/README.md",
  runs: [
    {
      app: "Google Chrome",
      tasks: [
        {
          task: "Open a manual with 36,000 entries and jump to the end",
          ms: [1298.7, 1306.2, 1262.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Search and sort 2.4 million stock records into a table",
          ms: [1581.2, 1574.7, 1601.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Draw 3,072 pictures as one sheet of thumbnails",
          ms: [2203.5, 2154.6, 2158.7],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Brave",
      tasks: [
        {
          task: "Open a manual with 36,000 entries and jump to the end",
          ms: [1320.4, 1301.5, 1344.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Search and sort 2.4 million stock records into a table",
          ms: [1613.7, 1599.2, 1617.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Draw 3,072 pictures as one sheet of thumbnails",
          ms: [2262.6, 2230.4, 2232],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Zen",
      tasks: [
        {
          task: "Open a manual with 36,000 entries and jump to the end",
          ms: [725, 695, 690],
          rounds: [1, 2, 3],
        },
        {
          task: "Search and sort 2.4 million stock records into a table",
          ms: [1003, 941, 945],
          rounds: [1, 2, 3],
        },
        {
          task: "Draw 3,072 pictures as one sheet of thumbnails",
          ms: [581, 604, 587],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
  images: [],
};

export const browserPerformance = {
  summary: browserTrial.summary,
  scope: "Three jobs, three rounds each on one rented Mac mini.",
  method: browserTrial.method,
  limits:
    "The times don’t cover starting a browser, loading websites or switching tabs. One round stopped after Chrome because a software updater was running. We don’t count its time, and we repeated the whole round.",
  evidence: "See all browser timings",
  shortLabels: {
    "Open a manual with 36,000 entries and jump to the end": "Open a manual",
    "Search and sort 2.4 million stock records into a table": "Search and sort",
    "Draw 3,072 pictures as one sheet of thumbnails": "Draw thumbnails",
  },
};
