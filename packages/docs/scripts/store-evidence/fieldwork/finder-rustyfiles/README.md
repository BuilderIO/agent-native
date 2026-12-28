# Finder, RustyFiles and muCommander

We timed three jobs with one folder of many small files: copying it, compressing it to a ZIP and unpacking a ZIP. Times end when the last file is written, not when the app says it's done. Finder and RustyFiles ran on one Mac mini and muCommander on another of the same model. We didn't time large single files, network drives, search or browsing.

All three apps got the same folder: the source code of Linux 6.12, 86,602 files in 5,758 folders, 1,476,463,853 bytes. This folder has far more small files than most people transfer at once.

- **Copy 86,602 files** (`copy`): from releasing the dragged folder over an empty second disk image until the last copied file was written.
- **Compress 86,602 files into a ZIP** (`zip`): from releasing the mouse on Finder's Compress command, RustyFiles' Compress to ZIP or muCommander's Pack button until the last write to the ZIP.
- **Unpack 86,602 files from a ZIP** (`unzip`): from releasing the mouse on Finder's Open, RustyFiles' Extract smartly or muCommander's Unpack button until the last extracted file was written.

We made the ZIP to unpack with the Mac's own `zip` command (293,494,288 bytes). For muCommander we packed it again, with the same contents and different timestamps. Setting up, moving through menus and checking the finished files aren't in the times.

After every job, a script checked the names, sizes, contents and executable marks of all files against the original.

[All 51 counted times in milliseconds](runs.csv)

## muCommander and the grades

December 25, 2026 · We timed muCommander 1.6.2 in three rounds on another M4 Mac mini with 10 cores and 16 GB of memory, also on macOS 26.6.2. We used the same files, packed again for muCommander. RustyFiles gets a C (70.3) and muCommander a D (31.7).

When we repeated Finder's test on a second Mac of the same model, it was 5 to 9% faster in every job. Finder's grade is close: leaving out round 2 or round 4 would make it a D instead of a C, and the scores without single rounds run from 49.1 to 54.5. The other two grades would stay the same even with a 20% difference in Finder's times.

Our window checks ran in all three tests, but we didn't record how much time they took.

### Four more muCommander rounds

December 27, 2026 · We ran rounds 4 to 7 on a third M4 Mac mini (16 GB, macOS 26.6.2) with muCommander 1.6.2, the same folder contents, jobs and start and end rules. The ZIP and the source disk image were packed again, so they aren't byte-identical to December 25. All four rounds passed their checks. muCommander's times are the middle of all seven rounds, and its grade is still D.

Two read-only remote checks ran on that Mac at about 17:58 PT, before round 4, and 18:13 PT, during round 6, although our plan said nobody looks then. We kept every round, as decided beforehand. Two earlier starts stopped before any timed input, once on a wrong folder path in our script and once on a system window.

## Finder and RustyFiles

December 24, 2026 · We timed Finder on macOS 26.6.2 and RustyFiles 1.3.0 on an M4 Mac mini with 16 GB of memory. A script clicked the controls. We measured from mouse release to the last file written. Finder went first in rounds 1, 3 and 5. In round 1, we repeated unpacking for both apps. During Finder's turn, other programs used 17.2% of the Mac, and during RustyFiles' turn 4.0%. Our rules allow a gap of at most 10 points. Only the repeat counts. RustyFiles' five times for compressing ranged from 2.6 to 5.9 seconds. We don't know why. In rounds 1 and 2, both apps also took longer to unpack than in the later rounds. We left nothing out; the grade uses the middle one of five times.

We checked names, sizes, contents and executable marks. We didn't compare dates, other permissions or extended attributes. Finder was already running. RustyFiles was started fresh each round, signed out, with default settings and its update check off. Finder's time for unpacking includes starting Archive Utility. RustyFiles needs one more menu step to unpack. Menus aren't counted for either app.

We also copied and zipped four small files with each app, and unpacked a ZIP of them made with macOS' own zip command. RustyFiles lost a link and the mark that makes a file executable, both when making a ZIP and when unpacking one. When unpacking, it also renamed aux.c to aux\_.c. Finder kept everything. When copying, both apps kept everything. That's why we removed links, executable marks and three files from the test folder, for both apps. With the original folder, RustyFiles would have failed our check. This separate check did not count toward the speed grades.

Finder's test windows were in list view, RustyFiles' in its own default view. Finder briefly shows a small window of its own when it opens a file. We think it's the opening effect. It can't change a time. The two ZIPs differ a little in size: 300.1 MB from Finder and 296.7 MB from RustyFiles. We switched off automatic updates in the Mac's own settings, but a management program on the Mac keeps update checks and downloads on. macOS' log shows no update check or download during the timed rounds.

This is a second, completely new test. The first one stopped on December 24 after two complete rounds and has no grade. Our script threw out its third round three times and then stops by its own rule: twice because Finder's progress window had a width the practice round hadn't shown, and once because the amount of other work on the Mac differed too much between the two apps. Nobody has read the first test's times, and we used nothing from it.

Before the second test we changed two limits, the same for both apps. A progress window may now have any width up to 600 by 220 points. And DesktopServicesHelper, the program macOS uses to copy files for Finder, no longer counts as other work. Our rules had always counted it as Finder's own work, but our script looked for it under a wrong path. That was our mistake.

We found it in an untimed practice round. There the helper used 12.2% of the whole Mac during Finder's copy and almost nothing before and after. Even with the helper counted, the gap between the two apps in that copy was 6.7 points, under our limit of 10. In the timed rounds the helper used 12.6 to 16.0% during Finder's copies.

Two checks are stricter than in the first test. If macOS corrects its clock during a job, all clock readings around the end have to agree within 10 milliseconds. And before the steadiness check, there have to be ten minutes in a row without Apple update activity. Both can only stop a test, never save one.

Before the first test, several starts on this Mac stopped before any round was timed: on faults in our own script, on a macOS question from other work that was still open, on a slot our own note had made too long, and once in our steadiness check, because macOS was busy with Apple update activity.
