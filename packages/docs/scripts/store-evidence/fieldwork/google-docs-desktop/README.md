# Google Docs and three desktop word processors

Median of three rounds per job · Mac · December 27, 2026

On December 27, 2026, we timed Google Docs in Chrome, LibreOffice Writer 26.8.4.1, ONLYOFFICE 10.0.0 and GenOffice Docs 0.14.1121 on one Mac with an M4 chip and 16 GB of memory. All four opened the same Word file, with 3,600 short paragraphs and about 116,000 words. Google Docs worked online. We replaced “glacier” with “icefield”, undid it and saved a Word file of the replaced text. Replacing started with the click on Replace All and undo with the keyboard shortcut. Both ended at the last large change on screen, followed by ten quiet seconds that aren’t in the time. Saving started with the click and ended when the whole file was on disk. We checked the words in all 24 saved files. The apps went in that order in rounds 1 and 3, and in reverse in round 2. Each job uses the middle time.

The first round 1 was thrown away and run again after we widened the quiet wait from three to ten seconds: three seconds sometimes cut off ONLYOFFICE’s late redraw after undo. Google’s save is its Microsoft Word download item. Google Docs ran with other tabs open, and the connection’s speed wasn’t measured again. Google’s undo took about 6.6 seconds here, against 14 to 30 seconds in our test with WordCraft; we don’t know why. Google’s third save took 3.7 seconds against 1.6 and 1.7.

No saved file was byte-identical to the file opened. After replacing, each had no “glacier” and 3,599 “icefield”; after an untimed undo, the reverse.

The raw results, screenshots, saved files, app logs and scripts are in the test’s working folder, docs21-1227.

Times in milliseconds, in round order.

| App                        | Task                    | Round 1 | Round 2 | Round 3 |
| -------------------------- | ----------------------- | ------: | ------: | ------: |
| Google Docs                | Replace 3,599 matches   |   14340 |   14286 |   14437 |
| Google Docs                | Undo 3,599 replacements |    6515 |    6619 |    6658 |
| Google Docs                | Save a Word file        |    1644 |    1737 |    3721 |
| LibreOffice Writer         | Replace 3,599 matches   |     190 |     180 |     187 |
| LibreOffice Writer         | Undo 3,599 replacements |    1871 |    1874 |    1869 |
| LibreOffice Writer         | Save a Word file        |     472 |     491 |     472 |
| ONLYOFFICE Document Editor | Replace 3,599 matches   |   12197 |   11526 |   11623 |
| ONLYOFFICE Document Editor | Undo 3,599 replacements |    3409 |    3315 |    3406 |
| ONLYOFFICE Document Editor | Save a Word file        |     941 |     948 |     953 |
| GenOffice Docs             | Replace 3,599 matches   |    2546 |    2556 |    2551 |
| GenOffice Docs             | Undo 3,599 replacements |    2173 |    2189 |    2188 |
| GenOffice Docs             | Save a Word file        |     373 |     365 |     368 |
