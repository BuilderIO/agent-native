import type { Trial } from "../store-fieldwork";

const summary =
  "Syncthing was fastest with 400 small files. Dropbox was fastest with one large file and with an edit to that file. Google Drive was slowest on all three jobs. Syncthing went from A (100) to B (76.6) because the earlier test compared it only with Nextcloud, while this one compares it with Dropbox and Google Drive.";
export const syncPerformance = {
  summary,
  scope: "Median of three rounds per job · Mac · December 27, 2026",
  method:
    "On December 27, 2026, we synced files between two M4 Mac minis on the same network, from macOS 26.6.2 to 27.2. We timed each save until the second Mac had a complete, identical copy. We checked every file by its SHA-256 checksum. We used 400 files of 16 KiB in 20 folders, one 256 MiB file and an 8 MiB change in the middle of that file. We rotated the order and used the middle time of three rounds. The internet connection was about 750 Mbps up and 775 to 845 Mbps down.",
  limits:
    "Syncthing 2.2.0 connected directly. Its default wait of about 10 seconds before syncing counts. Dropbox Basic 283.4.6250 and Google Drive 135.0 used their servers. Drive streamed files, so its time includes downloading them when opened. The network route affects these times.",
  evidence: "How we timed it, and every run",
};

export const syncTrial = {
  fullGroup: true,
  platform: "mac",
  scope: syncPerformance.scope,
  summary: syncPerformance.summary,
  method: syncPerformance.method + " " + syncPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/dropbox-sync/README.md",
  gradeNotes: {
    Syncthing:
      "Syncthing sent files directly between two Macs. We included its default wait of about 10 seconds.",
    Dropbox:
      "Dropbox synced through its servers. The time includes the network trip.",
    "Google Drive":
      "We used streaming mode, so the clock included downloading the files on opening.",
    Nextcloud:
      "We tested Nextcloud on Linux against Syncthing alone. Its score can’t be compared directly with the other three.",
  },
  images: [],
  runs: [
    {
      app: "Syncthing",
      tasks: [
        {
          task: "Sync 400 files of 16 KiB each",
          ms: [13249, 13244, 13149],
          rounds: [1, 2, 3],
        },
        {
          task: "Sync one 256 MiB file",
          ms: [18047, 18247, 18624],
          rounds: [1, 2, 3],
        },
        {
          task: "Sync an 8 MiB edit",
          ms: [14578, 14216, 14093],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Dropbox",
      tasks: [
        {
          task: "Sync 400 files of 16 KiB each",
          ms: [33937, 36734, 34076],
          rounds: [1, 2, 3],
        },
        {
          task: "Sync one 256 MiB file",
          ms: [16443, 16428, 16457],
          rounds: [1, 2, 3],
        },
        {
          task: "Sync an 8 MiB edit",
          ms: [6829, 7728, 6940],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Google Drive",
      tasks: [
        {
          task: "Sync 400 files of 16 KiB each",
          ms: [80872, 81675, 75246],
          rounds: [1, 2, 3],
        },
        {
          task: "Sync one 256 MiB file",
          ms: [72412, 79193, 75183],
          rounds: [1, 2, 3],
        },
        {
          task: "Sync an 8 MiB edit",
          ms: [81059, 78715, 74476],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
