import type { Trial } from "../store-fieldwork";

const summary =
  "**After Effects and HyperFrames tied on rendering.** EffectCraft’s web edition took about eleven times as long to render the same clip, but opened the project fastest. For saving a still, After Effects and EffectCraft were both faster than HyperFrames.";
const scope =
  "Three rounds for opening and saving a still, five for rendering · Mac · December 28, 2026";
const method =
  "On the same Mac, we animated 2,400 rectangles for 12 seconds at 1080p and 25 frames per second. We timed opening until the first full preview appeared. For the H.264 video and PNG still, we timed the export until the file finished writing. The bars show the middle time for each job.";
const limits =
  "After Effects 27.0.1 and EffectCraft 0.26.0 in Chrome were already open for all three jobs. We timed HyperFrames 0.10.42 from its command. It launched a browser for each export. Its default video used 9.7 Mbps, compared with 14.8 for After Effects and 15.0 for EffectCraft. EffectCraft’s five renders took 106 to 143 seconds. The scene had no video footage, text or effects. Not graded: a December 26 test of After Effects and EffectCraft’s web edition. Preparing all 300 frames for smooth playback took 9.36 and 12.83 seconds. Showing 8 frames at full resolution took 1.15 and 3.15 seconds. The three-app test with HyperFrames replaced it. We didn’t record why.";
const source =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/after-effects-trio/README.md";

export const afterEffectsTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  metric: "After Effects, EffectCraft and HyperFrames on a Mac",
  scope,
  summary,
  method: method + " " + limits,
  source,
  images: [],
  runs: [
    {
      app: "Adobe After Effects",
      tasks: [
        {
          task: "Open the project",
          ms: [1052, 1133, 1168],
          rounds: [1, 2, 3],
        },
        {
          task: "Render 12 seconds of 1080p video",
          ms: [10763, 10279, 10694, 10746, 11071],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export a still frame as PNG",
          ms: [212, 215, 211],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "EffectCraft",
      tasks: [
        {
          task: "Open the project",
          ms: [334, 349, 306],
          rounds: [1, 2, 3],
        },
        {
          task: "Render 12 seconds of 1080p video",
          ms: [143403, 119031, 141711, 119808, 105892],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export a still frame as PNG",
          ms: [321, 316, 316],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "HyperFrames",
      tasks: [
        {
          task: "Open the project",
          ms: [1339, 1392, 1358],
          rounds: [1, 2, 3],
        },
        {
          task: "Render 12 seconds of 1080p video",
          ms: [10773, 10700, 10520, 10864, 10906],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export a still frame as PNG",
          ms: [1424, 1421, 1438],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const afterEffectsPerformance = {
  summary,
  method,
  limits,
  scope,
  evidence: "How we timed it, and every run",
};
