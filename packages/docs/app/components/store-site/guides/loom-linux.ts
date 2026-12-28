import type { Trial } from "../store-fieldwork";

const summary =
  "On Linux, Cap imported the recording in well under half the time Clips needed. Skipping around the video was a closer call. Cap finished eight jumps about a second sooner, but the times varied by 20% in Cap and 21% in Clips.";
export const linuxPerformance = {
  summary,
  scope: "Median of three rounds per job · Linux · December 27, 2026",
  method:
    "We used the same ten-minute synthetic 1080p video at 30 frames per second in both apps on a 16-core Ubuntu 24.04 machine without a graphics chip. Both apps ran signed out. Clips and its storage ran locally. We alternated which app went first over three rounds and checked every jump and both files.",
  limits:
    "The final jobs did different work. Clips saved the stored original unchanged in 6.3 seconds (438 MB). Cap used the processor to encode a new video in 169 seconds (1.42 GB). These Linux times do not count toward the grades.",
  evidence: "How we timed it, and every run",
};

export const linuxTrial = {
  fullGroup: true,
  platform: "linux",
  scope: linuxPerformance.scope,
  summary: linuxPerformance.summary,
  method: linuxPerformance.method + " " + linuxPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-linux/README.md",
  images: [],
  runs: [
    {
      app: "Cap",
      tasks: [
        {
          task: "Import a ten-minute video",
          ms: [37173, 37063, 37234],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight positions",
          actions: 8,
          ms: [4692, 4699, 5626],
          rounds: [1, 2, 3],
        },
        {
          task: "Save the full video",
          ms: [169185, 169159, 169204],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Agent-Native Clips",
      tasks: [
        {
          task: "Import a ten-minute video",
          ms: [94776, 94784, 95046],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight positions",
          actions: 8,
          ms: [4841, 6097, 5900],
          rounds: [1, 2, 3],
        },
        {
          task: "Save the full video",
          ms: [6319, 6319, 6319],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
