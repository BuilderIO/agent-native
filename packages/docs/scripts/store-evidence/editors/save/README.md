# How long until the saved file changes?

On December 19, 2026 we opened a 10 MiB plain text file on an Apple M4 Max, inserted an “a” at the start and saved. We repeated this in the same document, adding one character per trial. Each editor completed 12 verified saves. [Raw observations and medians](results.json) include the first save, which we excluded from each median.

The timer starts at the edit request. After requesting insertion we waited 5 ms, requested a save and watched for the file to grow. The timer stops on the first file size check showing the extra byte. We then compared **all bytes** with the expected contents, outside the timer. This includes a deliberate pause and polling overhead. It measures neither typing latency nor a guarantee of durable storage.

## Two input methods

- [Zed](Zed.txt), [Lapce](Lapce.txt) and [CodeEdit](CodeEdit.txt) received a letter and Command-S directly at the isolated process using [key.swift](key.swift). The dialog in Zed was accepted for the newly generated local test file. A background save could also write the bytes.
- [Microsoft VS Code](vscode/local-results.json) and [VS Code (OSS) via code-server](vscode/local-oss.json) ran the [same editor extension](vscode/test.cjs). It waits for the insertion command to finish before the 5 ms pause. The browser edition ran in headless Chromium with a local server.

Compare within each group. The input methods have different overhead. The file started with 81,920 lines of 128 ASCII bytes each. This was one session per editor on a shared machine with other work in progress. Raw times varied, particularly in Lapce. Treat these as examples, not a universal ranking. Earlier automation experiments with different key mappings, unverified saves or a different delay were excluded. For example, synthesizing Unicode for Command-S in CodeEdit often left the document waiting roughly two seconds for autosave. The published test sends Unicode only for the inserted character.

## Repeat

Use a disposable Mac login with Accessibility access and close the test editors first. These tests launch editors and direct input to their own processes. Download the disk images linked in [the launch test](../access/README.md), and use the versions listed there. For VS Code and code-server see [the editor command test](../edit/README.md). Work from a scratch copy on a trusted single-user Mac. The temporary code-server instance listens on loopback without authentication. The following commands replace the raw files in that copy.

```sh
for dmg in Lapce-macos.dmg Zed-aarch64.dmg CodeEdit.dmg; do
  hdiutil attach "$dmg" -readonly -nobrowse -noautoopen -mountpoint "$PWD/$dmg.vol"
done
swiftc key.swift -o key
for app in CodeEdit Zed Lapce; do bash run.sh "$app" > "$app.txt"; done
for dmg in Lapce-macos.dmg Zed-aarch64.dmg CodeEdit.dmg; do diskutil eject "$PWD/$dmg.vol"; done
npm install playwright-core@1.63.0
npx playwright-core install chromium
bash vscode/run.sh
bash vscode/oss.sh "$PWD/code-server-4.151.0-macos-arm64/bin/code-server"
python3 summarize.py
```
