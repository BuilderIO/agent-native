# Apple Notes, AFFiNE and Memos with one very long note

We timed Apple Notes 4.13, AFFiNE 0.27.4 and Memos 26.11.3 on December 26, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). Each app got the same made-up Markdown guide of about 176,000 words. We ran each job three times, rotated which app went first and used the middle time. The first tenth of a second behind the fastest app costs no points. We took pictures back to back. The median gap was 19 milliseconds for Apple Notes, 22 for AFFiNE and 28 for Memos.

[All 27 times in milliseconds](runs.csv)

The guide had 176,271 words after we removed Markdown punctuation and checkbox marks. It took 955,327 bytes and included headings, checklists and 32 tables.

- Paste started at Command-V. The final sentence and the preceding checklist item had to appear without scrolling.
- Opening started with a click on the saved note in the Notes list, the page in All docs in AFFiNE or the memo’s timestamp in Memos. A preview or a title alone didn’t count.
- Search started when we entered “marigold” in the empty Find box with the note already open at the top. Apple Notes highlighted the word in yellow and showed one match. AFFiNE and Chrome highlighted the word and showed 1/1. In early tries we could see the last sentence while AFFiNE still said “No matches”. We required a positive match before practice.

We pasted into a blank note and waited for the last line to appear. Apple Notes kept the Markdown symbols as text. AFFiNE turned the text into formatted blocks. Memos showed lists and checkboxes in its editor before we clicked Save. Saving was outside the clock. To open the saved note we clicked it in the list and waited for the first screen of text. For search we entered a word that appeared just once, in the last line. After early untimed tries we settled on waiting for both the line and a confirmed match. We stopped at the first correct picture that stayed still for 0.2 seconds, excluding that wait. Apple Notes stored its notes on the Mac. Memos ran on the same Mac in Chrome 159.0.8154.113. An administrator raised its limit per memo from 8 to 1,024 KiB to fit our 933 KiB guide. Memos has no search inside a note, so we used Chrome’s. AFFiNE ran offline behind a proxy that refused connections. It crashed every time we quit it offline, after timing ended. We reopened each saved guide and saw its first and last lines. We found no lost work.

In Memos we changed Settings → Usage limits → All users → Edit → Memo content (KiB). Only an administrator can change this limit.

Apple Notes went first in round one, followed by Memos and AFFiNE. Memos went first in round two, followed by AFFiNE and Apple Notes. AFFiNE went first in round three, followed by Apple Notes and Memos. We allowed ten minutes to paste, 90 seconds to open and 20 seconds to search in each app. All runs finished within those limits. We checked all nine practice pictures before the counted rounds and all 27 final pictures before reading the times.

Each task still took at least one app a second when we left out any one round. All three grades also held. Apple Notes scored 75.6, just above the 75 needed for a B. If the middle paste time for Memos had been 17 milliseconds shorter, Apple Notes would have scored 74.7, a C.
