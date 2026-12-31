import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**Zipping a big folder is where RustyFiles pulls away, and Finder is fastest at unpacking.** We took linked files and executable marks out of the test folder, because RustyFiles loses them in a ZIP. muCommander was the slowest at copying. These times are for one very large folder, so smaller ones will feel closer.";
const method =
  "December 30, 2026 · This is a new test. We timed Finder on macOS 26.6.2, RustyFiles 1.3.0 and muCommander 1.6.2 in one session on one M2 Mac mini with 8 cores and 16 GB of memory, five rounds each, with the apps taking turns. A script clicked the controls. We measured from mouse release to the last file written. All three apps copied with the same Option-drag from a disk that can be changed, and for the ZIP jobs Finder and RustyFiles used right-click menus, while muCommander’s window was opened with a keyboard shortcut before timing. The folder is the source code of Linux 6.12: 86,602 files in 5,758 folders, 1.48 GB. This folder has far more small files than most people transfer at once. For copying, we dragged it to an empty second disk image and timed from letting go of the folder. For compressing, we timed from Finder’s Compress command, RustyFiles’ Compress to ZIP or muCommander’s Pack button. For unpacking, we timed from Finder’s Open, RustyFiles’ Extract smartly or muCommander’s Unpack button. We made the ZIP to unpack with the Mac’s own zip command. Setting up, moving through menus and checking the finished files aren’t in the times. All three copy times are longer than in our December 24 to 27 test. RustyFiles’ five times for unpacking ranged from about 38 to 55 seconds. All three grades stay the same with any one round left out. When a background program used more than 10% of one processor core during a job, we ran that job again. For two RustyFiles unpacking jobs, all three tries were over that line, and we counted the least busy one. Three muCommander tries stopped before anything was timed, one of them because of a fault in our script, and we ran them again. Each time shown is the middle one of the five rounds.";
const limits =
  "We compared the names and contents of the copied and unpacked files with the originals. For each ZIP, we tested the archive and checked that no name was missing. We didn’t compare dates, permissions, executable marks or extended attributes. Finder was already running. RustyFiles was started fresh each round, signed out, with default settings and its update check off. In round 3, it was also restarted before its ZIP jobs. muCommander was started fresh for each job. RustyFiles needs one more menu step to unpack. Menus aren’t counted for any app.";

export const finderNotes = [
  "We also copied and zipped four small files with each app, and unpacked a ZIP of them made with macOS’ own zip command. RustyFiles lost a link and the mark that makes a file executable, both when making a ZIP and when unpacking one. When unpacking, it also renamed aux.c to aux_.c. Finder kept everything. When copying, both apps kept everything. That’s why we removed links, executable marks and three files from the test folder, for both apps. With the original folder, RustyFiles would have failed our check. This separate check did not count toward the speed grades.",
  "Finder’s test windows were in list view, RustyFiles’ in its own default view. The three ZIPs differ a little in size: 300.1 MB from Finder, 296.7 MB from RustyFiles and 293.6 MB from muCommander.",
];

export const finderTrial: Trial = {
  fullGroup: true,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/finder-rustyfiles/README.md",
  runs: [
    {
      app: "Finder",
      tasks: [
        {
          task: "Copy 86,602 files",
          ms: [30287.5, 30174.5, 30065.6, 31391.9, 30486.6],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Compress 86,602 files into a ZIP",
          ms: [34171.8, 35071.8, 35345.9, 34316.8, 34229.4],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Unpack 86,602 files from a ZIP",
          ms: [13963.6, 14187.1, 21637.3, 14118.9, 14160.4],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "RustyFiles",
      tasks: [
        {
          task: "Copy 86,602 files",
          ms: [24787.8, 25882.7, 24932.2, 25001.3, 38869.3],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Compress 86,602 files into a ZIP",
          ms: [6578.4, 6462.2, 6705.2, 6562.2, 6677.0],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Unpack 86,602 files from a ZIP",
          ms: [38198.4, 38338.0, 54704.2, 38403.0, 42995.4],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "muCommander",
      tasks: [
        {
          task: "Copy 86,602 files",
          ms: [44599.9, 44142.0, 44721.2, 44947.5, 50832.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Compress 86,602 files into a ZIP",
          ms: [36354.7, 36287.0, 36248.3, 36154.6, 36328.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Unpack 86,602 files from a ZIP",
          ms: [28765.5, 28721.0, 29527.8, 28864.6, 28794.4],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
  images: [],
};

export const finderPerformance = {
  summary,
  method,
  limits,
  scope: "Five rounds for each app, all in one session · December 30, 2026",
  evidence: "See all timings",
};
