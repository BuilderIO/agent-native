# OneNote and NoteCraft on a 176,000-word note

## December 28, 2026: OneNote, NoteCraft and AFFiNE

These results set the grades on the site. Times in milliseconds.

| App               | Job                      | R1    | R2    | R3    | R4    | R5    | Median |
| ----------------- | ------------------------ | ----- | ----- | ----- | ----- | ----- | ------ |
| Microsoft OneNote | Paste a 56,000-word note | 1271  | 781   | 880   | 802   | 1121  | 880    |
| Microsoft OneNote | Cut the whole note       | 291   | 291   | 298   | 291   | 288   | 291    |
| Microsoft OneNote | Undo the cut             | 488   | 577   | 746   | 579   | 490   | 577    |
| NoteCraft         | Paste a 56,000-word note | 166   | 163   | 147   | 161   | 132   | 161    |
| NoteCraft         | Cut the whole note       | 35    | 64    | 35    | 48    | 38    | 38     |
| NoteCraft         | Undo the cut             | 154   | 128   | 134   | 136   | 130   | 134    |
| AFFiNE            | Paste a 56,000-word note | 35676 | 34998 | 35868 | 35431 | 36838 | 35676  |
| AFFiNE            | Cut the whole note       | 88792 | 85127 | 87539 | 80342 | 92977 | 87539  |
| AFFiNE            | Undo the cut             | 10774 | 10026 | 10850 | 10960 | 10620 | 10774  |

- **Note:** built from one source, 55,785 words and 32 tables. NoteCraft and AFFiNE got `guide-short.md` (386,227 bytes, SHA-256 `42669fc560ffce1fcf6f4bc0cad6341c6f98e1f07e93d15030588a23b73710c4`) as plain-text Markdown. OneNote got `guide-short.html` (404,327 bytes, SHA-256 `132d51390b8c405d69337b1951f4aba71899d0acc763b5703bba6f70eb84870d`) as HTML.
- **Apps:** OneNote 16.118 (16.118.26121439) with a throwaway notebook in a signed-in, syncing app; AFFiNE 0.27.4, local Demo Workspace, signed out; NoteCraft web from Get in Agent-Native Desktop 0.2.2490 (shows 0.0.42, zip SHA-256 `a0d9f04d5ce9c1e99a759635738f3be02bb9b4fa92cda55533a0945ff648b189`) in Chrome 159.0.8154.113.
- **Mac:** M4 Max, 16 cores, 48 GB, macOS 27.2, online.
- **Timers:** from the command key (Cmd-V, Cmd-X, Cmd-Z) to the last screen change of at least 30 tiles in an 840×780 watched area. AFFiNE's paste inserts off screen, so it stops where its processor use drops (start of 3 s under 30% of one core, sampled every 0.5 s).
- **Order:** rounds 1 and 4 OneNote, NoteCraft, AFFiNE; rounds 2 and 5 NoteCraft, AFFiNE, OneNote; round 3 AFFiNE, OneNote, NoteCraft.
- **Load:** a job counts when other programs use under 40% of the Mac (22.7% to 39.4% in counted readings). Only the affected app and job were repeated.
- **Repeated:** readings over the load limit; a few disturbed by other work on the Mac; a few spoiled by our script or setup. In four AFFiNE rounds Undo changed nothing, probably because our script copied the emptied page between Cut and Undo; this isn't counted as an AFFiNE fault.
- AFFiNE's cut put the whole note on the clipboard in all five counted rounds. In round 5 the extra check that the page was empty was skipped.

## Earlier tests

December 27, 2026

We used OneNote 16.118 (build 26121439) and NoteCraft 0.0.42 (build 2501), both as Mac apps, on a Mac with an M4 Max chip, 48 GB of memory and macOS 27.2. The note is a made-up text with 176,271 words and 32 tables. It’s as long as the guide in our [test with AFFiNE](../notes/README.md), but the text is different. OneNote kept its notebook on OneDrive. NoteCraft kept its notebook on the Mac.

Milliseconds in round order

| App       | Task                      | Times            |
| --------- | ------------------------- | ---------------- |
| OneNote   | Paste a 176,000-word note | 2929, 3177, 3357 |
| OneNote   | Cut the whole note        | 1559, 1361, 1603 |
| OneNote   | Undo the cut              | 1538, 1467, 1466 |
| NoteCraft | Paste a 176,000-word note | 231, 213, 204    |
| NoteCraft | Cut the whole note        | 78, 72, 72       |
| NoteCraft | Undo the cut              | 196, 195, 208    |

## How we timed it

- Each time starts at the key press: Command-V, Command-X or Command-Z. It ends at the last screen update that changed at least 5% of the page area. A blinking cursor and red spelling lines are too small to count.
- We recorded the page for nine seconds after every key press and checked a picture of each result.
- We pasted into a new, empty page each time. OneNote got formatted text and NoteCraft got Markdown, so both could build the headings and tables.
- We selected the whole note before the clock started for cutting.
- OneNote went first in rounds one and three, NoteCraft in round two.
- After the last round, NoteCraft's saved page had all 32 tables and the note's last sentence. In OneNote we checked the start and end of the note on screen, not every word.

## What to know

- OneNote's times for cutting varied by 15.5%. We didn't run more rounds, because no extra time could change either letter.
- We timed opening the saved note too, but it isn't in the grade. OneNote took 2634, 2586 and 2763 ms to finish drawing and NoteCraft 241, 246 and 228. OneNote's page could already be read after about 0.3 seconds, and it then drew the page again.
- We dropped three planned jobs. Finding a word took under a second in both apps. OneNote for Mac had no matching export. Bold showed only as brighter text in NoteCraft, and our timer didn't pick it up.
- We threw out four early attempts, before the first counted round. In one, NoteCraft covered OneNote. In two, the clock started before the key press. In a practice run, a password prompt covered OneNote.

## Copying tables, December 28, 2026

NoteCraft used to leave tables behind when we copied or cut a page. The version Get installs from Agent-Native Desktop 0.2.2490 no longer does. The app still calls itself 0.0.42, so check the Desktop version.

We used real Command-C, Command-X and Command-V on two Macs. TextEdit received a real table with every cell and the text around it. Checklist items arrived as ☑ and ☐ symbols. In a longer note with 32 tables, all 672 cells came through. After a cut, one Command-Z brought the whole note back.

WordCraft received a real table when both apps came from Get in Agent-Native Desktop. When we ran both in Chrome instead, the table arrived as plain lines with tabs between the cells.

We also copied a 2x2 table out of WordCraft 0.21.0, installed through Get the same day. Copying to TextEdit gave a real table. Of three cuts, the first put only plain text with tabs on the clipboard and the other two included the table. One Command-Z restored the original. Pasted into NoteCraft, every value arrived, but the lines before and after the table became extra rows, making it 5x2.
