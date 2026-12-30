import type { Trial } from "../store-fieldwork";

const recordingNote =
  "Clips is ours. We compared the two online services. Loom’s start time includes its countdown. Clips scored 76.0 for recording, close to the B/C cutoff. Cap’s grade covers recording, compared with Loom.";

const summary =
  "Clips imported a two-minute video much sooner: 1.25 s, against 9.12 s for Cap. We had already allowed Clips to read the clipboard. A new user’s browser asks about 1.1 s into the import, and the import waits for an answer. Cap exported a video much sooner, in 1.52 s against 12.33 s for Clips, and cut and exported one much sooner, in 1.24 s against 9.63 s. Cap converts the whole video into its own copy before its editor opens, while Clips keeps your file as it is and makes a new MP4 only when you export. Clips made a smaller file.";
export const videoPerformance = {
  summary,
  scope: "Median of three runs per job · Mac · December 30, 2026",
  method:
    "We used synthetic 720p videos at 30 frames per second on an M4 Mac with 16 GB of memory and macOS 26.3.1. Clips ran in Chrome 159 as a production build, with a local database and storage on the same Mac. The video editor in Clips is a Labs setting that is off by default, so we turned it on. For the plain export we used Cap 0.7.1’s built-in command line with its default quality and Export MP4 in Clips. We timed both until the new file was complete. For import we chose a two-minute video in the Mac’s file window and pressed Play when the button appeared. We timed until the first moving frame after Play. The first import after starting each app counts: 9.12 s in Cap and 1.25 s in Clips. The next import took 9.06 s in Cap and 1.19 s in Clips. For the third job we cut off the first five seconds and exported the remaining 15. We used a silent audio track in both apps because Clips failed to trim a video without an audio track. We reported that bug.",
  limits:
    "Export counts in two of the three jobs. We alternated the order after practice and used the middle time of three runs.",
  evidence: "How we timed it, and every run",
};

export const videoTrial = {
  fullGroup: true,
  platform: "mac",
  scope: videoPerformance.scope,
  summary: videoPerformance.summary,
  method: videoPerformance.method + " " + videoPerformance.limits,
  timesNote:
    "Graded on its own, this editing test gives Cap a C and Clips a D. The speed grade above comes from the recording test. Clips is slower here at two jobs: exporting a video (Cap 1.52 s, Clips 12.33 s), and cutting and exporting one (Cap 1.24 s, Clips 9.63 s).",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-video/README.md",
  gradeNotes: {
    Loom: recordingNote,
    Cap: "Cap used its own command line for both exports.",
    "Agent-Native Clips":
      "Clips made a smaller file. This comparison covers editing and exporting with Clips and Cap. The main table compares recording with Clips and Loom.",
  },
  images: [],
  runs: [
    {
      app: "Cap",
      tasks: [
        {
          task: "Export a 20-second video",
          ms: [1608.609625, 1516.372958, 1509.34425],
          rounds: [1, 2, 3],
        },
        {
          task: "Import a two-minute video",
          ms: [9117.1, 9110.1, 9155.2],
          rounds: [1, 2, 3],
        },
        {
          task: "Trim five seconds and export",
          ms: [1250.59575, 1244.977917, 1243.794209],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Agent-Native Clips",
      tasks: [
        {
          task: "Export a 20-second video",
          ms: [12330.633583, 12299.004292, 12344.630333],
          rounds: [1, 2, 3],
        },
        {
          task: "Import a two-minute video",
          ms: [1250.4, 1254.4, 1290.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Trim five seconds and export",
          ms: [9627.215208, 9609.887041, 9650.353375],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;

const recordingSummary =
  "Online, Clips started recording a little sooner. Loom was quicker when it came time to share: the recording was ready to play and reopened sooner.";

export const recordingTrial: Trial = {
  apart: true,
  graded: true,
  fullGroup: true,
  platform: "mac",
  scope: "Online recording · Five rounds on one Mac · December 27, 2026",
  summary: recordingSummary,
  method:
    "We used both online services in Chrome 159 on a 16 GB M4 Mac running macOS 27.3 with 650 Mbps upload. We recorded the same tab without audio or camera. Loom gave us an automatic trial and we used only free-plan features. We timed Share through the countdown to recording, Stop through upload and processing to the first moving frame, and reopening in a new tab until playback. We alternated which app went first. After three rounds Loom scored 97.5 (A) and Clips 72.1 (C). We added two rounds because times varied. Loom’s stop times varied by 22.7%. For Clips the spread was 33.5% for starting, 17.0% for stopping and 72.0% for reopening (3.1 to 5.6 seconds). Leaving out one round at a time gives Clips 73.6 to 77.1, crossing the boundary between C and B. We used the middle time from all five rounds for each job.",
  gradeNotes: {
    Loom: recordingNote,
    "Agent-Native Clips": recordingNote,
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-video/recording.md#both-services-online-december-27-2026",
  images: [],
  runs: [
    {
      app: "Loom",
      tasks: [
        {
          task: "Start recording",
          ms: [4925.395292, 4830.609, 4925.513458, 4929.358542, 4943.913417],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Stop and play the recording",
          ms: [5928.437458, 4983.998583, 6273.629583, 5286.03725, 5687.383458],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Reopen the recording",
          ms: [1752.145, 1769.49425, 1821.853041, 1816.472584, 1678.914709],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Agent-Native Clips",
      tasks: [
        {
          task: "Start recording",
          ms: [4963.816458, 4460.878458, 4463.150542, 4471.926167, 5957.063917],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Stop and play the recording",
          ms: [6776.729, 7418.494334, 7545.478458, 6367.028875, 6915.5185],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Reopen the recording",
          ms: [4049.699458, 5637.668792, 3516.96075, 3568.804167, 3067.915667],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
