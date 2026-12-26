import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const times =
  "VS Code finished Replace All first on large files. Zed saved several seconds when sorting more than a million lines and also led on simultaneous edits. VS Code (OSS) inside Agent-Native took longest on all three.";
// These go right at the result.
const tested =
  "VS Code (OSS) ran inside Agent-Native, where the Store installs it, not as a separate desktop app. We used made-up text files of about 47 and 95 MB. The results don’t describe everyday small files. We didn’t time starting the apps, opening files, typing, extensions or projects with many files.";
const method =
  "We ran these tests on a rented Mac, not on one of our own: a Mac mini with M4, 16 GB, macOS 26.6.2. VS Code 1.151.1, Zed 1.33.0 and VS Code (OSS), which is code-server 4.150.0 inside Agent-Native 0.2.2050. All signed out, with new profiles, no added extensions, and AI and updates turned off. Five rounds, taking turns to go first. Each time runs from the first key press until the finished file is on disk. A script pressed the keys. The test took no pictures. An independent reader checked the practice report instead, and a script checked every saved file against the expected one. This test replaces our earlier VS Code and Zed grades from December 23. We decided that before we had any time from this test.";
const limits =
  "VS Code (OSS) opens and saves files through a small local server, and the other two work on the file directly. Its times include that and Agent-Native’s own work. VS Code (OSS) runs code-server 4.150.0, which isn’t the same version as VS Code 1.151.1. The app windows were the same size, but the text area wasn’t. Inside Agent-Native it was much narrower. We didn’t measure if that changes a time. We raised the limit for large files in both VS Codes, and gave all three editors the same shortcuts for the jobs. Before each app’s jobs, we clicked into the text once. Without that click, VS Code (OSS) didn’t take the keyboard back after we switched apps. The test was stopped and restarted five times before the first counted round: a lost connection, a start time read one second differently, a save shortcut that didn’t work while the search box was open, a check of the key counter that was too strict, and a load reading that held up our own checks. All five came from our setup, and we fixed them before any time counted. The score allows 0.1 seconds per job on top of the best time, so tiny gaps don’t count. We set that before the first counted round. If we allowed 0.1 seconds for each key press instead, VS Code would get 50.0 (C), VS Code (OSS) 19.2 (D) and Zed 92.7 (A). The order would be the same. A round counted only if other programs used at most 40% of the Mac’s computing power in every job, and if that share differed by at most 10 points between the apps in the same job. The highest was 1.5%. Five rounds count. After three, VS Code’s slowest time for changing 10,000 matches was 52% (0.6 seconds) above its fastest. Over 15%, our rule asks for two more rounds. One round was void for all three apps, because macOS corrected its clock during a job. We repeated it without looking at any time. In round 4, the rental company’s management program asked macOS for its update settings. macOS didn’t look for or download updates during a counted round.";

export const vsCodeTrial: Trial = {
  summary: times,
  method: "December 24, 2026 · " + tested + " " + method + " " + limits,
  fullGroup: true,
  source: "/oss-benchmarks/methodology/",
  runs: [
    {
      app: "VS Code",
      tasks: [
        {
          task: "Replace 390,000 matches and save",
          ms: [1055.6, 1053.8, 1048.6, 1032.6, 1063.6],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sort 1,560,000 lines and save",
          ms: [6022, 5729.5, 5878.8, 5867.5, 5965.1],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change 10,000 matches at once and save",
          ms: [1613, 1572.3, 1060.8, 1609.9, 1617.8],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "VS Code (OSS)",
      tasks: [
        {
          task: "Replace 390,000 matches and save",
          ms: [4561.6, 4604.1, 4543, 4472.6, 4583.2],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sort 1,560,000 lines and save",
          ms: [10352.7, 10328.6, 10420.6, 10317.1, 10500],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change 10,000 matches at once and save",
          ms: [4292.9, 4222.4, 4805.3, 5278.9, 5259.7],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Zed",
      tasks: [
        {
          task: "Replace 390,000 matches and save",
          ms: [1671.6, 1697.2, 1700.1, 1707.5, 1680.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sort 1,560,000 lines and save",
          ms: [553.3, 557.6, 548.9, 554.7, 546],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change 10,000 matches at once and save",
          ms: [1049.7, 1063.4, 1071.4, 1071, 1072.2],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
  images: [],
};

export const vsCodePerformance = {
  summary: times,
  scope: "Three jobs, five rounds each on one rented Mac mini.",
  method: "December 24, 2026 · " + tested + " " + method,
  limits,
  evidence: "How we score speed",
  shortLabels: {
    "Replace 390,000 matches and save": "Replace 390,000",
    "Sort 1,560,000 lines and save": "Sort 1,560,000 lines",
    "Change 10,000 matches at once and save": "Change 10,000 at once",
  },
};
