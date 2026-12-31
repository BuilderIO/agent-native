import type { Trial } from "../store-fieldwork";

const recordingNote =
  "Clips is ours. We compared the two online services. Both start times include each app’s countdown. Cap’s grade covers recording, compared with Loom.";

const loomRecordingNote =
  "Clips is ours. We compared the two online services. Both start times include each app’s countdown. Cap’s grade covers recording, compared with Loom. Leaving out round one, Loom would get a C (74.6) instead of a B.";

const summary =
  "**Cap was much faster than Clips, our own app, at all three editing jobs.** It was about eight times as fast at both exports, and about three times as fast at importing a two-minute video, which Clips also uploads. In all five rounds Clips started playing the import, then jumped back to the start. In four it loaded again and played; in the fifth it hadn’t resumed when we stopped recording. One of its 11 timed uploads failed.";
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
    "Graded on its own, this editing test gives Cap an A and Clips a D. The speed grade above comes from the recording test of December 31, 2026, which doesn’t include these jobs. That test used a newer Clips build than this editing test.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-video/README.md",
  gradeNotes: {
    Loom: loomRecordingNote,
    Cap: "Cap used its own command line for both exports.",
    "Agent-Native Clips":
      "In our December 30 test, on that Clips build and those test videos, Clips’ exported files were about a third of the size of Cap’s. That is not true of the newer build: in a December 31 retest, after cutting the first five seconds, Clips’ file was 13.2 MB and Cap’s was 11.9 MB. Clips’ picture was also closer to the original, in the one round we measured. An unedited video now downloads from Clips as the original file, without being re-encoded, while Cap makes a new one. Cap exported from its command line in both tests. This comparison covers editing and exporting with Clips and Cap. The main table compares recording with Clips and Loom.",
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
  "Both started recording at about the same speed. In our December 31, 2026 test, Clips, our own app, had the saved recording playing sooner after Stop and reopened it sooner, going by the middle times. In one of five rounds Clips was still transcribing 34 seconds after Stop.";

export const recordingTrial: Trial = {
  apart: true,
  graded: true,
  fullGroup: true,
  platform: "mac",
  scope: "Online recording · Five rounds on one Mac · December 31, 2026",
  summary: recordingSummary,
  method:
    "We used both online services in Chrome 159 on an M4 Mac with 16 GB of memory and macOS 27.3, with 749 to 826 Mbps upload. We recorded the same animated tab for about 11 seconds without audio or camera. Loom’s account was in a free trial, and we used only free-plan features. We ran five rounds and alternated which app went first. Before each timed recording and each reopening, we closed that app’s tabs and opened a new one, without restarting Chrome. The signed-in owner played every recording. We set Loom’s to restricted before each recording. For Stop, Loom’s link was restricted and Clips’ was still public; for reopening, both were restricted.\n\nStart runs from releasing Share until recording began, countdown included. Stop and reopening end when the saved recording was playing and everything on screen had finished, including Loom’s automatic AI edits and Clips’ transcription. That end is stricter than in our December 30 test and in the Cap test, which stop at the first moving picture, so don’t compare those times. By the first moving picture, the middle Stop times were 5.41 seconds for Loom and 4.64 for Clips, and reopening took 1.86 and 1.13 seconds. On that reading, Loom gets a B with any round left out. On the stricter one, leaving out round one gives Loom a C.\n\nClips is ours. We retested it after fixing problems our tests found. In one round it was still transcribing when our recording ended, about 34 seconds after Stop, so we show that time as more than 34 seconds. Two AI readers who saw no times or file names agreed on all 30 end points, though the apps are recognizable on screen.",
  gradeNotes: {
    Loom: loomRecordingNote,
    "Agent-Native Clips": recordingNote,
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-video/recording.md#both-services-online-december-31-2026",
  images: [],
  runs: [
    {
      app: "Loom",
      tasks: [
        {
          task: "Start recording",
          ms: [4882, 4860, 4894, 4809, 4864],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Stop and play the recording",
          ms: [11017, 13083, 11893, 11364, 10535],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Reopen the recording",
          ms: [2519, 2807, 2648, 3124, 2590],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Agent-Native Clips",
      tasks: [
        {
          task: "Start recording",
          ms: [4731, 4357, 4565, 4568, 4565],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Stop and play the recording",
          ms: [8735, 3948, 8855, 34383, 4953],
          rounds: [1, 2, 3, 4, 5],
          moreThan: [4],
        },
        {
          task: "Reopen the recording",
          ms: [1990, 1886, 1819, 1832, 2007],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
