import type { Trial } from "../store-fieldwork";

const summary =
  "**Syncthing was quickest at moving 400 small files between two Macs.** Nextcloud took about twice as long, and Dropbox more than four times as long. A 256 MiB file arrived in a broadly similar time in all three. For an 8 MiB edit, Dropbox and Syncthing took about half as long as Nextcloud.";
const scope = "Median of five rounds per job · Mac · December 28, 2026";
const method =
  "On December 28, 2026, we synced files between two M4 Mac minis with macOS 26.6.2 on the same network, using Dropbox Basic 283.4.6250, Syncthing 2.2.0 and Nextcloud Desktop 35.0.7 with Nextcloud Server 35.0.4 on the sending Mac. We timed each save until the second Mac had a complete, identical copy, checked by SHA-256. We used 400 files of 16 KiB in 20 folders, one 256 MiB file and an 8 MiB change in the middle of that file. Each app did each job five times, we changed which went first, and the middle time counts. We waited a random 30 to 60 seconds before each save.";
const limits =
  "Dropbox synced through its servers. Syncthing connected directly and waits about 10 seconds before syncing. Nextcloud reached the sending Mac’s server through a connection we forwarded. In the third round that connection broke, so we ran Nextcloud’s small files again on a new set of files. Times varied widely between rounds for several jobs, so close middle times aren’t clear differences. Google Drive wasn’t in this test.";

export const dropboxTrial: Trial = {
  graded: true,
  fullGroup: true,
  platform: "mac",
  plannedRounds: 5,
  scope,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/dropbox-nextcloud-syncthing-mac/README.md",
  images: [],
  runs: [
    {
      app: "Syncthing",
      tasks: [
        {
          task: "Sync 400 files of 16 KiB each",
          ms: [14191, 13214, 10208, 12992, 15142],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sync one 256 MiB file",
          ms: [10084, 14205, 9487, 14283, 12139],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sync an 8 MiB edit",
          ms: [17897, 12143, 8909, 12278, 14747],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Dropbox",
      tasks: [
        {
          task: "Sync 400 files of 16 KiB each",
          ms: [58387, 61422, 57781, 61631, 56756],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sync one 256 MiB file",
          ms: [15936, 16443, 29740, 14835, 17560],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sync an 8 MiB edit",
          ms: [17234, 58687, 10775, 8438, 11801],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Nextcloud",
      tasks: [
        {
          task: "Sync 400 files of 16 KiB each",
          ms: [11919, 34809, 28454, 34233, 10658],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sync one 256 MiB file",
          ms: [23899, 14502, 26591, 13114, 11063],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Sync an 8 MiB edit",
          ms: [25162, 27497, 31091, 17951, 11101],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
