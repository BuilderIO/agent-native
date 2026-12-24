import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "We timed three jobs with one folder of many small files: copying it, compressing it to a ZIP and unpacking a ZIP. Times end when the last file is written, not when the app says it’s done. The times hold for one rented Mac mini. We didn’t time large single files, network drives, search or browsing. Median times, Finder against RustyFiles: 13.3 and 10.3 seconds to copy a folder of 86,602 files, 21.1 and 3.3 to compress it, and 10.7 and 31.0 to unpack it.";
const method =
  "December 24, 2026 · We timed Finder on macOS 26.6.2 and RustyFiles 1.3.0 on a rented M4 Mac mini with 16 GB of memory. A script clicked the controls. We measured from mouse release to the last file written. Finder went first in rounds 1, 3 and 5. In round 1, we repeated unpacking for both apps. During Finder’s turn, other programs used 17.2% of the Mac, and during RustyFiles’ turn 4.0%. Our rules allow a gap of at most 10 points. Only the repeat counts. RustyFiles’ five times for compressing ranged from 2.6 to 5.9 seconds. We don’t know why. In rounds 1 and 2, both apps also took longer to unpack than in the later rounds. We left nothing out; the grade uses the middle one of five times.";
const limits =
  "We checked names, sizes, contents and executable marks. We didn’t compare dates, other permissions or extended attributes. Finder was already running. RustyFiles was started fresh each round, signed out, with default settings and its update check off. Finder’s time for unpacking includes starting Archive Utility. RustyFiles needs one more menu step to unpack. Menus aren’t counted for either app.";

export const finderNotes = [
  "We also copied and zipped four small files with each app, and unpacked a ZIP of them made with macOS’ own zip command. RustyFiles lost a link and the mark that makes a file executable, both when making a ZIP and when unpacking one. When unpacking, it also renamed aux.c to aux_.c. Finder kept everything. When copying, both apps kept everything. That’s why we removed links, executable marks and three files from the test folder, for both apps. With the original folder, RustyFiles would have failed our check. This separate check did not count toward the speed grades.",
  "Finder’s test windows were in list view, RustyFiles’ in its own default view. Finder briefly shows a small window of its own when it opens a file. We think it’s the opening effect. It can’t change a time. The two ZIPs differ a little in size: 300.1 MB from Finder and 296.7 MB from RustyFiles. We switched off automatic updates in the Mac’s own settings, but the rental company’s management keeps update checks and downloads on. macOS’ log shows no update check or download during the timed rounds.",
  "This is a second, completely new test. The first one stopped on December 24 after two complete rounds and has no grade. Our script threw out its third round three times and then stopped by its own rule: twice because Finder’s progress window had a width the practice round hadn’t shown, and once because the amount of other work on the Mac differed too much between the two apps. Nobody has read the first test’s times, and we used nothing from it.",
  "Before the second test we changed two limits, the same for both apps. A progress window may now have any width up to 600 by 220 points. And DesktopServicesHelper, the program macOS uses to copy files for Finder, no longer counts as other work. Our rules had always counted it as Finder’s own work, but our script looked for it under a wrong path. That was our mistake.",
  "We found it in an untimed practice round. There the helper used 12.2% of the whole Mac during Finder’s copy and almost nothing before and after. Even with the helper counted, the gap between the two apps in that copy was 6.7 points, under our limit of 10. In the timed rounds the helper used 12.6 to 16.0% during Finder’s copies.",
  "Two checks are stricter than in the first test. If macOS corrects its clock during a job, all clock readings around the end have to agree within 10 milliseconds. And before the steadiness check, there have to be ten minutes in a row without Apple update activity. Both can only stop a test, never save one.",
  "Before the first test, several starts on this Mac stopped before any round was timed: on faults in our own script, on a macOS question from other work that was still open, on a slot our own note had made too long, and once in our steadiness check, because macOS was busy with Apple update activity.",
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
          task: "Copy a folder",
          ms: [13330.7, 15395.9, 13805.1, 12582.8, 12335.6],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Compress it to a ZIP",
          ms: [23518, 19603.4, 21078.6, 19704.9, 21183.2],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Unpack a ZIP",
          ms: [12739.9, 14064.3, 10692.8, 10657.1, 10695],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "RustyFiles",
      tasks: [
        {
          task: "Copy a folder",
          ms: [10843.3, 12990.1, 9985.8, 9998.4, 10294.3],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Compress it to a ZIP",
          ms: [3281.1, 5864.2, 2885.8, 4549.5, 2562.4],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Unpack a ZIP",
          ms: [46745.2, 46558.9, 30782.3, 30733, 31035.9],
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
  scope: "Five rounds on one Mac · Finder on macOS 26.6.2 and RustyFiles 1.3.0",
  evidence: "See all timings",
  shortLabels: {
    "Copy a folder": "Copy",
    "Compress it to a ZIP": "Compress",
    "Unpack a ZIP": "Unpack",
  },
};
