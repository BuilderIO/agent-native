import type { Trial } from "../store-fieldwork";

const recordingNote =
  "Clips is our own app. This grade covers recording online, compared with Loom. We compared Cap with Loom separately.";

const loomRecordingNote =
  "Clips is our own app. This grade covers recording online, compared with Clips. Loom’s B is a close call. Without our first round, it would get a C. We compared Cap with Loom separately.";

const summary =
  "**Cap gets an edited video back to you much sooner than Clips, our own app.** It was nearly four times as fast at exporting a trimmed video and about three times as fast at bringing one in.\n\nClips also uploads and transcribes the video as you bring it in, and that can run past a minute and a half. If you haven’t edited anything, Clips gives you the file sooner, because it hands back the original.";
export const videoPerformance = {
  summary,
  scope: "Median of five runs per job · Mac · December 31, 2026",
  method:
    "We used synthetic 720p videos at 30 frames per second on an M4 Mac with 16 GB of memory and macOS 27.3, with 774 to 829 Mbps upload. We tested Cap 0.7.1 and our hosted Clips, which is what Get opens, in Chrome 159. Importing in Clips also uploads the video. The video editor is a Labs setting that is off by default, so we turned it on. We ran five rounds and alternated which app went first. Before each round we reopened Cap and opened a new Clips tab, without restarting Chrome. Cap already held data from earlier tests, and we hid it during the Clips jobs. Import was timed from opening the file until the video played and everything on screen had finished, including Clips’ transcription. Two AI readers who saw no times agreed on each import end to within one picture change, though the apps are recognizable on screen. Saves and exports were timed until the new file was complete. Cap exported from its command line, set to 720p 30, and Clips from its own window with Export MP4. For the first job, saving the unedited video, Clips downloads the stored original while Cap re-encodes it, so it says nothing about export speed or about converting formats. For the third job we cut the first five seconds off a video with a silent audio track and exported the other 15.",
  limits:
    "Clips is ours. We ran this test again after fixing problems it found in our app. In two of five imports the video was playing but Clips was still transcribing when our recording stopped, so we show those times as more than 100 seconds. Both were rounds where Clips went first, so its middle time rests on the three finished imports. Five rounds can’t show why. Clips’ middle import time, about 28 seconds, is the slowest of the three that finished. Cap saved and exported from its own command line. After the trim, Clips’ file was 13.2 MB and Cap’s was 11.9 MB. Unedited, Clips returned the original 6.7 MB file byte for byte and Cap’s new file was 15.7 MB. Without the unedited save, only two jobs are left, too few for a grade. The recording test used the same Clips build.",
  evidence: "How we timed it, and every run",
};

export const videoTrial = {
  fullGroup: true,
  platform: "mac",
  scope: videoPerformance.scope,
  summary: videoPerformance.summary,
  method: videoPerformance.method + " " + videoPerformance.limits,
  timesNote:
    "The speed grades above come from recording, not editing. On these editing jobs alone, Cap gets a B and Clips a D. Only one job kept Cap from a higher grade: saving a video you haven’t edited, where Clips just hands back the original file.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/loom-video/README.md",
  gradeNotes: {
    Loom: loomRecordingNote,
    Cap: "Cap was faster at bringing in a video and exporting a trimmed one. It lost points only for saving an unedited video, where it makes a new file and Clips hands back the original.",
    "Agent-Native Clips":
      "Clips was slower than Cap at bringing in a video and exporting a trimmed one. Its trimmed video looked closer to the original, in a slightly bigger file. If you don’t edit, Clips gives you back your original, which was less than half the size of Cap’s copy. The main table’s grade covers recording, not editing.",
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
  "**You can usually watch your recording sooner in Clips, our own app, than in Loom.** That goes for right after you stop and when you come back to it later. Clips can lag, though. Once, it was still transcribing more than half a minute after we stopped.\n\nBoth start recording about equally fast.";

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
