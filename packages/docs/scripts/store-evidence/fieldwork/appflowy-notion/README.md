# AppFlowy, Notion and AFFiNE on a Mac

December 27, 2026. AppFlowy 0.16.0, Notion 7.48.0 and AFFiNE 0.27.5 Mac apps on one Mac (Apple M4, 16 GB), with the same file of 135,007 words. Notion was signed in to a test workspace; AppFlowy and AFFiNE had no cloud sign-in; the Mac was online. AppFlowy went first in round 1, then it and Notion alternated. AFFiNE ran its three rounds afterwards. The other apps were quit.

- **Import** runs from the last click that starts it until the app’s completion notice is fully on screen; the imported page isn’t open yet in any of the three. AppFlowy’s notice slides into view: it was already readable at a median of 1,044.0 ms and came to rest at 1,197.6 ms, which we use. AppFlowy closes its window and lists the page earlier (659.6, 669.3 and 667.0 ms).
- **Export** is the click until the save window is ready, plus Save until the file is complete. Our own time in the window isn't counted.
- **Reopen**: the app is quit fully; the clock runs from the launch command until the long page shows and has settled.

All nine exports had all 135,007 words and the last line. AFFiNE saves one Markdown file; the other two save a ZIP.

| Job (ms)                      | App      | Round 1 | Round 2 | Round 3 |
| ----------------------------- | -------- | ------: | ------: | ------: |
| Import                        | AppFlowy |  1197.6 |  1202.3 |  1189.0 |
| Import                        | Notion   | 30214.8 | 32706.6 | 33245.3 |
| Import                        | AFFiNE   |   929.2 |   950.1 |   949.4 |
| Export                        | AppFlowy |   607.5 |   611.1 |   604.7 |
| Export                        | Notion   |  3939.6 |  3814.8 |  3381.4 |
| Export                        | AFFiNE   |   949.2 |   928.5 |   955.4 |
| Reopen                        | AppFlowy |     643 |     643 |     651 |
| Reopen                        | Notion   |    1874 |    1792 |    1827 |
| Reopen                        | AFFiNE   |    4038 |    4046 |    4074 |
| Open imported page (ungraded) | AppFlowy |   329.7 |   333.7 |   335.3 |
| Open imported page (ungraded) | Notion   |   479.3 |   516.4 |   462.3 |
| Open imported page (ungraded) | AFFiNE   |  1733.8 |  1766.1 |  1721.5 |

The same words in one block without blank lines: Notion kept 12,346 of the 135,007 words, cutting that paragraph at 100,000 characters, while it said "Import complete". With a blank line every 10 lines it kept everything.

A frame-by-frame check of the recordings, made by the person who ran the timing, set the import times. AppFlowy’s first reading (about 3,842 ms) was the moment its notice disappeared and was replaced.
