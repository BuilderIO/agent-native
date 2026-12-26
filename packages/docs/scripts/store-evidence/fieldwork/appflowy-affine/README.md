# AppFlowy and AFFiNE speed test

December 26, 2026. We timed AppFlowy 0.15.3 and AFFiNE 0.27.4 on the same rented Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). Both used the same three made-up Markdown files, each with about 90,000 words and about 475 KB. We didn’t sign in to either app.

Notion wasn’t in this test, because we don’t have a Notion test account signed in on a Mac we can use for timing.

- **Importing:** from confirming the file until you can open the page, plus the time from that click until the page is shown. Neither app opens an imported page by itself. The time our script needed between the two parts isn’t counted.
- **Opening:** from the click on another page in the side list until that page is shown.
- **Jumping to the end:** from one press of the End key until the page’s last sentence is shown.

Each job ends when the result is on screen and the page stays still for the next 0.2 seconds, which aren’t counted. Each app did every job five times. AppFlowy went first in rounds 1, 3 and 5, AFFiNE in rounds 2 and 4. Every round started from a fresh copy of the same prepared workspace, and the middle time counts.

[All 40 times in milliseconds](runs.csv), including the 10 for a fourth job that doesn’t count

| Job                                   | AppFlowy     | AFFiNE       |
| ------------------------------------- | ------------ | ------------ |
| Import a 90,000-word page and open it | 1.50 seconds | 7.44 seconds |
| Open a 90,000-word page               | 0.35 seconds | 5.86 seconds |
| Jump to the end of a 90,000-word page | 1.26 seconds | 0.61 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: AppFlowy B (82.5) and AFFiNE D (25.5). Leaving out any one round changes neither letter.

## Details

- **A fourth job that doesn’t count:** we also timed finding a word in a long page. The medians were 776.4 milliseconds in AppFlowy and 998.5 in AFFiNE. A job only counts if at least one app needs a second or more, so this one just missed. We set that rule before the first round. In AFFiNE’s rounds 2 and 3, a table’s fading buttons made the clock stop about a tenth of a second later. The found word was on screen after about one second in all five rounds. If the job counted, AppFlowy would get about 86.5 (B) and AFFiNE about 34.5 (D).
- **AppFlowy’s import message:** the first part of the import ends when the import window has closed and the page can be opened. The “Import completed” message stays for about two and a half more seconds. Counting until it’s gone leaves AppFlowy at 82.5 (B) and gives AFFiNE 35.5 (D).
- **What keeps AppFlowy from an A:** jumping to the end is the only job AFFiNE won.
- **Long pages:** AFFiNE spends the time opening a long page on its own work, with its page process busy throughout. A short page opened in about 0.4 seconds in a quick check that isn’t part of this test.
- **Network:** both apps ran without the internet, behind a local proxy that refused every connection. For AppFlowy we also used the Mac’s own network block. For AFFiNE we watched its connections, and it made none outside the Mac.
- **AFFiNE crashed every time we quit it** in this offline setup, after the timing. When we reopened a page after one of these crashes, it was complete. We don’t know if this happens with a normal connection. AppFlowy quit normally.
- **Rules changed after practice, before the first counted round:** in the first practice runs our clock stopped while a page or message was still fading. We corrected that for both apps and practiced again.
- After every import, we went to the end of the page and checked that its last sentence was there. We checked all 50 end pictures before we looked at the times. No rounds were set aside.
