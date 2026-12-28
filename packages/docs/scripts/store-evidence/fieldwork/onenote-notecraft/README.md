# OneNote and NoteCraft on a 176,000-word note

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
