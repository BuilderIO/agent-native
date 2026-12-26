import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const times =
  "Ghostty got through a huge server log in about a minute. Warp took over six minutes. Ghostty also finished the colored output and Japanese text sooner, all in full-screen mode without scrollback.";
// These go right at the result.
const tested =
  "We timed how long each terminal took to work through three huge streams of text: a server log of about 403 million lines (31.8 GB), colored test output (6.8 GB) and a Japanese product list (12.9 GB). Both ran in full-screen mode, where the terminal doesn’t keep earlier lines to scroll back to. Warp normally shows output in blocks, and we didn’t time that. We didn’t time short outputs, typing, scrolling or startup.";
const method =
  "We ran these tests on a rented Mac, not on one of our own: a Mac mini with M4, 16 GB, macOS 26.6.2. Warp 0.2026.12.16.08.18.00 and Ghostty 1.4.0, signed out. Three rounds, taking turns to go first. Each time runs from the first text sent to the terminal’s answer after the last line, which doesn’t promise a finished picture on screen. Both apps had the same text area, 128 columns by 47 rows. For that we hid Warp’s tab sidebar and set its window size; its window was 63 pixels taller. One round was thrown out for both apps and repeated, because macOS recorded activity in its notices during the round. Practice was repeated after a fault in our method.";
const limits =
  "macOS recorded update activity during the third counted round. Our records don’t show during which job. Warp opened with a second, idle tab by default. We didn’t measure that tab’s processor use separately. An earlier series of three rounds was thrown out before anyone read its times, because two macOS notices overlapped a corner of Warp’s text area.";

export const terminalTrial: Trial = {
  summary: times,
  method: "December 23, 2026 · " + tested + " " + method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/terminals/README.md",
  runs: [
    {
      app: "Warp",
      tasks: [
        {
          task: "Work through a server log of 403 million lines",
          ms: [368535.7, 375818.9, 359173.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Work through 6.8 GB of colored test output",
          ms: [74647.6, 75360.5, 73886.2],
          rounds: [1, 2, 3],
        },
        {
          task: "Work through 12.9 GB of Japanese text",
          ms: [131306.1, 131877, 130263.3],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Ghostty",
      tasks: [
        {
          task: "Work through a server log of 403 million lines",
          ms: [64243.9, 63767.7, 63740.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Work through 6.8 GB of colored test output",
          ms: [30179.3, 30307.4, 30262.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Work through 12.9 GB of Japanese text",
          ms: [25290, 25158.4, 25135.4],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
  images: [],
};

const itermTimes =
  "Warp got through all three of our huge output tests faster than iTerm2. The gap was widest with 134 million lines of Japanese text: a little over 2 minutes in Warp, about 37 in iTerm2. That matters if you send very large logs through your terminal. We didn’t time typing or starting the apps.";
const itermMethod =
  "We timed Warp 0.2026.12.16.08.18.00 on December 23 and iTerm2 3.7.10 on December 25, 2026, on the same Mac mini (M4, 16 GB of memory, macOS 26.6.2). Both windows showed 128 columns and 47 rows in the same font and received exactly the same text. Each app did every job three times and the middle time counts. The clock starts with the first block of text and stops when the terminal answers a question sent after the last line. Each app gets a tenth of a second per job without a deduction.";
// These go right at the result.
const itermGrades =
  "Warp’s times are the ones from its test with Ghostty, and its grade comes from that test. The two comparisons are separate, so iTerm2’s score can’t be compared with Ghostty’s.";
const itermLimits =
  "One iTerm2 round was thrown out and repeated in full, because the Mac’s login log couldn’t prove that nobody else had connected during it. We never looked at its times. One Warp round was repeated because of notification activity. iTerm2 keeps up to 1,000 lines that scroll off the top. Warp doesn’t in this mode. Both were left at their defaults. We didn’t measure what that costs. Warp’s tab sidebar was hidden so that both text areas had the same size. Other programs’ load differed by less than one percentage point between the apps. We didn’t record how much our own background monitor used. It was the same monitor for both apps. iTerm2’s times would have to be about three times shorter for a better grade. Without any one round, iTerm2 gets 16.3 to 16.6, always a D.";

export const itermTrial: Trial = {
  graded: true,
  ownSession: ["iTerm2"],
  summary: itermTimes,
  method: itermMethod + " " + itermGrades + " " + itermLimits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/warp-iterm2/README.md",
  runs: [
    {
      app: "Warp",
      tasks: [
        {
          task: "Process 403 million server log lines (31.8 GB)",
          ms: [368535.673709, 375818.929542, 359173.568209],
          rounds: [1, 2, 3],
        },
        {
          task: "Process 67 million colored test result lines (6.8 GB)",
          ms: [74647.554084, 75360.524709, 73886.16275],
          rounds: [1, 2, 3],
        },
        {
          task: "Process 134 million lines of Japanese text (12.9 GB)",
          ms: [131306.104917, 131877.0445, 130263.288417],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "iTerm2",
      tasks: [
        {
          task: "Process 403 million server log lines (31.8 GB)",
          ms: [576740.360833, 574381.132208, 577027.343125],
          rounds: [1, 2, 3],
        },
        {
          task: "Process 67 million colored test result lines (6.8 GB)",
          ms: [631630.201958, 633956.699167, 634813.124042],
          rounds: [1, 2, 3],
        },
        {
          task: "Process 134 million lines of Japanese text (12.9 GB)",
          ms: [2211248.838416, 2239195.658208, 2217072.903959],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
  images: [],
};

export const terminalPerformance = {
  summary: times,
  scope: "Three jobs, three rounds each on one rented Mac mini.",
  method: "December 23, 2026 · " + tested + " " + method,
  limits,
  evidence: "See all terminal timings",
  shortLabels: {
    "Work through a server log of 403 million lines": "Server log",
    "Work through 6.8 GB of colored test output": "Colored test output",
    "Work through 12.9 GB of Japanese text": "Japanese text",
  },
};
