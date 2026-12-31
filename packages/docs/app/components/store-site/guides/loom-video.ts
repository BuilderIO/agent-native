import type { Trial } from "../store-fieldwork";

const recordingNote =
  "Clips is ours. We compared the two online services. Both start times include each app’s countdown. Cap’s grade covers recording, compared with Loom.";

const loomRecordingNote =
  "Clips is ours. We compared the two online services. Both start times include each app’s countdown. Cap’s grade covers recording, compared with Loom. Leaving out round one, Loom would get a C (74.6) instead of a B.";

const summary =
  "**Cap was much faster than Clips, our own app, at importing a video and at exporting a trimmed one.** In our December 31, 2026 test, Cap was about three times as fast at importing a two-minute video, which Clips also uploads, and nearly four times as fast at cutting and exporting a short one. Clips saved an unedited video sooner, but it only hands back the original file, byte for byte, while Cap re-encodes it from its command line, so that says nothing about export speed. In two of five imports, Clips was still transcribing 100 seconds after we opened the file.";
export const videoPerformance = {
  summary,
  scope: "Median of five runs per job · Mac · December 31, 2026",
  method:
    "We used synthetic 720p videos at 30 frames per second on an M4 Mac with 16 GB of memory and macOS 27.3, with 774 to 829 Mbps upload. We tested Cap 0.7.1 and our hosted Clips, which is what Get opens, in Chrome 159. Importing in Clips also uploads the video. The video editor is a Labs setting that is off by default, so we turned it on. We ran five rounds and alternated which app went first. Before each round we reopened Cap and opened a new Clips tab, without restarting Chrome. Cap already held data from earlier tests, and we hid it during the Clips jobs. Import was timed from opening the file until the video played and everything on screen had finished, including Clips’ transcription. Two AI readers who saw no times agreed on each import end to within one picture change, though the apps are recognizable on screen. Saves and exports were timed until the new file was complete. Cap exported from its command line, set to 720p 30, and Clips from its own window with Export MP4. For the first job, saving the unedited video, Clips downloads the stored original while Cap re-encodes it, so it says nothing about export speed or about converting formats. For the third job we cut the first five seconds off a video with a silent audio track and exported the other 15.",
  limits:
    "Clips is ours. We ran this test again after fixing problems it found in our app. In two of five imports the video was playing but Clips was still transcribing when our recording stopped, so we show those times as more than 100 seconds. Both were rounds where Clips went first, so its middle time rests on the three finished imports. Five rounds can’t show why.",
  evidence: "How we timed it, and every run",
};

export const videoTrial = {
  fullGroup: true,
  platform: "mac",
  scope: videoPerformance.scope,
  summary: videoPerformance.summary,
  method: videoPerformance.method + " " + videoPerformance.limits,
  timesNote:
    "Graded on its own, this editing test gives Cap a B and Clips a D. Cap’s B comes only from saving the unedited video, where Clips hands back the original file byte for byte and Cap re-encodes it. Without that job only two are left, too few for a grade. Cap was faster at the import and the trimmed export. The speed grade above comes from the recording test of December 31, 2026, which doesn’t include these jobs. Both tests used the same Clips build.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-video/README.md",
  gradeNotes: {
    Loom: loomRecordingNote,
    Cap:
      "Cap’s B comes only from saving the unedited video, where Clips hands back the original file and Cap re-encodes it. Cap was faster at the other two jobs. Cap used its own command line to save and export.",
    "Agent-Native Clips":
      "After cutting the first five seconds, Clips’ exported file was 13.2 MB and Cap’s was 11.9 MB, and Clips’ picture was closer to the original. For the unedited video, Clips hands back the original 6.7 MB file without re-encoding it; Cap’s new file was 15.7 MB. On December 30, an earlier Clips build made exports about a third of the size of Cap’s; that is no longer true. Clips’ middle import time, about 28 seconds, is the slowest of the three imports that finished. This comparison covers editing and exporting with Clips and Cap. The main table compares recording with Clips and Loom.",
  },
  images: [],
  runs: [
    {
      app: "Cap",
      tasks: [
        {
          task: "Save the unedited video as MP4",
          ms: [1703, 1493, 1523, 1498.7, 1527.3],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Import a two-minute video",
          ms: [9316.1, 9424.4, 9342.9, 9391.7, 9357.8],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Trim five seconds and export",
          ms: [1184.2, 1200.9, 1186, 1194, 1195.7],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Agent-Native Clips",
      tasks: [
        {
          task: "Save the unedited video as MP4",
          ms: [678.5, 1058.5, 838.3, 930.2, 880.1],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Import a two-minute video",
          ms: [28009.8, 100066, 27842.4, 100074.8, 27594.1],
          rounds: [1, 2, 3, 4, 5],
          moreThan: [2, 4],
        },
        {
          task: "Trim five seconds and export",
          ms: [4524.5, 4404.3, 4670.3, 4712.2, 4477.2],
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
