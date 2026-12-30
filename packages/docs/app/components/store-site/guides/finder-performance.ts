import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**Zipping a big folder is where RustyFiles pulls away, and Finder is fastest at unpacking.** We took linked files and executable marks out of the test folder, because RustyFiles loses them in a ZIP. muCommander is slower at copying and unpacking. These times are for one very large folder, so smaller ones will feel closer.";
const method =
  "December 24 and 25, 2026 · We timed Finder on macOS 26.6.2 and RustyFiles 1.3.0 on December 24, five rounds each, and muCommander 1.6.2 on December 25, three rounds, on M4 Mac minis with 10 cores and 16 GB of memory. A script clicked the controls. We measured from mouse release to the last file written. We tested Finder and RustyFiles on one Mac mini and muCommander on another of the same model, on consecutive days, all with macOS 26.6.2. When we repeated Finder’s test on a second Mac of the same model, it was 5 to 9% faster in every job. Finder’s grade is close: leaving out round 2 or round 4 would make it a D instead of a C, and the scores without single rounds run from 49.1 to 54.5. The other two grades would stay the same even with a 20% difference in Finder’s times. We made the ZIP to unpack with the Mac’s own zip command. For muCommander we packed it again, with the same contents and different timestamps. The folder is the source code of Linux 6.12: 86,602 files in 5,758 folders, 1.48 GB. This folder has far more small files than most people transfer at once. For copying, we dragged it to an empty second disk image and timed from letting go of the folder. For compressing, we timed from Finder’s Compress command, RustyFiles’ Compress to ZIP or muCommander’s Pack button. For unpacking, we timed from Finder’s Open, RustyFiles’ Extract smartly or muCommander’s Unpack button. Timing ended at the last file write. Setting up, moving through menus and checking the finished files aren’t in the times. Our window checks ran in all three tests, but we didn’t record how much time they took. We repeated the first unpack for Finder and RustyFiles because other programs used different amounts of processor time. Finder went first in rounds 1, 3 and 5. In round 1, during Finder’s turn other programs used 17.2% of the Mac, and during RustyFiles’ turn 4.0%. RustyFiles’ five times for compressing ranged from 2.6 to 5.9 seconds. We don’t know why. In rounds 1 and 2, both apps also took longer to unpack than in the later rounds. For the first unpack, we used the repeat for both apps. Each time shown is the middle one of the accepted rounds. muCommander ran four more rounds on December 27 on a third Mac mini of the same model, with the same folder and steps. Its times are the middle of all seven.";
const limits =
  "We checked names, sizes, contents and executable marks. We didn’t compare dates, other permissions or extended attributes. Finder was already running. RustyFiles was started fresh each round, signed out, with default settings and its update check off. Finder’s time for unpacking includes starting Archive Utility. RustyFiles needs one more menu step to unpack. Menus aren’t counted for either app.";

export const finderNotes = [
  "We also copied and zipped four small files with each app, and unpacked a ZIP of them made with macOS’ own zip command. RustyFiles lost a link and the mark that makes a file executable, both when making a ZIP and when unpacking one. When unpacking, it also renamed aux.c to aux_.c. Finder kept everything. When copying, both apps kept everything. That’s why we removed links, executable marks and three files from the test folder, for both apps. With the original folder, RustyFiles would have failed our check. This separate check did not count toward the speed grades.",
  "Finder’s test windows were in list view, RustyFiles’ in its own default view. Finder briefly shows a small window of its own when it opens a file. We think it’s the opening effect. It can’t change a time. The two ZIPs differ a little in size: 300.1 MB from Finder and 296.7 MB from RustyFiles. We switched off automatic updates in the Mac’s own settings, but a management program on the Mac keeps update checks and downloads on. macOS’ log shows no update check or download during the timed rounds.",
  "This is a second, completely new test. The first one stopped on December 24 after two complete rounds and has no grade. Our script threw out its third round three times and then stopped by its own rule: twice because Finder’s progress window had a width the practice round hadn’t shown, and once because the amount of other work on the Mac differed too much between the two apps. Nobody has read the first test’s times, and we used nothing from it.",
  "Before the second test we changed two limits, the same for both apps. A progress window may now have any width up to 600 by 220 points. And DesktopServicesHelper, the program macOS uses to copy files for Finder, no longer counts as other work. Our rules had always counted it as Finder’s own work, but our script looked for it under a wrong path. That was our mistake.",
  "We found it in an untimed practice round. There the helper used 12.2% of the whole Mac during Finder’s copy and almost nothing before and after. Even with the helper counted, the gap between the two apps in that copy was 6.7 points, under our limit of 10. In the timed rounds the helper used 12.6 to 16.0% during Finder’s copies.",
  "Two checks are stricter than in the first test. If macOS corrects its clock during a job, all clock readings around the end have to agree within 10 milliseconds. And before the steadiness check, there have to be ten minutes in a row without Apple update activity. Both can only stop a test, never save one.",
  "Before the first test, several practice starts stopped before any round was timed, including once when macOS was busy with Apple update activity, which our steadiness check treats as a stop. Those starts produced no times.",
];

export const finderTrial: Trial = {
  retiming: "copies",
  fullGroup: true,
  ownSession: ["muCommander"],
  // muCommander ran seven rounds.
  extendedTasks: [
    "Copy 86,602 files",
    "Compress 86,602 files into a ZIP",
    "Unpack 86,602 files from a ZIP",
  ],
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
          ms: [
            13330.748797999999, 15395.904034000001, 13805.139616, 12582.751222,
            12335.608779,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Compress 86,602 files into a ZIP",
          ms: [
            23518.048088, 19603.399426, 21078.563097000002, 19704.862607,
            21183.19396,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Unpack 86,602 files from a ZIP",
          ms: [
            12739.905612, 14064.293582999999, 10692.801507, 10657.142483,
            10695.034544,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "RustyFiles",
      tasks: [
        {
          task: "Copy 86,602 files",
          ms: [
            10843.271635000001, 12990.124767000001, 9985.840855,
            9998.413301999999, 10294.271192,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Compress 86,602 files into a ZIP",
          ms: [3281.057233, 5864.22844, 2885.759994, 4549.489009, 2562.401563],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Unpack 86,602 files from a ZIP",
          ms: [
            46745.24957199999, 46558.909197, 30782.343206999998, 30733.002794,
            31035.8997,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "muCommander",
      tasks: [
        {
          task: "Copy 86,602 files",
          ms: [
            24136.55444, 23821.863622999997, 23807.891842999998, 24065.7,
            23939.1, 24244.5, 23880.9,
          ],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Compress 86,602 files into a ZIP",
          ms: [
            22474.667521, 22368.103467, 22374.321217, 22731.1, 22757.3, 22713.6,
            22531.6,
          ],
          rounds: [1, 2, 3, 4, 5, 6, 7],
        },
        {
          task: "Unpack 86,602 files from a ZIP",
          ms: [
            22298.823017, 22188.755577, 22158.515553, 22450.9, 22097.5, 21754.8,
            22117.7,
          ],
          rounds: [1, 2, 3, 4, 5, 6, 7],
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
  scope:
    "Five rounds for Finder and RustyFiles, seven for muCommander · December 24 to 27, 2026",
  evidence: "See all timings",
};
