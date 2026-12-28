import type { Trial } from "../store-fieldwork";

const summary =
  "**On a Mac, HyperFrames rendered these videos about two to five times as fast as EffectCraft’s web edition.** It took 5.5 to 19 seconds, and EffectCraft took 16 to 92.";

export const renderPerformance = {
  summary,
  scope: "Median of three rounds per job · Mac · December 27, 2026",
  method:
    "We built the same three silent 12-second scenes for each app: many moving colored rectangles, three titles that fade in, and two pictures with one video clip. Each app saved a ProRes 422 HQ video of 300 frames at 1920 × 1080 and 25 frames per second, on the same Mac with an M4 chip, 16 GB of memory and macOS 27.2. We used HyperFrames’ command line tool 0.10.42, and EffectCraft’s web edition 0.26.0 in Chrome 159.0.8154.113. EffectCraft’s time starts when we click Render, and HyperFrames’ when the render command starts. Both end when the video file is complete. We alternated which app ran first, starting with EffectCraft.",
  limits:
    "These grades cover rendering only, not preview or editing. EffectCraft’s grade against After Effects comes from the separate test. With other scenes on Linux with an NVIDIA L4 graphics card, EffectCraft was faster.",
  evidence: "How we timed it, and every run",
};

export const renderTrial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  scope: renderPerformance.scope,
  summary: renderPerformance.summary,
  method: renderPerformance.method + " " + renderPerformance.limits,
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
