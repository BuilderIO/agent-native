# Harbor survey

On December 19, 2026 Pacific time, four upstream apps ran outside Agent-Native on a Mac M4 with macOS 27.2. Shared system load was uncontrolled and some trials overlapped. Each series used five fresh 1440 × 900 headless Chromium 159.0.8154.6 contexts, en-US and UTC. UTC starts fall on December 20. Each \*-runs.json records the original observations in order, omitting local screenshot paths. Only Memos and StackEdit record elapsed time, including automation and verification. The tasks differ across apps.

- StackEdit web 5.15.4 (stack) took a median 140.33 ms from editor click through clearing the welcome text and pasting fixture.md to seeing the preview heading, bold time and final bullet. An earlier pilot retained welcome text and was excluded. Notion and Typora share this single series.
- Memos 26.11.3 arm64 (memos) took a median 200.33 ms from local /explore navigation to seeing the heading and last item signed out. The public memo was seeded before timing.
- In NoteCraft demo 0.0.39 (note), we added a page and typed the title with a 35 ms delay per key. All five captures showed “Harbor survey”. Reloading cleared the demo.
- In Super Productivity web 20.4.0 (super), we opened Quick Add with Shift+A and entered three tasks. After Escape the composer closed and all three labels stayed visible.

Only Memos includes navigation. The other apps used locally replayed web assets with unmatched requests blocked. The selected images show run one except for Super Productivity, which shows a separate replay after dismissing the hint.

## Reopening two pages in NoteCraft for Mac

On December 22, 2026, we ran [NoteCraft 0.0.41](https://github.com/AlienTechSoftware/notecraft/releases/tag/v0.0.41), build 2492, on an M4 Max Mac with network access blocked. This was a separate, untimed check. The Store uses version 0.0.34. We haven’t repeated the browser reload check there.

1. Create a local notebook. Save **Harbor survey** with the text **Amber buoy** and **Dock plan** with **Cobalt cleat**. Use the default HTML format.
2. Quit and reopen the editor. It restored Dock plan. We switched to Harbor survey and back twice. Both pages kept their titles and bodies. Dock plan displayed a Noto Sans fallback warning, but the text was readable.
3. From Dock plan, search all pages for **buoy**. From Harbor survey, search for **cleat**. Each search returned one page and highlighted the matching word when we opened it. Neither word appeared in a title.

After we quit again, both HTML files still matched the originals byte for byte. We didn’t test drawing persistence, sync or OneNote for Mac.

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

We pasted 100 numbered paragraphs into an empty editor. In a separate check, we added five items to an existing paragraph and undid those additions one at a time. After two animation frames, we copied the text and checked every paragraph or the surviving original. We also checked the preview in StackEdit. NoteCraft required repeated clipboard reads in eight of 12 checks.

## Reading an event plan

On December 20, 2026, we used [AppFlowy’s published event plan](https://appflowy.com/5fca8c8a-8126-428e-bb5e-0efeef22ab56/Event-Planning-SOP) in the web viewer (index-B1JdJRAd.js) and a Markdown recreation in StackEdit 5.15.4 Reader mode. Notion’s public template returned HTTP 429, leaving the three-way comparison open.

On a shared M4 Max running macOS 27.2, Playwright 1.66.1 drove headless Chromium 159.0.8154.6 at 1440 × 900. We sent four wheel events of 550 pixels each, waited one frame after each of the first three and two after the last, then checked that the final instruction or the title was fully visible. Both viewers stayed offline.

After a warmup we alternated first viewer, starting with AppFlowy. We excluded attempts 4, 5 and 8 for unequal file reads, with swap-ins also affecting attempt 8. We retained both directions for each remaining pair.

## Scrolling through a session note

We followed the notebook link in this [public campaign log](https://forums.giantitp.com/archive/index.php/t-604031.html) to General → Session Notes → Session #1. We copied the title and 2,233 characters of normalized body text into NoteCraft 0.0.34 and added paragraph spacing. OneNote was in viewing mode. NoteCraft was editable. Fonts, decorations and the amount of visible text differed.

With both pages loaded and offline, we placed the pointer at (860, 510) and sent wheel deltas of +550 and −1,200 CSS pixels. We checked a 620 × 565 region for the final bullet and the title respectively. OneNote matched on the first capture throughout.

A warmup with a different capture method failed. All 24 preliminary rounds exceeded the original system disk activity limit. We excluded that series. Of 12 new rounds, we kept 3, 4, 6, 9, 10 and 12. OneNote request activity ruled out the other six. None of the retained rounds would have passed the original whole-disk check.

December 20, 2026 · Shared M5 Pro · Playwright 1.63.0 · Headless Chromium 153.0.8010.12 at 1,300 × 840. After two warmup cycles per app, we checked that the target region matched its reference screenshot and confirmed the match 220 ms later. Each app went first three times in the six retained rounds.

After all initial notebook rounds failed the whole-disk check (a difference of at least 0.50 MB in total disk transfers between apps on either action), we changed the disk check for the new notebook and video runs. We measured browser disk transfers and file page-ins alongside system swap activity. All three stayed flat in accepted rounds. Other processes still used the disk. The shared host had 33 other headless processes. We did not retain the public editor’s script build identifiers.

## Copying a long note in NoteCraft desktop 0.0.42

On December 26, 2026, we pasted a synthetic 176,271-word guide into a new local note. The saved page contained every word in order, including all 1,332 words in 32 tables.

We repeated the copy in a fresh notebook with the same guide. We clicked inside the note, pressed Command+A twice and checked that NoteCraft said “The whole page is selected.” We clicked Copy on the Home tab and checked the plain text. After excluding the date and time NoteCraft added, the remaining 174,939 words matched the guide exactly with the table rows removed. We didn’t test pasting into another app.

## A long note in NoteCraft and AFFiNE

On December 26, 2026, we compared NoteCraft 0.0.42 and AFFiNE 0.27.4 in their standalone Mac apps. We used one Mac mini with an M4, 16 GB of memory and macOS 26.6.2. Both apps ran locally without accounts. We didn’t sign in to Microsoft OneNote, so it has no time or grade here. This test is separate from the Apple Notes and Notion comparisons.

We needed three comparable jobs. Plain-text copying lost the table words described above. We considered timing import, but NoteCraft opened the imported note automatically. We couldn’t separate that work from the opening job. Before timing anything, we chose HTML export instead. Both apps produced a complete file, and at least one took a second or more in practice, so we kept HTML. Shorter notes may feel much closer.

We imported the same 955,327-byte Markdown guide into fresh workspaces before timing. It contained 176,271 words, including 1,332 in 672 cells across 32 tables. We ran one practice pair, then three counted pairs on the same boot. NoteCraft went first in rounds 1 and 3, AFFiNE in round 2. All times below are milliseconds, rounded to two decimal places.

| App and job     |  Round 1 |  Round 2 |  Round 3 |   Median |
| --------------- | -------: | -------: | -------: | -------: |
| NoteCraft, open |   268.76 |   263.64 |   259.17 |   263.64 |
| AFFiNE, open    | 17330.22 | 17533.97 | 17608.19 | 17533.97 |
| NoteCraft, find |   561.58 |   588.33 |   574.83 |   574.83 |
| AFFiNE, find    |  1908.98 |  1890.19 |  1905.27 |  1905.27 |
| NoteCraft, HTML |   195.69 |   190.69 |   191.89 |   191.89 |
| AFFiNE, HTML    |  1825.15 |  1750.65 |  1560.96 |  1750.65 |

- **Open.** With a blank page selected in NoteCraft or All docs visible in AFFiNE, we clicked the saved guide. We waited for the heading, opening sentence and first screen of body text.
- **Find.** From the top of the note, we entered “marigold” all at once in the empty in-page Find box. We waited for the last sentence and the single confirmed match.
- **Export.** We timed NoteCraft from Review export until Write reviewed export was ready, and AFFiNE from Export to HTML until the Save sheet was ready. We added the time from the final confirmation to the finished file. This excludes our time choosing a destination and confirming. We checked the file every 10 ms and excluded the two seconds used to confirm that its size and modification time had stopped changing. Every counted export contained all the words in order and matched every table cell.

For the screen jobs, we counted the first correct picture that stayed still for 200 ms, excluding that wait. We allowed up to 0.05% of pixels in the measured area to change by more than three levels per color channel. A second reader saw shuffled pictures without the times and correctly classified all 20, including the incomplete examples. Adding 17 ms or 57 ms to the screen times in either app or both changed no letter, winner or qualifying job.

We checked other programs’ share of processor time around each job. It had to stay below 40% and differ by no more than 10 percentage points between apps. The first attempt at round 3 was void because the export difference was 10.38 points. We repeated the whole pair in the same order. The difference was 8.66 points on the repeat. Only that repeat appears above.

For each job, we gave full credit up to 100 ms beyond the faster median. We divided each time by that allowance plus the faster median, with a minimum ratio of one, and divided 100 by the geometric mean of the three ratios. NoteCraft scored 100 (A) and AFFiNE 10.7 (D). Each job still took at least a second in one app when we left out any round. AFFiNE’s HTML times varied by more than 15%, but even the fastest and slowest combinations couldn’t change a letter, so we stopped at three rounds.

AFFiNE 0.27.4 crashed when we quit it after timing in this offline setup. We checked both final HTML files again after quitting. Both still contained all 176,271 words and all 32 tables.
