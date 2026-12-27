import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**After Effects was faster at all three jobs, and the render was the biggest gap.** Rendering 12 seconds of 1080p video took 8.49 seconds in After Effects and 91.19 in EffectCraft, about 11 times as long. Preparing all 300 frames for smooth playback took 9.36 seconds against 12.83, and showing eight frames at full resolution took 1.15 seconds against 3.15. After Effects scored 100 (A) and EffectCraft 35.03 (D).\n\nWe timed EffectCraft’s web edition in Chrome, not an app on the Mac. After Effects doesn’t show how it encodes the video, so we can’t say why the render took so much longer.";
const method =
  "On December 26, 2026, we timed Adobe After Effects 27.0.1 and EffectCraft’s web edition 0.26.0, the maker’s original build, in Chrome 159.0.8154.113, on the same Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. The apps ran one after the other, in turns, with a fresh profile, and each ran three counted rounds. The middle time counts. Both apps opened the same After Effects project, unchanged: 69 layers in five compositions (60 shape layers with 2,400 rectangles in all, five plain backgrounds and four nested compositions), 1,920 by 1,080 pixels, 25 frames a second and 300 frames. We corrected the project before any timed run, because our first version, with blur, looked different in the two apps. We first checked that both apps drew the same eight frames. In After Effects we switched off the help texts (tooltips), the Home screen, the tip of the day and auto-save. Each app gets a tenth of a second per job without a deduction, eight tenths for the eight frames, and a job only counts if at least one app needed a second or more. The first job prepares all 300 frames for smooth playback. With the preview caches emptied and the project open at third resolution and 33.3 percent zoom, the clock starts when we switch on Cache Frames When Idle and stops when the preview bar has stopped changing for five seconds, counted to the first moment of that stillness. The second job shows eight frames at full resolution, in this order: 185, 37, 259, 111, 222, 0, 148 and 74. For each frame the clock starts at Return, after we typed the number into the time box, and stops when the picture is finished. The eight waits are added up. Frame 12, which comes first, isn’t timed. The third job renders 12 seconds of the project as 1080p video (300 frames, ProRes 422 HQ) at full resolution. The clock starts at the click on Render and stops when the video file is complete. Before each job we emptied the preview caches, and Cache Frames When Idle was off at the start of the second and third job in both apps. After Effects starts filling the preview after a wait that we set to 2 seconds, the lowest it accepts, and EffectCraft waits 1 second, as its source code says, which we left as it is. Both waits are in the times of the first job, and the letters stay the same without them. EffectCraft shows its own render time on screen, and we found no setting for it in the menus and settings we checked, so our timer blanks that small area of the screen capture. Nothing was drawn on screen.";
const limits =
  "We tested one project made of rectangles that move, fade and blend into each other. It has no blur, text, video clips, pictures, round or slanted shapes, masks, 3D or effects, so the result says nothing about those. EffectCraft’s web edition ran in Chrome and not as a Mac app. After Effects doesn’t show how it encodes the video, EffectCraft’s web edition used its own software encoder, and both files were ProRes 422 HQ at about 181 and 182 Mbit/s. We didn’t compare picture quality. For the preview, we looked at a cut of the end picture that shows the whole preview bar, and checked its position to confirm that it runs from the first to the last frame. Our picture check confirms that each app shows the right moment of the animation. A second check would have caught any one of the 16 layers above the background, had it been missing, in at least six of the eight video frames we compared. We only found out how much the first check misses after the rounds, before we saw any times. A second AI model, which didn’t know which app a picture came from, looked at the end pictures of every round with grey boxes over parts of the window. It judged only what it could see. A program read the layer list on the uncovered originals: EffectCraft’s panel shows the top 11 of the main composition’s 17 layer names and After Effects’ the top 9, all right and in order in all four pictures we checked for each app. The names further down were below the edge of the panel. The letters stay the same without any one round.";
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
