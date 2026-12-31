# Finder, RustyFiles and muCommander

We timed three jobs with one folder of many small files: copying it, compressing it to a ZIP and unpacking a ZIP. Times end when the last file is written, not when the app says it's done. We didn't time large single files, network drives, search or browsing.

This is the December 30, 2026 test, which replaces the one from December 24 to 27. All three apps ran in one session on one M2 Mac mini (8 cores, 16 GB of memory, macOS 26.6.2), five rounds each: Finder, RustyFiles 1.3.0 and muCommander 1.6.2. The order was Finder, RustyFiles, muCommander in round 1; RustyFiles, muCommander, Finder in round 2; muCommander, Finder, RustyFiles in round 3; Finder, muCommander, RustyFiles in round 4; and RustyFiles, Finder, muCommander in round 5.

All three apps got the same folder: the source code of Linux 6.12, 86,602 files in 5,758 folders, 1,476,463,853 bytes, with linked files and executable marks taken out. This folder has far more small files than most people transfer at once.

- **Copy 86,602 files**: from releasing an Option-drag of the folder over an empty second disk image until the last write. All three apps got the same drag from a source disk that can be changed.
- **Compress 86,602 files into a ZIP**: from releasing the mouse on Finder's Compress command, RustyFiles' Compress to ZIP or muCommander's Pack button until the last write.
- **Unpack 86,602 files from a ZIP**: from releasing the mouse on Finder's Open, RustyFiles' Extract smartly or muCommander's Unpack button until the last write.

"Last write" is the latest status change time (`ctime`, not the modification date) over the result's files and folders. Entries named `.DS_Store` or `__MACOSX` are left out, and so is the own time of a folder that holds one.

Finder and RustyFiles used right-click menus for the ZIP jobs. muCommander's Pack and Unpack windows were opened with a keyboard shortcut before timing. In every job the timed action was one real mouse release.

We made the ZIP to unpack with the Mac's own `zip` command. After every job a script checked the result: for copies and unpacking, names and contents against the original (and for copies, that all 86,602 originals were still there); for each ZIP, an archive test and that no name was missing or extra. It didn't check dates, permissions, executable marks or extended attributes. All 45 counted jobs passed. The three ZIPs were 300,102,730 bytes (Finder), 296,707,904 (RustyFiles) and 293,556,432 (muCommander), from round 1.

[All 45 counted times in milliseconds](runs.csv)

## Repeats and faults

A virtual machine was running in the background on this Mac. A job was run again, at once and for that app only, when the virtual machine used more than 10% of one processor core at any reading during it, decided from that log and never from the job's time. There were at most three tries. All three tries of the RustyFiles unpack were over the line in round 2 and in round 3, and the least busy try counted.

Three muCommander tries stopped before any time was taken, all in round 3: a right-click menu was open before a copy drag (cause unknown), a small window showed in place of the main window before a ZIP job, and our script had left the Option key held down before another. We fixed the script after the third. Cleaning up after these quit RustyFiles, so its round 3 ZIP jobs ran after a new start.

Our script also sends shortcuts in a way that can leave the Command key marked as held: before muCommander's ZIP and unpack jobs, and before Finder's jobs, where it switches to list view. It logged this just after the click in the last job of the session, muCommander's round 5 unpack. It kept that log line for no other job, so we don't know how many others were affected. Every one of these jobs passed its check.

## The December 24 to 27 test

That test ran on M4 Mac minis, copied with a plain drag from a read-only disk image, and ran muCommander on other days and machines, seven rounds. Its middle times in seconds (copy, compress, unpack) were: Finder 13.3, 21.1, 10.7; RustyFiles 10.3, 3.3, 31.0; muCommander 23.9, 22.5, 22.2. Its grades were Finder C (50.0), RustyFiles C (70.3) and muCommander D (31.7). The full record is in this file's history.

## A separate small-files check

On December 24 we also copied and zipped four small files with Finder and RustyFiles, and unpacked a ZIP of them made with macOS' own `zip` command. RustyFiles lost a link and the mark that makes a file executable, both when making a ZIP and when unpacking one. When unpacking, it also renamed aux.c to aux\_.c. Finder kept everything. When copying, both apps kept everything. That's why we removed links, executable marks and three files from the test folder. With the original folder, RustyFiles would have failed our check. This separate check did not count toward the speed grades.
