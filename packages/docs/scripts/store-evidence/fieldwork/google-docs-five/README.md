# Google Docs and four editors on one Mac, December 31, 2026

One sitting on one Mac: Apple M4, 16 GB, macOS 27.2.1, 00:53 to 02:30 PT. These results set the grades on the site and replace the December 28 sitting. Times in milliseconds.

| App                        | Job                                     | R1    | R2    | R3    | R4   | R5   | Median |
| -------------------------- | --------------------------------------- | ----- | ----- | ----- | ---- | ---- | ------ |
| Google Docs                | Open a 10-page report and type a letter | 1182  | 788   | 814   | 868  | 873  | 868    |
| Google Docs                | Replace 3,599 matches                   | 13920 | 14006 | 14000 | –    | –    | 14000  |
| Google Docs                | Save the report as a PDF                | 1370  | 1563  | 1614  | 1665 | 1585 | 1585   |
| Google Docs                | Save the report as a Word file          | 2107  | 2327  | 1958  | 2007 | 1713 | 2007   |
| WordCraft                  | Open a 10-page report and type a letter | 864   | 883   | 854   | 888  | 866  | 866    |
| WordCraft                  | Replace 3,599 matches                   | 509   | 499   | 500   | –    | –    | 500    |
| WordCraft                  | Save the report as a PDF                | 945   | 952   | 934   | 941  | 945  | 945    |
| WordCraft                  | Save the report as a Word file          | 1057  | 1078  | 1094  | 1081 | 1090 | 1081   |
| LibreOffice Writer         | Open a 10-page report and type a letter | 472   | 413   | 411   | 433  | 430  | 430    |
| LibreOffice Writer         | Replace 3,599 matches                   | 326   | 347   | 354   | –    | –    | 347    |
| LibreOffice Writer         | Save the report as a PDF                | 696   | 720   | 703   | 696  | 704  | 703    |
| LibreOffice Writer         | Save the report as a Word file          | 646   | 647   | 634   | 645  | 645  | 645    |
| ONLYOFFICE Document Editor | Open a 10-page report and type a letter | 1406  | 1382  | 1401  | 1383 | 1379 | 1383   |
| ONLYOFFICE Document Editor | Replace 3,599 matches                   | 12575 | 12646 | 12676 | –    | –    | 12646  |
| ONLYOFFICE Document Editor | Save the report as a PDF                | 1044  | 1050  | 1051  | 1061 | 1060 | 1051   |
| ONLYOFFICE Document Editor | Save the report as a Word file          | 977   | 974   | 975   | 973  | 960  | 974    |
| GenOffice Docs             | Open a 10-page report and type a letter | 1025  | 1033  | 1039  | 1009 | 1012 | 1025   |
| GenOffice Docs             | Replace 3,599 matches                   | 978   | 979   | 971   | –    | –    | 978    |
| GenOffice Docs             | Save the report as a PDF                | 2624  | 2613  | 2606  | 2614 | 2650 | 2614   |
| GenOffice Docs             | Save the report as a Word file          | 1774  | 1749  | 1752  | 1770 | 1760 | 1760   |

## Apps

- Google Docs, signed out, in Google Chrome 159.0.8154.113 with its own profile, on a link-shared copy checked unchanged before each job. Sharing was turned off afterwards and checked signed out.
- WordCraft web 0.21.0 as our Store installs it (`wordcraft.zip`, SHA-256 `66bae9a80151203e7a1671a733f34dc3ce48e4be3c76667236aaa6105329c8b3`), served on the Mac, in the same Chrome with a fresh profile each visit.
- LibreOffice Writer 26.8.4.1.
- ONLYOFFICE Desktop Editors 10.0.0.
- GenOffice 0.15.1296 (`GenOffice-0.15.1296-arm64.dmg`, SHA-256 `35e06c888c1b27ec593d3ac1d18f47f3d40d711d0940a1d98d7b91efcc0235ff`).

## Files

- `report10.docx`: SHA-256 `cf043ded2bd5bc91fa65139e5c6b69c753a89c2da7adea0fb4d543e47fd5226d`, 3,029 words, 3 tables, 4 pictures, 10 pages.
- `big.docx`: SHA-256 `035219f681bb69ab40a2900f05ace4b2112bbebc74c1d02946bf46f49e2cd379`, 115,727 words. Used to replace “glacier” with “icefield” 3,599 times.

## What counts

- **End rule:** the screen is finished when the result is complete and readable; new or moving content counts.
- **Open and type a letter:** the wait to draw the report plus the wait for a typed letter to show.
- **Replace all:** from the button press until the new words and any visible spelling underlines have appeared.
- **Saving a PDF or Word file:** from the command to the complete file, less the time in save windows.
- The 30 ms our script holds each click stays in for every app. Taking it off the clicks a hold test showed act on release changes no letter.

## How the ends were read

Open, letter and replace ends were read from full-size recorded frames, without times or round order, by two readers on different AI models; a third settled differences. The app was visible in the frames.

- **Spelling underlines after Replace All (a ruling made after the times were seen).** The rule written beforehand excused only the underline under the typed “q”. Two of three readers treated the replace underlines the same way; one counted them. We count them, because extending the exception to another job would change the method. Counted: WordCraft speed B (78.6). Left out: C (67.7), with no other letter changing. WordCraft’s own times are the same either way; Writer’s replace median moves from 347 to 147 ms (ONLYOFFICE from 12,646 to 11,363).
- **Writer’s open.** A thin piece of ruler at the edge of the timed area redraws after the page is complete. Two of three readers did not count it (median 430 ms; 1,114 if counted). We therefore name neither Writer nor WordCraft quicker to open.
- WordCraft and Google Docs are too close on opening to rank.

## Caveats

- Only the Google Docs open starts with a click on a link, and the pointer rests on it first. Chrome may connect early on hover; we did not measure it. Adding up to 5,000 ms to Docs’ open changes no letter.
- Holds on Google Docs’ replace and export buttons were not tested.
- The GenOffice replace time fell from the December 28 run, probably because the version is newer. We did not test that.

## Rounds

The order changed between rounds. Replacing has three rounds, the other jobs five. Practice does not count and nothing was dropped. Writer and WordCraft delete the typed letter before exporting; the others keep it. Outputs were checked (10-page PDFs, 3,029-word files; 3,599 replacements confirmed by count in Google Docs, ONLYOFFICE and GenOffice, and on screen in Writer and WordCraft).
