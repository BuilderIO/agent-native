import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const browserTrial: Trial = {
  platform: "mac",
  timesOnly: ["Chromium"],
  gradeNotes: {
    Firefox:
      "Firefox’s grade comes from a separate Linux test with Brave, Zen and Chromium. Brave and Zen keep their Mac grades.",
  },
  summary:
    "Zen drew a page of thumbnails more than three times as fast as Chrome and Brave. It also finished the long manual and large table first. Chrome and Brave were close on all three, despite their different grades.",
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

export const firefoxLinuxTrial: Trial = {
  platform: "linux",
  fullGroup: true,
  graded: true,
  timesOnly: ["Brave", "Zen", "Chromium"],
  summary:
    "Firefox earned an A in our separate Linux test. Its median times were within 51 milliseconds of Zen’s on all three jobs. We show the Linux times for Brave, Zen and Chromium for context. Chrome, Brave and Zen keep their Mac grades.",
  method:
    "December 26, 2026 · We ran Firefox 162.0.2, Brave 1.101.68, Zen 1.28b and Debian’s Chromium 156.0.8078.159 on one Linux machine (Ubuntu 24.04.5, 16 virtual CPUs, 64 GB of memory). Each browser went first once in four rounds per job. We timed the same three jobs on a local page in fresh profiles. The browsers drew in software without a graphics card. That can affect each browser differently, so the Linux times can’t be compared with the Mac times. Firefox drew the thumbnails in 663 to 814 milliseconds. Its grade stayed the same when we left out any one round.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/firefox-linux/README.md",
  runs: [
    {
      app: "Firefox",
      tasks: [
        {
          task: "Open a manual with 36,000 entries and jump to the end",
          ms: [1421, 1393, 1379, 1416],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Search and sort 2.4 million stock records into a table",
          ms: [1992, 1958, 1890, 1907],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Draw 3,072 pictures as one sheet of thumbnails",
          ms: [814, 748, 663, 679],
          rounds: [1, 2, 3, 4],
        },
      ],
    },
    {
      app: "Brave",
      tasks: [
        {
          task: "Open a manual with 36,000 entries and jump to the end",
          ms: [2731.8, 2627, 2732.3, 2644.4],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Search and sort 2.4 million stock records into a table",
          ms: [3175.6, 3045.9, 3136, 3031.6],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Draw 3,072 pictures as one sheet of thumbnails",
          ms: [4373.4, 4438.7, 4385.8, 4425.5],
          rounds: [1, 2, 3, 4],
        },
      ],
    },
    {
      app: "Zen",
      tasks: [
        {
          task: "Open a manual with 36,000 entries and jump to the end",
          ms: [1372, 1320, 1336, 1381],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Search and sort 2.4 million stock records into a table",
          ms: [1981, 1898, 2051, 1969],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Draw 3,072 pictures as one sheet of thumbnails",
          ms: [662, 729, 677, 644],
          rounds: [1, 2, 3, 4],
        },
      ],
    },
    {
      app: "Chromium",
      tasks: [
        {
          task: "Open a manual with 36,000 entries and jump to the end",
          ms: [3734.1, 3451.7, 3771.6, 3459.3],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Search and sort 2.4 million stock records into a table",
          ms: [4256.3, 3775.8, 4481.7, 3778.4],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Draw 3,072 pictures as one sheet of thumbnails",
          ms: [4391.8, 4438.6, 4425.8, 4363.8],
          rounds: [1, 2, 3, 4],
        },
      ],
    },
  ],
  images: [],
};
