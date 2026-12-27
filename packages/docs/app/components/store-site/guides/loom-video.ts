import type { Trial } from "../store-fieldwork";

const recordingNote =
  "Clips is ours. Its server ran on the test Mac, so it had no internet wait. Hosted Clips would take longer. Loom used its online service, and its start time includes the countdown.";

const summary =
  "Cap exported a 20-second video in 1.55 seconds and Clips took 12.93 seconds. Both made a new video. Clips made the smaller file, 6.3 MB against 18.5 MB. Importing a two-minute video took just under ten seconds in both apps.";
export const videoPerformance = {
  summary,
  scope:
    "Median of four exports and three runs per other job · Mac · December 27, 2026",
  method:
    "We used synthetic 720p videos at 30 frames per second on an M4 Mac with 16 GB of memory and macOS 26.3.1. Clips ran in Chrome 159 with its server and storage on the same Mac. For the plain export we used Cap 0.7.1’s built-in command line at Maximum and Export MP4 in Clips. We timed both until the new file was complete. We timed import until the first frame appeared. For the third job we cut off the first five seconds and exported the remaining 15. We used a silent audio track in both apps because Clips failed to trim a video without an audio track. We reported that bug.",
  limits:
    "Export counts in two of the three jobs. Even with full credit on a different third job, Clips would score at most 49.8, still a D. We alternated the order after practice and used the middle time. Cap’s first export was slow. We kept all four exports for each app, including the 74% spread in Cap’s times, and all three runs for each other job.",
  evidence: "How we timed it, and every run",
};

export const videoTrial = {
  fullGroup: true,
  platform: "mac",
  scope: videoPerformance.scope,
  summary: videoPerformance.summary,
  method: videoPerformance.method + " " + videoPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-video/README.md",
  gradeNotes: {
    Loom: recordingNote,
    Cap: "Cap used its own command line at Maximum for the plain export. We kept all four runs, including the slow first one.",
    "Agent-Native Clips":
      "Clips made a smaller file. Export counts twice, but Clips would still get a D with full credit on a different third job.",
  },
  images: [],
  runs: [
    {
      app: "Cap",
      tasks: [
        {
          task: "Export a 20-second video",
          ms: [2629.025958, 1511.176292, 1487.638916, 1583.471625],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Import a two-minute video",
          ms: [9331.869083, 9581.941042, 9352.95925],
          rounds: [1, 2, 3],
        },
        {
          task: "Trim five seconds and export",
          ms: [1227.384083, 1220.729041, 1232.556708],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Agent-Native Clips",
      tasks: [
        {
          task: "Export a 20-second video",
          ms: [12663.521875, 12992.138708, 12989.881, 12875.944333],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Import a two-minute video",
          ms: [9645.950167, 9846.42125, 9758.367083],
          rounds: [1, 2, 3],
        },
        {
          task: "Trim five seconds and export",
          ms: [9819.280166, 9889.6765, 9927.226417],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;

const recordingSummary =
  "Clips started recording in 3.4 seconds and Loom in 5.0. After we stopped, the recording played in 2.1 seconds in Clips and 5.4 seconds in Loom.";

export const recordingTrial: Trial = {
  apart: true,
  graded: true,
  fullGroup: true,
  platform: "mac",
  scope: "Browser recording · Three rounds on one Mac · December 27, 2026",
  summary: recordingSummary,
  method:
    "We recorded the same animated sample report in Chrome 159 on a 16 GB M4 Mac running macOS 26.6.2, without a camera or microphone. We timed from Share until recording started, from Stop until the first moving frame, and from reopening in a new tab until playback. We alternated which app went first. The middle of three runs counts. Times varied by less than 13%. We used only free-plan features during Loom’s automatic trial.",
  gradeNotes: {
    Loom: recordingNote,
    "Agent-Native Clips":
      "The main table uses the separate video editing test against Cap.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-video/recording.md",
  images: [],
  runs: [
    {
      app: "Loom",
      tasks: [
        {
          task: "Start recording",
          ms: [4917.395125, 4968.708791, 4958.16375],
          rounds: [1, 2, 3],
        },
        {
          task: "Stop and play the recording",
          ms: [4989.273042, 5469.090917, 5372.211542],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the recording",
          ms: [1852.166375, 1817.405041, 1822.230625],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Agent-Native Clips",
      tasks: [
        {
          task: "Start recording",
          ms: [3442.420792, 3448.122458, 3451.110167],
          rounds: [1, 2, 3],
        },
        {
          task: "Stop and play the recording",
          ms: [2141.054333, 2126.578167, 2127.770459],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the recording",
          ms: [764.509709, 797.393625, 703.039583],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
