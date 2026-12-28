import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const browserTrial: Trial = {
  platform: "mac",
  timesOnly: ["Chromium"],
  gradeNotes: {
    "Google Chrome":
      "A close call. Chrome scored 50.5 in our first test, just enough for a C. In a second test on December 27 it scored 49.8, just under the line.",
    Firefox:
      "Firefox’s grade covers the second Mac test with Chrome and Zen. Chrome, Brave and Zen keep their grades from the first one.",
  },
  summary:
    "**Zen drew thumbnails faster than Chrome and Brave.** That was the biggest difference across three demanding local pages on macOS. Zen also opened a long manual and sorted a large table faster.",
  method:
    "December 23, 2026 · We ran these tests on a Mac mini with M4, 16 GB and macOS 26.6.2. Chrome 159.0.8154.113, Brave 1.101.68 and Zen 1.27.1b opened our own test pages, stored on that Mac, in new signed-out profiles. Each browser used one normal tab. Zen’s window was smaller than the other two, but the part we tested was the same size and fully visible in all three. Right before and after each job, we checked that nothing covered the part of the window we measured. Zen turns on a developer mode by itself for pages stored on the Mac. We turned it off for our test page. A macOS notice was probably on screen while we tested. It was outside all three browser windows. We repeated one round because a software updater was running. We checked all three browsers for running updaters the same way. For Chrome and Brave, we also checked whether the updater’s own log changed. We didn’t have that second check for Zen. We timed these browsers twice. We only use the second run, because in the first one Zen opened the pages in small windows and a tip covered part of the page.",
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
  scope:
    "Three demanding pages stored on one Mac mini, three rounds each. These grades don’t measure how quickly websites load.",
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

export const browserMacTrial: Trial = {
  platform: "mac",
  fullGroup: true,
  timesOnly: ["Chromium"],
  summary:
    "**Firefox and Zen drew thumbnails about four times as fast as Chrome and Brave.** That was the biggest gap across three demanding local pages on macOS. Firefox and Zen also opened a long manual and sorted a large table faster. Chrome and Brave were close throughout.",
  method:
    "December 28, 2026 · We ran Chrome 159.0.8154.113, Brave 1.101.68, Firefox 162.0.2 and Zen 1.28b on one Mac mini (M4, 16 GB of memory, macOS 26.6.2). Each opened our own test pages, stored on that Mac, in a new signed-out profile with one tab. After one practice, each browser did three rounds, taking turns to go first, and the middle time counts. The clock stops after the job, a check of the result and two more drawn frames. Zen’s sidebar left its page narrower than the others, but the part we tested was the same size in all four. Other browsers stayed open in the background. Other programs used at most 12% of the processor. We checked the results inside the page and took no pictures.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/browsers-1228/README.md",
  images: [],
  runs: [
    {
      app: "Google Chrome",
      tasks: [
        {
          task: "Open a manual with 36,000 entries and jump to the end",
          ms: [1303.6, 1311.7, 1325.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Search and sort 2.4 million stock records into a table",
          ms: [1574.2, 1598.8, 1598.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Draw 3,072 pictures as one sheet of thumbnails",
          ms: [2458.1, 2303.7, 2426.6],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Brave",
      tasks: [
        {
          task: "Open a manual with 36,000 entries and jump to the end",
          ms: [1352.9, 1351.7, 1339.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Search and sort 2.4 million stock records into a table",
          ms: [1564.8, 1569.2, 1595.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Draw 3,072 pictures as one sheet of thumbnails",
          ms: [2379.3, 2448.5, 2300.3],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Firefox",
      tasks: [
        {
          task: "Open a manual with 36,000 entries and jump to the end",
          ms: [702, 692, 712],
          rounds: [1, 2, 3],
        },
        {
          task: "Search and sort 2.4 million stock records into a table",
          ms: [893, 855, 955],
          rounds: [1, 2, 3],
        },
        {
          task: "Draw 3,072 pictures as one sheet of thumbnails",
          ms: [591, 593, 591],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Zen",
      tasks: [
        {
          task: "Open a manual with 36,000 entries and jump to the end",
          ms: [704, 684, 686],
          rounds: [1, 2, 3],
        },
        {
          task: "Search and sort 2.4 million stock records into a table",
          ms: [939, 888, 890],
          rounds: [1, 2, 3],
        },
        {
          task: "Draw 3,072 pictures as one sheet of thumbnails",
          ms: [612, 620, 590],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const browserMacPerformance = {
  ...browserPerformance,
  summary: browserMacTrial.summary,
  method: browserMacTrial.method,
  limits:
    "The times don’t cover starting a browser, loading websites or switching tabs.",
};

export const firefoxLinuxTrial: Trial = {
  platform: "linux",
  fullGroup: true,
  timesOnly: ["Brave", "Zen", "Chromium"],
  summary:
    "On Linux, Firefox matched Zen closely on all three jobs. Brave and Chromium took longer on each one. Chrome, Brave and Zen keep their Mac grades above.",
  method:
    "December 26, 2026 · We ran Firefox 162.0.2, Brave 1.101.68, Zen 1.28b and Debian’s Chromium 156.0.8078.159 on one Linux machine (Ubuntu 24.04.5, 16 virtual CPUs, 64 GB of memory). Each browser went first once in four rounds per job. We timed the same three jobs on a local page in fresh profiles. The browsers drew in software without a graphics card. That can affect each browser differently, so the Linux times can’t be compared with the Mac times. Firefox drew the thumbnails in 663 to 814 milliseconds.",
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
