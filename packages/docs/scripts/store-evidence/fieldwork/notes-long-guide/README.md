# Apple Notes, AFFiNE and Memos with one very long note

We timed Apple Notes 4.13, AFFiNE 0.27.4 and Memos 26.11.3 on December 26, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). Each app got the same made-up Markdown guide of about 176,000 words. We ran each job three times, rotated which app went first and used the middle time. The first tenth of a second behind the fastest app costs no points. We took pictures back to back. The median gap was 19 milliseconds for Apple Notes, 22 for AFFiNE and 28 for Memos. We timed pasting again for Apple Notes and Memos on December 27 on another Mac mini (M4, 16 GB of memory, macOS 26.7.4), alternating which app went first. This time we counted saving. AFFiNE’s paste time is from December 26.

[All 27 times in milliseconds](runs.csv)

The guide had 176,271 words after we removed Markdown punctuation and checkbox marks. It took 955,327 bytes and included headings, checklists and 32 tables.

- Paste started at Command-V. The final sentence and the preceding checklist item had to appear without scrolling.
- Opening started with a click on the saved note in the Notes list, the page in All docs in AFFiNE or the memo’s timestamp in Memos. A preview or a title alone didn’t count.
- Search started when we entered “marigold” in the empty Find box with the note already open at the top. Apple Notes highlighted the word in yellow and showed one match. AFFiNE and Chrome highlighted the word and showed 1/1. In early tries we could see the last sentence while AFFiNE still said “No matches”. We required a positive match before practice.

We pasted into a blank note and waited for the last line to appear. Apple Notes kept the Markdown symbols as text. AFFiNE turned the text into formatted blocks. Memos showed lists and checkboxes in its editor before we clicked Save. Apple Notes and AFFiNE save on their own, so their time ends when the last line appears. For Memos we added the time from the click on Save until the saved memo was on screen and stored in full. Our script needed about 0.4 seconds between the paste and that click. Memos was idle then, so we left that out. If we counted it, Memos would take 1.10 seconds and Apple Notes would score 99.7, an A. To open the saved note we clicked it in the list and waited for the first screen of text. For search we entered a word that appeared just once, in the last line. After early untimed tries we settled on waiting for both the line and a confirmed match. We stopped at the first correct picture that stayed still for 0.2 seconds, excluding that wait. Apple Notes stored its notes on the Mac. Memos ran on the same Mac in Chrome 159.0.8154.113. An administrator raised its limit per memo from 8 to 1,024 KiB to fit our 933 KiB guide. Memos has no search inside a note, so we used Chrome’s. AFFiNE ran offline behind a proxy that refused connections. It crashed every time we quit it offline, after timing ended. We reopened each saved guide and saw its first and last lines. We found no lost work.

In Memos we changed Settings → Usage limits → All users → Edit → Memo content (KiB). Only an administrator can change this limit.

On December 26, Apple Notes went first in round one, followed by Memos and AFFiNE. Memos went first in round two, followed by AFFiNE and Apple Notes. AFFiNE went first in round three, followed by Apple Notes and Memos. We allowed ten minutes to paste, 90 seconds to open and 20 seconds to search in each app. All runs finished within those limits. We checked all nine practice pictures before the counted rounds and all 27 final pictures before reading the times.

## Pasting, timed again on December 27

In the December 26 test the clock for Memos stopped before Save. We timed pasting again with saving included.

| Memos, ms                                 | Round 1 | Round 2 | Round 3 |
| ----------------------------------------- | ------: | ------: | ------: |
| Paste until the last line is on screen    |   366.5 |   310.6 |   306.5 |
| Save until the memo is shown and stored   |   436.2 |   431.3 |   418.4 |
| Counted                                   |   802.7 |   741.9 |   724.8 |
| Our script's gap before Save, not counted |   396.8 |   353.7 |   358.6 |

During the gap Memos and its server used 0.18 to 0.28 of one processor core. We had decided beforehand to count the gap only at half a core or more. An earlier attempt used a different timing method and had no finished pictures for Apple Notes, so we set it aside.

Apple Notes scored 88.7, just under the 90 needed for an A. Leaving out one paste round at a time gives 88.3, 89.9 and 90.1, so the last one would be an A. The other two grades don't change.
