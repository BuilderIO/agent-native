import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**Final Cut Pro was faster at exporting, Kdenlive at jumping around the timeline.** Exporting one minute of 1080p video took 9.3 seconds in Final Cut Pro and 13.9 in Kdenlive. Eight jumps in a ten-minute edit took 2.2 seconds in total in Kdenlive and 3.4 in Final Cut Pro. Opening a ten-minute project took about five seconds in both.";
const method =
  "We timed Final Cut Pro 13.0.1 on December 25, 2026, and Kdenlive 26.12.0 on December 26, on the same MacBook Pro model (M5 Pro, 18 cores, 48 GB of memory, macOS 27.2). Final Cut Pro did five rounds and Kdenlive three, and the middle time counts. Each app gets a tenth of a second per job without a deduction, for the jumps a tenth per jump, and a job only counts if at least one app needed a second or more. Opening runs from the first command until the finished ten-minute edit has stopped changing on screen, with the app already running. For the jumps we clicked the same eight places on the timeline in both apps and added up the eight waits, each until the final picture was there. The export is a separate one-minute edit at 1080p and 25 frames a second in H.264. It ends when the finished file last changes. The edits use 4K clips, a title and music.";
const limits =
  "The two apps ran on different days. Kdenlive ran on mains power. We didn’t record the power source for Final Cut Pro. Final Cut Pro’s project opening varied most, from 4.5 to 6.8 seconds. The letters stay the same without any one round. Final Cut Pro’s picture was larger during the jumps, 597 by 336 points against 420 by 236 in Kdenlive. Final Cut Pro exported with its faster single-pass H.264 setting, which picks the data rate itself. Kdenlive exported with Apple’s hardware encoder at an average of 20 Mb/s. We checked every exported file, but didn’t compare picture quality.";
const source =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/final-cut-pro-kdenlive/README.md";

export const finalCutProTrial: Trial = {
  platform: "mac",
  ownSession: ["Kdenlive"],
  summary,
  method: method + " " + limits,
  source,
  gradeNotes: {
    "Final Cut Pro":
      "We timed Final Cut Pro and Kdenlive on different days, on the same MacBook Pro model.",
    Kdenlive:
      "This letter comes from our test with Final Cut Pro. Our CapCut comparison timed other jobs on another Mac model, so Kdenlive’s letter there is different.",
  },
  images: [],
  runs: [
    {
      app: "Final Cut Pro",
      tasks: [
        {
          task: "Open a 10-minute project",
          ms: [4873.2, 4490.1, 6792.1, 5426.3, 4666.2],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [3378.1, 3411.2, 3407.8, 3405.4, 3407.3],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [9315.7, 8453.6, 9344.2, 9558.0, 9319.3],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Kdenlive",
      tasks: [
        {
          task: "Open a 10-minute project",
          ms: [5126.2, 5118.1, 5005.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [2224.2, 2250.2, 2240.1],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [13889.3, 13937.3, 14045.5],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const finalCutProPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs, five rounds in Final Cut Pro and three in Kdenlive · December 25 and 26, 2026",
  evidence: "How we timed it, and every run",
};
