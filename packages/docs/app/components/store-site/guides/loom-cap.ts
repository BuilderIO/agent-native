import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const capRecordingTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  metric: "Recording locally with Cap and online with Loom",
  scope: "Three rounds on one Mac · December 27, 2026",
  summary:
    "**Cap starts recording and plays your video back much sooner than Loom.** It saves to your Mac, while Loom counts down first and then uploads the recording. You won’t have a link to send until you share the video from Cap, though.\n\nLoom’s grade in the table comes from its separate comparison with Clips.",
  method:
    "We recorded the same animated report without sound or camera on an M4 Mac with macOS 27.3. Cap Studio 0.7.1 ran locally. Loom ran in Chrome 159 on a trial using only free features. We timed Start or Share until recording began, Stop then Play until the picture moved, and opening the saved file or link then pressing Play until the picture moved. We left out the recording itself. We checked Cap’s playback about every 150 milliseconds, which can only make it look slower. Loom’s reopening times ranged from 1.74 to 2.62 seconds, a spread of 50% of the median. We kept all three rounds. Even without its three-second countdown, Loom would still get a D.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-cap.md",
  images: [],
  runs: [
    {
      app: "Cap",
      tasks: [
        {
          task: "Start recording",
          ms: [598.414, 609.675, 606.564],
          rounds: [1, 2, 3],
          actions: 1,
        },
        {
          task: "Stop and play the recording",
          ms: [592.133, 594.921, 592.367],
          rounds: [1, 2, 3],
          actions: 2,
        },
        {
          task: "Reopen and play the recording",
          ms: [577.389, 588.214, 583.57],
          rounds: [1, 2, 3],
          actions: 2,
        },
      ],
    },
    {
      app: "Loom",
      tasks: [
        {
          task: "Start recording",
          ms: [5014.732, 4896.199, 4948.569],
          rounds: [1, 2, 3],
          actions: 1,
        },
        {
          task: "Stop and play the recording",
          ms: [5635.847, 5462.207, 5292.454],
          rounds: [1, 2, 3],
          actions: 2,
        },
        {
          task: "Reopen and play the recording",
          ms: [1766.987, 2621.086, 1737.729],
          rounds: [1, 2, 3],
          actions: 2,
        },
      ],
    },
  ],
};
