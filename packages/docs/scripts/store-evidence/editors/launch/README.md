# Launching an editor with a 10 MiB file

[Raw measurements](results.json) · [Window observer](window.swift) · [Launcher](winrun.sh) · [Trial order](batch.sh)

On an Apple M4 Max, we launched a new background instance for each trial with a fresh profile and a freshly generated 10 MiB plain text file. We started the timer before requesting the launch and stopped when macOS reported the file name in a window title belonging to that app. The observer checked the window list with an 8 ms pause between polls. We discarded the first round and report the median of five trials per app.

| Editor                    | Launch to named window |
| ------------------------- | ---------------------: |
| Zed 1.33.0                |                 225 ms |
| CodeEdit 0.3.6            |                 257 ms |
| Microsoft VS Code 1.148.0 |               1,070 ms |

A title can appear before the file is fully loaded or editable. We did not time display or typing. These were hidden launches with warm filesystem caches. VS Code ran from Applications. CodeEdit and Zed ran from their official mounted disk images. Profile creation, the storage location, and other system load can affect timing. Lapce 0.4.6 showed only “Lapce” in the title and could not be measured this way. Code-server runs inside a browser without a comparable native launch.

## Repeat

Use a separate Mac test session with Node.js and Swift. Close the tested editors first. The observer requires access to window titles. It records only matches on the generated filename and the target app. The launcher ends each test instance. The published scripts include a guard for already-running instances and stop on missing titles.

Copy this folder to a temporary directory. Use Microsoft VS Code in Applications. Download the ARM64 disk image from [Zed](https://github.com/zed-industries/zed/releases/tag/v1.33.0) and the disk image from [CodeEdit](https://github.com/CodeEditApp/CodeEdit/releases/tag/v0.3.6) into the same directory. After verifying the releases, run:

```sh
hdiutil attach Zed-aarch64.dmg -readonly -nobrowse -noautoopen -mountpoint "$PWD/Zed-aarch64.dmg.vol"
hdiutil attach CodeEdit.dmg -readonly -nobrowse -noautoopen -mountpoint "$PWD/CodeEdit.dmg.vol"
bash batch.sh
hdiutil detach "$PWD/Zed-aarch64.dmg.vol"
hdiutil detach "$PWD/CodeEdit.dmg.vol"
```

Each line of desktop.log contains the editor, process ID, elapsed milliseconds, whether the editor gained focus and the filename-match flag.
