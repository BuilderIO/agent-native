# AppFlowy and Notion on a Mac

December 27, 2026. AppFlowy 0.16.0 and Notion 7.48.0 Mac apps on one Mac (Apple M4, 16 GB), with the same file of 135,007 words. Notion was signed in and online. AppFlowy went first in round 1, then the order alternated.

- **Import** ends when the app says the import is complete and the page is listed.
- **Export** is the click until the save window is ready, plus Save until the file is complete. Our own time in the window isn't counted.
- **Reopen**: the app is quit fully; the clock runs from the launch command until the long page shows and has settled.

All six exports had all 135,007 words and the last line.

| Job (ms)                      | App      | Round 1 | Round 2 | Round 3 |
| ----------------------------- | -------- | ------: | ------: | ------: |
| Import                        | AppFlowy |  3831.6 |  3844.3 |  3842.0 |
| Import                        | Notion   | 30214.8 | 32706.6 | 33245.3 |
| Export                        | AppFlowy |   607.5 |   611.1 |   604.7 |
| Export                        | Notion   |  3939.6 |  3814.8 |  3381.4 |
| Reopen                        | AppFlowy |     643 |     643 |     651 |
| Reopen                        | Notion   |    1874 |    1792 |    1827 |
| Open imported page (ungraded) | AppFlowy |   329.7 |   333.7 |   335.3 |
| Open imported page (ungraded) | Notion   |   479.3 |   516.4 |   462.3 |

The same words in one block without blank lines: Notion kept 12,346 of the 135,007 words, cutting that paragraph at 100,000 characters, while it said "Import complete". With a blank line every 10 lines it kept everything.
