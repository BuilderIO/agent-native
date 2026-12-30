# Restore a sidebar pin in Zen

On 19 December 2026, Zen 1.27.1b ran in a visible window from its read-only universal Mac disk image on an Apple M4 Max running macOS 27.2. Three trials used separate temporary homes and profiles. Each profile was reused only for its restart. First-run welcome and default-browser prompts were disabled for the test profiles. No Arc profile or export was used.

The Python driver serves fixture.html over loopback. Through Zen's Marionette interface it opens a regular tab, invokes Zen's toggle-pin command, checks the sidebar tab, waits two seconds and quits. The monotonic timer starts just before relaunch setup and ends at the first observation of a pinned Field guide tab with positive layout height. It includes profile preference writing, process startup, automation connection and polling (100 ms for connection, 50 ms for the tab). This measures detection, not first paint. Machine load and caches were uncontrolled.

After timing, the driver clicks the pin, checks the selected pinned URL, switches the automation context to the matching page and verifies the Point Reyes heading. Only successful checks append a row to raw.json. The published WebP comes from restored0.png, the first restart. The dashed outline is visible in the automation session.

## Repeat on macOS

Use Python 3.12 or later. From this proof directory, run the commands below in zsh. Keep the terminal open through cleanup. The driver enables privileged Marionette control for the temporary Zen processes, so run only on a trusted local machine. The port is assigned dynamically. Compare the resulting three rows with the supplied raw.json before removing the disposable directory.

```sh
work=$(mktemp -d /private/tmp/zen-repeat.XXXXXX) || exit 1
cp fixture.html run.txt "$work/"
cd "$work" || exit 1
curl -fLsS https://github.com/zen-browser/desktop/releases/download/1.27.1b/zen.macos-universal.dmg -o zen.dmg
hdiutil attach -readonly -nobrowse -mountpoint "$PWD/media" zen.dmg
codesign -v --deep media/Zen.app && python3 run.txt
cat raw.json
hdiutil detach "$PWD/media" || exit 1
cd ..
chmod -RN "$work" && rm -rf "$work"
```

macOS can give temporary Downloads directories a deny-delete ACL. The cleanup removes ACLs only inside the disposable directory after detaching the disk image.
