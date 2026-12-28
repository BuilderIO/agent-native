import type { Trial } from "../store-fieldwork";

const summary =
  "**Syncthing was quicker than Nextcloud at moving 400 small files and picking up an edit between two Macs.** A 256 MiB file arrived in about the same time in both.";
const scope = "Median of seven rounds per job · Mac · December 27, 2026";
const method =
  "On December 27, 2026, we synced files between two M4 Mac minis with 16 GB of memory and macOS 26.6.2 on the same network, using Syncthing 2.2.0 and Nextcloud Desktop 35.0.7 with Nextcloud Server 35.0.4 on the sending Mac. We timed each save until the second Mac had a complete, identical copy, checked by SHA-256. We used 400 files of 16 KiB in 20 folders, one 256 MiB file and an 8 MiB change in the middle of that file. Each app did each job seven times, we alternated which went first, and the middle time counts. We waited a random 31 to 60 seconds before each save.";
const limits =
  "Nextcloud’s client checks the server for changes about every 30 seconds, and we didn’t add its push service, so its times vary widely. Syncthing connected directly and waits about 10 seconds before syncing. One Nextcloud round stopped when our own connection to the server broke, so we ran its large file and edit again. This was a separate test from the one with Dropbox and Google Drive, on other Macs of the same kind. Syncthing ran in both, and we used it to put Nextcloud on the same scale.";

export const dropboxTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  linkThrough: "Syncthing",
  plannedRounds: 7,
  scope,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/syncthing-nextcloud-mac/README.md",
  images: [],
  runs: [
    {
      app: "Syncthing",
      tasks: [
        {
          task: "Sync 400 files of 16 KiB each",
          ms: [10531, 16910, 11007, 13399, 13996, 13198, 14304],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Sync one 256 MiB file",
          ms: [16927, 11376, 18152, 14367, 15091, 15631, 14792],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Sync an 8 MiB edit",
          ms: [10853, 15129, 12177, 12074, 12377, 12169, 11959],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
      ],
    },
    {
      app: "Nextcloud",
      tasks: [
        {
          task: "Sync 400 files of 16 KiB each",
          ms: [34035, 24165, 14589, 20951, 34833, 11203, 17986],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Sync one 256 MiB file",
          ms: [13995, 10922, 19105, 26449, 13557, 14500, 29116],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Sync an 8 MiB edit",
          ms: [8616, 29836, 17701, 32488, 67604, 15760, 35911],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
      ],
    },
  ],
};
