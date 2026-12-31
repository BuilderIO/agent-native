import type { Trial } from "../store-fieldwork";

const recordingNote =
  "Clips is ours. We compared the two online services. Both start times include each app’s countdown. Cap’s grade covers recording, compared with Loom.";

const summary =
  "Clips imported a two-minute video much sooner: 1.25 s, against 9.12 s for Cap. We had already allowed Clips to read the clipboard. A new user’s browser asks about 1.1 s into the import, and the import waits for an answer. Cap exported a video much sooner, in 1.52 s against 12.33 s for Clips, and cut and exported one much sooner, in 1.24 s against 9.63 s. Cap converts the whole video into its own copy before its editor opens, while Clips keeps your file as it is and makes a new MP4 only when you export. Clips made a smaller file.";
export const videoPerformance = {
  summary,
  scope: "Median of three runs per job · Mac · December 30, 2026",
  method:
    "We used synthetic 720p videos at 30 frames per second on an M4 Mac with 16 GB of memory and macOS 26.3.1. For this editing test we built Clips ourselves and ran it in Chrome 159, with its database and storage on the same Mac. Getting Clips from the Store now opens our hosted version instead, where importing a video also uploads it. These times don’t cover that version, and we’re testing it now. The video editor in Clips is a Labs setting that is off by default, so we turned it on in Settings. For the plain export we used Cap 0.7.1’s built-in command line with its default quality and Export MP4 in Clips. We timed both until the new file was complete. For import we chose a two-minute video in the Mac’s file window and pressed Play when the button appeared. We timed until the first moving frame after Play. The first import after starting each app counts: 9.12 s in Cap and 1.25 s in Clips. The next import took 9.06 s in Cap and 1.19 s in Clips. For the third job we cut off the first five seconds and exported the remaining 15. We used a silent audio track in both apps because Clips failed to trim a video without an audio track. We reported that bug.",
  limits:
    "Export counts in two of the three jobs. We alternated the order after practice and used the middle time of three runs.",
  evidence: "How we timed it, and every run",
};

export const videoTrial = {
  retiming: "retest",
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
  "Both started recording at about the same speed. In our December 30, 2026 test of these versions, Clips had the saved recording playing sooner after Stop and reopened it sooner.";

export const recordingTrial: Trial = {
  retiming: "retest",
  apart: true,
  graded: true,
  fullGroup: true,
  platform: "mac",
  scope: "Online recording · Three rounds on one Mac · December 30, 2026",
  summary: recordingSummary,
  method:
    "We used both online services in Chrome 159 on a 16 GB M4 Mac running macOS 27.3 with 797 Mbps upload. We recorded the same tab without audio or camera. Loom’s account was in a free trial, and we used only free-plan features. We timed Share through the countdown to recording, Stop through upload and processing to the first moving frame, and reopening in a new tab until playback. Stop was a click in both apps. Before each timed recording and each reopening, we closed that app’s tabs and opened a new one, without restarting Chrome. We alternated which app went first and used the middle time from three rounds for each job. Both apps make new recordings public by default. We set Loom’s to restricted before each recording. The signed-in owner played every recording. For Stop, Loom’s link was restricted and Clips’ was still public; for reopening, both were restricted. Both apps count down before recording, and both start times include it. Clips ran on clips.agent-native.com. The automatic redirect to the beta site, which applies only to @builder.io accounts, was turned off. One more Clips take, restricted from the start, played after 4.76 s.",
  gradeNotes: {
    Loom: recordingNote,
    "Agent-Native Clips": recordingNote,
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-video/recording.md#both-services-online-december-30-2026",
  images: [],
  runs: [
    {
      app: "Loom",
      tasks: [
        {
          task: "Start recording",
          ms: [4798, 4814, 4766],
          rounds: [1, 2, 3],
        },
        {
          task: "Stop and play the recording",
          ms: [6924, 5584, 5624],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the recording",
          ms: [1772, 1990, 1807],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Agent-Native Clips",
      tasks: [
        {
          task: "Start recording",
          ms: [4340, 4480, 4566],
          rounds: [1, 2, 3],
        },
        {
          task: "Stop and play the recording",
          ms: [4331, 4826, 4159],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the recording",
          ms: [1164, 1125, 1440],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
