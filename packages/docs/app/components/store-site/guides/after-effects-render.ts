import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: The comparison bundle translates these timing notes through walkGuideData.
export const renderPerformance = {
  summary:
    "In a separate rendering test on Linux with an NVIDIA L4, EffectCraft finished each video in 4.6 to 6.8 seconds. HyperFrames took 8 to 9.6 seconds. Each app used its own default quality, so file sizes differed greatly. The video with pictures was 9.2 MB in EffectCraft and 3.4 MB in HyperFrames.",
  scope: "Median of three rounds per job · Linux · December 27, 2026",
  method:
    "We built the same three silent ten-second scenes in each app. We timed each render from starting the process until the last write to the H.264 file. We alternated which app ran first, starting with EffectCraft. All 18 videos contained 250 frames at 1920 × 1080 and 25 frames per second. EffectCraft chose the processor for text and the graphics card for the other two jobs.",
  limits:
    "These grades cover rendering only. EffectCraft’s grade against After Effects comes from the separate Mac test.",
  evidence: "How we timed it, and every run",
};

export const renderTrial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "linux",
  scope: renderPerformance.scope,
  summary: renderPerformance.summary,
  method: renderPerformance.method + " " + renderPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/after-effects-render/README.md",
  gradeNotes: {
    HyperFrames:
      "We timed rendering only, against EffectCraft on Linux with an NVIDIA L4. The apps used different quality settings.",
    EffectCraft:
      "This rendering grade is separate from the Mac test against After Effects.",
  },
  images: [],
  runs: [
    {
      app: "EffectCraft",
      tasks: [
        {
          task: "Render moving text",
          ms: [4730, 4697, 4618],
          rounds: [1, 2, 3],
        },
        {
          task: "Render pictures and video",
          ms: [4547, 4571, 4571],
          rounds: [1, 2, 3],
        },
        {
          task: "Render moving shapes",
          ms: [6731, 6870, 6808],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "HyperFrames",
      tasks: [
        {
          task: "Render moving text",
          ms: [7986, 8038, 7915],
          rounds: [1, 2, 3],
        },
        {
          task: "Render pictures and video",
          ms: [9276, 9356, 9327],
          rounds: [1, 2, 3],
        },
        {
          task: "Render moving shapes",
          ms: [9584, 9630, 9515],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
