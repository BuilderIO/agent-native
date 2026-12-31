import type { Trial } from "../store-fieldwork";

const summary =
  "**Final Cut Pro exported far faster than the free editors.**";
const method =
  "We timed Final Cut Pro 13.0.1, Kdenlive 26.12.0, FilmCraft 0.21.1’s Mac app and Shotcut 26.11.15 on December 27 and 28, 2026, in one sitting on one MacBook Pro (M5 Pro, 18 cores, 48 GB of memory, macOS 27.2). Each did three rounds, taking turns, and the middle time counts. Each app gets a tenth of a second per job without a deduction, for the jumps a tenth per jump, and a job only counts if at least one app needed a second or more. Opening runs from confirming the switch to a ten-minute edit until all of it has stopped changing on screen, with the app already running. Final Cut Pro needed three actions for that and the others one, and our pauses between actions aren’t counted. For the jumps we clicked the same eight places on the timeline and added up the eight waits, each until the final picture was there. The export is a separate one-minute edit at 1080p and 25 frames a second in ProRes 422 Proxy with stereo sound. It ends when the finished file last changes. The edits use the same source files, a title and music. Our recorder saved these pictures at half size, so small changes at the end of a job may have been missed. We’re timing all four apps again.";
const limits =
  "Kdenlive quit twice while we were setting up. Shotcut quit twice while we were setting up and once during a recording that we then repeated. No counted time was affected. We don’t know whether the apps or our test tool caused it. Shotcut stopped quitting once the tool stopped scanning its file window. We opened Kdenlive’s projects from inside the app, and one of them without its saved window layout. All four showed the picture at the same size. We checked all 12 exported files for length, format, title and sound, but didn’t compare picture quality. Not graded: a December 22 test exported a five-minute film. Final Cut Pro took 42.8 seconds, Kdenlive 98.7, FilmCraft’s Mac app 99.8 and Shotcut 186.1. The one-minute export replaced it on a different setup, so don’t compare the two sets of times. We didn’t record why.";
const source =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/final-cut-pro-editors/README.md";

export const finalCutProTrial: Trial = {
  retiming: "retest",
  platform: "mac",
  summary,
  method: method + " " + limits,
  source,
  images: [],
  runs: [
    {
      app: "Final Cut Pro",
      tasks: [
        {
          task: "Open a 10-minute project",
          ms: [1372.4, 1334.0, 1338.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [3297.5, 3323.8, 3364.6],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [5840.0, 5899.0, 5793.5],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Kdenlive",
      tasks: [
        {
          task: "Open a 10-minute project",
          ms: [3955.2, 4061.5, 4003.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [2063.1, 2046.8, 2037.6],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [16760.9, 16607.8, 16610.1],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "FilmCraft",
      tasks: [
        {
          task: "Open a 10-minute project",
          ms: [691.6, 687.8, 687.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [1575.3, 1589.8, 1608.0],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [73287.1, 74171.0, 73576.5],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Shotcut",
      tasks: [
        {
          task: "Open a 10-minute project",
          ms: [5079.2, 5562.9, 5469.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [2222.8, 2278.6, 2292.2],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [31984.9, 32341.7, 32673.0],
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
    "Median times for three jobs, three rounds each in four editors on one Mac · December 27 and 28, 2026",
  evidence: "How we timed it, and every run",
};
