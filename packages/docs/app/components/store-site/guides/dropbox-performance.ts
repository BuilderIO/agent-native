import type { Trial } from "../store-fieldwork";

const summary =
  "Syncthing got 400 small files to the second folder in about 12 seconds, compared with 44 seconds for Nextcloud. Adding a 1 GiB file took about 16 seconds in Syncthing and 42 in Nextcloud.\n\nChanging just 8 MiB in the middle of that file took almost as long as sending the whole thing. We waited 16 seconds in Syncthing and 41 in Nextcloud.";
const scope =
  "Median time until the second folder had a complete copy, five rounds · December 26, 2026";
const method =
  "We timed Syncthing 2.2.0 and Nextcloud Desktop 35.0.7 from the moment we put the files in one folder until the second desktop had a complete copy. We checked every file twice by checksum. Both ends ran on one Linux machine with six logical CPUs and 24 GiB of memory per side. Nextcloud Server 35.0.4, MariaDB 12.3.4 and Redis 8.12.2 shared the receiving side’s allowance.";
const limits =
  "We alternated which app ran first and varied the pause before each job. Syncthing used a direct connection with global discovery, relays, NAT traversal, usage reports and crash reports off. We left the checking intervals alone. Syncthing waits 10 seconds to group local changes. Nextcloud Desktop checks the server for changes every 30 seconds by default. A change just before the next check can arrive much sooner than one just after it.";
const note =
  "Across five rounds, the 400 files took 12.0 to 13.9 seconds in Syncthing and 32.4 to 55.8 in Nextcloud. The 1 GiB file took 15.6 to 18.4 seconds in Syncthing and 30.1 to 54.1 in Nextcloud. After the edit, Syncthing took 15.94 to 15.96 seconds and Nextcloud took 28.6 to 52.6.";
const context =
  "We timed both ends on one Linux machine. The waits include the time each app took to notice changes. We didn’t measure network speed or test Dropbox or Google Drive.";

export const dropboxTrial: Trial = {
  fullGroup: true,
  platform: "linux",
  gradeNotes: { Syncthing: context, Nextcloud: context },
  translatedNotes: ["speed.syncAppsTimed"],
  scope,
  summary,
  method: method + " " + limits + " " + note,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/syncthing-nextcloud/README.md",
  images: [],
  runs: [
    {
      app: "Syncthing",
      tasks: [
        {
          task: "Add 400 small files in 20 folders",
          ms: [
            13908.845964, 12102.358106, 12005.746282, 12097.34479, 12104.151917,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Add one 1 GiB file",
          ms: [
            18433.984125, 15636.430673, 15611.992625, 15603.199473,
            15662.479675,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change 8 MiB inside the synced 1 GiB file",
          ms: [
            15945.076464, 15957.338188, 15942.998196, 15946.846984,
            15942.051847,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Nextcloud",
      tasks: [
        {
          task: "Add 400 small files in 20 folders",
          ms: [
            55790.606201, 50525.312614, 44248.958048, 37657.446462,
            32417.244906,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Add one 1 GiB file",
          ms: [
            54118.099893, 48070.620776, 42008.67097, 36100.363482, 30130.312764,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change 8 MiB inside the synced 1 GiB file",
          ms: [
            52580.986621, 46582.223619, 40573.912424, 34597.515554,
            28565.988143,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

export const dropboxPerformance = {
  summary,
  method,
  limits,
  scope,
  note,
  shortLabels: {
    "Add 400 small files in 20 folders": "400 files",
    "Add one 1 GiB file": "1 GiB file",
    "Change 8 MiB inside the synced 1 GiB file": "8 MiB edit",
  },
  evidence: "How we timed it, and every run",
};
