import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
// A Mac test without Premiere Pro or Final Cut Pro, so its times set no grade.
export const videoEditorsMacTrial: Trial = {
  platform: "mac",
  metric: "DaVinci Resolve and four free editors on a Mac",
  scope: "Median times for four jobs · December 28, 2026",
  summary:
    "**DaVinci Resolve brought in footage and jumped around the edit soonest.** Concat opened its project far sooner than the others, and it and Resolve finished exporting about together. FilmCraft’s web edition took about three minutes to export. Premiere Pro, Final Cut Pro and CapCut weren’t in this test.",
  method:
    "December 28, 2026 · We tested the free edition of DaVinci Resolve 21.2.2, Shotcut 26.11.15, Kdenlive 26.12.0 and Concat 0.2.14 for Mac, and FilmCraft’s web edition from the Desktop 0.2.2425 Get build in Chrome 159.0.8154.113. All ran on one Mac with an M2 chip, 16 GB of memory and macOS 26.6.2. Importing ran five times and the other jobs three times. The middle time counts. We reran the second round of importing in all five apps after a problem with Concat’s file window. With the first try, FilmCraft’s middle import time would be 2.02 seconds instead of 2.27. The job asked for 44.1 kHz sound. Resolve, Concat and FilmCraft exported 48 kHz, and we kept their export times. Resolve’s jumps landed within five frames of the target. We didn’t check this in the other apps. Premiere Pro, Final Cut Pro and CapCut weren’t in this test, and these times set no grade.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/video-editors-mac/README.md",
  images: [
    {
      src: "/store-preview/guides/premiere-pro/resolve-arctic.png",
      alt: "DaVinci Resolve showing the Arctic Norway timeline and a two-line title over the waterfall.",
      caption:
        "DaVinci Resolve 21.2.2 with the same edit, except straight cuts instead of dissolves, no opening or closing titles (only the two-line waterfall title), and colour only approximately matched.",
    },
  ],
  runs: [
    {
      app: "DaVinci Resolve",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [1425, 1442, 1563],
          rounds: [1, 2, 3],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [1274, 1338, 1343, 1324, 1340],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [500, 507, 501],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [8504, 8561, 8544],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Shotcut",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [4988, 4926, 5421],
          rounds: [1, 2, 3],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [2737, 2779, 2719, 2697, 2701],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [3123, 3101, 3195],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [12389, 12337, 12385],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Kdenlive",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [9445, 9211, 9445],
          rounds: [1, 2, 3],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [5843, 5901, 5748, 5823, 5833],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [5805, 5890, 6043],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [11318, 11271, 11303],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Concat",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [139, 145, 129],
          rounds: [1, 2, 3],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [5455, 5444, 5331, 5418, 5363],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [744, 732, 719],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [8305, 8280, 8256],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "FilmCraft",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [1450, 1472, 1469],
          rounds: [1, 2, 3],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [2389, 2452, 1948, 2266, 1913],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [1166, 1197, 1123],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [177662, 177635, 177475],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
