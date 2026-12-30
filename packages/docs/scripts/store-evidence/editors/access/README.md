# How soon does the editor start reading your file?

[Raw trials](results.json) · [Observer](window.swift) · [Test order](batch.sh) · [Fixture](winrun.sh)

On December 19, 2026, we launched each editor with a new 10 MiB text file on the same Apple M4 Max. We measured the delay between the macOS launch request and the first observed change to the file’s last-access timestamp. This is an early startup milestone. A preview or helper process could touch the file first. It does not tell you when the editor finishes loading, paints the document or responds to input.

The first round warmed the disk caches. The medians use the next five rounds with varying launch order. Each trial received an isolated home folder and a freshly written file of 81,920 lines. We backdated access times on both that file and an identical, unopened neighbor to January 2001. macOS updated the requested file’s timestamp in every trial and left the control file alone. We polled with a 2 ms delay starting in the app launch callback. Callback scheduling, other system activity, and filesystem caching affect this measurement. Microsoft VS Code ran from Applications, the other three from mounted official disk images.

We chose this shared endpoint because [Lapce puts the workspace name in its title](https://github.com/lapce/lapce/blob/v0.4.6/lapce-app/src/app.rs#L3669-L3680), so the separate filename-in-title benchmark cannot cover it. Do not combine times from those two experiments.

## Repeat

Use a disposable macOS session on a volume that updates file access times. Close all tested editors first. Each test requests a hidden instance and terminates only its own launch PID after recording the result. Use Swift, Node.js and Python 3. Download [Lapce](https://github.com/lapce/lapce/releases/tag/v0.4.6), [CodeEdit](https://github.com/CodeEditApp/CodeEdit/releases/tag/v0.3.6) and [Zed](https://github.com/zed-industries/zed/releases/tag/v1.33.0) from the linked releases, verify the official disk images and place them alongside these scripts. Install Microsoft VS Code 1.148.0 in Applications. Run once in a fresh copy with no access.log.

```sh
for dmg in Lapce-macos.dmg Zed-aarch64.dmg CodeEdit.dmg; do
  hdiutil attach "$dmg" -readonly -nobrowse -noautoopen -mountpoint "$PWD/$dmg.vol"
done
bash batch.sh
python3 summarize.py > local-results.json
for dmg in Lapce-macos.dmg Zed-aarch64.dmg CodeEdit.dmg; do
  hdiutil detach "$PWD/$dmg.vol"
done
```

Each log entry records the app, launch PID, milliseconds, detected foreground activation, untouched control, process alive when sampled and process exit after cleanup. The summary checks the flags, trial counts and round composition. Its metadata describes this machine and these versions. Update it when reproducing elsewhere.
