# Google Docs and four editors on one Mac, December 28, 2026

One sitting on one Mac: Apple M4 (Mac16,10), 16 GB, macOS 27.2 (26B123), 18:20 to 19:17 PT. These results set the grades on the site. Times in milliseconds.

| App                        | Job                                     | R1    | R2    | R3    | R4   | R5   | Median |
| -------------------------- | --------------------------------------- | ----- | ----- | ----- | ---- | ---- | ------ |
| Google Docs                | Open a 10-page report and type a letter | 1076  | 1115  | 1103  | 1038 | 1080 | 1080   |
| Google Docs                | Replace 3,599 matches                   | 13972 | 14012 | 13966 | –    | –    | 13972  |
| Google Docs                | Save the report as a PDF                | 1358  | 1469  | 1711  | 1330 | 1402 | 1402   |
| Google Docs                | Save the report as a Word file          | 2444  | 2372  | 1767  | 2410 | 2091 | 2372   |
| WordCraft                  | Open a 10-page report and type a letter | 894   | 955   | 934   | 905  | 900  | 905    |
| WordCraft                  | Replace 3,599 matches                   | 497   | 500   | 494   | –    | –    | 497    |
| WordCraft                  | Save the report as a PDF                | 959   | 966   | 956   | 938  | 970  | 959    |
| WordCraft                  | Save the report as a Word file          | 1043  | 1033  | 1044  | 1072 | 1029 | 1043   |
| LibreOffice Writer         | Open a 10-page report and type a letter | 665   | 649   | 555   | 530  | 511  | 555    |
| LibreOffice Writer         | Replace 3,599 matches                   | 332   | 348   | 315   | –    | –    | 332    |
| LibreOffice Writer         | Save the report as a PDF                | 710   | 715   | 708   | 706  | 708  | 708    |
| LibreOffice Writer         | Save the report as a Word file          | 719   | 661   | 645   | 660  | 643  | 660    |
| ONLYOFFICE Document Editor | Open a 10-page report and type a letter | 1414  | 1411  | 1378  | 1397 | 1376 | 1397   |
| ONLYOFFICE Document Editor | Replace 3,599 matches                   | 12483 | 12592 | 12308 | –    | –    | 12483  |
| ONLYOFFICE Document Editor | Save the report as a PDF                | 1050  | 1054  | 1048  | 1040 | 1047 | 1048   |
| ONLYOFFICE Document Editor | Save the report as a Word file          | 977   | 965   | 970   | 962  | 959  | 965    |
| GenOffice Docs             | Open a 10-page report and type a letter | 1029  | 1058  | 1032  | 1023 | 1024 | 1029   |
| GenOffice Docs             | Replace 3,599 matches                   | 2529  | 2516  | 2438  | –    | –    | 2516   |
| GenOffice Docs             | Save the report as a PDF                | 2647  | 2652  | 2655  | 2656 | 2644 | 2652   |
| GenOffice Docs             | Save the report as a Word file          | 1515  | 1514  | 1506  | 1523 | 1525 | 1515   |

## Apps

- Google Docs, signed out, in Google Chrome 159.0.8154.113 with its own profile, on a fresh link-shared copy each visit. Sharing was turned off afterwards and checked.
- WordCraft web 0.21.0, served on the Mac, in the same Chrome with a fresh profile each visit.
- LibreOffice Writer 26.8.4.1 (45ac747bff3b97c2a418fdd292fa62e321db726b).
- ONLYOFFICE Desktop Editors 10.0.0 (build 564).
- GenOffice 0.15.893.

## Files

- `report10.docx`: 1,147,606 bytes, SHA-256 `cf043ded2bd5bc91fa65139e5c6b69c753a89c2da7adea0fb4d543e47fd5226d`, 3,029 words, 143 paragraphs, 3 tables, 4 pictures, 10 pages. Used to open, type a letter and export.
- `big.docx`: 1,026,202 bytes, SHA-256 `035219f681bb69ab40a2900f05ace4b2112bbebc74c1d02946bf46f49e2cd379`, 115,727 words, 3,600 paragraphs. Used to replace “glacier” with “icefield” 3,599 times.

## What counts

- **Open and type a letter:** the wait to draw the report plus the wait for a typed letter to show.
- **Saving a PDF or Word file:** from the command to the complete file, less the scripted waits in save windows. For GenOffice's Word file the gap between its first box and its second, a replace question our script caused, is also left out.
- **Replace all:** from the click to the last screen change.

Writer and WordCraft delete the typed letter before exporting; the others keep it. All outputs were checked (10-page PDFs, 3,029-word files, 3,599 replacements).

## Rounds

The order changed between rounds. Replacing has three rounds; rounds 4 and 5 were added for the other jobs because Google Docs' exports spread by more than 15%, and they repeated opening too. Google Docs' round 1 replace was run again after the window wasn't placed and the file didn't open. Practice runs before round 1 don't count.

Records on the test Mac: `results-rounds.log` (SHA-256 `850dc721d70e4df3b7534471a61c786cde14a788e36122266e8f2ad4eeb01c97`). All 2,890 files listed in its `SHA256SUMS` (`f8d2238f765cb5ba2e2d2b25df151f5c19f15db982cdd054d0bf6e89f3e0aa26`) checked out.
