import type { Trial } from "../store-fieldwork";

const summary =
  "**HyperFrames rendered all three ProRes scenes faster than EffectCraft’s web edition.**";

export const renderPerformance = {
  summary,
  scope: "Median of three rounds per job · Mac · December 27, 2026",
  method:
    "In a separate Mac test, we exported moving rectangles, fading titles and a mix of pictures and video as ProRes 422 HQ. Each scene lasted 12 seconds at 1080p and 25 frames per second. We timed each export until the file finished writing. These results cover rendering alone.",
  evidence: "How we timed it, and every run",
};

export const renderTrial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  scope: renderPerformance.scope,
  summary: renderPerformance.summary,
  method: renderPerformance.method,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/after-effects-render-mac/README.md",
  images: [],
  runs: [
    {
      app: "EffectCraft",
      tasks: [
        {
          task: "Render moving rectangles",
          ms: [91607, 90306, 95330],
          rounds: [1, 2, 3],
        },
        {
          task: "Render fading titles",
          ms: [16357, 16458, 16422],
          rounds: [1, 2, 3],
        },
        {
          task: "Render pictures and a clip",
          ms: [17951, 18059, 17988],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "HyperFrames",
      tasks: [
        {
          task: "Render moving rectangles",
          ms: [18801, 18295, 18713],
          rounds: [1, 2, 3],
        },
        {
          task: "Render fading titles",
          ms: [5637, 5196, 5538],
          rounds: [1, 2, 3],
        },
        {
          task: "Render pictures and a clip",
          ms: [9001, 8789, 8961],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
