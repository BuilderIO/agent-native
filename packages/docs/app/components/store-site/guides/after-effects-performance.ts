import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**After Effects was faster at all three jobs, and the render was the biggest gap.** Rendering 12 seconds of 1080p video took 8.49 seconds in After Effects and 91.19 in EffectCraft, about 11 times as long. Preparing all 300 frames for smooth playback took 9.36 seconds against 12.83, and showing eight frames at full resolution took 1.15 seconds against 3.15. After Effects scored 100 (A) and EffectCraft 35.03 (D).\n\nWe timed EffectCraft’s web edition in Chrome, not an app on the Mac. After Effects doesn’t show how it encodes the video, so we can’t say why the render took so much longer.";
const method =
  "On December 26, 2026, we timed Adobe After Effects 27.0.1 and EffectCraft’s web edition 0.26.0 in Chrome 159.0.8154.113, on the same Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. Each app ran three rounds, and the middle time counts. Both opened the same project: 69 layers in five compositions, with 2,400 rectangles that move, fade and blend into each other, at 1,920 by 1,080 pixels and 25 frames a second. The first job prepares all 300 frames for smooth playback, from switching on Cache Frames When Idle until the preview bar stops changing. The second shows eight frames at full resolution and adds up the eight waits. The third renders 12 seconds of 1080p video in ProRes 422 HQ, from the click on Render until the video file is complete. Both apps wait before they fill the preview, 2 seconds in After Effects (the lowest it accepts) and 1 second in EffectCraft, and those waits are in the first job’s times. Each app gets a tenth of a second per job without a deduction, eight tenths for the eight frames, and a job only counts if at least one app needed a second or more.";
const limits =
  "We tested one project made of rectangles. It has no blur, text, video clips, pictures, masks, 3D or effects, so the result says nothing about those. We timed EffectCraft’s web edition in Chrome, not an app on the Mac. We didn’t compare picture quality. After Effects doesn’t show how it encodes the video, so we can’t say why the render took longer.";
const source =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/after-effects-effectcraft/README.md";

export const afterEffectsTrial: Trial = {
  platform: "mac",
  metric: "After Effects and EffectCraft on a Mac",
  summary,
  method: method + " " + limits,
  source,
  gradeNotes: {
    "Adobe After Effects":
      "We timed After Effects against EffectCraft’s web edition in Chrome on a Mac. HyperFrames wasn’t in this test.",
    EffectCraft:
      "We timed EffectCraft’s web edition in Chrome against After Effects on a Mac. HyperFrames wasn’t in this test.",
  },
  images: [],
  runs: [
    {
      app: "Adobe After Effects",
      tasks: [
        {
          task: "Prepare all 300 frames for smooth playback",
          ms: [9364.4, 9362.5, 9287.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Show 8 frames at full resolution",
          ms: [1147.6, 1172.6, 1136.6],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Render 12 seconds of 1080p video",
          ms: [9318.5, 8381.8, 8485.5],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "EffectCraft",
      tasks: [
        {
          task: "Prepare all 300 frames for smooth playback",
          ms: [12828.1, 12828.4, 12961.9],
          rounds: [1, 2, 3],
        },
        {
          task: "Show 8 frames at full resolution",
          ms: [3127.4, 3176.7, 3146.0],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Render 12 seconds of 1080p video",
          ms: [87901.5, 91785.6, 91194.2],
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
  scope:
    "Median times for three jobs with one 69-layer project, three rounds each · December 26, 2026",
  evidence: "How we timed it, and every run",
};
