# Harbor survey

On December 19, 2026 Pacific time, four upstream apps ran outside Agent-Native on a Mac M4 with macOS 27.2. Shared system load was uncontrolled and some trials overlapped. Each series used five fresh 1440 × 900 headless Chromium 159.0.8154.6 contexts, en-US and UTC. UTC starts fall on December 20. Each \*-runs.json records the original observations in order, omitting local screenshot paths. Elapsed milliseconds use performance.now() and include automation and observation. No incumbent or AppFlowy measurements were taken. The results cannot rank products.

- StackEdit web 5.15.4 (stack) took a median 140.33 ms from editor click through clearing the welcome text and pasting fixture.md to seeing the preview heading, bold time and final bullet. An earlier pilot retained welcome text and was excluded. Notion and Typora share this single series.
- Memos 26.11.3 arm64 (memos) took a median 200.33 ms from local /explore navigation to seeing the heading and last item signed out. The public memo was seeded before timing.
- NoteCraft demo 0.0.39 (note) took a median 3381.59 ms from Add page through blank-title detection, typing at 35 ms per key, title pixel detection and Enter. Software WebGL and screenshot polling affect this interval. All five captures read “Harbor survey”. Reload clears the demo.
- Super Productivity web 20.4.0 (super) took a median 147.25 ms from Shift+A through three automated fills and submissions to confirming a hidden composer and three visible labels after Escape.

Only Memos includes navigation. The other apps used locally replayed web assets with unmatched requests blocked. The selected images show run one except for Super Productivity, which shows a separate replay after dismissing the hint.

## Replay

Use a disposable copy of this proof directory on Apple silicon with Node 26.13.0, npm, sqlite3, curl, tar and port 18475 free. The commands overwrite the copied observations. The web manifests pin original responses by SHA-256. Upstream assets and binaries are excluded. If URLs change, exact replay requires the original matching files in assets/ named by their manifest IDs. The restore step rejects changed content. The synthetic database seed generates a disposable account identifier for replay.

```sh
set -e
for file in *.txt; do cp "$file" "${file%.txt}"; done
echo '{"type":"module","private":true}' > package.json
npm install --ignore-scripts playwright@1.66.1 pngjs@7.0.0
npx playwright install chromium --only-shell
mkdir -p images publication
curl -fL https://github.com/usememos/memos/releases/download/26.11.3/memos_26.11.3_darwin_arm64.tar.gz -o memos.tgz
node restore.mjs
node reproduce.ts
```

The runner verifies the archive before extracting it, starts Memos on loopback, seeds a temporary database, runs the four series concurrently and removes that database. Inspect the five note PNGs for the exact title. To recreate the separate task screenshot, run `PUBLISH=1 node run.ts super`. Use `cwebp -q 84` on the selected PNGs. System load and exact timings will vary.

## December 20 paste and undo checks

StackEdit web 5.15.4 and NoteCraft demo 0.0.39 ran in fresh offline contexts in Chromium 159.0.8154.6 at 1440 × 900 on a shared M4 Max. We excluded a warmup pair and alternated first editor, starting with StackEdit. Background disk scans overlapped the first four pairs, part of the fifth and the end of the sixth. NoteCraft used software WebGL.

We dispatched a paste of 100 numbered paragraphs into an empty editor. The separate undo test started with five items already added to a baseline paragraph and timed five undo commands. Both timers included two animation frames, selecting and copying the result, and verifying every paragraph or the surviving baseline. StackEdit also verified its rendered preview. NoteCraft required repeated clipboard reads in eight of 12 observations. Median readback alone ranged from 99 to 154 ms across series. We kept this cost in the elapsed time.

| Editor and task | Recorded times in milliseconds                 |
| --------------- | ---------------------------------------------- |
| StackEdit paste | 125.05, 128.59, 128.24, 128.30, 128.46, 127.94 |
| StackEdit undo  | 187.62, 183.46, 171.90, 176.33, 180.84, 179.84 |
| NoteCraft paste | 897.73, 530.85, 354.66, 596.39, 275.03, 383.99 |
| NoteCraft undo  | 588.25, 642.66, 637.43, 423.58, 968.27, 917.64 |

## Reading an event plan

On December 20, 2026, we used [AppFlowy’s published event plan](https://appflowy.com/5fca8c8a-8126-428e-bb5e-0efeef22ab56/Event-Planning-SOP) in the web viewer (index-B1JdJRAd.js) and a Markdown recreation in StackEdit 5.15.4 Reader mode. Notion’s public template returned HTTP 429, leaving the three-way comparison open.

On a shared M4 Max running macOS 27.2, Playwright 1.66.1 drove headless Chromium 159.0.8154.6 at 1440 × 900. Each timer included four wheel events of 550 pixels each, one frame after each of the first three, two after the last, and a check that the final feedback instruction or the title was fully visible and unobstructed. Neither viewer made network requests during timing. The layouts and verification costs differed. We kept the raw elapsed times without subtracting controls.

After a warmup we alternated first viewer, starting with AppFlowy. We excluded attempts 4, 5 and 8 for unequal file reads, with swap-ins also affecting attempt 8. We retained both directions for each remaining pair.

| App       | Task                            | Milliseconds in round order                    |
| --------- | ------------------------------- | ---------------------------------------------- |
| AppFlowy  | Scroll to the final instruction | 158.87, 180.75, 167.93, 161.42, 183.54, 182.4  |
| AppFlowy  | Scroll back to the title        | 214.84, 201.67, 198.73, 198.95, 200.67, 198.59 |
| StackEdit | Scroll to the final instruction | 145.74, 148.59, 150.12, 134.07, 148.75, 137.64 |
| StackEdit | Scroll back to the title        | 129.09, 133.28, 133.42, 130.61, 134.37, 134.82 |

## Scrolling through a session note

We followed the notebook link in this [public campaign log](https://forums.giantitp.com/archive/index.php/t-604031.html) to General → Session Notes → Session #1. We copied the title and 2,233 characters of normalized body text into NoteCraft 0.0.34 and added paragraph spacing. OneNote was in viewing mode. NoteCraft was editable. Fonts, decorations and the amount of visible text differed.

With both pages loaded and offline, we placed the pointer at (860, 510) and sent wheel deltas of +550 and −1,200 CSS pixels. We checked a 620 × 565 region for the final bullet and the title respectively. OneNote matched on the first capture throughout.

A warmup with a different capture method failed. All 24 preliminary rounds exceeded the original system disk activity limit. We excluded that series. Of 12 new rounds, we kept 3, 4, 6, 9, 10 and 12. OneNote request activity ruled out the other six. None of the retained rounds would have passed the original whole-disk check.

December 20, 2026 · Shared M5 Pro · Playwright 1.63.0 · Headless Chromium 153.0.8010.12 at 1,300 × 840. After two warmup cycles per app, we timed input dispatch through receipt of the first full screenshot whose target area matched the reference. Decoding, hash comparison and a second check 220 ms later were outside the timer. We retained screenshot hashes for the measured actions. Each app went first three times in the six accepted rounds.

After all initial notebook rounds failed the whole-disk check (a difference of at least 0.50 MB in total disk transfers between apps on either action), we changed the disk check for the new notebook and video runs. We measured browser disk transfers and file page-ins alongside system swap activity. All three stayed flat in accepted rounds. Other processes still used the disk. The shared host had 33 other headless processes. We did not retain the public editor’s script build identifiers.

| App               | Task                      | Milliseconds in accepted order                       |
| ----------------- | ------------------------- | ---------------------------------------------------- |
| Microsoft OneNote | Scroll to the last bullet | 26.626, 23.188, 22.482, 24.598, 25.035, 26.38        |
| Microsoft OneNote | Scroll back to the title  | 51.643, 56.859, 53.135, 50.304, 49.319, 57.379       |
| NoteCraft         | Scroll to the last bullet | 369.385, 354.311, 359.776, 356.762, 351.362, 364.689 |
| NoteCraft         | Scroll back to the title  | 100.849, 139.914, 103.982, 172.207, 98.401, 183.809  |
