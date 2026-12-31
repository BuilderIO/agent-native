import type { Trial } from "../store-fieldwork";

const recordingNote =
  "Clips is ours. We compared the two online services. Both start times include each app’s countdown. Cap’s grade covers recording, compared with Loom.";

const summary =
  "**Cap was much faster than Clips, our own app, at all three editing jobs.** It was about eight times as fast at both exports, and about three times as fast at importing a two-minute video, which Clips also uploads. In all five rounds Clips started playing the import, then jumped back to the start. In four it loaded again and played; in the fifth it hadn’t resumed when we stopped recording. One of its 11 timed uploads failed. At the export settings we used, Clips’ files were about a third of the size; Cap exported from its command line.";
export const videoPerformance = {
  summary,
  scope: "Median of five runs per job · Mac · December 30, 2026",
  method:
    "We used synthetic 720p videos at 30 frames per second on an M4 Mac with 16 GB of memory and macOS 27.3.1. Getting Clips from the Store opens our hosted version, so we tested that, in Chrome 159 with about 800 Mbps upload. Importing there also uploads the video. The video editor is a Labs setting that is off by default, so we turned it on. We restarted both apps before each round, alternated which went first, and used the middle time of five rounds. Exports were timed until the new file was complete. Cap exported from its command line, set to 720p 30, while Clips exported from its own window with Export MP4. Import was timed from opening the file until the video played and everything on screen had finished loading. If your browser asks to read the clipboard during an import, answer it: the import may wait. When Cap ignored a Play press made before its editor was ready, we did not count the wait. For the third job we cut the first five seconds off a video with a silent audio track and exported the other 15.",
  limits:
    "Export counts in two of the three jobs. We alternated the order each round.",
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
    "Graded on its own, this editing test gives Cap an A and Clips a D. The speed grade above comes from the recording test, which doesn’t include these jobs. It used an earlier Clips build from the same day; the editing test used the build Get opened that evening. We’re repeating the recording test on the current build, so that grade may change.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-video/README.md",
  gradeNotes: {
    Loom: recordingNote,
    Cap: "Cap used its own command line for both exports.",
    "Agent-Native Clips":
      "At the export settings we used, Clips’ files were about a third of the size; Cap exported from its command line. This comparison covers editing and exporting with Clips and Cap. The main table compares recording with Clips and Loom.",
  },
  images: [],
  runs: [
    {
      app: "Cap",
      tasks: [
        {
          task: "Export a 20-second video",
          ms: [1543.6, 1538.1, 1535.5, 1572.5, 1537.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Import a two-minute video",
          ms: [9211, 9212, 9249, 9221, 8256],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Trim five seconds and export",
          ms: [1262.4, 1258, 1257.9, 1250.5, 1262.3],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Agent-Native Clips",
      tasks: [
        {
          task: "Export a 20-second video",
          ms: [12933.9, 12927.9, 12978, 13098.8, 12996.6],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Import a two-minute video",
          ms: [27433, 29449, 35017, 27201, 99299],
          rounds: [1, 2, 3, 4, 5],
          moreThan: [5],
        },
        {
          task: "Trim five seconds and export",
          ms: [10159.2, 10923.3, 10273.3, 10263.8, 10581.3],
          rounds: [1, 2, 3, 4, 5],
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
