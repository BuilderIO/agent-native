import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const times =
  "Ghostty took less time than Warp on all three streams: about 64 seconds against 369 for the server log, 30 against 75 for the colored test output and 25 against 131 for the Japanese product list.";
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

export const terminalPerformance = {
  summary: times + " " + tested,
  scope: "Three jobs, three rounds each on one rented Mac mini.",
  method: "December 23, 2026 · " + method,
  limits,
  evidence: "See all terminal timings",
  shortLabels: {
    "Work through a server log of 403 million lines": "Server log",
    "Work through 6.8 GB of colored test output": "Colored test output",
    "Work through 12.9 GB of Japanese text": "Japanese text",
  },
};
